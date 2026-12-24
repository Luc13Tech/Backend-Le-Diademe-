import { Router } from 'express';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { requireTurnstile } from '../middleware/cloudflare.js';
import { formLimiter, trackLimiter } from '../middleware/rateLimit.js';
import { Company, MEMBER_TYPES, MEMBER_TYPE_LABELS } from '../models/Company.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { Banner, ClubSection, Event, Faq, News, Page, Sector, Value } from '../models/content.js';
import { OPPORTUNITY_LABELS, OPPORTUNITY_TYPES, Opportunity, STAGES, STAGE_LABELS } from '../models/Opportunity.js';
import { audit } from '../services/audit.js';
import { companyView, DIRECTORY_SORT, FEATURED_SORT, QUEUE_SORT } from '../services/companyService.js';
import { companySeo, eventJsonLd, homeSeo, newsSeo, pageSeo, siteRobots, sitemapXml } from '../services/seo.js';
import { notifyAdmins } from '../services/mailer.js';
import { readMember } from '../services/memberSession.js';
import { getSettings, publicSettings } from '../services/settingsService.js';
import { isBot, trackView } from '../services/statsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { countryName } from '../utils/countries.js';
import { HttpError } from '../utils/httpError.js';
import { EMAIL_RE, PHONE_RE, body, check, clean, escapeRe, isId, pageOf, text } from '../utils/validate.js';

/** Lecture publique du contenu du club. */
const router = Router();
const T = (x) => mongoose.trusted(x);
const LIVE_COMPANY = { status: 'approved', deletedAt: null };
const langQ = (req) => (req.query.lang === 'en' ? 'en' : 'fr');
const SECTOR_FIELDS = 'name icon';
const CARD_FIELDS = 'name slug acronym memberType logo cover sector sectorOther city country tagline verified featured consortium approvedAt order';

const activeNow = () => {
  const now = new Date();
  return {
    active: true,
    deletedAt: null,
    $and: [{ $or: [{ startsAt: null }, { startsAt: T({ $lte: now }) }] }, { $or: [{ endsAt: null }, { endsAt: T({ $gte: now }) }] }],
  };
};

/** Le visiteur peut-il voir l'annuaire complet ? (membre connecté, ou annuaire ouvert à tous) */
async function viewer(req) {
  const [s, member] = await Promise.all([getSettings(), readMember(req)]);
  const requiresLogin = s.membership?.directoryRequiresLogin !== false;
  return { settings: s, member, full: Boolean(member) || !requiresLogin, requiresLogin };
}

const oppView = (o, full) => ({
  id: String(o._id),
  type: o.type,
  typeLabel: OPPORTUNITY_LABELS[o.type],
  stage: o.stage || 'idee',
  stageLabel: STAGE_LABELS[o.stage || 'idee'],
  title: o.title,
  summary: o.summary,
  translations: o.translations,
  sector: o.sector?.name ? { id: String(o.sector._id), name: o.sector.name } : null,
  location: o.location,
  deadline: o.deadline,
  publishedAt: o.publishedAt,
  company: o.company ? companyView(o.company, 'card') : null,
  ...(full ? { description: o.description, budget: o.budget, views: o.views } : {}),
});

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    res.json(publicSettings(await getSettings(), { turnstileSiteKey: env.cloudflare.turnstileSiteKey }));
  })
);

