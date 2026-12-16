import { Router } from 'express';
import mongoose from 'mongoose';
import { requireTurnstile } from '../middleware/cloudflare.js';
import { codeLimiter, formLimiter, limiter, uploadLimiter, verifyLimiter } from '../middleware/rateLimit.js';
import { documentUpload, imageUpload, readFile } from '../middleware/upload.js';
import { BusinessRequest } from '../models/BusinessRequest.js';
import { Company, DOC_KINDS, DOC_LABELS, MEMBER_TYPES, MEMBER_TYPE_LABELS } from '../models/Company.js';
import { Member } from '../models/Member.js';
import { OPPORTUNITY_LABELS, OPPORTUNITY_TYPES, Opportunity, STAGES, STAGE_LABELS } from '../models/Opportunity.js';
import { audit } from '../services/audit.js';
import { CODE_MAX_TRIES, CODE_MINUTES, CODE_RESEND_SECONDS, hashCode, newCode, sameHash } from '../services/codes.js';
import { parseCompanyInput } from '../services/companyInput.js';
import { EDITABLE_FIELDS, LOCKED_AFTER_APPROVAL, companyView, missingForSubmission } from '../services/companyService.js';
import { mailEnabled, notifyAdmins, sendBusinessRequest, sendMemberCode } from '../services/mailer.js';
import { privateDocumentUrl, uploadImage, uploadPrivateDocument } from '../services/media.js';
import { UPLOAD_SECONDS, clearMemberCookie, readMember, requireMember, requireMemberOrUpload, setMemberCookie, uploadToken } from '../services/memberSession.js';
import { env } from '../config/env.js';
import { getSettings } from '../services/settingsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { countryName } from '../utils/countries.js';
import { HttpError } from '../utils/httpError.js';
import { isPlainObject } from '../utils/safe.js';
import { EMAIL_RE, PHONE_RE, body, check, clean, isId, link, text } from '../utils/validate.js';
import { uniqueSlug } from '../utils/slug.js';

/**
 * Espace membre : inscription (compte + entreprise), connexion par code e-mail,
 * fiche de l'entreprise, logo, galerie, pièces justificatives, opportunités et mises en relation.
 */
const router = Router();
const T = (x) => mongoose.trusted(x);
const accountLimiter = limiter(300, 15, 'Trop de requêtes.');
const MAX_GALLERY = 12;
const MAX_DOCS = 15;
const SECTOR_FIELDS = 'name icon';
// Champs de l'entreprise acceptés dès le formulaire d'inscription.
const REGISTER_FIELDS = ['acronym', 'memberType', 'sector', 'otherSectors', 'sectorOther', 'legalForm', 'country', 'city', 'address', 'phone', 'whatsapp', 'email', 'website', 'tagline', 'description', 'director'];

const profileOf = (m) => ({
  id: String(m._id),
  name: m.name,
  email: m.email,
  phone: m.phone || '',
  position: m.position || '',
  lang: m.lang || 'fr',
  since: m.createdAt,
  lastLoginAt: m.lastLoginAt,
});
// Champ piège invisible (anti-robots). Nom volontairement neutre : le remplissage automatique des navigateurs ne le touche pas.
const isTrap = (b) => typeof b.hp_check === 'string' && b.hp_check.trim() !== '';
const langOf = (v) => (v === 'en' ? 'en' : 'fr');

/** Envoie un code de connexion (sauf si un code vient de partir). */
async function issueCode(memberId, lang) {
  const m = await Member.findById(memberId).select('+loginCode.sentAt');
  if (!m || m.deletedAt || m.status !== 'active') return false;
  const sentAt = m.loginCode?.sentAt;
  if (sentAt && Date.now() - sentAt.getTime() < CODE_RESEND_SECONDS * 1000) return true;
  const code = newCode();
  await Member.updateOne(
    { _id: m._id },
    { $set: { 'loginCode.hash': hashCode('member', m._id, code), 'loginCode.expiresAt': new Date(Date.now() + CODE_MINUTES * 60000), 'loginCode.tries': 0, 'loginCode.sentAt': new Date() } }
  );
  try {
    await sendMemberCode({ to: m.email, name: m.name, code, lang: lang || m.lang });
  } catch (err) {
    await Member.updateOne({ _id: m._id }, { $set: { 'loginCode.sentAt': null } });
    console.error('[mail] code membre :', err.message);
    throw new HttpError(502, 'L’e-mail n’a pas pu être envoyé. Réessayez dans un instant.');
  }
  return true;
}

