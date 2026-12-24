import { Router } from 'express';
import mongoose from 'mongoose';
import { allow } from '../middleware/auth.js';
import { imageUpload, readFile } from '../middleware/upload.js';
import { AuditLog } from '../models/AuditLog.js';
import { BusinessRequest } from '../models/BusinessRequest.js';
import { COMPANY_STATUSES, Company, MEMBER_TYPES, MEMBER_TYPE_LABELS, STATUS_LABELS } from '../models/Company.js';
import { Member } from '../models/Member.js';
import { Opportunity } from '../models/Opportunity.js';
import { Sector } from '../models/content.js';
import { audit } from '../services/audit.js';
import { parseCompanyInput } from '../services/companyInput.js';
import { DIRECTORY_SORT, EDITABLE_FIELDS, completionOf, missingForSubmission } from '../services/companyService.js';
import { mailEnabled, sendCompanyApproved, sendCompanyDecision, sendCompletionReminder } from '../services/mailer.js';
import { uploadImage } from '../services/media.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { day, sendCsv } from '../utils/csv.js';
import { HttpError } from '../utils/httpError.js';
import { EMAIL_RE, body, clean, isId, pageOf, searchOr, text } from '../utils/validate.js';
import { uniqueSlug } from '../utils/slug.js';

/** Administration des entreprises : liste, fiche complète, validation, mise en avant, corbeille. */
const router = Router();
const T = (x) => mongoose.trusted(x);
const PAGE = 25;
const EDIT = allow('superadmin', 'admin');
const SECTOR_FIELDS = 'name icon';

router.param('id', (_req, _res, next, id) => (isId(id) ? next() : next(new HttpError(400, 'Identifiant invalide.'))));

const findCompany = async (id) => {
  const c = await Company.findById(id).populate('sector', SECTOR_FIELDS).populate('otherSectors', SECTOR_FIELDS).populate('owner', 'name email phone position status lastLoginAt lastSeenAt createdAt');
  if (!c) throw new HttpError(404, 'Entreprise introuvable.');
  return c;
};

/** Fiche complète pour l'administration. */
async function fullView(c) {
  const [opportunities, sent, received, history] = await Promise.all([
    Opportunity.countDocuments({ company: c._id, deletedAt: null }),
    BusinessRequest.countDocuments({ fromCompany: c._id, deletedAt: null }),
    BusinessRequest.countDocuments({ toCompany: c._id, deletedAt: null }),
    AuditLog.find({ targetType: 'company', targetId: String(c._id) }).sort({ at: -1 }).limit(40).lean(),
  ]);
  const o = c.toJSON();
  delete o.documents;
  o.gallery = (o.gallery || []).map((g) => ({ ...g, id: String(g._id) }));
  return {
    ...o,
    statusLabel: STATUS_LABELS[o.status],
    mailEnabled: mailEnabled(),
    missing: missingForSubmission(c),
    counts: { opportunities, requestsSent: sent, requestsReceived: received },
    history: history.map((h) => ({ at: h.at, action: h.action, by: h.actorEmail, actorType: h.actorType, label: h.label, details: h.details })),
  };
}

