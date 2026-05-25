import { json, getAuth } from '../_lib.js';

// GET /api/me - current user info
export async function onRequestGet({ request, env }) {
  const auth = await getAuth(request, env);
  if (!auth) return json({ error: 'Unauthorized' }, 401);
  const user = await env.DB.prepare(
    'SELECT id, email, nama, no_wa, alamat, lat, lng, role FROM users WHERE id = ?'
  ).bind(auth.sub).first();
  if (!user) return json({ error: 'User not found' }, 404);
  return json({ user });
}

// PATCH /api/me - update profile
export async function onRequestPatch({ request, env }) {
  const auth = await getAuth(request, env);
  if (!auth) return json({ error: 'Unauthorized' }, 401);
  const { nama, no_wa, alamat, lat, lng } = await request.json();
  await env.DB.prepare(`
    UPDATE users SET
      nama = COALESCE(?, nama),
      no_wa = COALESCE(?, no_wa),
      alamat = COALESCE(?, alamat),
      lat = COALESCE(?, lat),
      lng = COALESCE(?, lng)
    WHERE id = ?
  `).bind(nama || null, no_wa || null, alamat || null, lat || null, lng || null, auth.sub).run();
  return json({ ok: true });
}