// ───────── Inscription et connexion ─────────

router.post(
  '/register',
  formLimiter,
  requireTurnstile,
  asyncHandler(async (req, res) => {
    const b = body(req);
    if (isTrap(b)) return res.status(201).json({ ok: true, codeSent: false });
    const s = await getSettings();
    if (s.membership?.registrationOpen === false) throw new HttpError(403, 'Les inscriptions sont momentanément fermées.');
    if (!mailEnabled()) throw new HttpError(503, 'L’inscription par e-mail n’est pas encore activée.');
    const d = {
      name: clean(b.name, 120),
      email: clean(b.email, 200).toLowerCase(),
      phone: clean(b.phone, 40),
      position: clean(b.position, 120),
      companyName: clean(b.companyName, 160),
      lang: langOf(b.lang),
    };
    check([
      ['name', d.name.length >= 2, 'Nom et prénom requis.'],
      ['email', EMAIL_RE.test(d.email), 'E-mail invalide.'],
      ['phone', !d.phone || PHONE_RE.test(d.phone), 'Téléphone invalide.'],
      ['companyName', d.companyName.length >= 2, 'Nom de l’entreprise requis.'],
      ['consent', b.consent === true, 'Vous devez accepter la charte et la politique de confidentialité.'],
    ]);

    let member = await Member.findOne({ email: d.email });
    if (member?.deletedAt || member?.status === 'suspended') {
      // Réponse identique : on ne révèle pas l'état d'un compte.
      return res.status(201).json({ ok: true, codeSent: true });
    }
    if (!member) {
      try {
        member = await Member.create({ name: d.name, email: d.email, phone: d.phone, position: d.position, lang: d.lang, consentAt: new Date(), country: countryName(req.countryCode) });
      } catch (err) {
        if (err?.code !== 11000) throw err;
        member = await Member.findOne({ email: d.email });
      }
      // L'entreprise peut être décrite dès l'inscription (secteur, pays, ville, contacts…) : tout reste modifiable ensuite.
      // Un champ facultatif mal saisi (ex. site web) ne doit ni bloquer l'inscription ni faire perdre les autres informations.
      const input = isPlainObject(b.company) ? { ...b.company } : {};
      if (link(input.website) === null) delete input.website;
      const extra = await parseCompanyInput(input, { allowed: REGISTER_FIELDS }).catch(async () => {
        const kept = {};
        for (const k of REGISTER_FIELDS) {
          if (Object.prototype.hasOwnProperty.call(input, k)) Object.assign(kept, await parseCompanyInput({ [k]: input[k] }, { allowed: [k] }).catch(() => ({})));
        }
        return kept;
      });
      const company = await Company.create({ country: countryName(req.countryCode), ...extra, owner: member._id, name: d.companyName, slug: await uniqueSlug(Company, d.companyName) });
      await audit(req, { action: 'member.register', targetType: 'company', targetId: company._id, label: `${d.name} — ${d.companyName}`, actor: { type: 'member', id: String(member._id), email: d.email } });
      notifyAdmins(`Nouvelle inscription : ${d.companyName}`, [`${d.name}${d.position ? ` (${d.position})` : ''}`, `${d.email}${d.phone ? ` · ${d.phone}` : ''}`, 'La fiche est en brouillon : elle arrivera « en attente » dès que le membre la soumettra.']).catch((e) => console.error('[mail]', e.message));
    }
    const codeSent = await issueCode(member._id, d.lang);
    return res.status(201).json({ ok: true, codeSent });
  })
);

