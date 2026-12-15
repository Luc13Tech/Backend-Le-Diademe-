import { env } from '../config/env.js';

/**
 * Le site (Vercel) garde le contenu en cache pour être rapide. Après chaque modification
 * (administration, espace membre), on lui demande de se rafraîchir tout de suite :
 * les changements apparaissent dès le rechargement de la page.
 */
let timer = null;

export function refreshSite() {
  if (!env.siteUrl || !env.proxySecret) return;
  clearTimeout(timer);
  // Regroupe les enregistrements successifs (ex. plusieurs images) en un seul rafraîchissement.
  timer = setTimeout(async () => {
    try {
      const res = await fetch(`${env.siteUrl}/revalidate`, {
        method: 'POST',
        headers: { 'x-diademe-proxy': env.proxySecret },
        signal: AbortSignal.timeout(10000),
      });
      if (!res.ok) console.warn('[site] rafraîchissement du cache refusé :', res.status);
    } catch (e) {
      console.warn('[site] rafraîchissement du cache impossible :', e.message);
    }
  }, 1500);
}

/** Middleware : rafraîchit le site après toute modification réussie (POST, PUT, PATCH, DELETE). */
export function refreshAfterWrite(req, res, next) {
  if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
    res.on('finish', () => {
      if (res.statusCode < 400) refreshSite();
    });
  }
  next();
}
