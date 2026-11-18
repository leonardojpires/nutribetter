SET @questionnaire_ddl = IF(
  EXISTS(SELECT 1 FROM information_schema.columns
         WHERE table_schema = DATABASE() AND table_name = 'users' AND column_name = 'questionnaire_answered'),
  'SELECT 1',
  'ALTER TABLE users ADD COLUMN questionnaire_answered BOOLEAN NOT NULL DEFAULT FALSE'
);
PREPARE questionnaire_stmt FROM @questionnaire_ddl;
EXECUTE questionnaire_stmt;
DEALLOCATE PREPARE questionnaire_stmt;
