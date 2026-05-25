import { json, getAuth, uuid, haversineKm, calcOngkir } from '../_lib.js';

const DEPOT_LAT = -6.2000000;
const DEPOT_LNG = 106.8166667;

export async function onRequestGet({ request, env }) {
  const auth = await getAuth(request, env);
  if (!auth) return json({ error: 'Unauthorized' }, 401);

  // Admin: lihat semua. Customer: hanya order sendiri
  let query;
  if (auth.role === 'admin') {
    query = env.DB.prepare(`
      SELECT o.*, p.nama as product_nama, u.nama as user_nama, u.no_wa, u.email
      FROM orders o
      LEFT JOIN products p ON o.product_id = p.id
      LEFT JOIN users u ON o.user_id = u.id
      ORDER BY o.created_at DESC
    `);
  } else {
    query = env.DB.prepare(`
      SELECT o.*, p.nama as product_nama
      FROM orders o
      LEFT JOIN products p ON o.product_id = p.id
      WHERE o.user_id = ?
      ORDER BY o.created_at DESC
    `).bind(auth.sub);
  }
  const result = await query.all();
  return json({ orders: result.results });
}

export async function onRequestPost({ request, env }) {
  try {
    const auth = await getAuth(request, env);
    if (!auth) return json({ error: 'Login dulu ya' }, 401);

    const body = await request.json();
    const { product_id, jumlah, alamat, lat, lng, jadwal_antar, metode_bayar, bukti_bayar_url, catatan } = body;

    if (!product_id || !jumlah || !alamat || lat == null || lng == null || !jadwal_antar || !metode_bayar) {
      return json({ error: 'Field wajib tidak lengkap' }, 400);
    }

    const jarak = haversineKm(DEPOT_LAT, DEPOT_LNG, lat, lng);
    const radius = parseFloat(env.DELIVERY_RADIUS_KM || '20');
    if (jarak > radius) {
      return json({ error: `Maaf, lokasi di luar jangkauan (${jarak.toFixed(1)} km, max ${radius} km)` }, 400);
    }

    const product = await env.DB.prepare(
      'SELECT * FROM products WHERE id = ? AND active = 1'
    ).bind(product_id).first();
    if (!product) return json({ error: 'Produk tidak ditemukan' }, 404);
    if (product.stok < jumlah) return json({ error: 'Stok tidak cukup' }, 400);

    const ongkir = calcOngkir(jarak, env);
    const subtotal = product.harga * jumlah;
    const total = subtotal + ongkir;

    const id = uuid();
    await env.DB.prepare(`
      INSERT INTO orders (id, user_id, product_id, jumlah, harga_satuan, ongkir, total,
        alamat, lat, lng, jarak_km, jadwal_antar, metode_bayar, bukti_bayar_url, catatan, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(id, auth.sub, product_id, jumlah, product.harga, ongkir, total,
        alamat, lat, lng, jarak, jadwal_antar, metode_bayar,
        bukti_bayar_url || null, catatan || null, 'pending').run();

    // Decrement stok
    await env.DB.prepare(
      'UPDATE products SET stok = stok - ? WHERE id = ?'
    ).bind(jumlah, product_id).run();

    return json({
      ok: true,
      order_id: id,
      ongkir, subtotal, total,
      jarak_km: jarak.toFixed(2)
    });
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}