// Demande d'un code. Réponse identique que le compte existe ou non (aucune fuite d'adresses).
router.post(
  '/code',
  codeLimiter,
  requireTurnstile,
  asyncHandler(async (req, res) => {
    const email = clean(body(req).email, 200).toLowerCase();
    if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Adresse e-mail invalide.');
    if (!mailEnabled()) throw new HttpError(503, 'La connexion par e-mail n’est pas encore activée.');
    const m = await Member.findOne({ email, deletedAt: null, status: 'active' }).select('_id');
    if (m) await issueCode(m._id, langOf(body(req).lang));
    return res.json({ ok: true });
  })
);

router.post(
  '/verify',
  verifyLimiter,
  asyncHandler(async (req, res) => {
    const email = clean(body(req).email, 200).toLowerCase();
    const code = clean(body(req).code, 12).replace(/\D/g, '');
    const bad = () => new HttpError(400, 'Code incorrect ou expiré.');
    if (!EMAIL_RE.test(email) || code.length !== 6) throw bad();
    const m = await Member.findOne({ email, deletedAt: null, status: 'active' }).select('+loginCode.hash +loginCode.expiresAt +loginCode.tries');
    const lc = m?.loginCode;
    if (!m || !lc?.hash || !lc.expiresAt || lc.expiresAt.getTime() < Date.now() || (lc.tries || 0) >= CODE_MAX_TRIES) throw bad();
    if (!sameHash(hashCode('member', m._id, code), lc.hash)) {
      await Member.updateOne({ _id: m._id }, { $inc: { 'loginCode.tries': 1 } });
      throw bad();
    }
    const now = new Date();
    const updated = await Member.findOneAndUpdate(
      { _id: m._id },
      { $set: { lastLoginAt: now, lastSeenAt: now, verifiedAt: m.verifiedAt || now, 'loginCode.hash': '', 'loginCode.expiresAt': null, 'loginCode.tries': 0 }, $inc: { logins: 1 } },
      { new: true }
    );
    setMemberCookie(res, updated);
    await audit(req, { action: 'member.login', targetType: 'member', targetId: m._id, label: m.name, actor: { type: 'member', id: String(m._id), email: m.email } });
    return res.json({ ok: true, member: profileOf(updated) });
  })
);

router.post('/logout', accountLimiter, (_req, res) => {
  clearMemberCookie(res);
  res.json({ ok: true });
});

// ───────── Mon espace ─────────

const ownCompany = async (member) => {
  const c = await Company.findOne({ owner: member._id, deletedAt: null }).populate('sector', SECTOR_FIELDS).populate('otherSectors', SECTOR_FIELDS);
  if (!c) throw new HttpError(404, 'Aucune entreprise rattachée à votre compte. Contactez le club.');
  return c;
};
const approvedCompany = async (member) => {
  const c = await ownCompany(member);
  if (c.status !== 'approved') throw new HttpError(403, 'Votre entreprise doit d’abord être validée par le club.');
  return c;
};

router.get(
  '/me',
  accountLimiter,
  asyncHandler(async (req, res) => {
    const m = await readMember(req);
    if (!m) return res.json({ member: null });
    const [c, s] = await Promise.all([Company.findOne({ owner: m._id, deletedAt: null }).populate('sector', SECTOR_FIELDS).populate('otherSectors', SECTOR_FIELDS), getSettings()]);
    const required = s.membership?.requiredDocuments || [];
    const unread = c ? await BusinessRequest.countDocuments({ toCompany: c._id, status: 'new', deletedAt: null }) : 0;
    return res.json({
      member: profileOf(m),
      company: c ? companyView(c, 'owner') : null,
      missing: c && ['draft', 'rejected'].includes(c.status) ? missingForSubmission(c, required) : [],
      requiredDocuments: required.map((k) => ({ kind: k, label: DOC_LABELS[k] })),
      documentKinds: DOC_KINDS.map((k) => ({ kind: k, label: DOC_LABELS[k] })),
      memberTypes: MEMBER_TYPES.map((k) => ({ value: k, label: MEMBER_TYPE_LABELS[k] })),
      lockedFields: c?.status === 'approved' ? LOCKED_AFTER_APPROVAL : [],
      unreadRequests: unread,
      mailEnabled: mailEnabled(),
    });
  })
);

