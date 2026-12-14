import rateLimit from 'express-rate-limit';

/** Limite par adresse réelle du visiteur (fournie par Cloudflare, voir cloudflare.js). */
export const limiter = (limit, minutes, message, extra = {}) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => req.clientIp || req.ip || 'inconnu',
    message: { error: message },
    ...extra,
  });

export const apiLimiter = limiter(600, 15, 'Trop de requêtes. Réessayez dans quelques minutes.');
export const loginLimiter = limiter(10, 15, 'Trop de tentatives de connexion. Réessayez dans 15 minutes.', { skipSuccessfulRequests: true });
export const codeLimiter = limiter(8, 15, 'Trop de codes demandés. Réessayez dans quelques minutes.');
export const verifyLimiter = limiter(20, 15, 'Trop d’essais. Réessayez dans quelques minutes.');
export const formLimiter = limiter(15, 15, 'Trop d’envois. Réessayez dans quelques minutes.');
export const uploadLimiter = limiter(60, 15, 'Trop de fichiers envoyés. Réessayez dans quelques minutes.');
export const trackLimiter = limiter(300, 5, 'Trop de requêtes.');