function buildFilter(q) {
  const filter = { deletedAt: q.trash === '1' ? T({ $ne: null }) : null };
  if (COMPANY_STATUSES.includes(q.status)) filter.status = q.status;
  if (isId(q.sector)) filter.$and = T([{ $or: T([{ sector: new mongoose.Types.ObjectId(q.sector) }, { otherSectors: new mongoose.Types.ObjectId(q.sector) }]) }]);
  if (q.flag === 'othersector') filter.sectorOther = T({ $nin: ['', null] });
  const country = clean(q.country, 80);
  if (country) filter.country = country;
  if (q.flag === 'featured') filter.featured = true;
  if (q.flag === 'verified') filter.verified = true;
  if (q.flag === 'consortium') filter.consortium = true;
  if (q.flag === 'noowner') filter.owner = null;
  if (q.fresh === '1') { filter.adminSeenAt = null; filter.owner = T({ $ne: null }); }
  if (MEMBER_TYPES.includes(q.type)) filter.memberType = q.type;
  const or = searchOr(q.q, ['name', 'acronym', 'email', 'phone', 'city', 'ninea', 'rccm', 'director.name', 'sectorOther']);
  if (or) filter.$or = or;
  return filter;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = buildFilter(req.query);
    const page = pageOf(req.query.page);
    const sort = req.query.sort === 'name' ? { name: 1 } : req.query.sort === 'order' ? DIRECTORY_SORT : req.query.status === 'pending' ? { submittedAt: 1 } : { updatedAt: -1 };
    const [items, total, counts, countries] = await Promise.all([
      Company.find(filter).sort(sort).skip((page - 1) * PAGE).limit(PAGE)
        .select('name slug logo memberType status sector sectorOther city country email phone whatsapp description.fr featured verified consortium order submittedAt approvedAt createdAt updatedAt views owner adminSeenAt lastReminderAt reminderCount documents.status documents.kind')
        .populate('sector', SECTOR_FIELDS).populate('owner', 'name email phone'),
      Company.countDocuments(filter),
      Company.aggregate([{ $match: { deletedAt: null } }, { $group: { _id: '$status', n: { $sum: 1 } } }]),
      Company.distinct('country', { deletedAt: null }),
    ]);
    const [trash, fresh] = await Promise.all([
      Company.countDocuments({ deletedAt: T({ $ne: null }) }),
      Company.countDocuments({ deletedAt: null, adminSeenAt: null, owner: T({ $ne: null }) }),
    ]);
    res.json({
      fresh,
      items: items.map((c) => {
        const o = c.toJSON();
        o.isNew = Boolean(o.owner) && !o.adminSeenAt;
        o.completion = completionOf(c).pct;
        delete o.description;
        delete o.documents;
        return o;
      }),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PAGE)),
      byStatus: Object.fromEntries(counts.map((x) => [x._id, x.n])),
      trash,
      countries: countries.filter(Boolean).sort(),
    });
  })
);

router.get(
  '/export.csv',
  asyncHandler(async (req, res) => {
    const items = await Company.find(buildFilter({ ...req.query, page: undefined })).sort({ name: 1 }).populate('sector', SECTOR_FIELDS).populate('otherSectors', SECTOR_FIELDS).populate('owner', 'name email phone').lean();
    sendCsv(
      res,
      'entreprises-diademe',
      ['Raison sociale', 'Sigle', 'Catégorie', 'Statut', 'Secteur', 'Autres secteurs', 'Autre domaine (saisi)', 'Pays', 'Ville', 'Adresse', 'Téléphone', 'WhatsApp', 'E-mail', 'Site web', 'Dirigeant', 'Fonction', 'Forme juridique', 'NINEA', 'RCCM', 'Création', 'Effectif', 'Consortium', 'Mise en avant', 'Vérifiée', 'Compte', 'E-mail du compte', 'Téléphone du compte', 'Inscrite le', 'Validée le', 'Vues'],
      items.map((c) => [
        c.name, c.acronym, MEMBER_TYPE_LABELS[c.memberType] || '', STATUS_LABELS[c.status], c.sector?.name?.fr || '', (c.otherSectors || []).map((x) => x?.name?.fr).filter(Boolean).join(', '), c.sectorOther || '', c.country, c.city, c.address, c.phone, c.whatsapp, c.email, c.website,
        c.director?.name, c.director?.title, c.legalForm, c.ninea, c.rccm, c.foundedYear || '', c.size, c.consortium ? 'Oui' : 'Non', c.featured ? 'Oui' : 'Non',
        c.verified ? 'Oui' : 'Non', c.owner?.name || '', c.owner?.email || '', c.owner?.phone || '', day(c.createdAt), day(c.approvedAt), c.views || 0,
      ])
    );
  })
);

