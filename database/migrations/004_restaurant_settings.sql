-- Pilih database MealSlot. Jalankan seluruh file. Tidak mengubah data lama.
CREATE TABLE IF NOT EXISTS restaurant_settings (
  id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
  name VARCHAR(100) NULL,
  color CHAR(7) NULL,
  logo_key VARCHAR(64) NULL,
  address VARCHAR(500) NULL,
  phone VARCHAR(40) NULL,
  hours VARCHAR(200) NULL,
  pickup_enabled TINYINT(1) NOT NULL DEFAULT 1,
  dine_in_enabled TINYINT(1) NOT NULL DEFAULT 1,
  delivery_enabled TINYINT(1) NOT NULL DEFAULT 1,
  revision INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT chk_restaurant_single CHECK (id = 1),
  CONSTRAINT chk_restaurant_service CHECK (
    pickup_enabled = 1 OR dine_in_enabled = 1 OR delivery_enabled = 1
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- NULL memakai nilai awal RESTO_* sampai pemilik menyimpan perubahan.
INSERT IGNORE INTO restaurant_settings (id) VALUES (1);
