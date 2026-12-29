-- Pilih database MealSlot aktif dan jalankan seluruh file di phpMyAdmin.
-- Tidak mengubah kategori atau catatan yang sudah ada saat dijalankan ulang.
CREATE TABLE IF NOT EXISTS categories (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categories_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='menus' AND COLUMN_NAME='category_id'
), 'SELECT 1', 'ALTER TABLE menus ADD COLUMN category_id INT UNSIGNED NULL DEFAULT NULL');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.KEY_COLUMN_USAGE
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='menus' AND COLUMN_NAME='category_id'
    AND REFERENCED_TABLE_NAME='categories'
), 'SELECT 1', 'ALTER TABLE menus ADD CONSTRAINT fk_menus_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;

SET @ms_sql = IF(EXISTS (
  SELECT 1 FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='orders' AND COLUMN_NAME='notes'
), 'SELECT 1', 'ALTER TABLE orders ADD COLUMN notes VARCHAR(300) NULL DEFAULT NULL');
PREPARE ms_stmt FROM @ms_sql;
EXECUTE ms_stmt;
DEALLOCATE PREPARE ms_stmt;