router.patch(
  '/me',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const b = body(req);
    const set = {};
    if (b.name !== undefined) set.name = clean(b.name, 120);
    if (b.phone !== undefined) set.phone = clean(b.phone, 40);
    if (b.position !== undefined) set.position = clean(b.position, 120);
    if (b.lang !== undefined) set.lang = langOf(b.lang);
    check([
      ['name', set.name === undefined || set.name.length >= 2, 'Nom requis.'],
      ['phone', !set.phone || PHONE_RE.test(set.phone), 'Téléphone invalide.'],
    ]);
    const m = await Member.findByIdAndUpdate(req.member._id, { $set: set }, { new: true, runValidators: true });
    res.json({ ok: true, member: profileOf(m) });
  })
);

// Ferme toutes les sessions ouvertes (autres appareils compris).
router.post(
  '/logout-all',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    await Member.updateOne({ _id: req.member._id }, { $inc: { tokenVersion: 1 } });
    clearMemberCookie(res);
    res.json({ ok: true });
  })
);

// Autorisation d'envoi direct des fichiers vers ce serveur (voir requireMemberOrUpload).
router.get(
  '/upload-token',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    res.json({ token: uploadToken(req.member), uploadUrl: `${env.publicOrigin}/api/member`, expiresInSeconds: UPLOAD_SECONDS });
  })
);

// ───────── Fiche de l'entreprise ─────────

router.get(
  '/company',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    res.json(companyView(await ownCompany(req.member), 'owner'));
  })
);

router.put(
  '/company',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    if (c.status === 'suspended') throw new HttpError(403, 'Fiche suspendue : contactez le club.');
    const allowed = c.status === 'approved' ? EDITABLE_FIELDS.filter((f) => !LOCKED_AFTER_APPROVAL.includes(f)) : EDITABLE_FIELDS;
    const data = await parseCompanyInput(req.body, { allowed });
    for (const [k, v] of Object.entries(data)) c.set(k, v);
    if (data.name && c.status !== 'approved') c.slug = await uniqueSlug(Company, data.name, c._id);
    await c.save();
    await audit(req, { action: 'company.update', targetType: 'company', targetId: c._id, label: c.name, details: { fields: Object.keys(data) } });
    const fresh = await ownCompany(req.member);
    res.json(companyView(fresh, 'owner'));
  })
);

// Soumission à la validation du club.
router.post(
  '/company/submit',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    if (!['draft', 'rejected'].includes(c.status)) throw new HttpError(400, c.status === 'pending' ? 'Votre fiche est déjà en cours d’examen.' : 'Votre fiche n’a pas besoin d’être soumise.');
    const s = await getSettings();
    const missing = missingForSubmission(c, s.membership?.requiredDocuments || []);
    if (missing.length) throw new HttpError(400, 'Fiche incomplète.', missing.map((m) => ({ path: 'fiche', message: m })));
    c.status = 'pending';
    c.submittedAt = new Date();
    c.rejectionReason = '';
    await c.save();
    await audit(req, { action: 'company.submit', targetType: 'company', targetId: c._id, label: c.name });
    notifyAdmins(`Fiche à valider : ${c.name}`, [`${req.member.name} (${req.member.email}) a soumis la fiche de « ${c.name} ».`, `${c.city || ''} ${c.country || ''}`.trim()]).catch((e) => console.error('[mail]', e.message));
    res.json(companyView(await ownCompany(req.member), 'owner'));
  })
);

const editableOrThrow = (c) => {
  if (c.status === 'suspended') throw new HttpError(403, 'Fiche suspendue : contactez le club.');
};