// Création directe par l'administration (ex. membres fondateurs), avec ou sans compte rattaché.
router.post(
  '/',
  EDIT,
  asyncHandler(async (req, res) => {
    const data = await parseCompanyInput(req.body, { allowed: EDITABLE_FIELDS });
    if (!data.name) throw new HttpError(400, 'Raison sociale requise.');
    const b = body(req);
    const status = COMPANY_STATUSES.includes(b.status) ? b.status : 'approved';
    let owner = null;
    const ownerEmail = clean(b.ownerEmail, 200).toLowerCase();
    if (ownerEmail) {
      owner = await Member.findOne({ email: ownerEmail, deletedAt: null });
      if (!owner) throw new HttpError(404, 'Aucun compte membre avec cet e-mail.');
      if (await Company.exists({ owner: owner._id, deletedAt: null })) throw new HttpError(409, 'Ce compte gère déjà une entreprise.');
    }
    const now = new Date();
    const c = await Company.create({
      ...data,
      adminSeenAt: new Date(), // créée par l'administration : déjà connue
      slug: await uniqueSlug(Company, data.name),
      owner: owner?._id || null,
      status,
      consortium: b.consortium === true,
      featured: b.featured === true,
      featuredAt: b.featured === true ? now : null,
      verified: b.verified === true,
      createdByAdmin: true,
      ...(status === 'approved' ? { approvedAt: now, reviewedAt: now, reviewedBy: req.admin.email } : {}),
    });
    await audit(req, { action: 'company.create', targetType: 'company', targetId: c._id, label: c.name });
    const mail = status === 'approved' && owner ? await notifyApproval(req, c) : '';
    res.status(201).json({ ...(await fullView(await findCompany(c._id))), mailInfo: MAIL_INFO[mail] || '' });
  })
);

// Historique des relances : qui, quand, à quelle adresse, et si la fiche a avancé depuis.
router.get(
  '/reminders',
  asyncHandler(async (req, res) => {
    const page = pageOf(req.query.page);
    const per = 30;
    const q = { action: 'company.reminder', targetType: 'company' };
    const [logs, total, reminded] = await Promise.all([
      AuditLog.find(q).sort({ at: -1 }).skip((page - 1) * per).limit(per).lean(),
      AuditLog.countDocuments(q),
      Company.find({ deletedAt: null, reminderCount: T({ $gt: 0 }) }).select('status').lean(),
    ]);
    const ids = [...new Set(logs.map((l) => l.targetId).filter(isId))];
    const companies = await Company.find({ _id: T({ $in: ids }) }).select('name status submittedAt approvedAt deletedAt lastReminderAt reminderCount logo').lean();
    const byId = Object.fromEntries(companies.map((c) => [String(c._id), c]));
    const items = logs.map((l) => {
      const c = byId[l.targetId];
      const at = new Date(l.at);
      let effect = 'none';
      if (c && c.status === 'approved' && (!c.approvedAt || c.approvedAt >= at)) effect = 'approved';
      else if (c && c.status === 'pending' && (!c.submittedAt || c.submittedAt >= at)) effect = 'submitted';
      else if (c && c.status === 'approved') effect = 'approved';
      return {
        id: String(l._id),
        at: l.at,
        by: l.actorEmail || '',
        to: l.details?.to || '',
        name: l.details?.name || '',
        note: l.details?.note || '',
        missing: Array.isArray(l.details?.missing) ? l.details.missing : [],
        bulk: Boolean(l.details?.bulk),
        company: c ? { id: String(c._id), name: c.name, status: c.status, deleted: Boolean(c.deletedAt), logo: c.logo, reminderCount: c.reminderCount || 0 } : { id: l.targetId, name: l.label.replace(/^Rappel envoyé : /, '').replace(/ \(relance groupée\)$/, ''), status: '', deleted: true },
        effect,
      };
    });
    res.json({
      items,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / per)),
      summary: {
        reminders: total,
        companies: reminded.length,
        completed: reminded.filter((c) => ['pending', 'approved'].includes(c.status)).length,
        waiting: reminded.filter((c) => ['draft', 'rejected'].includes(c.status)).length,
      },
    });
  })
);

