import { hashPassword, verifyPassword, signJWT, json, uuid } from '../_lib.js';

export async function onRequestPost({ request, env }) {
  try {
    const { action, email, password, nama, no_wa } = await request.json();

    if (action === 'register') {
      if (!email || !password || !nama || !no_wa) {
        return json({ error: 'Semua field wajib diisi' }, 400);
      }
      if (password.length < 6) {
        return json({ error: 'Password minimal 6 karakter' }, 400);
      }
      const existing = await env.DB.prepare(
        'SELECT id FROM users WHERE email = ?'
      ).bind(email).first();
      if (existing) return json({ error: 'Email sudah terdaftar' }, 400);

      const id = uuid();
      const hash = await hashPassword(password);
      await env.DB.prepare(
        'INSERT INTO users (id, email, password_hash, nama, no_wa, role) VALUES (?, ?, ?, ?, ?, ?)'
      ).bind(id, email, hash, nama, no_wa, 'customer').run();

      const token = await signJWT(
        { sub: id, role: 'customer', nama, exp: Math.floor(Date.now() / 1000) + 86400 * 30 },
        env.JWT_SECRET
      );
      return json({ token, user: { id, email, nama, no_wa, role: 'customer' } });
    }

    if (action === 'login') {
      if (!email || !password) return json({ error: 'Email & password wajib' }, 400);
      const user = await env.DB.prepare(
        'SELECT * FROM users WHERE email = ?'
      ).bind(email).first();
      if (!user) return json({ error: 'Email atau password salah' }, 401);
      const ok = await verifyPassword(password, user.password_hash);
      if (!ok) return json({ error: 'Email atau password salah' }, 401);

      const token = await signJWT(
        { sub: user.id, role: user.role, nama: user.nama, exp: Math.floor(Date.now() / 1000) + 86400 * 30 },
        env.JWT_SECRET
      );
      return json({
        token,
        user: { id: user.id, email: user.email, nama: user.nama, no_wa: user.no_wa, alamat: user.alamat, role: user.role }
      });
    }

    return json({ error: 'Action tidak dikenal' }, 400);
  } catch (e) {
    return json({ error: e.message }, 500);
  }
}
