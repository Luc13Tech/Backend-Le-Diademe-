import bcrypt from 'bcryptjs';
import { Router } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ROLES, ROLE_LABELS, allow } from '../middleware/auth.js';
import { turnstileEnabled } from '../middleware/cloudflare.js';
import { AdminUser } from '../models/AdminUser.js';
import { AuditLog } from '../models/AuditLog.js';
import { BusinessRequest } from '../models/BusinessRequest.js';
import { COMPANY_STATUSES, Company, DOC_KINDS, DOC_LABELS, MEMBER_TYPES, MEMBER_TYPE_LABELS, SIZES, STATUS_LABELS } from '../models/Company.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { Banner, Event, Faq, News, Page, Sector, Value } from '../models/content.js';
import { Member } from '../models/Member.js';
import { OPPORTUNITY_LABELS, OPPORTUNITY_TYPES, Opportunity, STAGES, STAGE_LABELS } from '../models/Opportunity.js';
import { Settings } from '../models/Settings.js';
import { audit } from '../services/audit.js';
import { mailEnabled } from '../services/mailer.js';
import { cloudinaryReady } from '../services/media.js';
import { getDashboard, getLive } from '../services/statsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { checkPasswordStrength } from '../utils/password.js';
import { EMAIL_RE, body, clean, escapeRe, isId, pageOf } from '../utils/validate.js';

/** Tableau de bord, présence en direct, configuration, administrateurs, journal et sauvegarde. */
const router = Router();
const T = (x) => mongoose.trusted(x);
const SUPER = allow('superadmin');

router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const days = [7, 30, 90, 365].includes(Number(req.query.days)) ? Number(req.query.days) : 30;
    res.json(await getDashboard(days));
  })
);

router.get('/live', asyncHandler(async (_req, res) => res.json(await getLive())));

// Badges du menu (éléments à traiter).
router.get(
  '/badges',
  asyncHandler(async (_req, res) => {
    const [pending, fresh, opportunities, messages, documents] = await Promise.all([
      Company.countDocuments({ deletedAt: null, status: 'pending' }),
      Company.countDocuments({ deletedAt: null, adminSeenAt: null, owner: T({ $ne: null }), status: T({ $ne: 'pending' }) }),
      Opportunity.countDocuments({ deletedAt: null, status: 'pending' }),
      ContactMessage.countDocuments({ deletedAt: null, status: 'new' }),
      Company.countDocuments({ deletedAt: null, status: 'approved', 'documents.status': 'pending' }),
    ]);
    res.json({ companies: pending + fresh, pending, fresh, opportunities, messages, documents });
  })
);

// Listes de valeurs et état de la configuration (pour l'interface).
router.get(
  '/config',
  asyncHandler(async (req, res) => {
    const sectors = await Sector.find({ deletedAt: null }).sort({ order: 1 }).select('name icon active').lean();
    res.json({
      me: req.admin,
      roles: ROLES.map((r) => ({ value: r, label: ROLE_LABELS[r] })),
      companyStatuses: COMPANY_STATUSES.map((s) => ({ value: s, label: STATUS_LABELS[s] })),
      documentKinds: DOC_KINDS.map((k) => ({ value: k, label: DOC_LABELS[k] })),
      sizes: SIZES,
      opportunityTypes: OPPORTUNITY_TYPES.map((t) => ({ value: t, label: OPPORTUNITY_LABELS[t] })),
      opportunityStages: STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] })),
      memberTypes: MEMBER_TYPES.map((k) => ({ value: k, label: MEMBER_TYPE_LABELS[k] })),
      sectors: sectors.map((s) => ({ id: String(s._id), name: s.name, icon: s.icon, active: s.active })),
      siteUrl: env.siteUrl,
      services: {
        mail: mailEnabled(),
        notify: env.mail.notify.length > 0,
        cloudinary: cloudinaryReady(),
        turnstile: turnstileEnabled(),
        cloudflareLock: Boolean(env.cloudflare.originSecret),
        viaCloudflare: Boolean(req.viaCloudflare),
        twoFactor: env.admin.twoFactor && mailEnabled(),
        country: req.countryCode || '',
      },
    });
  })
);

// ───────── Administrateurs (super-administrateur uniquement) ─────────

router.get(
  '/admins',
  SUPER,
  asyncHandler(async (_req, res) => {
    const items = await AdminUser.find().sort({ createdAt: 1 });
    res.json(items.map((a) => ({ ...a.toJSON(), roleLabel: ROLE_LABELS[a.role] })));
  })
);

router.post(
  '/admins',
  SUPER,
  asyncHandler(async (req, res) => {
    const b = body(req);
    const email = clean(b.email, 200).toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail invalide.');
    if (!ROLES.includes(b.role)) throw new HttpError(400, 'Rôle inconnu.');
    const issues = checkPasswordStrength(b.password);
    if (issues.length) throw new HttpError(400, `Mot de passe trop faible : ${issues.join(', ')}.`);
    if (await AdminUser.exists({ email })) throw new HttpError(409, 'Cet administrateur existe déjà.');
    const a = await AdminUser.create({ email, name: clean(b.name, 120), role: b.role, passwordHash: await bcrypt.hash(b.password, 12), createdBy: req.admin.email });
    await audit(req, { action: 'admin.create', targetType: 'admin', targetId: a._id, label: `${email} (${ROLE_LABELS[a.role]})` });
    res.status(201).json(a);
  })
);

