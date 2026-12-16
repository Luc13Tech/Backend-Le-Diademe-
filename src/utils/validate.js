import mongoose from 'mongoose';
import { HttpError } from './httpError.js';
import { isPlainObject, isSafeLink, isSafeString } from './safe.js';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^[+\d][\d\s().-]{5,39}$/;
export const ID_RE = /^[a-f0-9]{24}$/i;

/** Texte sur une ligne, espaces normalisés, longueur bornée. */
export const clean = (v, max = 200) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '');
/** Texte long (retours à la ligne conservés). */
export const text = (v, max = 5000) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');
export const bool = (v) => v === true || v === 'true' || v === '1' || v === 1;
export const pageOf = (v) => Math.max(1, Math.min(10000, Number.parseInt(v, 10) || 1));
export const escapeRe = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const isId = (v) => typeof v === 'string' && ID_RE.test(v) && mongoose.isValidObjectId(v);
export const body = (req) => (isPlainObject(req.body) ? req.body : {});

/** Recherche plein texte simple (insensible à la casse) sur plusieurs champs. */
export function searchOr(q, fields) {
  const s = clean(q, 80);
  if (!s) return null;
  const re = new RegExp(escapeRe(s), 'i');
  return mongoose.trusted(fields.map((f) => ({ [f]: re })));
}

/** Vérifie une liste de champs { chemin: valeur } et lève une erreur 400 détaillée. */
export function check(rules) {
  const issues = [];
  for (const [path, ok, message] of rules) if (!ok) issues.push({ path, message });
  if (issues.length) throw new HttpError(400, 'Données invalides.', issues);
}

export const validEmail = (v) => EMAIL_RE.test(v) && v.length <= 200;
export const validPhone = (v) => !v || PHONE_RE.test(v);
export const validLink = (v) => !v || isSafeLink(v);
export const safe = (v, max) => !v || isSafeString(v, max);

/** { fr, en } nettoyé. */
export const langText = (v, max = 5000, multiline = true) => {
  const o = isPlainObject(v) ? v : {};
  const f = multiline ? text : clean;
  return { fr: f(o.fr, max), en: f(o.en, max) };
};

/** Lien https normalisé (ajoute https:// si l'utilisateur l'a oublié). */
// Réponses signifiant « pas de site » : traitées comme un champ vide.
const NO_SITE = /^(-+|\.+|\/|n\/?a|na|none|nil|no|non|aucun(e)?|n[ée]ant|pas\s+(de\s+)?(site|encore)|sans(\s+site)?|rien|0)$/i;

export function link(v) {
  let s = clean(v, 600);
  if (!s || NO_SITE.test(s)) return '';
  if (!/^https?:\/\//i.test(s) && !s.startsWith('/')) s = `https://${s}`;
  s = s.replace(/^http:\/\//i, 'https://');
  return isSafeLink(s) ? s : null;
}