// Domaines d'activité saisis par les entreprises (« Autre ») : regroupés pour en faire de vrais secteurs.
const normSector = (x) => clean(x, 160).toLowerCase();
const escapeRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

router.get(
  '/sector-proposals',
  asyncHandler(async (_req, res) => {
    const rows = await Company.find({ deletedAt: null, sectorOther: T({ $nin: ['', null] }) })
      .select('name status sectorOther sector otherSectors createdAt').sort({ createdAt: -1 }).limit(500).lean();
    const groups = new Map();
    for (const c of rows) {
      const key = normSector(c.sectorOther);
      if (!key) continue;
      const g = groups.get(key) || { text: clean(c.sectorOther, 160), count: 0, companies: [] };
      g.count += 1;
      if (g.companies.length < 12) g.companies.push({ id: String(c._id), name: c.name, status: c.status, statusLabel: STATUS_LABELS[c.status] });
      groups.set(key, g);
    }
    res.json({ items: [...groups.values()].sort((a, b) => b.count - a.count || a.text.localeCompare(b.text, 'fr')) });
  })
);

// Rattache toutes les entreprises ayant saisi ce domaine à un secteur existant ou nouvellement créé.
router.post(
  '/sector-proposals/adopt',
  EDIT,
  asyncHandler(async (req, res) => {
    const b = body(req);
    const text = clean(b.text, 160);
    if (!text) throw new HttpError(400, 'Domaine manquant.');
    let sector;
    if (isId(String(b.sectorId || ''))) {
      sector = await Sector.findOne({ _id: b.sectorId, deletedAt: null });
      if (!sector) throw new HttpError(404, 'Secteur introuvable.');
    } else {
      const fr = clean(b.name?.fr, 120);
      const en = clean(b.name?.en, 120);
      if (!fr || !en) throw new HttpError(400, 'Indiquez le nom du secteur en français et en anglais.', [{ path: 'name', message: 'Nom FR et EN obligatoires.' }]);
      const last = await Sector.findOne({ deletedAt: null }).sort({ order: -1 }).select('order').lean();
      sector = await Sector.create({ name: { fr, en }, icon: 'briefcase', order: (last?.order || 0) + 1, active: true });
      await audit(req, { action: 'content.create', targetType: 'sectors', targetId: sector._id, label: fr });
    }
    const companies = await Company.find({ deletedAt: null, sectorOther: new RegExp(`^\\s*${escapeRe(text)}\\s*$`, 'i') });
    let updated = 0;
    for (const c of companies) {
      const sid = String(sector._id);
      if (!c.sector) c.sector = sector._id;
      else if (String(c.sector) !== sid && !c.otherSectors.some((x) => String(x) === sid) && c.otherSectors.length < 5) c.otherSectors.push(sector._id);
      c.sectorOther = '';
      await c.save();
      updated += 1;
    }
    await audit(req, { action: 'company.sector.adopt', targetType: 'company', label: `« ${text} » → ${sector.name?.fr}`, details: { text, sector: String(sector._id), updated } });
    res.json({ ok: true, updated, sector: { id: String(sector._id), name: sector.name } });
  })
);