const lastSuper = async (id) => (await AdminUser.countDocuments({ role: 'superadmin', active: true, _id: T({ $ne: id }) })) === 0;

router.patch(
  '/admins/:id',
  SUPER,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(400, 'Identifiant invalide.');
    const a = await AdminUser.findById(req.params.id);
    if (!a) throw new HttpError(404, 'Administrateur introuvable.');
    const b = body(req);
    if (b.name !== undefined) a.name = clean(b.name, 120);
    if (b.role !== undefined) {
      if (!ROLES.includes(b.role)) throw new HttpError(400, 'Rôle inconnu.');
      if (a.role === 'superadmin' && b.role !== 'superadmin' && (await lastSuper(a._id))) throw new HttpError(400, 'Il doit rester au moins un super-administrateur.');
      a.role = b.role;
    }
    if (typeof b.active === 'boolean') {
      if (String(a._id) === req.admin.id && !b.active) throw new HttpError(400, 'Vous ne pouvez pas désactiver votre propre compte.');
      if (!b.active && a.role === 'superadmin' && (await lastSuper(a._id))) throw new HttpError(400, 'Il doit rester au moins un super-administrateur actif.');
      a.active = b.active;
      if (!b.active) a.tokenVersion += 1;
    }
    if (b.password) {
      const issues = checkPasswordStrength(b.password);
      if (issues.length) throw new HttpError(400, `Mot de passe trop faible : ${issues.join(', ')}.`);
      a.passwordHash = await bcrypt.hash(b.password, 12);
      a.tokenVersion += 1;
      a.failedAttempts = 0;
      a.lockUntil = null;
    }
    await a.save();
    await audit(req, { action: 'admin.update', targetType: 'admin', targetId: a._id, label: a.email, details: { fields: Object.keys(b).filter((k) => k !== 'password'), password: Boolean(b.password) } });
    res.json({ ...a.toJSON(), roleLabel: ROLE_LABELS[a.role] });
  })
);

// ───────── Journal d'activité ─────────

function auditFilter(q) {
  const filter = {};
  if (['admin', 'member', 'system'].includes(q.actorType)) filter.actorType = q.actorType;
  const action = clean(q.action, 60);
  if (action) filter.action = new RegExp(`^${escapeRe(action)}`);
  const target = clean(q.targetType, 40);
  if (target) filter.targetType = target;
  const targetId = clean(q.targetId, 40);
  if (targetId) filter.targetId = targetId;
  const s = clean(q.q, 80);
  if (s) {
    const re = new RegExp(escapeRe(s), 'i');
    filter.$or = T([{ label: re }, { actorEmail: re }, { action: re }]);
  }
  return filter;
}

router.get(
  '/audit',
  asyncHandler(async (req, res) => {
    const filter = auditFilter(req.query);
    const page = pageOf(req.query.page);
    const [items, total] = await Promise.all([AuditLog.find(filter).sort({ at: -1 }).skip((page - 1) * 50).limit(50), AuditLog.countDocuments(filter)]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / 50)) });
  })
);

router.get(
  '/audit/export.csv',
  allow('superadmin', 'admin'),
  asyncHandler(async (req, res) => {
    const items = await AuditLog.find(auditFilter(req.query)).sort({ at: -1 }).limit(20000).lean();
    sendCsv(res, 'journal-diademe', ['Date', 'Auteur', 'Type', 'Action', 'Objet', 'Libellé', 'Pays', 'Adresse IP'], items.map((a) => [new Date(a.at).toISOString(), a.actorEmail, a.actorType, a.action, a.targetType, a.label, a.country, a.ip]));
  })
);

// ───────── Sauvegarde complète (JSON) ─────────

router.get(
  '/backup',
  SUPER,
  asyncHandler(async (req, res) => {
    const models = { settings: Settings, companies: Company, members: Member, opportunities: Opportunity, businessRequests: BusinessRequest, messages: ContactMessage, sectors: Sector, news: News, events: Event, banners: Banner, pages: Page, faqs: Faq, values: Value };
    const out = { exportedAt: new Date(), by: req.admin.email };
    for (const [k, M] of Object.entries(models)) out[k] = await M.find().lean();
    await audit(req, { action: 'backup.download', targetType: 'system', label: 'Sauvegarde complète' });
    res.set('Content-Type', 'application/json; charset=utf-8');
    res.set('Content-Disposition', `attachment; filename="sauvegarde-diademe-${new Date().toISOString().slice(0, 10)}.json"`);
    res.set('Cache-Control', 'no-store');
    res.send(JSON.stringify(out, null, 1));
  })
);

export default router;
