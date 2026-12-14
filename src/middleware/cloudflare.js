import { timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';

/**
 * Sécurité Cloudflare.
 * 1. Verrou d'origine : Cloudflare ajoute un en-tête secret à chaque requête (règle de transformation).
 *    Sans cet en-tête, la requête n'est pas passée par Cloudflare (accès direct à …onrender.com) : refusée.
 * 2. Adresse et pays réels du visiteur : en-têtes CF-Connecting-IP / CF-IPCountry, ou transmis par le site
 *    (Vercel) avec le secret PROXY_SECRET.
 * 3. Turnstile : vérification anti-robots des formulaires (inscription, codes, contact, mises en relation).
 */
const same = (a, b) => {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && A.length > 0 && timingSafeEqual(A, B);
};

export function cloudflareGuard(req, _res, next) {
  const secret = env.cloudflare.originSecret;
  const viaCloudflare = secret ? same(req.get(env.cloudflare.originHeader) || '', secret) : Boolean(req.get('cf-ray'));
  // La sonde de santé de Render appelle directement le service : toujours autorisée.
  if (secret && !viaCloudflare && req.path !== '/api/health') return next(new HttpError(403, 'Accès direct refusé.'));

  // Appels relayés par le site (Vercel) : adresse et pays transmis seulement si le secret partagé est correct.
  const viaSite = Boolean(env.proxySecret) && same(req.get('x-diademe-proxy') || '', env.proxySecret);
  const rawIp = viaSite ? req.get('x-client-ip') : viaCloudflare ? req.get('cf-connecting-ip') : '';
  const rawCc = viaSite ? req.get('x-client-country') : viaCloudflare ? req.get('cf-ipcountry') : '';
  const ip = String(rawIp || '').split(',')[0].trim();
  const cc = String(rawCc || '').trim().toUpperCase();
  req.clientIp = /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : req.ip || '';
  req.countryCode = /^[A-Z]{2}$/.test(cc) && !['XX', 'T1'].includes(cc) ? cc : '';
  req.viaCloudflare = viaCloudflare;
  req.viaSite = viaSite;
  return next();
}

export const turnstileEnabled = () => Boolean(env.cloudflare.turnstileSecret);

/** Vérifie le jeton Turnstile envoyé par le formulaire (champ « turnstileToken »). */
export async function verifyTurnstile(token, ip) {
  if (!turnstileEnabled()) return true;
  if (typeof token !== 'string' || token.length < 10 || token.length > 4096) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const form = new URLSearchParams({ secret: env.cloudflare.turnstileSecret, response: token });
    if (ip) form.set('remoteip', ip);
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form, signal: ctrl.signal });
    const data = await res.json().catch(() => ({}));
    return data.success === true;
  } catch (err) {
    console.error('[turnstile] vérification impossible :', err.message);
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export const requireTurnstile = async (req, _res, next) => {
  try {
    if (await verifyTurnstile(req.body?.turnstileToken, req.clientIp)) return next();
    return next(new HttpError(400, 'Vérification anti-robot échouée. Rechargez la page et réessayez.'));
  } catch (err) {
    return next(err);
  }
};
