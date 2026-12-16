import compression from 'compression';
import express from 'express';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { adminGate } from './middleware/auth.js';
import { cloudflareGuard } from './middleware/cloudflare.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import { apiLimiter } from './middleware/rateLimit.js';
import adminRoutes from './routes/admin.js';
import siteRoutes from './routes/site.js';

const ADMIN_DIR = fileURLToPath(new URL('../admin/', import.meta.url));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Render place un proxy devant le service (Cloudflare fournit l'adresse réelle, voir cloudflare.js).
  app.set('trust proxy', 1);

  // L'administration est servie par ce serveur : politique de sécurité stricte (aucun script externe ni en ligne).
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'"],
          imgSrc: ["'self'", 'data:', 'blob:', 'https://res.cloudinary.com'],
          // Envoi direct des vidéos vers Cloudinary (signé par le serveur) et lecture de l'aperçu.
          connectSrc: ["'self'", 'https://api.cloudinary.com'],
          mediaSrc: ["'self'", 'blob:', 'https://res.cloudinary.com'],
          fontSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'none'"],
          formAction: ["'self'"],
          frameAncestors: ["'none'"],
          ...(env.isProd ? { upgradeInsecureRequests: [] } : {}),
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
      referrerPolicy: { policy: 'no-referrer' },
      strictTransportSecurity: { maxAge: 63072000, includeSubDomains: true, preload: true },
      crossOriginOpenerPolicy: { policy: 'same-origin' },
    })
  );
  app.use((_req, res, next) => {
    res.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()');
    next();
  });
  app.use(cloudflareGuard);
  // Ni l'API ni l'administration ne doivent apparaître dans les moteurs de recherche (le site public, lui, est référencé).
  app.use((req, res, next) => {
    if (!/^\/api\/public\/(sitemap\.xml|robots\.txt)$/.test(req.path)) res.set('X-Robots-Tag', 'noindex, nofollow');
    next();
  });
  app.get('/robots.txt', (_req, res) => res.type('text/plain').send('User-agent: *\nDisallow: /\n'));

  app.get('/api/health', (_req, res) => {
    res.set('Cache-Control', 'no-store');
    res.json({ status: 'ok', db: mongoose.connection.readyState === 1 ? 'up' : 'down', uptime: Math.round(process.uptime()) });
  });

  app.use(compression());
  app.use('/api', apiLimiter);
  app.use('/api', siteRoutes);
  app.use('/api', notFound);

  // Administration : lien secret https://<ADMIN_ORIGIN>/<ADMIN_PATH>/ — interface et API sous ce seul chemin.
  const base = `/${env.admin.path}`;
  app.use(base, adminGate);
  app.get(base, (req, res, next) => (req.originalUrl === base ? res.redirect(301, `${base}/`) : next()));
  app.use(`${base}/api`, apiLimiter, adminRoutes);
  app.use(`${base}/api`, notFound);
  app.use(base, express.static(ADMIN_DIR, { index: 'index.html', dotfiles: 'deny', redirect: false, setHeaders: (res) => res.set('Cache-Control', 'no-cache') }));

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
