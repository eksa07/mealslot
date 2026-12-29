-- Jalankan di phpMyAdmin (database mealslot_db, tab SQL). Aman diulang.
ALTER TABLE orders MODIFY order_type ENUM('pickup','dine_in','delivery') NOT NULL;
