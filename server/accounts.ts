import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { diary } from './schema';

const derive = promisify(scrypt);
const token = () => randomBytes(32).toString('hex');
const cookieName = 'fitai_session';

export function accounts() {
  const db = new DatabaseSync(process.env.FITAI_DB || 'fitai.sqlite');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users(
      email TEXT PRIMARY KEY, id TEXT UNIQUE, salt TEXT, hash BLOB, data TEXT, version INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sessions(
      token TEXT PRIMARY KEY, email TEXT REFERENCES users(email), expires INTEGER
    );
  `);
  // Existing data is reserved until the operator supplies a new password.
  const legacyFile = process.env.FITAI_LEGACY || 'cloud_users_db.json';
  if (existsSync(legacyFile)) {
    const legacy = JSON.parse(readFileSync(legacyFile, 'utf8'));
    for (const [email, data] of Object.entries(legacy)) {
      db.prepare('INSERT OR IGNORE INTO users(email,id,data) VALUES(?,?,?)').run(
        email,
        token(),
        JSON.stringify(data),
      );
    }
  }
  const provision = JSON.parse(process.env.FITAI_INITIAL_PASSWORDS || '{}');
  const router = Router();
  const cookie = (header = '') =>
    header
      .split(/;\s*/)
      .find((x) => x.startsWith(cookieName + '='))
      ?.split('=')[1] || '';
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  router.post(
    '/auth',
    rateLimit({ windowMs: 60000, limit: 20, message: { error: 'Повторите вход через минуту.' } }),
    async (req, res, next) => {
      try {
        const { email: input, password, register, remember } = req.body || {};
        const email = typeof input === 'string' ? input.trim().toLowerCase() : '';
        if (
          email.length < 3 ||
          email.length > 200 ||
          typeof password !== 'string' ||
          password.trim().length < 8 ||
          password.length > 256
        ) {
          return res.status(400).json({ error: 'Введите логин от 3 символов и пароль от 8 символов.' });
        }
        const user = db.prepare('SELECT salt,hash FROM users WHERE email=?').get(email);
        const initial = Object.hasOwn(provision, email) ? provision[email] : null;
        const salt = String(user?.salt || token());
        const hash = (await derive(password, salt, 64)) as Buffer;
        if (user?.hash) {
          if (register || !timingSafeEqual(hash, user.hash as Uint8Array)) {
            return res.status(401).json({ error: 'Проверьте логин, пароль и режим входа.' });
          }
        } else {
          if (user || initial) {
            if (!initial || initial !== password || register) {
              return res
                .status(403)
                .json({ error: 'Для старого профиля нужен новый пароль от администратора.' });
            }
          } else if (!register || process.env.FITAI_REGISTRATION === 'closed') {
            return res.status(401).json({ error: 'Проверьте логин и пароль или создайте новый профиль.' });
          }
          const result = user
            ? db
                .prepare('UPDATE users SET salt=?,hash=? WHERE email=? AND hash IS NULL')
                .run(salt, hash, email)
            : db
                .prepare('INSERT OR IGNORE INTO users(email,id,salt,hash) VALUES(?,?,?,?)')
                .run(email, token(), salt, hash);
          if (!result.changes) return res.status(409).json({ error: 'Повторите вход.' });
        }
        const sid = token();
        const ttl = (remember ? 30 : 1) * 86400000;
        db.prepare('DELETE FROM sessions WHERE expires<=? OR token=?').run(
          Date.now(),
          cookie(req.headers.cookie),
        );
        db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(sid, email, Date.now() + ttl);
        res.cookie(cookieName, sid, {
          httpOnly: true,
          sameSite: 'strict',
          secure: req.secure || process.env.APP_URL?.startsWith('https://'),
          maxAge: remember ? ttl : undefined,
        });
        res.json({ email });
      } catch (e) {
        next(e);
      }
    },
  );
  router.post('/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token=?').run(cookie(req.headers.cookie));
    res.clearCookie(cookieName).json({ success: true });
  });
  router.use((req, res, next) => {
    const row = db
      .prepare('SELECT users.email,id FROM users JOIN sessions USING(email) WHERE token=? AND expires>?')
      .get(cookie(req.headers.cookie), Date.now());
    if (!row) return res.status(401).json({ error: 'Войдите в аккаунт.' });
    res.locals.email = row.email;
    res.locals.id = row.id;
    next();
  });
  router.get('/sync/get', (_req, res) => {
    const { email, id } = res.locals;
    const row = db.prepare('SELECT version,data FROM users WHERE email=?').get(email)!;
    res.json({ email, id, version: row.version, data: row.data ? JSON.parse(String(row.data)) : null });
  });
  router.post('/sync/save', (req, res) => {
    const { id, version, data } = req.body || {};
    const parsed = diary.safeParse(data);
    if (
      id !== res.locals.id ||
      !Number.isSafeInteger(version) ||
      !parsed.success ||
      parsed.data.profile.user_id !== res.locals.email
    ) {
      return res.status(400).json({ error: 'Проверьте данные дневника и текущий профиль.' });
    }
    const result = db
      .prepare('UPDATE users SET data=?,version=version+1 WHERE id=? AND version=?')
      .run(JSON.stringify(parsed.data), id, version);
    if (!result.changes) return res.status(409).json({ error: 'Дневник изменён на другом устройстве.' });
    res.json({ version: version + 1 });
  });
  return router;
}