// Accueil : tout ce qu'il faut en une seule requête.
router.get(
  '/home',
  asyncHandler(async (req, res) => {
    const v = await viewer(req);
    const now = new Date();
    const [
      companiesCount, countries, sectors, sectorCounts, oppCount, consortium, featured, latest, banners, values, news, events, opportunities,
    ] = await Promise.all([
      Company.countDocuments(LIVE_COMPANY),
      Company.distinct('country', LIVE_COMPANY),
      Sector.find({ active: true, deletedAt: null }).sort({ order: 1 }).lean(),
      Company.aggregate([{ $match: LIVE_COMPANY }, { $group: { _id: '$sector', n: { $sum: 1 } } }]),
      Opportunity.countDocuments({ status: 'published', deletedAt: null }),
      Company.find({ ...LIVE_COMPANY, consortium: true }).sort(QUEUE_SORT).limit(40).select(CARD_FIELDS).populate('sector', SECTOR_FIELDS),
      Company.find({ ...LIVE_COMPANY, featured: true }).sort(FEATURED_SORT).limit(12).select(CARD_FIELDS).populate('sector', SECTOR_FIELDS),
      Company.find(LIVE_COMPANY).sort({ approvedAt: -1 }).limit(8).select(CARD_FIELDS).populate('sector', SECTOR_FIELDS),
      Banner.find(activeNow()).sort({ order: 1 }).lean(),
      Value.find({ active: true, deletedAt: null }).sort({ order: 1 }).lean(),
      News.find({ active: true, deletedAt: null, publishedAt: T({ $lte: now }) }).sort({ publishedAt: -1 }).limit(3).select('title slug excerpt cover publishedAt').lean(),
      Event.find({ active: true, deletedAt: null, $or: [{ startsAt: T({ $gte: now }) }, { endsAt: T({ $gte: now }) }] }).sort({ startsAt: 1 }).limit(4).lean(),
      Opportunity.find({ status: 'published', deletedAt: null }).sort({ publishedAt: -1 }).limit(6).populate({ path: 'company', select: CARD_FIELDS, match: LIVE_COMPANY }).populate('sector', SECTOR_FIELDS),
    ]);
    const counts = Object.fromEntries(sectorCounts.map((r) => [String(r._id), r.n]));
    res.json({
      settings: publicSettings(v.settings, { turnstileSiteKey: env.cloudflare.turnstileSiteKey }),
      stats: { companies: companiesCount, countries: countries.filter(Boolean).length, sectors: sectors.filter((s) => counts[String(s._id)]).length, opportunities: oppCount },
      sectors: sectors.map((s) => ({ id: String(s._id), name: s.name, icon: s.icon, description: s.description, companies: counts[String(s._id)] || 0 })),
      consortium: consortium.map((c) => companyView(c, 'card')),
      featured: featured.map((c) => companyView(c, 'card')),
      latest: latest.map((c) => companyView(c, 'card')),
      banners: banners.map((b) => ({ id: String(b._id), title: b.title, image: b.image?.url || '', link: b.link })),
      values: values.map((x) => ({ id: String(x._id), icon: x.icon, title: x.title, text: x.text })),
      news: news.map((n) => ({ id: String(n._id), slug: n.slug, title: n.title, excerpt: n.excerpt, cover: n.cover?.url || '', publishedAt: n.publishedAt })),
      events: events.map((e) => ({ id: String(e._id), title: e.title, startsAt: e.startsAt, endsAt: e.endsAt, place: e.place, cover: e.cover?.url || '', membersOnly: e.membersOnly })),
      opportunities: opportunities.filter((o) => o.company).map((o) => oppView(o, false)),
      viewer: { loggedIn: Boolean(v.member), fullAccess: v.full },
      seo: { ...homeSeo(v.settings, langQ(req)), jsonLd: [...homeSeo(v.settings, langQ(req)).jsonLd, ...events.map((e) => eventJsonLd(e, v.settings))] },
    });
  })
);

router.get(
  '/sectors',
  asyncHandler(async (_req, res) => {
    const [sectors, counts] = await Promise.all([
      Sector.find({ active: true, deletedAt: null }).sort({ order: 1 }).lean(),
      Company.aggregate([{ $match: LIVE_COMPANY }, { $group: { _id: '$sector', n: { $sum: 1 } } }]),
    ]);
    const m = Object.fromEntries(counts.map((r) => [String(r._id), r.n]));
    res.json(sectors.map((s) => ({ id: String(s._id), name: s.name, icon: s.icon, description: s.description, companies: m[String(s._id)] || 0 })));
  })
);

