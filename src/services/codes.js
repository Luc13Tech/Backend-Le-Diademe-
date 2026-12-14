import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

/** Codes à 6 chiffres envoyés par e-mail (membres et double vérification des administrateurs). */
export const CODE_MINUTES = 10;
export const CODE_MAX_TRIES = 5;
export const CODE_RESEND_SECONDS = 45;

export const newCode = () => String(randomInt(0, 1000000)).padStart(6, '0');
export const hashCode = (scope, id, code) => createHmac('sha256', `${env.jwtSecret}:codes:${scope}`).update(`${id}:${code}`).digest('hex');

export function sameHash(a, b) {
  const A = Buffer.from(String(a));
  const B = Buffer.from(String(b));
  return A.length === B.length && A.length > 0 && timingSafeEqual(A, B);
}

/** Masque une adresse e-mail pour l'affichage : lu***@domaine.com */
export const maskEmail = (e) => String(e).replace(/^(.{2})[^@]*(@.*)$/, '$1***$2');
