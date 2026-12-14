import { Router } from 'express';
import mongoose from 'mongoose';
import { allow } from '../middleware/auth.js';
import { AuditLog } from '../models/AuditLog.js';
import { Company, STATUS_LABELS } from '../models/Company.js';
import { MEMBER_STATUSES, Member } from '../models/Member.js';
import { ONLINE_MS } from '../services/statsService.js';
import { audit } from '../services/audit.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { day, sendCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { PHONE_RE, body, check, clean, isId, pageOf, searchOr, text } from '../utils/validate.js';

/** Comptes des membres : liste, fiche, suspension, déconnexion forcée, corbeille, export. */
const router = Router();
const T = (x) => mongoose.trusted(x);
const PAGE = 25;
const EDIT = allow('superadmin', 'admin');

router.param('id', (_req, _res, next, id) => (isId(id) ? next() : next(new HttpError(400, 'Identifiant invalide.'))));

function buildFilter(q) {
  const filter = { deletedAt: q.trash === '1' ? T({ $ne: null }) : null };
  if (MEMBER_STATUSES.includes(q.status)) filter.status = q.status;
  if (q.online === '1') filter.lastSeenAt = T({ $gte: new Date(Date.now() - ONLINE_MS) });
  if (q.verified === '1') filter.verifiedAt = T({ $ne: null });
  if (q.verified === '0') filter.verifiedAt = null;
  const or = searchOr(q.q, ['name', 'email', 'phone', 'position', 'country']);
  if (or) filter.$or = or;
  return filter;
}

const withCompanies = async (members) => {
  const companies = await Company.find({ owner: T({ $in: members.map((m) => m._id) }), deletedAt: null }).select('owner name slug status logo').lean();
  const byOwner = Object.fromEntries(companies.map((c) => [String(c.owner), c]));
  const online = Date.now() - ONLINE_MS;
  return members.map((m) => {
    const c = byOwner[String(m._id)];
    return { ...m.toJSON(), online: Boolean(m.lastSeenAt && m.lastSeenAt.getTime() > online), company: c ? { id: String(c._id), name: c.name, slug: c.slug, status: c.status, statusLabel: STATUS_LABELS[c.status], logo: c.logo?.url || '' } : null };
  });
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = buildFilter(req.query);
    const page = pageOf(req.query.page);
    const [items, total, active, suspended, verified, trash] = await Promise.all([
      Member.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE),
      Member.countDocuments(filter),
      Member.countDocuments({ deletedAt: null, status: 'active' }),
      Member.countDocuments({ deletedAt: null, status: 'suspended' }),
      Member.countDocuments({ deletedAt: null, verifiedAt: T({ $ne: null }) }),
      Member.countDocuments({ deletedAt: T({ $ne: null }) }),
    ]);
    res.json({ items: await withCompanies(items), total, page, pages: Math.max(1, Math.ceil(total / PAGE)), counts: { active, suspended, verified, trash } });
  })
);

router.get(
  '/export.csv',
  asyncHandler(async (req, res) => {
    const members = await Member.find(buildFilter(req.query)).sort({ createdAt: -1 });
    const rows = await withCompanies(members);
    sendCsv(
      res,
      'membres-diademe',
      ['Nom', 'E-mail', 'Téléphone', 'Fonction', 'Entreprise', 'Statut de l’entreprise', 'Compte', 'Pays', 'Langue', 'Inscrit le', 'E-mail confirmé le', 'Dernière connexion', 'Connexions'],
      rows.map((m) => [m.name, m.email, m.phone, m.position, m.company?.name || '', m.company?.statusLabel || '', m.status === 'active' ? 'Actif' : 'Suspendu', m.country, m.lang, day(m.createdAt), day(m.verifiedAt), day(m.lastLoginAt), m.logins || 0])
    );
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const m = await Member.findById(req.params.id);
    if (!m) throw new HttpError(404, 'Membre introuvable.');
    const [[view], history] = await Promise.all([
      withCompanies([m]),
      AuditLog.find({ $or: T([{ actorType: 'member', actorId: String(m._id) }, { targetType: 'member', targetId: String(m._id) }]) }).sort({ at: -1 }).limit(60).lean(),
    ]);
    res.json({ ...view, history: history.map((h) => ({ at: h.at, action: h.action, label: h.label, by: h.actorEmail, country: h.country })) });
  })
);

router.patch(
  '/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const b = body(req);
    const set = {};
    if (b.name !== undefined) set.name = clean(b.name, 120);
    if (b.phone !== undefined) set.phone = clean(b.phone, 40);
    if (b.position !== undefined) set.position = clean(b.position, 120);
    if (b.notes !== undefined) set.notes = text(b.notes, 3000);
    if (b.status !== undefined) set.status = MEMBER_STATUSES.includes(b.status) ? b.status : 'x';
    check([
      ['name', set.name === undefined || set.name.length >= 2, 'Nom requis.'],
      ['phone', !set.phone || PHONE_RE.test(set.phone), 'Téléphone invalide.'],
      ['status', set.status !== 'x', 'Statut inconnu.'],
    ]);
    const update = { $set: set };
    if (set.status === 'suspended') update.$inc = { tokenVersion: 1 }; // déconnecte immédiatement
    const m = await Member.findByIdAndUpdate(req.params.id, update, { new: true, runValidators: true });
    if (!m) throw new HttpError(404, 'Membre introuvable.');
    await audit(req, { action: set.status ? `member.${set.status}` : 'member.update', targetType: 'member', targetId: m._id, label: `${m.name} (${m.email})`, details: { fields: Object.keys(set) } });
    const [view] = await withCompanies([m]);
    res.json(view);
  })
);

router.post(
  '/:id/logout-all',
  EDIT,
  asyncHandler(async (req, res) => {
    const m = await Member.findByIdAndUpdate(req.params.id, { $inc: { tokenVersion: 1 } }, { new: true });
    if (!m) throw new HttpError(404, 'Membre introuvable.');
    await audit(req, { action: 'member.logout_all', targetType: 'member', targetId: m._id, label: m.email });
    res.json({ ok: true });
  })
);

router.delete(
  '/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const m = await Member.findById(req.params.id);
    if (!m) throw new HttpError(404, 'Membre introuvable.');
    if (!m.deletedAt) {
      m.deletedAt = new Date();
      m.tokenVersion += 1;
      await m.save();
      await audit(req, { action: 'member.trash', targetType: 'member', targetId: m._id, label: m.email });
    }
    res.json({ ok: true });
  })
);

router.post(
  '/:id/restore',
  EDIT,
  asyncHandler(async (req, res) => {
    const m = await Member.findByIdAndUpdate(req.params.id, { $set: { deletedAt: null } }, { new: true });
    if (!m) throw new HttpError(404, 'Membre introuvable.');
    await audit(req, { action: 'member.restore', targetType: 'member', targetId: m._id, label: m.email });
    const [view] = await withCompanies([m]);
    res.json(view);
  })
);

export default router;
