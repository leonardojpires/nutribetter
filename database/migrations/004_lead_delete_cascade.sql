SET @lead_delete_ddl = IF(
  EXISTS(
    SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE()
      AND table_name = 'lead_assessments'
      AND constraint_name = 'fk_lead_assessments_lead'
      AND delete_rule <> 'CASCADE'
  ),
  'ALTER TABLE lead_assessments DROP FOREIGN KEY fk_lead_assessments_lead',
  'SELECT 1'
);
PREPARE lead_delete_stmt FROM @lead_delete_ddl;
EXECUTE lead_delete_stmt;
DEALLOCATE PREPARE lead_delete_stmt;

SET @lead_delete_ddl = IF(
  EXISTS(
    SELECT 1 FROM information_schema.referential_constraints
    WHERE constraint_schema = DATABASE()
      AND table_name = 'lead_assessments'
      AND constraint_name = 'fk_lead_assessments_lead'
  ),
  'SELECT 1',
  'ALTER TABLE lead_assessments ADD CONSTRAINT fk_lead_assessments_lead FOREIGN KEY (lead_id) REFERENCES leads (id) ON DELETE CASCADE'
);
PREPARE lead_delete_stmt FROM @lead_delete_ddl;
EXECUTE lead_delete_stmt;
DEALLOCATE PREPARE lead_delete_stmt;
