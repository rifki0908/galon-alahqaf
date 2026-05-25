import { json, getAuth } from '../../_lib.js';

// PATCH /api/orders/:id - update status (admin only)
export async function onRequestPatch({ request, env, params }) {
  const auth = await getAuth(request, env);
  if (!auth || auth.role !== 'admin') return json({ error: 'Unauthorized' }, 403);
  const { status } = await request.json();
  const valid = ['pending', 'dikonfirmasi', 'diantar', 'selesai', 'dibatalkan'];
  if (!valid.includes(status)) return json({ error: 'Status invalid' }, 400);
  await env.DB.prepare(
    'UPDATE orders SET status = ?, updated_at = unixepoch() WHERE id = ?'
  ).bind(status, params.id).run();
  return json({ ok: true });
}

// GET /api/orders/:id - detail
export async function onRequestGet({ request, env, params }) {
  const auth = await getAuth(request, env);
  if (!auth) return json({ error: 'Unauthorized' }, 401);
  const order = await env.DB.prepare(`
    SELECT o.*, p.nama as product_nama, u.nama as user_nama, u.no_wa
    FROM orders o
    LEFT JOIN products p ON o.product_id = p.id
    LEFT JOIN users u ON o.user_id = u.id
    WHERE o.id = ?
  `).bind(params.id).first();
  if (!order) return json({ error: 'Order tidak ditemukan' }, 404);
  if (auth.role !== 'admin' && order.user_id !== auth.sub) {
    return json({ error: 'Forbidden' }, 403);
  }
  return json({ order });
}