// E-mail de validation : fiches validées dont le membre n'a pas encore été prévenu (anciennes validations,
// envoi impossible au moment de la validation…). L'envoi groupé se fait uniquement sur demande de l'admin.
const unmailedFilter = () => ({ deletedAt: null, status: 'approved', owner: T({ $ne: null }), approvalMailedAt: null });
router.get(
  '/approval-mail/pending',
  asyncHandler(async (_req, res) => {
    const items = await Company.find(unmailedFilter()).select('name slug approvedAt').sort({ approvedAt: -1 }).limit(200).lean();
    res.json({ count: items.length, mailEnabled: mailEnabled(), items: items.map((c) => ({ id: String(c._id), name: c.name, approvedAt: c.approvedAt })) });
  })
);
router.post(
  '/approval-mail/send-pending',
  EDIT,
  asyncHandler(async (req, res) => {
    if (!mailEnabled()) throw new HttpError(400, MAIL_INFO.disabled);
    const list = await Company.find(unmailedFilter()).sort({ approvedAt: -1 }).limit(200);
    const out = { sent: 0, failed: 0, skipped: 0 };
    for (const c of list) {
      const r = await notifyApproval(req, c, { manual: true });
      if (r === 'sent') out.sent += 1;
      else if (r === 'failed') out.failed += 1;
      else out.skipped += 1;
    }
    await audit(req, { action: 'company.approval.mail.bulk', targetType: 'company', label: `${out.sent} e-mail(s) de validation envoyé(s)`, details: out });
    res.json(out);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    const firstView = !c.adminSeenAt;
    if (firstView) await Company.updateOne({ _id: c._id }, { $set: { adminSeenAt: new Date() } });
    res.json({ ...(await fullView(c)), firstView });
  })
);

// ───────── Rappels : finir la fiche pour devenir membre ─────────
const REMIND_STATUSES = ['draft', 'rejected'];
const ONE_REMINDER_EVERY_H = 12; // une même entreprise ne reçoit pas deux rappels en moins de 12 h
const BULK_EVERY_DAYS = 3; // relance groupée : seulement les fiches non relancées depuis 3 jours

async function remindOne(req, c, note, bulk = false) {
  const owner = c.owner;
  if (!owner?.email || owner.status === 'suspended') return 'noowner';
  const missing = missingForSubmission(c);
  await sendCompletionReminder({ to: owner.email, name: owner.name, company: c.name, missing, status: c.status, lang: owner.lang, note });
  await Company.updateOne({ _id: c._id }, { $set: { lastReminderAt: new Date() }, $inc: { reminderCount: 1 } });
  // Historique des relances (page « Relances » de l'administration).
  await audit(req, {
    action: 'company.reminder',
    targetType: 'company',
    targetId: c._id,
    label: `Rappel envoyé : ${c.name}${bulk ? ' (relance groupée)' : ''}`,
    details: { to: owner.email, name: owner.name, lang: owner.lang || 'fr', note: note || '', missing, status: c.status, bulk },
  });
  return 'sent';
}

// Relance groupée de toutes les fiches inachevées.
router.post(
  '/remind-drafts',
  EDIT,
  asyncHandler(async (req, res) => {
    if (!mailEnabled()) throw new HttpError(503, 'Envoi d’e-mails non configuré (Brevo) : impossible d’envoyer les rappels.');
    const note = text(body(req).note, 1000);
    const limit = new Date(Date.now() - BULK_EVERY_DAYS * 864e5);
    const list = await Company.find({
      deletedAt: null,
      status: T({ $in: REMIND_STATUSES }),
      owner: T({ $ne: null }),
      $or: [{ lastReminderAt: null }, { lastReminderAt: T({ $lt: limit }) }],
    }).limit(200).populate('owner', 'name email lang status');
    const out = { sent: 0, skipped: 0, failed: 0 };
    for (const c of list) {
      try {
        const r = await remindOne(req, c, note, true);
        if (r === 'sent') out.sent += 1; else out.skipped += 1;
      } catch (err) {
        out.failed += 1;
        console.error('[mail] rappel', c.name, err.message);
      }
    }
    const waiting = await Company.countDocuments({ deletedAt: null, status: T({ $in: REMIND_STATUSES }), owner: T({ $ne: null }), lastReminderAt: T({ $gte: limit }) });
    await audit(req, { action: 'company.remind.bulk', targetType: 'company', label: `Relance groupée : ${out.sent} rappel(s) envoyé(s)`, details: out });
    res.json({ ...out, recentlyReminded: waiting, everyDays: BULK_EVERY_DAYS });
  })
);

