-- Add each replacement before dropping the old key to preserve referential integrity.

SET @cascade_ddl = IF(
  NOT EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'appointments'
      AND constraint_name = 'fk_appointments_client_cascade'),
  'ALTER TABLE appointments ADD CONSTRAINT fk_appointments_client_cascade FOREIGN KEY (client_id) REFERENCES users (id) ON DELETE CASCADE',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;

SET @cascade_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'appointments'
      AND constraint_name = 'fk_appointments_client'),
  'ALTER TABLE appointments DROP FOREIGN KEY fk_appointments_client',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;

SET @cascade_ddl = IF(
  NOT EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'appointments'
      AND constraint_name = 'fk_appointments_nutritionist_cascade'),
  'ALTER TABLE appointments ADD CONSTRAINT fk_appointments_nutritionist_cascade FOREIGN KEY (nutritionist_id) REFERENCES users (id) ON DELETE CASCADE',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;

SET @cascade_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'appointments'
      AND constraint_name = 'fk_appointments_nutritionist'),
  'ALTER TABLE appointments DROP FOREIGN KEY fk_appointments_nutritionist',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;

SET @cascade_ddl = IF(
  NOT EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'follow_ups'
      AND constraint_name = 'fk_follow_ups_appointment_cascade'),
  'ALTER TABLE follow_ups ADD CONSTRAINT fk_follow_ups_appointment_cascade FOREIGN KEY (appointment_id) REFERENCES appointments (id) ON DELETE CASCADE',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;

SET @cascade_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'follow_ups'
      AND constraint_name = 'fk_follow_ups_appointment'),
  'ALTER TABLE follow_ups DROP FOREIGN KEY fk_follow_ups_appointment',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;

SET @cascade_ddl = IF(
  NOT EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'availability_windows'
      AND constraint_name = 'fk_availability_nutritionist_cascade'),
  'ALTER TABLE availability_windows ADD CONSTRAINT fk_availability_nutritionist_cascade FOREIGN KEY (nutritionist_id) REFERENCES users (id) ON DELETE CASCADE',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;

SET @cascade_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE() AND table_name = 'availability_windows'
      AND constraint_name = 'fk_availability_nutritionist'),
  'ALTER TABLE availability_windows DROP FOREIGN KEY fk_availability_nutritionist',
  'SELECT 1'
);
PREPARE cascade_stmt FROM @cascade_ddl;
EXECUTE cascade_stmt;
DEALLOCATE PREPARE cascade_stmt;
