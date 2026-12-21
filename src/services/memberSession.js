import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { Member } from '../models/Member.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';

/**
 * Session de l'espace membre (distincte de l'administration) : cookie HttpOnly posé par l'API,
 * 30 jours, SameSite=Lax (le site et l'API partagent le même domaine principal).
 * Le jeton est signé avec une clé dérivée : il ne peut jamais ouvrir l'administration.
 */
export const MEMBER_DAYS = 30;
export const MEMBER_COOKIE = env.isProd ? '__Host-diademe_member' : 'diademe_member';
const KEY = () => `${env.jwtSecret}:espace-membre`;
const cookieOptions = () => ({ httpOnly: true, secure: env.isProd, sameSite: 'lax', path: '/' });

export function setMemberCookie(res, member) {
  const token = jwt.sign({ sub: String(member._id), tv: member.tokenVersion || 0, aud: 'member' }, KEY(), { algorithm: 'HS256', expiresIn: `${MEMBER_DAYS}d` });
  res.cookie(MEMBER_COOKIE, token, { ...cookieOptions(), maxAge: MEMBER_DAYS * 86400 * 1000 });
}

export function clearMemberCookie(res) {
  res.clearCookie(MEMBER_COOKIE, cookieOptions());
}

/** Membre connecté (ou null) d'après le cookie. Met à jour sa présence « en ligne ». */
export async function readMember(req) {
  const token = req.cookies?.[MEMBER_COOKIE];
  if (!token) return null;
  try {
    const p = jwt.verify(token, KEY(), { algorithms: ['HS256'], audience: 'member' });
    const m = await Member.findById(p.sub);
    if (!m || m.deletedAt || m.status !== 'active' || (m.tokenVersion || 0) !== p.tv) return null;
    if (!m.lastSeenAt || Date.now() - m.lastSeenAt.getTime() > 60000) {
      Member.updateOne({ _id: m._id }, { $set: { lastSeenAt: new Date() } }).catch(() => {});
    }
    return m;
  } catch {
    return null;
  }
}

/**
 * Jeton d'envoi de fichiers : le site l'obtient par l'API (cookie de session) juste avant CHAQUE envoi,
 * puis envoie logo et images DIRECTEMENT au serveur, sans passer par Vercel (fichiers jusqu'à 10 Mo).
 * Il est lié au membre ET à son entreprise (« cid ») et ne vaut que 2 minutes : une image ne peut
 * jamais atterrir sur la fiche d'une autre entreprise, même si l'on change de compte dans le navigateur.
 */
export const UPLOAD_SECONDS = 120;
export function uploadToken(member, companyId) {
  return jwt.sign({ sub: String(member._id), cid: String(companyId), tv: member.tokenVersion || 0, aud: 'upload' }, `${KEY()}:envoi`, { algorithm: 'HS256', expiresIn: UPLOAD_SECONDS });
}

/** Membre connecté par cookie, ou par jeton d'envoi (« Authorization: Bearer … ») pour les envois de fichiers. */
export const requireMemberOrUpload = asyncHandler(async (req, _res, next) => {
  const auth = req.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
    try {
      const p = jwt.verify(auth.slice(7).trim(), `${KEY()}:envoi`, { algorithms: ['HS256'], audience: 'upload' });
      const m = await Member.findById(p.sub);
      if (m && !m.deletedAt && m.status === 'active' && (m.tokenVersion || 0) === p.tv && p.cid) {
        req.member = m;
        req.uploadCompanyId = String(p.cid);
        return next();
      }
    } catch {
      /* jeton invalide : refusé ci-dessous */
    }
    throw new HttpError(401, 'Autorisation d’envoi expirée. Rechargez la page.');
  }
  const m = await readMember(req);
  if (!m) throw new HttpError(401, 'Connexion requise.');
  req.member = m;
  return next();
});

export const requireMember = asyncHandler(async (req, _res, next) => {
  const m = await readMember(req);
  if (!m) throw new HttpError(401, 'Connexion requise.');
  req.member = m;
  next();
});