// Rappel à une entreprise.
router.post(
  '/:id/remind',
  EDIT,
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Entreprise introuvable.');
    if (!mailEnabled()) throw new HttpError(503, 'Envoi d’e-mails non configuré (Brevo) : impossible d’envoyer le rappel.');
    const c = await Company.findOne({ _id: req.params.id, deletedAt: null }).populate('owner', 'name email lang status');
    if (!c) throw new HttpError(404, 'Entreprise introuvable.');
    if (!REMIND_STATUSES.includes(c.status)) throw new HttpError(400, 'Le rappel ne concerne que les fiches en brouillon ou refusées.');
    if (c.lastReminderAt && Date.now() - c.lastReminderAt.getTime() < ONE_REMINDER_EVERY_H * 3600e3) {
      throw new HttpError(429, `Un rappel a déjà été envoyé à cette entreprise il y a moins de ${ONE_REMINDER_EVERY_H} heures.`);
    }
    const r = await remindOne(req, c, text(body(req).note, 1000));
    if (r === 'noowner') throw new HttpError(400, 'Cette entreprise n’a pas de compte membre avec une adresse e-mail.');
    res.json({ ok: true, sentTo: c.owner.email, lastReminderAt: new Date(), reminderCount: (c.reminderCount || 0) + 1 });
  })
);

// Tout marquer comme vu (nouvelles inscriptions déjà repérées).
router.post(
  '/mark-seen',
  asyncHandler(async (req, res) => {
    const r = await Company.updateMany({ deletedAt: null, adminSeenAt: null }, { $set: { adminSeenAt: new Date() } });
    res.json({ ok: true, count: r.modifiedCount || 0 });
  })
);

router.put(
  '/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    const data = await parseCompanyInput(req.body, { allowed: EDITABLE_FIELDS });
    const before = Object.fromEntries(Object.keys(data).map((k) => [k, c.get(k)]));
    for (const [k, v] of Object.entries(data)) c.set(k, v);
    const slug = clean(body(req).slug, 180).toLowerCase();
    if (slug && slug !== c.slug) {
      if (!/^[a-z0-9-]+$/.test(slug)) throw new HttpError(400, 'Adresse (slug) invalide : lettres minuscules, chiffres et tirets.');
      if (await Company.exists({ slug, _id: T({ $ne: c._id }) })) throw new HttpError(409, 'Cette adresse est déjà utilisée.');
      c.slug = slug;
    }
    await c.save();
    await audit(req, { action: 'company.update', targetType: 'company', targetId: c._id, label: c.name, details: { fields: Object.keys(data), before: JSON.parse(JSON.stringify(before)) } });
    res.json(await fullView(await findCompany(c._id)));
  })
);

// ───────── Décisions ─────────

/**
 * E-mail « votre entreprise est validée » au compte membre (adresse d'inscription).
 * Envoyé automatiquement à chaque validation ; la date est notée pour savoir qui a été prévenu.
 * Renvoie 'sent', 'no-owner', 'not-approved', 'disabled' (Brevo non configuré) ou 'failed'.
 */
export async function notifyApproval(req, c, { manual = false } = {}) {
  if (c.status !== 'approved') return 'not-approved';
  if (!c.owner) return 'no-owner';
  if (!mailEnabled()) return 'disabled';
  try {
    const m = await Member.findById(c.owner._id || c.owner).select('lang name email deletedAt');
    if (!m?.email || m.deletedAt) return 'no-owner';
    await sendCompanyApproved({ to: m.email, name: m.name, company: c.name, slug: c.slug, lang: m.lang });
    await Company.updateOne({ _id: c._id }, { $set: { approvalMailedAt: new Date() } });
    c.approvalMailedAt = new Date();
    await audit(req, { action: 'company.approval.mail', targetType: 'company', targetId: c._id, label: c.name, details: { to: m.email, manual } });
    return 'sent';
  } catch (err) {
    console.error('[mail] validation :', err.message);
    return 'failed';
  }
}
const MAIL_INFO = {
  sent: 'E-mail de validation envoyé au membre.',
  'no-owner': 'Aucun compte membre rattaché : aucun e-mail envoyé.',
  disabled: 'E-mail non envoyé : l’envoi d’e-mails n’est pas configuré (Brevo).',
  failed: 'E-mail non envoyé (erreur Brevo) : vous pourrez le renvoyer depuis la fiche.',
};

