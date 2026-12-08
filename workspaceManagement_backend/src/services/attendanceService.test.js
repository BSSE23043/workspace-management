const assert = require('node:assert/strict');
const path = require('node:path');
const { afterEach, test } = require('node:test');
const { pool } = require('../config/db');
const attendanceService = require('./attendanceService');

const originalExecute = pool.execute;
const originalQuery = pool.query;
const originalGetConnection = pool.getConnection;

afterEach(() => {
  pool.execute = originalExecute;
  pool.query = originalQuery;
  pool.getConnection = originalGetConnection;
});

test('HR attendance includes check-in selfie records as photo records', async () => {
  pool.execute = async (sql) => {
    if (sql.includes('GROUP_CONCAT')) {
      assert.match(sql, /al\.selfie_path IS NOT NULL/);
      return [[{
        user_email: 'employee@example.com',
        name: 'Employee',
        role: 'EMPLOYEE',
        log_date: '2026-12-06',
        check_in_time: '09:00',
        check_out_time: null,
        check_in_photo_id: 'attendance-id',
        distance_meters: 10,
      }]];
    }

    return [[{ tracking_start: '2026-12-01' }]];
  };
  pool.query = async () => [[{ today: '2026-12-06' }]];

  const result = await attendanceService.getCompanyAttendance(
    'CO-1',
    '2026-12-06'
  );

  assert.equal(result.records[0].checkInPhotoId, 'attendance-id');
});

test('HR can delete all punches for a company employee and date transactionally', async () => {
  const calls = [];
  let committed = false;
  pool.getConnection = async () => ({
    beginTransaction: async () => calls.push('begin'),
    execute: async (sql, params) => {
      calls.push({ sql, params });
      if (sql.includes('FOR UPDATE')) {
        return [[{ id: 'check-in-id' }, { id: 'check-out-id' }]];
      }
      return [{ affectedRows: 2 }];
    },
    commit: async () => {
      committed = true;
    },
    rollback: async () => {},
    release: () => {},
  });

  const updated = await attendanceService.markAttendanceAsNonAttendance({
    companyId: 'CO-1',
    userEmail: 'employee@example.com',
    date: '2026-12-06',
    hrEmail: 'hr@example.com',
  });

  assert.equal(updated, true);
  assert.equal(committed, true);
  assert.match(calls[1].sql, /u\.company_id = \?/);
  assert.match(calls[1].sql, /FOR UPDATE/);
  assert.deepEqual(calls[2].params, ['check-in-id', 'check-out-id']);
  assert.match(calls[2].sql, /DELETE FROM attendance_logs/);
});

test('HR cannot delete attendance when no punches exist for the date', async () => {
  let rolledBack = false;
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    execute: async () => [[]],
    commit: async () => {},
    rollback: async () => {
      rolledBack = true;
    },
    release: () => {},
  });

  const updated = await attendanceService.markAttendanceAsNonAttendance({
    companyId: 'CO-1',
    userEmail: 'employee@example.com',
    date: '2026-12-06',
    hrEmail: 'hr@example.com',
  });

  assert.equal(updated, false);
  assert.equal(rolledBack, true);
});

test('HR photo retrieval serves the selfie upload path when no photo_path exists', async () => {
  const selfiePath = path.join('uploads', 'selfies', 'selfie-123-456.jpg');
  pool.execute = async () => [[{
    photo_path: null,
    selfie_path: selfiePath,
    company_id: 'CO-1',
  }]];

  const photo = await attendanceService.getAttendancePhoto('attendance-id');

  assert.equal(
    photo.filePath,
    path.resolve(__dirname, '..', '..', selfiePath)
  );
  assert.equal(photo.contentType, 'image/jpeg');
  assert.equal(photo.companyId, 'CO-1');
});

test('HR photo retrieval rejects selfie paths outside the selfie upload directory', async () => {
  pool.execute = async () => [[{
    photo_path: null,
    selfie_path: path.join('uploads', 'selfies', '..', 'private.jpg'),
    company_id: 'CO-1',
  }]];

  await assert.rejects(
    attendanceService.getAttendancePhoto('attendance-id'),
    /Stored attendance selfie path is invalid/
  );
});
