SET @client_preview_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.columns
    WHERE table_schema = DATABASE() AND table_name = 'lead_assessments' AND column_name = 'user_id'),
  'SELECT 1',
  'ALTER TABLE lead_assessments ADD COLUMN user_id INT UNSIGNED NULL, ADD COLUMN report_preview TEXT NULL,
    ADD KEY ix_lead_assessments_user (user_id),
    ADD CONSTRAINT fk_lead_assessments_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE'
);
PREPARE client_preview_stmt FROM @client_preview_ddl;
EXECUTE client_preview_stmt;
DEALLOCATE PREPARE client_preview_stmt;