// Annuaire : cartes des entreprises validées (visibles de tous), filtres et pagination.
router.get(
  '/companies',
  asyncHandler(async (req, res) => {
    const filter = { ...LIVE_COMPANY };
    if (isId(req.query.sector)) filter.$or = T([{ sector: new mongoose.Types.ObjectId(req.query.sector) }, { otherSectors: new mongoose.Types.ObjectId(req.query.sector) }]);
    const country = clean(req.query.country, 80);
    if (country) filter.country = country;
    const city = clean(req.query.city, 80);
    if (city) filter.city = city;
    if (req.query.consortium === '1') filter.consortium = true;
    if (req.query.featured === '1') filter.featured = true;
    if (MEMBER_TYPES.includes(req.query.type)) filter.memberType = req.query.type;
    const q = clean(req.query.q, 80);
    if (q) {
      const re = new RegExp(escapeRe(q), 'i');
      filter.$and = T([{ $or: [{ name: re }, { acronym: re }, { city: re }, { 'tagline.fr': re }, { 'tagline.en': re }, { services: re }, { sectorOther: re }] }]);
    }
    const limit = Math.min(48, Math.max(6, Number.parseInt(req.query.limit, 10) || 24));
    const page = pageOf(req.query.page);
    const sort = req.query.sort === 'name' ? { name: 1 } : req.query.sort === 'recent' ? { approvedAt: -1 } : DIRECTORY_SORT;
    const [items, total, countries] = await Promise.all([
      Company.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).select(CARD_FIELDS).populate('sector', SECTOR_FIELDS),
      Company.countDocuments(filter),
      Company.distinct('country', LIVE_COMPANY),
    ]);
    res.json({ items: items.map((c) => companyView(c, 'card')), total, page, pages: Math.max(1, Math.ceil(total / limit)), countries: countries.filter(Boolean).sort(), memberTypes: MEMBER_TYPES.map((k) => ({ value: k, label: MEMBER_TYPE_LABELS[k] })) });
  })
);

// Fiche d'une entreprise : complète pour un membre connecté, sans coordonnées sinon.
router.get(
  '/companies/:slug',
  asyncHandler(async (req, res) => {
    const slug = clean(req.params.slug, 180).toLowerCase();
    if (!/^[a-z0-9-]+$/.test(slug)) throw new HttpError(404, 'Entreprise introuvable.');
    const v = await viewer(req);
    const c = await Company.findOne({ ...LIVE_COMPANY, slug }).populate('sector', SECTOR_FIELDS).populate('otherSectors', SECTOR_FIELDS);
    if (!c) throw new HttpError(404, 'Entreprise introuvable.');
    if (!v.member || String(c.owner) !== String(v.member._id)) Company.updateOne({ _id: c._id }, { $inc: { views: 1 } }).catch(() => {});
    const opportunities = v.full
      ? await Opportunity.find({ company: c._id, status: 'published', deletedAt: null }).sort({ publishedAt: -1 }).limit(10).populate('sector', SECTOR_FIELDS)
      : [];
    res.json({
      company: companyView(c, v.full ? 'member' : 'public'),
      opportunities: opportunities.map((o) => oppView(o, true)),
      viewer: { loggedIn: Boolean(v.member), fullAccess: v.full, isOwner: Boolean(v.member && String(c.owner) === String(v.member._id)) },
      seo: companySeo(c, v.settings, langQ(req)),
    });
  })
);

// Opportunités d'affaires : réservées aux membres connectés si l'annuaire est réservé.
router.get(
  '/opportunities',
  asyncHandler(async (req, res) => {
    const v = await viewer(req);
    const filter = { status: 'published', deletedAt: null };
    if (OPPORTUNITY_TYPES.includes(req.query.type)) filter.type = req.query.type;
    if (STAGES.includes(req.query.stage)) filter.stage = req.query.stage;
    if (isId(req.query.sector)) filter.sector = req.query.sector;
    const q = clean(req.query.q, 80);
    if (q) {
      const re = new RegExp(escapeRe(q), 'i');
      filter.$or = T([{ title: re }, { summary: re }, { location: re }]);
    }
    const limit = 20;
    const page = pageOf(req.query.page);
    const [items, total] = await Promise.all([
      // File d'attente : chaque nouvelle opportunité se place derrière celles déjà publiées.
      Opportunity.find(filter).sort({ publishedAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).populate({ path: 'company', select: CARD_FIELDS, match: LIVE_COMPANY, populate: { path: 'sector', select: SECTOR_FIELDS } }).populate('sector', SECTOR_FIELDS),
      Opportunity.countDocuments(filter),
    ]);
    res.json({
      items: items.filter((o) => o.company).map((o) => oppView(o, v.full)),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / limit)),
      types: OPPORTUNITY_TYPES.map((t) => ({ value: t, label: OPPORTUNITY_LABELS[t] })),
      stages: STAGES.map((s) => ({ value: s, label: STAGE_LABELS[s] })),
      viewer: { loggedIn: Boolean(v.member), fullAccess: v.full },
    });
  })
);

