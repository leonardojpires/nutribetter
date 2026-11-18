CREATE TABLE IF NOT EXISTS availability_windows (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nutritionist_id INT UNSIGNED NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_availability_nutritionist_start (nutritionist_id, starts_at),
  CONSTRAINT fk_availability_nutritionist FOREIGN KEY (nutritionist_id) REFERENCES users (id),
  CONSTRAINT chk_availability_order CHECK (starts_at < ends_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
