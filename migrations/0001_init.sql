-- Schema for Galon Al-Ahqaf
-- D1 SQLite

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  nama TEXT NOT NULL,
  no_wa TEXT NOT NULL,
  alamat TEXT,
  lat REAL,
  lng REAL,
  role TEXT DEFAULT 'customer',  -- 'customer' or 'admin'
  created_at INTEGER DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  deskripsi TEXT,
  harga INTEGER NOT NULL,
  stok INTEGER DEFAULT 100,
  image_url TEXT,
  active INTEGER DEFAULT 1,
  created_at INTEGER DEFAULT (unixepoch())
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  product_id INTEGER NOT NULL,
  jumlah INTEGER NOT NULL,
  harga_satuan INTEGER NOT NULL,
  ongkir INTEGER DEFAULT 0,
  total INTEGER NOT NULL,
  alamat TEXT NOT NULL,
  lat REAL NOT NULL,
  lng REAL NOT NULL,
  jarak_km REAL NOT NULL,
  jadwal_antar TEXT NOT NULL,
  metode_bayar TEXT NOT NULL,  -- 'cod' or 'qris'
  bukti_bayar_url TEXT,
  catatan TEXT,
  status TEXT DEFAULT 'pending',  -- pending, dikonfirmasi, diantar, selesai, dibatalkan
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (product_id) REFERENCES products(id)
);

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);

-- Seed initial product
INSERT OR IGNORE INTO products (id, nama, deskripsi, harga, stok, image_url) VALUES
  (1, 'Air Isi Ulang Galon 19L', 'Air minum isi ulang berkualitas, higienis, melalui proses RO + UV', 7000, 999, '/assets/galon.svg');

-- Seed admin user (password: alahqaf2026 - bcrypt hash placeholder)
-- Password akan di-set via setup script
INSERT OR IGNORE INTO users (id, email, password_hash, nama, no_wa, role) VALUES
  ('admin-001', 'admin@alahqaf.id', 'PLACEHOLDER', 'Admin Al-Ahqaf', '6281414900995', 'admin');
