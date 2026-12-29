-- MealSlot 21 + 22. Jalankan setelah migrasi 007 pada database restoran.

SET @ms_stmt = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
  AND TABLE_NAME='reservations' AND COLUMN_NAME='checked_in_at'
), 'SELECT 1', 'ALTER TABLE reservations ADD COLUMN checked_in_at DATETIME NULL DEFAULT NULL');
PREPARE ms_entry FROM @ms_stmt;
EXECUTE ms_entry;
DEALLOCATE PREPARE ms_entry;

SET @ms_stmt = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
  AND TABLE_NAME='reservations' AND COLUMN_NAME='table_number'
), 'SELECT 1', 'ALTER TABLE reservations ADD COLUMN table_number VARCHAR(30) NULL DEFAULT NULL');
PREPARE ms_entry FROM @ms_stmt;
EXECUTE ms_entry;
DEALLOCATE PREPARE ms_entry;

SET @ms_stmt = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE()
  AND TABLE_NAME='reservations' AND COLUMN_NAME='no_show_at'
), 'SELECT 1', 'ALTER TABLE reservations ADD COLUMN no_show_at DATETIME NULL DEFAULT NULL');
PREPARE ms_entry FROM @ms_stmt;
EXECUTE ms_entry;
DEALLOCATE PREPARE ms_entry;