router.get(
  '/opportunities/:id',
  asyncHandler(async (req, res) => {
    if (!isId(req.params.id)) throw new HttpError(404, 'Opportunité introuvable.');
    const v = await viewer(req);
    const o = await Opportunity.findOne({ _id: req.params.id, status: 'published', deletedAt: null })
      .populate({ path: 'company', select: CARD_FIELDS, match: LIVE_COMPANY, populate: { path: 'sector', select: SECTOR_FIELDS } })
      .populate('sector', SECTOR_FIELDS);
    if (!o || !o.company) throw new HttpError(404, 'Opportunité introuvable.');
    if (v.full) Opportunity.updateOne({ _id: o._id }, { $inc: { views: 1 } }).catch(() => {});
    res.json({ opportunity: oppView(o, v.full), viewer: { loggedIn: Boolean(v.member), fullAccess: v.full } });
  })
);

router.get(
  '/news',
  asyncHandler(async (req, res) => {
    const filter = { active: true, deletedAt: null, publishedAt: T({ $lte: new Date() }) };
    const limit = 12;
    const page = pageOf(req.query.page);
    const [items, total] = await Promise.all([
      // File d'attente : chaque nouvelle actualité se place derrière celles déjà publiées.
      News.find(filter).sort({ publishedAt: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).select('title slug excerpt cover publishedAt').lean(),
      News.countDocuments(filter),
    ]);
    res.json({ items: items.map((n) => ({ id: String(n._id), slug: n.slug, title: n.title, excerpt: n.excerpt, cover: n.cover?.url || '', publishedAt: n.publishedAt })), total, page, pages: Math.max(1, Math.ceil(total / limit)) });
  })
);

router.get(
  '/news/:slug',
  asyncHandler(async (req, res) => {
    const n = await News.findOne({ slug: clean(req.params.slug, 180).toLowerCase(), active: true, deletedAt: null, publishedAt: T({ $lte: new Date() }) }).lean();
    if (!n) throw new HttpError(404, 'Article introuvable.');
    res.json({ id: String(n._id), slug: n.slug, title: n.title, excerpt: n.excerpt, body: n.body, cover: n.cover?.url || '', publishedAt: n.publishedAt, seo: newsSeo(n, await getSettings(), langQ(req)) });
  })
);

router.get(
  '/events',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const past = req.query.past === '1';
    const filter = { active: true, deletedAt: null, ...(past ? { startsAt: T({ $lt: now }) } : { $or: [{ startsAt: T({ $gte: now }) }, { endsAt: T({ $gte: now }) }] }) };
    const items = await Event.find(filter).sort({ startsAt: past ? -1 : 1 }).limit(50).lean();
    res.json(items.map((e) => ({ id: String(e._id), title: e.title, description: e.description, startsAt: e.startsAt, endsAt: e.endsAt, place: e.place, cover: e.cover?.url || '', registrationLink: e.registrationLink, membersOnly: e.membersOnly })));
  })
);

router.get(
  '/pages/:key',
  asyncHandler(async (req, res) => {
    const p = await Page.findOne({ key: clean(req.params.key, 60).toLowerCase(), active: true, deletedAt: null }).lean();
    if (!p) throw new HttpError(404, 'Page introuvable.');
    res.json({ key: p.key, title: p.title, body: p.body, cover: p.cover?.url || '', updatedAt: p.updatedAt, seo: pageSeo(p, await getSettings(), langQ(req)) });
  })
);

router.get(
  '/faq',
  asyncHandler(async (_req, res) => {
    const items = await Faq.find({ active: true, deletedAt: null }).sort({ order: 1 }).lean();
    res.json(items.map((f) => ({ id: String(f._id), question: f.question, answer: f.answer })));
  })
);

// Page « Le club » : dossier institutionnel, section par section.
router.get(
  '/club',
  asyncHandler(async (_req, res) => {
    const items = await ClubSection.find({ active: true, deletedAt: null }).sort({ order: 1, createdAt: 1 }).lean();
    const pick = ['key', 'layout', 'number', 'kicker', 'title', 'intro', 'body', 'quote', 'itemsTitle', 'items', 'items2Title', 'items2', 'ctaLabel', 'ctaLink'];
    res.json({ sections: items.map((s) => ({ id: String(s._id), ...Object.fromEntries(pick.map((k) => [k, s[k]])), image: s.image?.url || '' })) });
  })
);

