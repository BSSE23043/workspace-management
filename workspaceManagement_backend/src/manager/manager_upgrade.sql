-- ============================================================================
-- MANAGER DOMAIN UPGRADE
--
-- Run this ONCE on an existing workspace_management database that was created
-- before manager leave approvals were stored in MySQL.
--
-- Fresh installs already get these columns from wms_schema.sql, so they do not
-- need this script.
--
-- The script is safe to re-run: every change checks information_schema first.
-- ============================================================================

USE workspace_management;

-- 1. Manager review comment -------------------------------------------------
SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE leave_requests ADD COLUMN manager_review_comment TEXT NULL AFTER status',
        'SELECT 1'
    )
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'leave_requests'
      AND COLUMN_NAME = 'manager_review_comment'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2. Who reviewed the request ------------------------------------------------
SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE leave_requests ADD COLUMN reviewed_by_email VARCHAR(190) NULL AFTER manager_review_comment',
        'SELECT 1'
    )
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'leave_requests'
      AND COLUMN_NAME = 'reviewed_by_email'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3. When the decision was made ---------------------------------------------
SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE leave_requests ADD COLUMN reviewed_at DATETIME NULL AFTER reviewed_by_email',
        'SELECT 1'
    )
    FROM information_schema.COLUMNS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'leave_requests'
      AND COLUMN_NAME = 'reviewed_at'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 4. Reviewer foreign key ----------------------------------------------------
SET @sql = (
    SELECT IF(
        COUNT(*) = 0,
        'ALTER TABLE leave_requests ADD CONSTRAINT fk_leave_requests_reviewer FOREIGN KEY (reviewed_by_email) REFERENCES users (email) ON DELETE SET NULL ON UPDATE CASCADE',
        'SELECT 1'
    )
    FROM information_schema.TABLE_CONSTRAINTS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'leave_requests'
      AND CONSTRAINT_NAME = 'fk_leave_requests_reviewer'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 5. Attendance punch distance ----------------------------------------------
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