async function decide(req, c, status, reason = '') {
  const previous = c.status;
  c.status = status;
  c.reviewedAt = new Date();
  c.reviewedBy = req.admin.email;
  if (status === 'approved') {
    c.approvedAt = c.approvedAt || new Date();
    c.rejectionReason = '';
  } else {
    c.rejectionReason = reason;
  }
  await c.save();
  await audit(req, { action: `company.${status}`, targetType: 'company', targetId: c._id, label: c.name, details: { from: previous, reason } });
  let emailed = false;
  const notify = body(req).notify !== false;
  if (notify && status === 'approved') {
    const r = await notifyApproval(req, c);
    req.mailInfo = MAIL_INFO[r] || '';
    return r === 'sent';
  }
  if (notify && c.owner?.email && mailEnabled() && ['rejected', 'suspended'].includes(status)) {
    try {
      const m = await Member.findById(c.owner._id || c.owner).select('lang name email');
      await sendCompanyDecision({ to: m.email, name: m.name, company: c.name, status, reason, lang: m.lang });
      emailed = true;
    } catch (err) {
      console.error('[mail] décision :', err.message);
    }
  }
  return emailed;
}

router.post(
  '/:id/approve',
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    if (body(req).verified === true) c.verified = true;
    const emailed = await decide(req, c, 'approved');
    res.json({ ...(await fullView(await findCompany(c._id))), emailed, mailInfo: req.mailInfo || '' });
  })
);

router.post(
  '/:id/approval-mail',
  EDIT,
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    const r = await notifyApproval(req, c, { manual: true });
    if (r !== 'sent') throw new HttpError(400, r === 'not-approved' ? 'La fiche doit d’abord être validée.' : MAIL_INFO[r]);
    res.json({ ...(await fullView(await findCompany(c._id))), mailInfo: MAIL_INFO.sent });
  })
);

for (const status of ['rejected', 'suspended']) {
  router.post(
    `/:id/${status === 'rejected' ? 'reject' : 'suspend'}`,
    asyncHandler(async (req, res) => {
      const reason = text(body(req).reason, 1000);
      if (status === 'rejected' && reason.length < 5) throw new HttpError(400, 'Indiquez le motif du refus (il est envoyé au membre).');
      const c = await findCompany(req.params.id);
      const emailed = await decide(req, c, status, reason);
      res.json({ ...(await fullView(await findCompany(c._id))), emailed });
    })
  );
}

// Remet une fiche refusée ou suspendue en brouillon / en attente / validée.
router.post(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const status = body(req).status;
    if (!['draft', 'pending', 'approved'].includes(status)) throw new HttpError(400, 'Statut inconnu.');
    const c = await findCompany(req.params.id);
    const emailed = await decide(req, c, status, '');
    res.json({ ...(await fullView(await findCompany(c._id))), emailed, mailInfo: req.mailInfo || '' });
  })
);

router.patch(
  '/:id/flags',
  EDIT,
  asyncHandler(async (req, res) => {
    const b = body(req);
    const set = {};
    for (const k of ['featured', 'verified', 'consortium']) if (typeof b[k] === 'boolean') set[k] = b[k];
    if (typeof b.featured === 'boolean') {
      // Mise en avant : la nouvelle venue se place en fin de file ; retirée, elle perd sa place.
      const cur = await Company.findById(req.params.id).select('featured featuredAt').lean();
      if (b.featured && !cur?.featured) set.featuredAt = new Date();
      if (!b.featured) set.featuredAt = null;
    }
    if (b.order !== undefined) {
      const n = Number.parseInt(b.order, 10);
      if (!Number.isFinite(n) || n < 0 || n > 100000) throw new HttpError(400, 'Ordre invalide.');
      set.order = n;
    }
    if (b.notes !== undefined) set.notes = text(b.notes, 3000);
    const c = await Company.findByIdAndUpdate(req.params.id, { $set: set }, { new: true, runValidators: true });
    if (!c) throw new HttpError(404, 'Entreprise introuvable.');
    await audit(req, { action: 'company.flags', targetType: 'company', targetId: c._id, label: c.name, details: set });
    res.json(await fullView(await findCompany(c._id)));
  })
);

