import { json, getAuth } from '../_lib.js';

export async function onRequestGet({ env }) {
  const result = await env.DB.prepare(
    'SELECT id, nama, deskripsi, harga, stok, image_url FROM products WHERE active = 1 ORDER BY id'
  ).all();
  return json({ products: result.results });
}

// Admin: create product
export async function onRequestPost({ request, env }) {
  const auth = await getAuth(request, env);
  if (!auth || auth.role !== 'admin') return json({ error: 'Unauthorized' }, 403);
  const { nama, deskripsi, harga, stok, image_url } = await request.json();
  if (!nama || !harga) return json({ error: 'Nama & harga wajib' }, 400);
  const result = await env.DB.prepare(
    'INSERT INTO products (nama, deskripsi, harga, stok, image_url) VALUES (?, ?, ?, ?, ?) RETURNING *'
  ).bind(nama, deskripsi || '', harga, stok || 100, image_url || '').first();
  return json({ product: result });
}
