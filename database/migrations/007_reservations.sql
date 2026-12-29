-- Setelah 006. Waktu DATETIME disimpan dalam WIB.
-- Status efektif mengikuti status pesanan dan batas bayar, tanpa cron.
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
