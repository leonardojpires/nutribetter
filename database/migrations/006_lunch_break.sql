-- DTSTART values are UTC. Lisbon switches between UTC+0 and UTC+1 on the
-- last Sundays of March and October. The API applies the same local-time rule.
SET @appointment_lunch_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.table_constraints
         WHERE constraint_schema = DATABASE() AND table_name = 'appointments'
           AND constraint_name = 'chk_appointments_lunch_break'),
  'SELECT 1',
  'ALTER TABLE appointments ADD CONSTRAINT chk_appointments_lunch_break CHECK (NOT (((MONTH(scheduled_at) BETWEEN 4 AND 9 OR (MONTH(scheduled_at) = 3 AND DAYOFMONTH(scheduled_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-03-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-03-01''))) + 1) OR (MONTH(scheduled_at) = 10 AND DAYOFMONTH(scheduled_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-10-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-10-01''))) + 1)) AND TIME(scheduled_at) < ''13:00:00'' AND TIME(scheduled_at) > ''10:30:00'') OR (NOT (MONTH(scheduled_at) BETWEEN 4 AND 9 OR (MONTH(scheduled_at) = 3 AND DAYOFMONTH(scheduled_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-03-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-03-01''))) + 1) OR (MONTH(scheduled_at) = 10 AND DAYOFMONTH(scheduled_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-10-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), ''-10-01''))) + 1)) AND TIME(scheduled_at) < ''14:00:00'' AND TIME(scheduled_at) > ''11:30:00''))))'
);
PREPARE appointment_lunch_stmt FROM @appointment_lunch_ddl;
EXECUTE appointment_lunch_stmt;
DEALLOCATE PREPARE appointment_lunch_stmt;

SET @availability_lunch_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.table_constraints
         WHERE constraint_schema = DATABASE() AND table_name = 'availability_windows'
           AND constraint_name = 'chk_availability_lunch_break'),
  'SELECT 1',
  'ALTER TABLE availability_windows ADD CONSTRAINT chk_availability_lunch_break CHECK (NOT (((MONTH(starts_at) BETWEEN 4 AND 9 OR (MONTH(starts_at) = 3 AND DAYOFMONTH(starts_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), ''-03-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), ''-03-01''))) + 1) OR (MONTH(starts_at) = 10 AND DAYOFMONTH(starts_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), ''-10-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), ''-10-01''))) + 1)) AND TIME(starts_at) < ''13:00:00'' AND TIME(ends_at) > ''11:30:00'') OR (NOT (MONTH(starts_at) BETWEEN 4 AND 9 OR (MONTH(starts_at) = 3 AND DAYOFMONTH(starts_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), ''-03-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), ''-03-01''))) + 1) OR (MONTH(starts_at) = 10 AND DAYOFMONTH(starts_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), ''-10-01''))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), ''-10-01''))) + 1)) AND TIME(starts_at) < ''14:00:00'' AND TIME(ends_at) > ''12:30:00''))))'
);
PREPARE availability_lunch_stmt FROM @availability_lunch_ddl;
EXECUTE availability_lunch_stmt;
DEALLOCATE PREPARE availability_lunch_stmt;
