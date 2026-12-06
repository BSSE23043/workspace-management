import {
  buildAttendanceFilters,
  buildTeamAttendanceGroups,
} from './attendance';

describe('manager team attendance', () => {
  it('shows team members without a punch as absent', () => {
    const groups = buildTeamAttendanceGroups({
      team: [{ id: 'employee@example.com', name: 'Employee' }],
      logs: [],
      date: '2026-12-06',
    });

    expect(groups.present).toEqual([]);
    expect(groups.absent).toEqual([
      {
        id: 'employee@example.com',
        name: 'Employee',
        title: undefined,
        checkIn: 'No Punch Recorded',
        status: 'ABSENT',
        distance: '—',
      },
    ]);
  });

  it('offers no leave filter', () => {
    const filters = buildAttendanceFilters(
      { present: [], absent: [] },
      0
    );

    expect(filters.map((filter) => filter.id)).toEqual([
      'ALL',
      'PRESENT',
      'ABSENT',
    ]);
  });
});