// Données du plan du site (sitemap.xml généré par le site).
router.get(
  '/sitemap',
  asyncHandler(async (_req, res) => {
    const [companies, news, pages] = await Promise.all([
      Company.find(LIVE_COMPANY).select('slug updatedAt').lean(),
      News.find({ active: true, deletedAt: null, publishedAt: T({ $lte: new Date() }) }).select('slug updatedAt').lean(),
      Page.find({ active: true, deletedAt: null }).select('key updatedAt').lean(),
    ]);
    res.set('Cache-Control', 'public, max-age=3600');
    res.json({ companies: companies.map((c) => ({ slug: c.slug, updatedAt: c.updatedAt })), news: news.map((n) => ({ slug: n.slug, updatedAt: n.updatedAt })), pages: pages.map((p) => ({ key: p.key, updatedAt: p.updatedAt })) });
  })
);

// sitemap.xml et robots.txt du site (le site les sert à sa racine par une réécriture Vercel).
router.get(
  '/sitemap.xml',
  asyncHandler(async (_req, res) => {
    const [companies, news, pages] = await Promise.all([
      Company.find(LIVE_COMPANY).select('slug updatedAt').lean(),
      News.find({ active: true, deletedAt: null, publishedAt: T({ $lte: new Date() }) }).select('slug updatedAt').lean(),
      Page.find({ active: true, deletedAt: null }).select('key updatedAt').lean(),
    ]);
    res.set('Cache-Control', 'public, max-age=3600');
    res.type('application/xml').send(sitemapXml({ companies, news, pages }));
  })
);
router.get('/robots.txt', (_req, res) => res.set('Cache-Control', 'public, max-age=86400').type('text/plain').send(siteRobots()));

// Champ piège : rempli uniquement par les robots.
// Champ piège invisible (anti-robots). Nom volontairement neutre : le remplissage automatique des navigateurs ne le touche pas.
const isTrap = (b) => typeof b.hp_check === 'string' && b.hp_check.trim() !== '';

// Formulaire de contact du club.
router.post(
  '/contact',
  formLimiter,
  requireTurnstile,
  asyncHandler(async (req, res) => {
    const b = body(req);
    if (isTrap(b)) return res.status(201).json({ ok: true, ref: '' });
    const d = {
      name: clean(b.name, 120),
      email: clean(b.email, 200).toLowerCase(),
      phone: clean(b.phone, 40),
      company: clean(b.company, 160),
      subject: clean(b.subject, 200),
      message: text(b.message, 5000),
      lang: b.lang === 'en' ? 'en' : 'fr',
    };
    check([
      ['name', d.name.length >= 2, 'Nom requis.'],
      ['email', EMAIL_RE.test(d.email), 'E-mail invalide.'],
      ['phone', !d.phone || PHONE_RE.test(d.phone), 'Téléphone invalide.'],
      ['message', d.message.length >= 5, 'Message trop court.'],
    ]);
    const member = await readMember(req);
    const ref = `C${new Date().toISOString().slice(2, 10).replace(/-/g, '')}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const msg = await ContactMessage.create({ ...d, ref, country: countryName(req.countryCode), member: member?._id || null });
    await audit(req, { action: 'contact.create', targetType: 'message', targetId: msg._id, label: `${d.name} — ${d.subject || 'Message'}`, actor: { type: member ? 'member' : 'system', id: member ? String(member._id) : '', email: d.email } });
    notifyAdmins(`Nouveau message de ${d.name}`, [`${d.subject || 'Sans objet'}`, d.message, `${d.email}${d.phone ? ` · ${d.phone}` : ''}`]).catch((e) => console.error('[mail]', e.message));
    return res.status(201).json({ ok: true, ref });
  })
);

// Page vue / présence (toutes les 60 s tant que la page est ouverte).
router.post(
  '/track',
  trackLimiter,
  asyncHandler(async (req, res) => {
    const b = body(req);
    const vid = typeof b.vid === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(b.vid) ? b.vid : '';
    const path = typeof b.path === 'string' && /^\/[A-Za-z0-9/_\-.]{0,120}$/.test(b.path) ? b.path.replace(/\/+$/, '') || '/' : '';
    const ua = req.get('user-agent') || '';
    if (!vid || !path || isBot(ua)) return res.status(204).end();
    const member = await readMember(req);
    await trackView({
      vid,
      path,
      ref: typeof b.ref === 'string' && b.ref.length <= 500 ? b.ref : '',
      lang: b.lang === 'en' ? 'en' : 'fr',
      w: Number(b.w) || 0,
      ua,
      countryCode: req.countryCode,
      memberId: member?._id || null,
      ping: b.ping === true,
    });
    return res.status(204).end();
  })
);

export default router;
