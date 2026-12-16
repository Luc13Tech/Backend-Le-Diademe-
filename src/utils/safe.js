// Utilitaires de validation et d'assainissement — sans dépendance.

const DANGEROUS = /^\s*(javascript|vbscript)\s*:|^\s*data\s*:\s*(text|application)\//i;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export const isPlainObject = (v) => Object.prototype.toString.call(v) === '[object Object]';

/** Supprime les clés dangereuses ($…, a.b, __proto__) et les caractères de contrôle. */
export function sanitizeDeep(value, depth = 0) {
  if (depth > 12) return undefined;
  if (typeof value === 'string') return value.replace(CONTROL_CHARS, '');
  if (Array.isArray(value)) return value.map((x) => sanitizeDeep(x, depth + 1));
  if (isPlainObject(value)) {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.') || FORBIDDEN_KEYS.has(k)) continue;
      out[k] = sanitizeDeep(v, depth + 1);
    }
    return out;
  }
  return value;
}

export function isSafeString(s, max = 10000) {
  return typeof s === 'string' && s.length <= max && !DANGEROUS.test(s);
}

/** Lien sortant : https uniquement (ou chemin interne). */
export function isSafeLink(url) {
  if (typeof url !== 'string' || url.length > 600) return false;
  if (url === '') return true;
  if (url.startsWith('/')) return !url.startsWith('//') && /^\/[A-Za-z0-9_\-./%?=&#]*$/.test(url);
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** Image hébergée sur le compte Cloudinary de la plateforme uniquement. */
export function isOwnCloudinaryUrl(url, cloudName) {
  if (typeof url !== 'string' || url.length > 600) return false;
  if (url === '') return true;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && u.hostname === 'res.cloudinary.com' && Boolean(cloudName) && u.pathname.startsWith(`/${cloudName}/`);
  } catch {
    return false;
  }
}

/** Vidéo hébergée sur notre compte Cloudinary (envoi direct depuis l'administration). */
export function isOwnCloudinaryVideo(url, cloudName) {
  return url === '' || (isOwnCloudinaryUrl(url, cloudName) && url.includes('/video/upload/'));
}

/** Lien de vidéo externe autorisé : YouTube ou Vimeo uniquement (lecture intégrée sur le site). */
export function isVideoLink(url) {
  if (typeof url !== 'string' || url.length > 300) return false;
  if (url === '') return true;
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    return ['www.youtube.com', 'youtube.com', 'm.youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(u.hostname);
  } catch {
    return false;
  }
}
