-- Development only. Accounts have no password.
SET SESSION time_zone = '+00:00';

INSERT INTO users (name, email, role)
VALUES
  ('Cliente Demo', 'cliente@example.test', 'CLIENT'),
  ('Nutricionista Demo', 'nutricionista@example.test', 'NUTRITIONIST')
ON DUPLICATE KEY UPDATE id = id;
