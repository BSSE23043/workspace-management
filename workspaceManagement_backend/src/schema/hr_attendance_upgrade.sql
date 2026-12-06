USE workspace_management;

SET @schema_name = DATABASE();

-- Check-in photo uploads use photo_path; multipart selfie uploads use selfie_path.
SET @has_checkin_start = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'schedule'
     AND column_name = 'checkin_window_start'
);
SET @sql = IF(@has_checkin_start = 0,
  'ALTER TABLE schedule ADD COLUMN checkin_window_start TIME NULL AFTER ending_time',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_checkin_end = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'schedule'
     AND column_name = 'checkin_window_end'
);
SET @sql = IF(@has_checkin_end = 0,
  'ALTER TABLE schedule ADD COLUMN checkin_window_end TIME NULL AFTER checkin_window_start',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_checkout_start = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'schedule'
     AND column_name = 'checkout_window_start'
);
SET @sql = IF(@has_checkout_start = 0,
  'ALTER TABLE schedule ADD COLUMN checkout_window_start TIME NULL AFTER checkin_window_end',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_checkout_end = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'schedule'
     AND column_name = 'checkout_window_end'
);
SET @sql = IF(@has_checkout_end = 0,
  'ALTER TABLE schedule ADD COLUMN checkout_window_end TIME NULL AFTER checkout_window_start',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

UPDATE schedule
   SET checkin_window_start = COALESCE(checkin_window_start, starting_time),
       checkin_window_end = COALESCE(checkin_window_end, ADDTIME(starting_time, '01:00:00')),
       checkout_window_start = COALESCE(checkout_window_start, ending_time),
       checkout_window_end = COALESCE(checkout_window_end, ADDTIME(ending_time, '01:00:00'));

ALTER TABLE schedule
  MODIFY checkin_window_start TIME NOT NULL DEFAULT '09:00:00',
  MODIFY checkin_window_end TIME NOT NULL DEFAULT '10:00:00',
  MODIFY checkout_window_start TIME NOT NULL DEFAULT '17:00:00',
  MODIFY checkout_window_end TIME NOT NULL DEFAULT '18:00:00';

SET @has_photo_path = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'attendance_logs'
     AND column_name = 'photo_path'
);
SET @sql = IF(@has_photo_path = 0,
  'ALTER TABLE attendance_logs ADD COLUMN photo_path VARCHAR(255) NULL COMMENT ''Server-side check-in photo filename''',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_selfie_path = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'attendance_logs'
     AND column_name = 'selfie_path'
);
SET @sql = IF(@has_selfie_path = 0,
  'ALTER TABLE attendance_logs ADD COLUMN selfie_path VARCHAR(500) NULL COMMENT ''Server-stored path to the selfie image captured at punch''',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_manager_review_comment = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'leave_requests'
     AND column_name = 'manager_review_comment'
);
SET @sql = IF(@has_manager_review_comment = 0,
  'ALTER TABLE leave_requests ADD COLUMN manager_review_comment TEXT NULL AFTER status',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_reviewed_by = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'leave_requests'
     AND column_name = 'reviewed_by_email'
);
SET @sql = IF(@has_reviewed_by = 0,
  'ALTER TABLE leave_requests ADD COLUMN reviewed_by_email VARCHAR(190) NULL',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_reviewed_at = (
  SELECT COUNT(*) FROM information_schema.columns
   WHERE table_schema = @schema_name AND table_name = 'leave_requests'
     AND column_name = 'reviewed_at'
);
SET @sql = IF(@has_reviewed_at = 0,
  'ALTER TABLE leave_requests ADD COLUMN reviewed_at DATETIME NULL',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_reviewer_index = (
  SELECT COUNT(*) FROM information_schema.statistics
   WHERE table_schema = @schema_name AND table_name = 'leave_requests'
     AND index_name = 'idx_leave_requests_reviewer'
);
SET @sql = IF(@has_reviewer_index = 0,
  'ALTER TABLE leave_requests ADD INDEX idx_leave_requests_reviewer (reviewed_by_email)',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @has_reviewer_fk = (
  SELECT COUNT(*) FROM information_schema.table_constraints
   WHERE constraint_schema = @schema_name AND table_name = 'leave_requests'
     AND constraint_name = 'fk_leave_requests_reviewer'
     AND constraint_type = 'FOREIGN KEY'
);
SET @sql = IF(@has_reviewer_fk = 0,
  'ALTER TABLE leave_requests ADD CONSTRAINT fk_leave_requests_reviewer FOREIGN KEY (reviewed_by_email) REFERENCES users (email) ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1');
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
