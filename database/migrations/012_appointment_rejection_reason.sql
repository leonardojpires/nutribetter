SET @rejection_reason_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'appointments' AND column_name = 'rejection_reason'),
  'SELECT 1',
  'ALTER TABLE appointments ADD COLUMN rejection_reason TEXT NULL'
);
PREPARE rejection_reason_stmt FROM @rejection_reason_ddl;
EXECUTE rejection_reason_stmt;
DEALLOCATE PREPARE rejection_reason_stmt;