for (const field of ['logo', 'cover']) {
  router.post(
    `/company/${field}`,
    uploadLimiter,
    requireMemberOrUpload,
    imageUpload,
    asyncHandler(async (req, res) => {
      const c = await ownCompany(req.member);
      editableOrThrow(c);
      const f = readFile(req, ['jpg', 'png', 'webp']);
      c[field] = await uploadImage(f.buffer, `companies/${c._id}/${field}`);
      await c.save();
      await audit(req, { action: `company.${field}`, targetType: 'company', targetId: c._id, label: c.name });
      res.json(companyView(await ownCompany(req.member), 'owner'));
    })
  );
}

router.post(
  '/company/gallery',
  uploadLimiter,
  requireMemberOrUpload,
  imageUpload,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    editableOrThrow(c);
    if (c.gallery.length >= MAX_GALLERY) throw new HttpError(400, `Galerie limitée à ${MAX_GALLERY} images.`);
    const f = readFile(req, ['jpg', 'png', 'webp']);
    const img = await uploadImage(f.buffer, `companies/${c._id}/gallery`);
    c.gallery.push({ ...img, caption: clean(req.body?.caption, 200) });
    await c.save();
    res.json(companyView(await ownCompany(req.member), 'owner'));
  })
);

router.delete(
  '/company/gallery/:gid',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    editableOrThrow(c);
    const g = isId(req.params.gid) ? c.gallery.id(req.params.gid) : null;
    if (!g) throw new HttpError(404, 'Image introuvable.');
    g.deleteOne();
    await c.save();
    res.json(companyView(await ownCompany(req.member), 'owner'));
  })
);

// Pièces justificatives (privées).
router.post(
  '/company/documents',
  uploadLimiter,
  requireMemberOrUpload,
  documentUpload,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    editableOrThrow(c);
    const kind = DOC_KINDS.includes(req.body?.kind) ? req.body.kind : null;
    if (!kind) throw new HttpError(400, 'Type de pièce inconnu.');
    if (c.documents.length >= MAX_DOCS) throw new HttpError(400, `Limite de ${MAX_DOCS} pièces atteinte.`);
    const f = readFile(req, ['pdf', 'jpg', 'png', 'webp']);
    const up = await uploadPrivateDocument(f.buffer, f.format, `companies/${c._id}/documents`);
    c.documents.push({ kind, label: clean(req.body?.label, 160) || DOC_LABELS[kind], fileName: f.name, ...up, status: 'pending', uploadedBy: 'member' });
    await c.save();
    await audit(req, { action: 'company.document.add', targetType: 'company', targetId: c._id, label: `${c.name} — ${DOC_LABELS[kind]}` });
    res.status(201).json(companyView(await ownCompany(req.member), 'owner'));
  })
);

router.get(
  '/company/documents/:docId/url',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    const d = isId(req.params.docId) ? c.documents.id(req.params.docId) : null;
    if (!d) throw new HttpError(404, 'Pièce introuvable.');
    res.json({ url: privateDocumentUrl(d, { download: req.query.download === '1' }), expiresInSeconds: 600 });
  })
);

router.delete(
  '/company/documents/:docId',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    editableOrThrow(c);
    const d = isId(req.params.docId) ? c.documents.id(req.params.docId) : null;
    if (!d) throw new HttpError(404, 'Pièce introuvable.');
    if (c.status === 'pending') throw new HttpError(400, 'Fiche en cours d’examen : les pièces ne peuvent pas être retirées.');
    if (d.status === 'accepted' && c.status === 'approved') throw new HttpError(400, 'Une pièce validée ne peut être retirée que par le club.');
    const info = { kind: d.kind, publicId: d.publicId };
    d.deleteOne();
    await c.save();
    await audit(req, { action: 'company.document.remove', targetType: 'company', targetId: c._id, label: `${c.name} — ${DOC_LABELS[info.kind]}`, details: info });
    res.json(companyView(await ownCompany(req.member), 'owner'));
  })
);

// ───────── Opportunités de mon entreprise ─────────

