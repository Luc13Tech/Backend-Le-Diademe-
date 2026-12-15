import cookieParser from 'cookie-parser';
import { refreshAfterWrite } from '../services/siteCache.js';
import express, { Router } from 'express';
import { adminOriginGuard, requireAdmin } from '../middleware/auth.js';
import { limiter } from '../middleware/rateLimit.js';
import { sanitizeInput } from '../middleware/sanitize.js';
import adminActivity from './adminActivity.js';
import adminAuth from './adminAuth.js';
import adminCompanies from './adminCompanies.js';
import adminContent from './adminContent.js';
import adminMembers from './adminMembers.js';
import adminSystem from './adminSystem.js';

/** /api/admin — même origine que l'administration, session + CSRF, contrôle d'origine. */
const router = Router();

router.use(express.json({ limit: '1mb' }), cookieParser(), sanitizeInput, adminOriginGuard);
router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
router.use('/auth', adminAuth);
router.use(refreshAfterWrite);
router.use(limiter(1200, 15, 'Trop de requêtes d’administration. Réessayez dans quelques minutes.'), requireAdmin);
router.use('/companies', adminCompanies);
router.use('/members', adminMembers);
router.use('/', adminActivity);
router.use('/', adminContent);
router.use('/', adminSystem);

export default router;
