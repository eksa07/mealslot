-- Pilih database MealSlot aktif. Jalankan seluruh isi file dalam satu tab SQL.
-- Kolom lama tetap utuh. Aman dijalankan ulang di MySQL dan MariaDB.
SET @meal_photo_sql = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'menus' AND COLUMN_NAME = 'image_key'),
  'SELECT 1 AS image_key_sudah_ada',
  'ALTER TABLE menus ADD COLUMN image_key VARCHAR(64) NULL DEFAULT NULL'
);
PREPARE meal_photo_stmt FROM @meal_photo_sql;
EXECUTE meal_photo_stmt;
DEALLOCATE PREPARE meal_photo_stmt;
