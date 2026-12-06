const assert = require('node:assert/strict');
const path = require('node:path');
const { afterEach, test } = require('node:test');
const { pool } = require('../config/db');
const attendanceService = require('./attendanceService');

const originalExecute = pool.execute;
const originalQuery = pool.query;

afterEach(() => {
  pool.execute = originalExecute;
  pool.query = originalQuery;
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
