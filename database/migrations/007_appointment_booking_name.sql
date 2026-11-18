SET @booking_name_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'appointments' AND column_name = 'booking_name'),
  'SELECT 1',
  'ALTER TABLE appointments ADD COLUMN booking_name VARCHAR(150) NULL'
);
PREPARE booking_name_stmt FROM @booking_name_ddl;
EXECUTE booking_name_stmt;
DEALLOCATE PREPARE booking_name_stmt;
