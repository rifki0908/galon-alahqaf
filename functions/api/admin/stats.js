import { json, getAuth } from '../../_lib.js';

// GET /api/admin/stats - dashboard stats
export async function onRequestGet({ request, env }) {
  const auth = await getAuth(request, env);
  if (!auth || auth.role !== 'admin') return json({ error: 'Unauthorized' }, 403);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayUnix = Math.floor(today.getTime() / 1000);

  const stats = await env.DB.prepare(`
    SELECT
      COUNT(*) as total_orders,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
      SUM(CASE WHEN status = 'dikonfirmasi' THEN 1 ELSE 0 END) as dikonfirmasi,
      SUM(CASE WHEN status = 'diantar' THEN 1 ELSE 0 END) as diantar,
      SUM(CASE WHEN status = 'selesai' THEN 1 ELSE 0 END) as selesai,
      SUM(CASE WHEN status NOT IN ('dibatalkan') THEN total ELSE 0 END) as revenue_total,
      SUM(CASE WHEN created_at >= ? AND status NOT IN ('dibatalkan') THEN total ELSE 0 END) as revenue_today,
      SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) as orders_today
    FROM orders
  `).bind(todayUnix, todayUnix).first();

  const totalUsers = await env.DB.prepare(
    `SELECT COUNT(*) as c FROM users WHERE role = 'customer'`
  ).first();

  return json({
    stats: { ...stats, total_users: totalUsers.c }
  });
}
