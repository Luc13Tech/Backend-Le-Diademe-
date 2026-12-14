import jwt from 'jsonwebtoken';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { AdminUser } from '../models/AdminUser.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

/** Session d'administration : cookie HttpOnly, 4 h, SameSite=Strict, jeton CSRF obligatoire pour écrire. */
export const SESSION_SECONDS = 4 * 60 * 60;
export const COOKIE_NAME = env.isProd ? '__Host-diademe_admin' : 'diademe_admin';
const KEY = () => `${env.jwtSecret}:administration`;
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export { ROLES, ROLE_LABELS } from './roles.js';

const cookieOptions = () => ({ httpOnly: true, secure: env.isProd, sameSite: 'strict', path: '/' });

const safeEqual = (a, b) => {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && A.length > 0 && timingSafeEqual(A, B);
};

export const newCsrfToken = () => randomBytes(24).toString('hex');

export function setSession(res, user, csrf) {
  const token = jwt.sign({ sub: String(user._id), tv: user.tokenVersion, csrf, aud: 'admin' }, KEY(), { algorithm: 'HS256', expiresIn: SESSION_SECONDS });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_SECONDS * 1000 });
}

export function clearSession(res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
}

/** Toute écriture d'administration doit venir de l'administration elle-même (son adresse dédiée). */
export function adminOriginGuard(req, _res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const origin = req.get('origin');
  if (!origin || origin !== env.admin.origin) return next(new HttpError(403, 'Origine non autorisée.'));
  return next();
}

/** Session valide + jeton CSRF pour les requêtes qui modifient des données. */
export const requireAdmin = asyncHandler(async (req, _res, next) => {
  const token = req.cookies?.[COOKIE_NAME];
  if (!token) throw new HttpError(401, 'Authentification requise.');
  let payload;
  try {
    payload = jwt.verify(token, KEY(), { algorithms: ['HS256'], audience: 'admin' });
  } catch {
    throw new HttpError(401, 'Session expirée. Reconnectez-vous.');
  }
  const user = await AdminUser.findById(payload.sub).select('email name role tokenVersion active lastSeenAt');
  if (!user || !user.active || user.tokenVersion !== payload.tv) throw new HttpError(401, 'Session invalide. Reconnectez-vous.');
  // Déconnexion automatique après une période d'inactivité.
  if (user.lastSeenAt && Date.now() - user.lastSeenAt.getTime() > env.admin.idleMinutes * 60000) {
    throw new HttpError(401, 'Session fermée après inactivité. Reconnectez-vous.');
  }
  if (!SAFE_METHODS.has(req.method)) {
    const sent = req.get('x-csrf-token');
    if (!sent || !safeEqual(sent, payload.csrf)) throw new HttpError(403, 'Jeton CSRF invalide.');
  }
  // Présence « en ligne » (au plus une écriture par minute).
  if (!user.lastSeenAt || Date.now() - user.lastSeenAt.getTime() > 60000) {
    AdminUser.updateOne({ _id: user._id }, { $set: { lastSeenAt: new Date() } }).catch(() => {});
  }
  req.admin = { id: String(user._id), email: user.email, name: user.name, role: user.role, csrf: payload.csrf };
  next();
});

/** Restreint une route à certains rôles. */
export const allow = (...roles) => (req, _res, next) =>
  roles.includes(req.admin?.role) ? next() : next(new HttpError(403, 'Action réservée à un niveau d’accès supérieur.'));

/**
 * L'administration n'existe que sur son adresse dédiée, et seulement depuis les pays autorisés.
 * Partout ailleurs : 404 (rien ne laisse deviner qu'elle existe).
 */
export function adminGate(req, res, next) {
  if (env.admin.originLocked) {
    let host = '';
    try {
      host = new URL(env.admin.origin).host;
    } catch {
      host = '';
    }
    if ((req.get('host') || '').toLowerCase() !== host.toLowerCase()) return res.status(404).json({ error: 'Route introuvable.' });
  }
  if (env.admin.countries.length && !env.admin.countries.includes(req.countryCode)) return res.status(404).json({ error: 'Route introuvable.' });
  res.set('Cache-Control', 'no-store');
  res.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  return next();
}
