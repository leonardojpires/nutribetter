-- DATETIME values are stored in UTC. These bounds cover Lisbon UTC+0/+1;
-- the API applies the exact Europe/Lisbon 09:00-18:00 rule.
SET @availability_hours_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.table_constraints
         WHERE constraint_schema = DATABASE() AND table_name = 'availability_windows'
           AND constraint_name = 'chk_availability_utc_business_bounds'),
  'SELECT 1',
  'ALTER TABLE availability_windows ADD CONSTRAINT chk_availability_utc_business_bounds CHECK (TIME(starts_at) >= ''08:00:00'' AND TIME(ends_at) <= ''18:00:00'')'
);
PREPARE availability_hours_stmt FROM @availability_hours_ddl;
EXECUTE availability_hours_stmt;
DEALLOCATE PREPARE availability_hours_stmt;

SET @appointment_hours_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.table_constraints
         WHERE constraint_schema = DATABASE() AND table_name = 'appointments'
           AND constraint_name = 'chk_appointments_utc_business_bounds'),
  'SELECT 1',
  'ALTER TABLE appointments ADD CONSTRAINT chk_appointments_utc_business_bounds CHECK (TIME(scheduled_at) >= ''08:00:00'' AND TIME(scheduled_at) <= ''17:00:00'')'
);
PREPARE appointment_hours_stmt FROM @appointment_hours_ddl;
EXECUTE appointment_hours_stmt;
DEALLOCATE PREPARE appointment_hours_stmt;
