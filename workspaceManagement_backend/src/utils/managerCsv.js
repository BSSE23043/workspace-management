const csvCell = (value) => {
  const text = value == null ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
};

const teamAttendanceToCsv = (rows) => {
  const headers = [
    'name',
    'email',
    'date',
    'status',
    'check_in',
    'check_out',
    'distance_meters',
  ];

  return [
    headers.join(','),
    ...rows.map((row) =>
      [
        row.name,
        row.email,
        row.date,
        row.status,
        row.checkInTime,
        row.checkOutTime,
        row.distanceMeters,
      ]
        .map(csvCell)
        .join(',')
    ),
  ].join('\r\n');
};

module.exports = { teamAttendanceToCsv };