// Rattache (ou détache) le compte membre qui gère la fiche.
router.patch(
  '/:id/owner',
  EDIT,
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    const email = clean(body(req).email, 200).toLowerCase();
    let owner = null;
    if (email) {
      if (!EMAIL_RE.test(email)) throw new HttpError(400, 'E-mail invalide.');
      owner = await Member.findOne({ email, deletedAt: null });
      if (!owner) throw new HttpError(404, 'Aucun compte membre avec cet e-mail. Le membre doit d’abord s’inscrire.');
      if (await Company.exists({ owner: owner._id, deletedAt: null, _id: T({ $ne: c._id }) })) throw new HttpError(409, 'Ce compte gère déjà une autre entreprise.');
    }
    const changed = String(c.owner || '') !== String(owner?._id || '');
    c.owner = owner?._id || null;
    if (changed) c.approvalMailedAt = null; // nouveau compte : il n'a pas encore été prévenu
    await c.save();
    await audit(req, { action: 'company.owner', targetType: 'company', targetId: c._id, label: c.name, details: { owner: email || null } });
    const mail = changed && owner && c.status === 'approved' ? await notifyApproval(req, c) : '';
    res.json({ ...(await fullView(await findCompany(c._id))), mailInfo: MAIL_INFO[mail] || '' });
  })
);

// ───────── Images ─────────

for (const field of ['logo', 'cover']) {
  router.post(
    `/:id/${field}`,
    EDIT,
    imageUpload,
    asyncHandler(async (req, res) => {
      const c = await findCompany(req.params.id);
      const f = readFile(req, ['jpg', 'png', 'webp']);
      c[field] = await uploadImage(f.buffer, `companies/${c._id}/${field}`);
      await c.save();
      await audit(req, { action: `company.${field}`, targetType: 'company', targetId: c._id, label: c.name });
      res.json(await fullView(await findCompany(c._id)));
    })
  );
}

router.post(
  '/:id/gallery',
  EDIT,
  imageUpload,
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    if (c.gallery.length >= 30) throw new HttpError(400, 'Galerie limitée à 30 images.');
    const f = readFile(req, ['jpg', 'png', 'webp']);
    c.gallery.push({ ...(await uploadImage(f.buffer, `companies/${c._id}/gallery`)), caption: clean(req.body?.caption, 200) });
    await c.save();
    res.json(await fullView(await findCompany(c._id)));
  })
);

router.delete(
  '/:id/gallery/:gid',
  EDIT,
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    const g = isId(req.params.gid) ? c.gallery.id(req.params.gid) : null;
    if (!g) throw new HttpError(404, 'Image introuvable.');
    g.deleteOne();
    await c.save();
    res.json(await fullView(await findCompany(c._id)));
  })
);

// ───────── Corbeille ─────────

router.delete(
  '/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    if (!c.deletedAt) {
      c.deletedAt = new Date();
      await c.save();
      await audit(req, { action: 'company.trash', targetType: 'company', targetId: c._id, label: c.name });
    }
    res.json({ ok: true });
  })
);

router.post(
  '/:id/restore',
  EDIT,
  asyncHandler(async (req, res) => {
    const c = await findCompany(req.params.id);
    c.deletedAt = null;
    await c.save();
    await audit(req, { action: 'company.restore', targetType: 'company', targetId: c._id, label: c.name });
    res.json(await fullView(await findCompany(c._id)));
  })
);

export default router;
