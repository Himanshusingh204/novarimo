import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { get, run } from './db.js';
import { fail } from './validate.js';

const derive = promisify(scrypt);
const COOKIE = 'aura_session';
const SESSION_MS = 30 * 24 * 3600 * 1000;

export const sha256 = (s) => createHash('sha256').update(s).digest('hex');
export const newToken = () => randomBytes(32).toString('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${(await derive(password, salt, 64)).toString('hex')}`;
}
export async function checkPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  return timingSafeEqual(await derive(password, salt, 64), Buffer.from(hash, 'hex'));
}

const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

export function startSession(req, res, userId) {
  const token = newToken();
  run('DELETE FROM sessions WHERE expires_at < ?', Date.now());
  run('INSERT INTO sessions VALUES (?, ?, ?)', sha256(token), userId, Date.now() + SESSION_MS);
  res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_MS });
}
export function endSession(req, res) {
  if (req.sessionHash) run('DELETE FROM sessions WHERE token_hash = ?', req.sessionHash);
  res.clearCookie(COOKIE, cookieOptions(req));
}

export function loadUser(req, _res, next) {
  const token = /(?:^|;\s*)aura_session=([a-f0-9]{64})/.exec(req.headers.cookie || '')?.[1];
  if (token) {
    req.sessionHash = sha256(token);
    req.user = get(
      `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > ? AND u.active = 1`,
      req.sessionHash,
      Date.now(),
    );
  }
  next();
}

export const requireUser = (req, _res, next) => {
  if (!req.user) fail(401, 'Please sign in to continue');
  next();
};
export const requireRole = (...roles) => (req, _res, next) => {
  if (!req.user) fail(401, 'Please sign in to continue');
  if (!roles.includes(req.user.role)) fail(403, 'You do not have permission to do that');
  next();
};
