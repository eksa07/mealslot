-- MealSlot sesi 19. Pilih database aktif yang sudah memiliki tabel restaurant_settings (004).
-- Setiap perubahan dapat dijalankan ulang tanpa mengatur ulang profil atau nilai yang disimpan.
SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='restaurant_settings' AND COLUMN_NAME='reservation_enabled'
), 'SELECT 1', 'ALTER TABLE restaurant_settings ADD COLUMN reservation_enabled TINYINT(1) NOT NULL DEFAULT 0');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='restaurant_settings' AND COLUMN_NAME='seat_capacity'
), 'SELECT 1', 'ALTER TABLE restaurant_settings ADD COLUMN seat_capacity INT UNSIGNED NULL DEFAULT NULL');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='restaurant_settings' AND COLUMN_NAME='max_guests'
), 'SELECT 1', 'ALTER TABLE restaurant_settings ADD COLUMN max_guests INT UNSIGNED NULL DEFAULT NULL');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='restaurant_settings' AND COLUMN_NAME='duration_minutes'
), 'SELECT 1', 'ALTER TABLE restaurant_settings ADD COLUMN duration_minutes INT UNSIGNED NOT NULL DEFAULT 60');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='restaurant_settings' AND COLUMN_NAME='hold_minutes'
), 'SELECT 1', 'ALTER TABLE restaurant_settings ADD COLUMN hold_minutes INT UNSIGNED NOT NULL DEFAULT 15');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='restaurant_settings' AND COLUMN_NAME='grace_minutes'
), 'SELECT 1', 'ALTER TABLE restaurant_settings ADD COLUMN grace_minutes INT UNSIGNED NOT NULL DEFAULT 15');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;
