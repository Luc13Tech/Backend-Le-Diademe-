import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { ROLE_LABELS, SESSION_SECONDS, clearSession, newCsrfToken, requireAdmin, setSession } from '../middleware/auth.js';
import { codeLimiter, loginLimiter, verifyLimiter } from '../middleware/rateLimit.js';
import { AdminUser } from '../models/AdminUser.js';
import { audit } from '../services/audit.js';
import { CODE_MAX_TRIES, CODE_MINUTES, hashCode, maskEmail, newCode, sameHash } from '../services/codes.js';
import { mailEnabled, sendAdminCode, sendLoginAlert } from '../services/mailer.js';
import { browserOf } from '../services/statsService.js';
import { countryName } from '../utils/countries.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { checkPasswordStrength } from '../utils/password.js';
import { EMAIL_RE, body, clean } from '../utils/validate.js';

/**
 * Connexion à l'administration : mot de passe (bcrypt, blocage après 5 échecs),
 * puis code à 6 chiffres envoyé par e-mail (double vérification) dès que Brevo est configuré.
 */
const router = Router();
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;
const BCRYPT_COST = 12;

router.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});

let dummyHash;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash('diademe-dummy-password', BCRYPT_COST));
const twoFactorOn = () => env.admin.twoFactor && mailEnabled();
const adminView = (u) => ({ id: String(u._id), email: u.email, name: u.name, role: u.role, roleLabel: ROLE_LABELS[u.role] });

async function openSession(req, res, user) {
  user.failedAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();
  user.lastSeenAt = new Date();
  await user.save();
  const csrf = newCsrfToken();
  setSession(res, user, csrf);
  req.admin = { id: String(user._id), email: user.email };
  await audit(req, { action: 'admin.login', targetType: 'admin', targetId: user._id, label: user.email });
  if (mailEnabled()) {
    sendLoginAlert({
      to: user.email,
      when: new Date().toLocaleString('fr-FR', { timeZone: 'Africa/Dakar', dateStyle: 'full', timeStyle: 'short' }),
      country: countryName(req.countryCode),
      ip: req.clientIp,
      agent: browserOf(req.get('user-agent') || ''),
    }).catch((e) => console.error('[mail] alerte de connexion :', e.message));
  }
  return res.json({ admin: adminView(user), csrfToken: csrf, expiresInSeconds: SESSION_SECONDS });
}

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const email = clean(body(req).email, 200).toLowerCase();
    const password = typeof body(req).password === 'string' ? body(req).password.slice(0, 200) : '';
    if (!EMAIL_RE.test(email) || !password) throw new HttpError(400, 'E-mail et mot de passe requis.');
    const user = await AdminUser.findOne({ email }).select('+passwordHash');
    const now = Date.now();
    if (user?.lockUntil && user.lockUntil.getTime() > now) {
      const retry = Math.ceil((user.lockUntil.getTime() - now) / 1000);
      res.set('Retry-After', String(retry));
      throw new HttpError(429, 'Trop de tentatives. Réessayez dans quelques minutes.');
    }
    const ok = await bcrypt.compare(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !ok || !user.active) {
      if (user) {
        user.failedAttempts += 1;
        if (user.failedAttempts >= MAX_FAILED) {
          user.lockUntil = new Date(now + LOCK_MS);
          user.failedAttempts = 0;
          await audit(req, { action: 'admin.locked', targetType: 'admin', targetId: user._id, label: user.email, actor: { type: 'system' } });
        }
        await user.save();
      }
      throw new HttpError(401, 'Identifiants invalides.');
    }
    if (!twoFactorOn()) return openSession(req, res, user);

    // Étape 2 : code par e-mail, rattaché à un « défi » aléatoire (le navigateur ne connaît que le défi).
    const code = newCode();
    const challenge = randomBytes(24).toString('hex');
    await AdminUser.updateOne(
      { _id: user._id },
      { $set: { 'loginCode.hash': hashCode('admin', `${user._id}:${challenge}`, code), 'loginCode.expiresAt': new Date(now + CODE_MINUTES * 60000), 'loginCode.tries': 0, 'loginCode.challenge': challenge } }
    );
    try {
      await sendAdminCode({ to: user.email, code });
    } catch (err) {
      console.error('[mail] code administrateur :', err.message);
      throw new HttpError(502, 'Le code n’a pas pu être envoyé. Réessayez dans un instant.');
    }
    return res.json({ twoFactor: true, challenge, sentTo: maskEmail(user.email) });
  })
);

router.post(
  '/verify',
  verifyLimiter,
  asyncHandler(async (req, res) => {
    const challenge = clean(body(req).challenge, 64);
    const code = clean(body(req).code, 12).replace(/\D/g, '');
    const bad = () => new HttpError(400, 'Code incorrect ou expiré.');
    if (!/^[a-f0-9]{48}$/.test(challenge) || code.length !== 6) throw bad();
    const user = await AdminUser.findOne({ 'loginCode.challenge': challenge }).select('+loginCode.hash +loginCode.expiresAt +loginCode.tries +loginCode.challenge');
    const lc = user?.loginCode;
    if (!user || !user.active || !lc?.hash || !lc.expiresAt || lc.expiresAt.getTime() < Date.now() || (lc.tries || 0) >= CODE_MAX_TRIES) throw bad();
    if (!sameHash(hashCode('admin', `${user._id}:${challenge}`, code), lc.hash)) {
      await AdminUser.updateOne({ _id: user._id }, { $inc: { 'loginCode.tries': 1 } });
      throw bad();
    }
    user.loginCode = { hash: '', expiresAt: null, tries: 0, challenge: '' };
    return openSession(req, res, user);
  })
);

// Restaure la session après un rechargement (le jeton CSRF vit en mémoire côté navigateur).
router.get(
  '/me',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const u = await AdminUser.findById(req.admin.id);
    res.json({ admin: adminView(u), csrfToken: req.admin.csrf });
  })
);

router.post('/logout', (_req, res) => {
  clearSession(res);
  res.json({ ok: true });
});

router.put(
  '/password',
  requireAdmin,
  codeLimiter,
  asyncHandler(async (req, res) => {
    const current = typeof body(req).currentPassword === 'string' ? body(req).currentPassword : '';
    const next = typeof body(req).newPassword === 'string' ? body(req).newPassword : '';
    const issues = checkPasswordStrength(next);
    if (issues.length) throw new HttpError(400, `Nouveau mot de passe trop faible : ${issues.join(', ')}.`);
    const user = await AdminUser.findById(req.admin.id).select('+passwordHash');
    if (!user || !(await bcrypt.compare(current, user.passwordHash))) throw new HttpError(400, 'Mot de passe actuel incorrect.');
    user.passwordHash = await bcrypt.hash(next, BCRYPT_COST);
    user.tokenVersion += 1; // ferme toutes les autres sessions
    await user.save();
    const csrf = newCsrfToken();
    setSession(res, user, csrf);
    await audit(req, { action: 'admin.password', targetType: 'admin', targetId: user._id, label: user.email });
    res.json({ ok: true, csrfToken: csrf });
  })
);

router.patch(
  '/profile',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const name = clean(body(req).name, 120);
    const u = await AdminUser.findByIdAndUpdate(req.admin.id, { $set: { name } }, { new: true });
    res.json({ admin: adminView(u) });
  })
);

export default router;
