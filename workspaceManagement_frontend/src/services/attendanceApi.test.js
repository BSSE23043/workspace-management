import request from './apiClient';
import {
  fetchMyAttendance,
  fetchTeamAttendance,
  fetchTeamAttendanceCsv,
} from './attendanceApi';

jest.mock('./apiClient', () => ({
  __esModule: true,
  API_BASE_URL: 'https://api.example.test',
  default: jest.fn(),
}));

describe('attendance API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('fetches the signed-in employee attendance using the email query', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: [{ date: '2026-12-06' }] }),
    });

    await expect(fetchMyAttendance('person@example.com')).resolves.toEqual([
      { date: '2026-12-06' },
    ]);
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.example.test/attendance?userEmail=person%40example.com'
    );
  });

  it('loads the manager attendance through the shared JSON request client', async () => {
    request.mockResolvedValue({ data: [{ userEmail: 'person@example.com' }] });

    await expect(
      fetchTeamAttendance('manager@example.com', '2026-12-06')
    ).resolves.toEqual([{ userEmail: 'person@example.com' }]);
    expect(request).toHaveBeenCalledWith(
      '/manager/attendance?managerEmail=manager%40example.com&date=2026-12-06'
    );
  });

  it('exports the manager attendance CSV for the selected date', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      text: async () => 'Employee,Date\nPerson,2026-12-06',
    });

    await expect(
      fetchTeamAttendanceCsv('manager@example.com', '2026-12-06')
    ).resolves.toBe('Employee,Date\nPerson,2026-12-06');
    expect(global.fetch).toHaveBeenCalledWith(
      'https://api.example.test/manager/attendance/export?managerEmail=manager%40example.com&date=2026-12-06'
    );
  });
});
