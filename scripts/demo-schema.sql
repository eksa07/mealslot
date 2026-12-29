-- Database demo KOSONG saja. Skema dasar dan perubahan 002-008.
CREATE TABLE users (
  id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name          VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('pemilik','kurir','pelanggan') NOT NULL DEFAULT 'pelanggan',
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE menus (
  id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name         VARCHAR(150) NOT NULL,
  description  TEXT NULL,
  price        INT UNSIGNED NOT NULL,
  is_available TINYINT(1) NOT NULL DEFAULT 1,
  created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE time_slots (
  id         INT UNSIGNED NOT NULL AUTO_INCREMENT,
  slot_date  DATE NOT NULL,
  slot_time  TIME NOT NULL,
  label      VARCHAR(100) NULL,
  is_open    TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id)
) ENGINE=InnoDB;

CREATE TABLE orders (
  id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_code       VARCHAR(30) NOT NULL,
  customer_id      INT UNSIGNED NOT NULL,
  slot_id          INT UNSIGNED NOT NULL,
  order_type       ENUM('pickup','delivery') NOT NULL,
  delivery_address TEXT NULL,
  total_amount     INT UNSIGNED NOT NULL,
  status           ENUM('menunggu_pembayaran','diproses','siap_diambil','dalam_pengiriman','selesai','dibatalkan')
                   NOT NULL DEFAULT 'menunggu_pembayaran',
  created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_orders_code (order_code),
  KEY idx_orders_customer (customer_id),
  KEY idx_orders_slot (slot_id),
  CONSTRAINT fk_orders_customer FOREIGN KEY (customer_id) REFERENCES users(id),
  CONSTRAINT fk_orders_slot FOREIGN KEY (slot_id) REFERENCES time_slots(id)
) ENGINE=InnoDB;

CREATE TABLE order_items (
  id                 INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id           INT UNSIGNED NOT NULL,
  menu_id            INT UNSIGNED NULL,
  menu_name_snapshot VARCHAR(150) NOT NULL,
  unit_price         INT UNSIGNED NOT NULL,
  quantity           INT UNSIGNED NOT NULL,
  subtotal           INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  KEY idx_items_order (order_id),
  KEY idx_items_menu (menu_id),
  CONSTRAINT fk_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_items_menu FOREIGN KEY (menu_id) REFERENCES menus(id) ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE deliveries (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id    INT UNSIGNED NOT NULL,
  courier_id  INT UNSIGNED NOT NULL,
  status      ENUM('ditugaskan','diantar','selesai') NOT NULL DEFAULT 'ditugaskan',
  assigned_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_deliveries_order (order_id),
  KEY idx_deliveries_courier (courier_id),
  CONSTRAINT fk_deliveries_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_deliveries_courier FOREIGN KEY (courier_id) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE payments (
  id             INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id       INT UNSIGNED NOT NULL,
  method         VARCHAR(30) NOT NULL DEFAULT 'simulasi',
  amount         INT UNSIGNED NOT NULL,
  status         ENUM('pending','paid','failed') NOT NULL DEFAULT 'pending',
  reference_code VARCHAR(50) NULL,
  paid_at        DATETIME NULL,
  created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_payments_order (order_id),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE activity_logs (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id     INT UNSIGNED NULL,
  action      VARCHAR(50) NOT NULL,
  description TEXT NULL,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_logs_user (user_id),
  CONSTRAINT fk_logs_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

ALTER TABLE orders MODIFY order_type ENUM('pickup','dine_in','delivery') NOT NULL;


SET @meal_photo_sql = IF(
  EXISTS(SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'menus' AND COLUMN_NAME = 'image_key'),
  'SELECT 1 AS image_key_sudah_ada',
  'ALTER TABLE menus ADD COLUMN image_key VARCHAR(64) NULL DEFAULT NULL'
);
PREPARE meal_photo_stmt FROM @meal_photo_sql;
EXECUTE meal_photo_stmt;
DEALLOCATE PREPARE meal_photo_stmt;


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

INSERT IGNORE INTO restaurant_settings (id) VALUES (1);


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


CREATE TABLE IF NOT EXISTS reservations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  order_id INT UNSIGNED NOT NULL,
  guests INT UNSIGNED NOT NULL,
  starts_at DATETIME NOT NULL,
  ends_at DATETIME NOT NULL,
  hold_until DATETIME NOT NULL,
  arrival_deadline DATETIME NOT NULL,
  confirmed_at DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_reservation_order (order_id),
  KEY ix_reservation_window (ends_at, starts_at),
  CONSTRAINT fk_reservation_order FOREIGN KEY (order_id) REFERENCES orders(id)
) ENGINE=InnoDB;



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
