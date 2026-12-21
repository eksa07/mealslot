-- MealSlot v2.0: data awal (akun contoh + menu + slot contoh)
-- Jalankan SETELAH mealslot.sql
USE mealslot_db;

-- Akun contoh (password ada di komentar; ganti untuk instalasi restoran sungguhan)
INSERT INTO users (name, email, password_hash, role) VALUES
('Pemilik Restoran', 'pemilik@mealslot.test',   '$2b$10$GzlKcLSC2TL5pmj7Iw0IbuyPTQSMXHI9R5Udb4OnelvbtWvdxrIHC', 'pemilik'),    -- pemilik123
('Kurir Contoh',     'kurir@mealslot.test',     '$2b$10$fcTI2EtG.eS5oxHwolOVs.ivx6XG.rahYHgb6qAmjxMccCtQQLUNW', 'kurir'),      -- kurir123
('Pelanggan Contoh', 'pelanggan@mealslot.test', '$2b$10$LIc/5LJUN.LB7T4rHEw/Gugqx6Mm8RBHuHvT/jcjpnNOCysZ7kpA.', 'pelanggan');  -- pelanggan123

INSERT INTO menus (name, description, price, is_available) VALUES
('Nasi Ayam Geprek',  'Ayam goreng crispy dengan sambal geprek dan nasi hangat', 18000, 1),
('Nasi Ayam Bakar',   'Ayam bakar bumbu kecap dengan lalapan dan sambal',        20000, 1),
('Mie Goreng Spesial','Mie goreng dengan telur, sayur, dan ayam suwir',          16000, 1),
('Es Teh Manis',      'Teh manis dingin',                                         5000, 1),
('Es Jeruk',          'Jeruk peras segar dengan es',                              7000, 1);

INSERT INTO time_slots (slot_date, slot_time, label, is_open) VALUES
('2026-12-26', '11:00:00', 'Makan siang awal', 1),
('2026-12-26', '12:00:00', 'Makan siang',      1),
('2026-12-26', '18:00:00', 'Makan malam',      1);
