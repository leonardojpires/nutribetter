-- DATETIME values are UTC. Match the Europe/Lisbon DST rule used by the API.
-- Keep these checks aligned with database/schema.sql.
ALTER TABLE appointments
  ADD CONSTRAINT chk_appointments_lunch_break CHECK (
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
  );

ALTER TABLE availability_windows
  ADD CONSTRAINT chk_availability_lunch_break CHECK (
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
  );
