-- MealSlot v2.0: skema database (8 tabel)
-- Satu database = satu restoran. Menjalankan file ini MENGHAPUS dan membuat ulang semua tabel.

CREATE DATABASE IF NOT EXISTS mealslot_db
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE mealslot_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS deliveries;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS time_slots;
DROP TABLE IF EXISTS menus;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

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
