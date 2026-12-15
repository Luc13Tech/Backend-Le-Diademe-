import cookieParser from 'cookie-parser';
import { refreshAfterWrite } from '../services/siteCache.js';
import cors from 'cors';
import express, { Router } from 'express';
import { env } from '../config/env.js';
import { sanitizeInput } from '../middleware/sanitize.js';
import { HttpError } from '../utils/httpError.js';
import memberRoutes from './member.js';
import publicRoutes from './public.js';

/**
 * Tout ce que le site public (Vercel) appelle : lecture du contenu, comptage des visites,
 * formulaire de contact et espace membre. Seules les adresses FRONTEND_ORIGIN sont acceptées.
 */
const router = Router();
const allowed = new Set([...env.origins, env.publicOrigin]);

router.use(
  cors({
    origin: env.origins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true, // cookie de l'espace membre
    maxAge: 600,
  })
);
router.use((req, res, next) => {
  if (!/\.(xml|txt)$/.test(req.path)) res.set('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return next();
  // Les écritures doivent venir du site. Les lectures publiques restent ouvertes (aperçus, référencement).
  if (req.method !== 'GET') {
    const origin = req.get('origin');
    if (!origin || !allowed.has(origin)) return next(new HttpError(403, 'Origine non autorisée.'));
  }
  return next();
});
router.use(express.json({ limit: '100kb' }), cookieParser(), sanitizeInput);
router.use('/public', publicRoutes);
router.use('/member', refreshAfterWrite, memberRoutes);

export default router;
