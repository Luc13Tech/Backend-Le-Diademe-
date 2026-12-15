import { Router } from 'express';
import { queueEnglish } from '../services/translate.js';
import mongoose from 'mongoose';
import { allow } from '../middleware/auth.js';
import { BR_STATUSES, BusinessRequest } from '../models/BusinessRequest.js';
import { ContactMessage, MESSAGE_STATUSES } from '../models/ContactMessage.js';
import { OPPORTUNITY_LABELS, OPPORTUNITY_STATUSES, OPPORTUNITY_TYPES, Opportunity, STAGES, STAGE_LABELS } from '../models/Opportunity.js';
import { audit } from '../services/audit.js';
import { mailEnabled, sendReply } from '../services/mailer.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { day, sendCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { body, check, clean, isId, pageOf, searchOr, text } from '../utils/validate.js';

/** Opportunités (modération), mises en relation entre membres et messages de contact. */
const router = Router();
const T = (x) => mongoose.trusted(x);
const PAGE = 25;
const EDIT = allow('superadmin', 'admin');
const trashFilter = (q) => ({ deletedAt: q.trash === '1' ? T({ $ne: null }) : null });
const pages = (total) => Math.max(1, Math.ceil(total / PAGE));

router.param('id', (_req, _res, next, id) => (isId(id) ? next() : next(new HttpError(400, 'Identifiant invalide.'))));

// ───────── Opportunités ─────────

router.get(
  '/opportunities',
  asyncHandler(async (req, res) => {
    const filter = trashFilter(req.query);
    if (OPPORTUNITY_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (OPPORTUNITY_TYPES.includes(req.query.type)) filter.type = req.query.type;
    if (isId(req.query.company)) filter.company = req.query.company;
    if (STAGES.includes(req.query.stage)) filter.stage = req.query.stage;
    const or = searchOr(req.query.q, ['title', 'summary', 'location']);
    if (or) filter.$or = or;
    const page = pageOf(req.query.page);
    const [items, total, counts] = await Promise.all([
      Opportunity.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).populate('company', 'name slug logo status').populate('sector', 'name'),
      Opportunity.countDocuments(filter),
      Opportunity.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    res.json({ items, total, page, pages: pages(total), byStatus: Object.fromEntries(counts.map((c) => [c._id, c.n])), types: OPPORTUNITY_TYPES.map((t) => ({ value: t, label: OPPORTUNITY_LABELS[t] })), stages: STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] })) });
  })
);

const findOpp = async (id) => {
  const o = await Opportunity.findById(id).populate('company', 'name slug logo status email').populate('sector', 'name');
  if (!o) throw new HttpError(404, 'Opportunité introuvable.');
  return o;
};

router.get('/opportunities/:id', asyncHandler(async (req, res) => res.json(await findOpp(req.params.id))));

router.put(
  '/opportunities/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const o = await findOpp(req.params.id);
    const b = body(req);
    const en = b.translations?.en || {};
    const d = {
      type: b.type,
      stage: STAGES.includes(b.stage) ? b.stage : o.stage || 'idee',
      title: clean(b.title, 200),
      summary: clean(b.summary, 400),
      description: text(b.description, 8000),
      sector: isId(String(b.sector || '')) ? String(b.sector) : null,
      location: clean(b.location, 160),
      budget: clean(b.budget, 120),
      deadline: b.deadline ? new Date(b.deadline) : null,
      translations: { en: { title: clean(en.title, 200), summary: clean(en.summary, 400), description: text(en.description, 8000) } },
    };
    check([
      ['type', OPPORTUNITY_TYPES.includes(d.type), 'Type inconnu.'],
      ['title', d.title.length >= 4, 'Titre trop court.'],
      ['deadline', !d.deadline || !Number.isNaN(d.deadline.getTime()), 'Date invalide.'],
    ]);
    Object.assign(o, d);
    await o.save();
    queueEnglish(Opportunity, o._id);
    await audit(req, { action: 'opportunity.update', targetType: 'opportunity', targetId: o._id, label: o.title });
    res.json(await findOpp(o._id));
  })
);

router.post(
  '/opportunities/:id/status',
  asyncHandler(async (req, res) => {
    const status = body(req).status;
    if (!OPPORTUNITY_STATUSES.includes(status)) throw new HttpError(400, 'Statut inconnu.');
    const o = await findOpp(req.params.id);
    if (status === 'rejected') {
      o.rejectionReason = text(body(req).reason, 1000);
      if (o.rejectionReason.length < 5) throw new HttpError(400, 'Indiquez le motif du refus.');
    }
    if (status === 'published') {
      if (o.company?.status !== 'approved') throw new HttpError(400, 'L’entreprise n’est pas validée : publication impossible.');
      o.publishedAt = o.publishedAt || new Date();
      o.rejectionReason = '';
    }
    o.status = status;
    await o.save();
    await audit(req, { action: `opportunity.${status}`, targetType: 'opportunity', targetId: o._id, label: o.title });
    res.json(await findOpp(o._id));
  })
);

router.delete(
  '/opportunities/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const o = await findOpp(req.params.id);
    if (!o.deletedAt) {
      o.deletedAt = new Date();
      await o.save();
      await audit(req, { action: 'opportunity.trash', targetType: 'opportunity', targetId: o._id, label: o.title });
    }
    res.json({ ok: true });
  })
);

router.post(
  '/opportunities/:id/restore',
  EDIT,
  asyncHandler(async (req, res) => {
    const o = await findOpp(req.params.id);
    o.deletedAt = null;
    await o.save();
    await audit(req, { action: 'opportunity.restore', targetType: 'opportunity', targetId: o._id, label: o.title });
    res.json(o);
  })
);