function parseOpportunity(raw) {
  const b = raw && typeof raw === 'object' ? raw : {};
  const en = b.translations?.en && typeof b.translations.en === 'object' ? b.translations.en : {};
  const d = {
    type: b.type,
    stage: STAGES.includes(b.stage) ? b.stage : 'idee',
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
    ['type', OPPORTUNITY_TYPES.includes(d.type), 'Type d’opportunité inconnu.'],
    ['title', d.title.length >= 4, 'Titre trop court.'],
    ['description', d.description.length >= 20, 'Description trop courte (20 caractères minimum).'],
    ['deadline', !d.deadline || !Number.isNaN(d.deadline.getTime()), 'Date limite invalide.'],
  ]);
  return d;
}

router.get(
  '/opportunities',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    const items = await Opportunity.find({ company: c._id, deletedAt: null }).sort({ createdAt: -1 }).populate('sector', SECTOR_FIELDS);
    res.json({ items, types: OPPORTUNITY_TYPES.map((t) => ({ value: t, label: OPPORTUNITY_LABELS[t] })), stages: STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] })) });
  })
);

router.post(
  '/opportunities',
  formLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await approvedCompany(req.member);
    const s = await getSettings();
    const moderated = s.membership?.moderateOpportunities !== false;
    const o = await Opportunity.create({ ...parseOpportunity(req.body), company: c._id, status: moderated ? 'pending' : 'published', publishedAt: moderated ? null : new Date() });
    await audit(req, { action: 'opportunity.create', targetType: 'opportunity', targetId: o._id, label: `${c.name} — ${o.title}` });
    if (moderated) notifyAdmins(`Opportunité à valider : ${o.title}`, [`Publiée par « ${c.name} ».`]).catch((e) => console.error('[mail]', e.message));
    res.status(201).json(o);
  })
);

const ownOpportunity = async (member, id) => {
  const c = await ownCompany(member);
  const o = isId(id) ? await Opportunity.findOne({ _id: id, company: c._id, deletedAt: null }) : null;
  if (!o) throw new HttpError(404, 'Opportunité introuvable.');
  return { c, o };
};

router.put(
  '/opportunities/:id',
  formLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const { c, o } = await ownOpportunity(req.member, req.params.id);
    if (c.status !== 'approved') throw new HttpError(403, 'Votre entreprise doit être validée.');
    Object.assign(o, parseOpportunity(req.body));
    const s = await getSettings();
    // Une opportunité modifiée repasse en relecture si la modération est active.
    if (s.membership?.moderateOpportunities !== false && o.status !== 'closed') {
      o.status = 'pending';
      o.publishedAt = null;
    }
    await o.save();
    await audit(req, { action: 'opportunity.update', targetType: 'opportunity', targetId: o._id, label: o.title });
    res.json(o);
  })
);

router.post(
  '/opportunities/:id/close',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const { o } = await ownOpportunity(req.member, req.params.id);
    o.status = 'closed';
    await o.save();
    res.json(o);
  })
);

router.delete(
  '/opportunities/:id',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const { o } = await ownOpportunity(req.member, req.params.id);
    o.deletedAt = new Date();
    await o.save();
    await audit(req, { action: 'opportunity.delete', targetType: 'opportunity', targetId: o._id, label: o.title });
    res.json({ ok: true });
  })
);

// ───────── Mises en relation ─────────

const brView = (r, companyId) => ({
  id: String(r._id),
  ref: r.ref,
  direction: String(r.toCompany?._id || r.toCompany) === String(companyId) ? 'inbox' : 'sent',
  from: r.fromCompany?.name ? { name: r.fromCompany.name, slug: r.fromCompany.slug, logo: r.fromCompany.logo?.url || '' } : null,
  fromMember: r.fromMember?.name ? { name: r.fromMember.name, email: r.fromMember.email, phone: r.fromMember.phone || '' } : null,
  to: r.toCompany?.name ? { name: r.toCompany.name, slug: r.toCompany.slug, logo: r.toCompany.logo?.url || '' } : null,
  opportunity: r.opportunity?.title ? { id: String(r.opportunity._id), title: r.opportunity.title } : null,
  subject: r.subject,
  message: r.message,
  status: r.status,
  createdAt: r.createdAt,
  readAt: r.readAt,
});
const populateBr = (q) =>
  q.populate('fromCompany', 'name slug logo').populate('toCompany', 'name slug logo').populate('fromMember', 'name email phone').populate('opportunity', 'title');

