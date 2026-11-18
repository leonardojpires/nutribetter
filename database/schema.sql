CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NULL,
  role ENUM('CLIENT', 'NUTRITIONIST', 'ADMIN') NOT NULL,
  questionnaire_answered BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS appointments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  client_id INT UNSIGNED NOT NULL,
  nutritionist_id INT UNSIGNED NOT NULL,
  scheduled_at DATETIME NOT NULL COMMENT 'UTC; duration is fixed by MVP policy',
  booking_name VARCHAR(150) NULL,
  status ENUM('PENDING', 'CONFIRMED', 'CANCELLED', 'REJECTED', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
  notes TEXT NULL,
  rejection_reason TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_appointments_client_scheduled (client_id, scheduled_at),
  KEY ix_appointments_nutritionist_scheduled (nutritionist_id, scheduled_at),
  CONSTRAINT fk_appointments_client_cascade FOREIGN KEY (client_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT fk_appointments_nutritionist_cascade FOREIGN KEY (nutritionist_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_appointments_utc_business_bounds CHECK (
    TIME(scheduled_at) >= '08:00:00' AND TIME(scheduled_at) <= '17:00:00'
  ),
  CONSTRAINT chk_appointments_lunch_break CHECK (
    NOT (
      (
        (MONTH(scheduled_at) BETWEEN 4 AND 9 OR
          (MONTH(scheduled_at) = 3 AND DAYOFMONTH(scheduled_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), '-03-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), '-03-01'))) + 1) OR
          (MONTH(scheduled_at) = 10 AND DAYOFMONTH(scheduled_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), '-10-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), '-10-01'))) + 1))
        AND TIME(scheduled_at) < '13:00:00' AND TIME(scheduled_at) > '10:30:00'
      ) OR (
        NOT (MONTH(scheduled_at) BETWEEN 4 AND 9 OR
          (MONTH(scheduled_at) = 3 AND DAYOFMONTH(scheduled_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), '-03-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), '-03-01'))) + 1) OR
          (MONTH(scheduled_at) = 10 AND DAYOFMONTH(scheduled_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(scheduled_at), '-10-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(scheduled_at), '-10-01'))) + 1))
        AND TIME(scheduled_at) < '14:00:00' AND TIME(scheduled_at) > '11:30:00'
      )
    )
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS follow_ups (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  appointment_id INT UNSIGNED NOT NULL,
  notes TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_follow_ups_appointment (appointment_id),
  CONSTRAINT fk_follow_ups_appointment_cascade FOREIGN KEY (appointment_id) REFERENCES appointments (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS leads (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  status ENUM('NEW', 'CONTACTED', 'CONVERTED') NOT NULL DEFAULT 'NEW',
  marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_leads_email (email),
  KEY ix_leads_status_created (status, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS lead_assessments (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lead_id INT UNSIGNED NOT NULL,
  answers JSON NOT NULL,
  ai_report TEXT NULL,
  user_id INT UNSIGNED NULL,
  report_preview TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_lead_assessments_lead_created (lead_id, created_at),
  KEY ix_lead_assessments_user (user_id),
  CONSTRAINT fk_lead_assessments_lead FOREIGN KEY (lead_id) REFERENCES leads (id) ON DELETE CASCADE,
  CONSTRAINT fk_lead_assessments_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS availability_windows (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  nutritionist_id INT UNSIGNED NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY ix_availability_nutritionist_start (nutritionist_id, starts_at),
  CONSTRAINT fk_availability_nutritionist_cascade FOREIGN KEY (nutritionist_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT chk_availability_order CHECK (starts_at < ends_at),
  CONSTRAINT chk_availability_utc_business_bounds CHECK (
    TIME(starts_at) >= '08:00:00' AND TIME(ends_at) <= '18:00:00'
  ),
  CONSTRAINT chk_availability_lunch_break CHECK (
    NOT (
      (
        (MONTH(starts_at) BETWEEN 4 AND 9 OR
          (MONTH(starts_at) = 3 AND DAYOFMONTH(starts_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), '-03-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), '-03-01'))) + 1) OR
          (MONTH(starts_at) = 10 AND DAYOFMONTH(starts_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), '-10-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), '-10-01'))) + 1))
        AND TIME(starts_at) < '13:00:00' AND TIME(ends_at) > '11:30:00'
      ) OR (
        NOT (MONTH(starts_at) BETWEEN 4 AND 9 OR
          (MONTH(starts_at) = 3 AND DAYOFMONTH(starts_at) >= DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), '-03-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), '-03-01'))) + 1) OR
          (MONTH(starts_at) = 10 AND DAYOFMONTH(starts_at) < DAYOFMONTH(LAST_DAY(CONCAT(YEAR(starts_at), '-10-01'))) - DAYOFWEEK(LAST_DAY(CONCAT(YEAR(starts_at), '-10-01'))) + 1))
        AND TIME(starts_at) < '14:00:00' AND TIME(ends_at) > '12:30:00'
      )
    )
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