// ───────── Mises en relation ─────────

const populateBr = (q) =>
  q.populate('fromCompany', 'name slug logo').populate('toCompany', 'name slug logo').populate('fromMember', 'name email phone').populate('opportunity', 'title');

router.get(
  '/requests',
  asyncHandler(async (req, res) => {
    const filter = trashFilter(req.query);
    if (BR_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    if (isId(req.query.company)) filter.$or = T([{ fromCompany: req.query.company }, { toCompany: req.query.company }]);
    else {
      const or = searchOr(req.query.q, ['subject', 'message', 'ref']);
      if (or) filter.$or = or;
    }
    const page = pageOf(req.query.page);
    const [items, total] = await Promise.all([populateBr(BusinessRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE)), BusinessRequest.countDocuments(filter)]);
    res.json({ items, total, page, pages: pages(total) });
  })
);

router.get(
  '/requests/:id',
  asyncHandler(async (req, res) => {
    const r = await populateBr(BusinessRequest.findById(req.params.id));
    if (!r) throw new HttpError(404, 'Demande introuvable.');
    res.json(r);
  })
);

router.delete(
  '/requests/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const r = await BusinessRequest.findByIdAndUpdate(req.params.id, { $set: { deletedAt: new Date() } }, { new: true });
    if (!r) throw new HttpError(404, 'Demande introuvable.');
    await audit(req, { action: 'request.trash', targetType: 'request', targetId: r._id, label: r.ref });
    res.json({ ok: true });
  })
);

router.post(
  '/requests/:id/restore',
  EDIT,
  asyncHandler(async (req, res) => {
    const r = await BusinessRequest.findByIdAndUpdate(req.params.id, { $set: { deletedAt: null } }, { new: true });
    if (!r) throw new HttpError(404, 'Demande introuvable.');
    res.json(r);
  })
);

// ───────── Messages de contact ─────────

router.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const filter = trashFilter(req.query);
    if (MESSAGE_STATUSES.includes(req.query.status)) filter.status = req.query.status;
    const or = searchOr(req.query.q, ['ref', 'name', 'email', 'phone', 'company', 'subject', 'message']);
    if (or) filter.$or = or;
    const page = pageOf(req.query.page);
    const [items, total, counts] = await Promise.all([
      ContactMessage.find(filter).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE),
      ContactMessage.countDocuments(filter),
      ContactMessage.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    res.json({ items, total, page, pages: pages(total), byStatus: Object.fromEntries(counts.map((c) => [c._id, c.n])), mailEnabled: mailEnabled() });
  })
);

router.get(
  '/messages/export.csv',
  asyncHandler(async (_req, res) => {
    const items = await ContactMessage.find({ deletedAt: null }).sort({ createdAt: -1 }).lean();
    sendCsv(res, 'messages-diademe', ['Réf.', 'Date', 'Nom', 'E-mail', 'Téléphone', 'Entreprise', 'Objet', 'Message', 'Pays', 'Statut'], items.map((m) => [m.ref, day(m.createdAt), m.name, m.email, m.phone, m.company, m.subject, m.message, m.country, m.status]));
  })
);

router.get(
  '/messages/:id',
  asyncHandler(async (req, res) => {
    const m = await ContactMessage.findById(req.params.id);
    if (!m) throw new HttpError(404, 'Message introuvable.');
    res.json(m);
  })
);

router.patch(
  '/messages/:id',
  asyncHandler(async (req, res) => {
    const b = body(req);
    const set = {};
    if (b.status !== undefined) {
      if (!MESSAGE_STATUSES.includes(b.status)) throw new HttpError(400, 'Statut inconnu.');
      set.status = b.status;
    }
    if (b.notes !== undefined) set.notes = text(b.notes, 3000);
    const m = await ContactMessage.findByIdAndUpdate(req.params.id, { $set: set }, { new: true, runValidators: true });
    if (!m) throw new HttpError(404, 'Message introuvable.');
    res.json(m);
  })
);

// Réponse envoyée par e-mail depuis l'administration (conservée dans le message).
router.post(
  '/messages/:id/reply',
  asyncHandler(async (req, res) => {
    if (!mailEnabled()) throw new HttpError(503, 'Envoi d’e-mails non configuré (Brevo).');
    const m = await ContactMessage.findById(req.params.id);
    if (!m) throw new HttpError(404, 'Message introuvable.');
    const subject = clean(body(req).subject, 200) || `Re : ${m.subject || 'votre message'}`;
    const reply = text(body(req).body, 8000);
    if (reply.length < 5) throw new HttpError(400, 'Réponse vide.');
    await sendReply({ to: m.email, name: m.name, subject, body: reply });
    m.replies.push({ by: req.admin.email, subject, body: reply });
    m.status = 'done';
    await m.save();
    await audit(req, { action: 'message.reply', targetType: 'message', targetId: m._id, label: `${m.ref} — ${m.email}` });
    res.json(m);
  })
);

router.delete(
  '/messages/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const m = await ContactMessage.findByIdAndUpdate(req.params.id, { $set: { deletedAt: new Date() } }, { new: true });
    if (!m) throw new HttpError(404, 'Message introuvable.');
    await audit(req, { action: 'message.trash', targetType: 'message', targetId: m._id, label: m.ref });
    res.json({ ok: true });
  })
);

router.post(
  '/messages/:id/restore',
  EDIT,
  asyncHandler(async (req, res) => {
    const m = await ContactMessage.findByIdAndUpdate(req.params.id, { $set: { deletedAt: null } }, { new: true });
    if (!m) throw new HttpError(404, 'Message introuvable.');
    res.json(m);
  })
);

export default router;