router.get(
  '/requests',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    const box = req.query.box === 'sent' ? 'sent' : 'inbox';
    const filter = { deletedAt: null, ...(box === 'sent' ? { fromCompany: c._id } : { toCompany: c._id }), ...(box === 'inbox' ? { status: T({ $ne: 'archived' }) } : {}) };
    const items = await populateBr(BusinessRequest.find(filter).sort({ createdAt: -1 }).limit(200));
    res.json({ box, items: items.map((r) => brView(r, c._id)) });
  })
);

router.get(
  '/requests/:id',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    const r = isId(req.params.id) ? await populateBr(BusinessRequest.findOne({ _id: req.params.id, deletedAt: null, $or: T([{ fromCompany: c._id }, { toCompany: c._id }]) })) : null;
    if (!r) throw new HttpError(404, 'Demande introuvable.');
    if (String(r.toCompany._id) === String(c._id) && r.status === 'new') {
      r.status = 'read';
      r.readAt = new Date();
      await r.save();
    }
    res.json(brView(r, c._id));
  })
);

router.patch(
  '/requests/:id',
  accountLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const c = await ownCompany(req.member);
    const status = ['read', 'replied', 'archived'].includes(body(req).status) ? body(req).status : null;
    if (!status) throw new HttpError(400, 'Statut inconnu.');
    const r = isId(req.params.id) ? await BusinessRequest.findOneAndUpdate({ _id: req.params.id, toCompany: c._id, deletedAt: null }, { $set: { status } }, { new: true }) : null;
    if (!r) throw new HttpError(404, 'Demande introuvable.');
    res.json({ ok: true, status: r.status });
  })
);

router.post(
  '/requests',
  formLimiter,
  requireMember,
  asyncHandler(async (req, res) => {
    const from = await approvedCompany(req.member);
    const b = body(req);
    const key = clean(String(b.toCompany || ''), 180);
    const to = await Company.findOne({ status: 'approved', deletedAt: null, ...(isId(key) ? { _id: key } : { slug: key.toLowerCase() }) }).populate('owner', 'email name');
    if (!to) throw new HttpError(404, 'Entreprise destinataire introuvable.');
    if (String(to._id) === String(from._id)) throw new HttpError(400, 'Vous ne pouvez pas vous écrire à vous-même.');
    let opportunity = null;
    if (b.opportunity) {
      opportunity = isId(String(b.opportunity)) ? await Opportunity.findOne({ _id: b.opportunity, company: to._id, status: 'published', deletedAt: null }) : null;
      if (!opportunity) throw new HttpError(404, 'Opportunité introuvable.');
    }
    const d = { subject: clean(b.subject, 200) || (opportunity ? `À propos de : ${opportunity.title}` : ''), message: text(b.message, 5000) };
    check([
      ['subject', d.subject.length >= 3, 'Objet requis.'],
      ['message', d.message.length >= 20, 'Message trop court (20 caractères minimum).'],
    ]);
    const ref = `R${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const r = await BusinessRequest.create({ ref, fromCompany: from._id, fromMember: req.member._id, toCompany: to._id, opportunity: opportunity?._id || null, ...d });
    const recipients = [...new Set([to.email, to.owner?.email].filter((e) => e && EMAIL_RE.test(e)))];
    if (recipients.length && mailEnabled()) {
      try {
        await sendBusinessRequest({ to: recipients, toCompany: to.name, fromCompany: from.name, fromName: req.member.name, subject: d.subject, message: d.message, replyTo: req.member.email, ref });
        r.emailSent = true;
        await r.save();
      } catch (err) {
        console.error('[mail] mise en relation :', err.message);
      }
    }
    await audit(req, { action: 'request.create', targetType: 'request', targetId: r._id, label: `${from.name} → ${to.name}` });
    res.status(201).json({ ok: true, ref, emailSent: r.emailSent });
  })
);

export default router;
