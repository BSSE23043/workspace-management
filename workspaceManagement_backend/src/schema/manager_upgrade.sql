-- ============================================================================
-- MANAGER ATTENDANCE UPGRADE
--
-- Run this ONCE on an existing workspace_management database that was created
-- before attendance distance was stored in MySQL.
--
-- Fresh installs already get these columns from wms_schema.sql, so they do not
-- need this script.
--
-- The script is safe to re-run: every change checks information_schema first.
-- ============================================================================

USE workspace_management;

-- Attendance punch distance ------------------------------------------------
-- The employee check-in API writes this value and the manager team view reads
-- it. Older databases were created before the column existed.
SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE attendance_logs ADD COLUMN distance_meters DECIMAL(8,1) NULL AFTER is_checkin',
        'SELECT 1'
    )
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'attendance_logs'
      AND COLUMN_NAME = 'distance_meters'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
