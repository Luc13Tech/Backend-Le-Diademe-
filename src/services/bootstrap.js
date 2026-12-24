import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { AdminUser } from '../models/AdminUser.js';
import { ClubSection, Faq, Page, Sector, Value } from '../models/content.js';
import { Company } from '../models/Company.js';
import { CHARTER_FULL_EN, CHARTER_FULL_FR } from '../data/charter.js';
import { CHARTER_TEXT, CHARTER_TEXT_EN, CLUB_INTRO, DOSSIER_SECTIONS, DOSSIER_SECTORS, DOSSIER_VALUES } from '../data/dossier.js';
import { Settings } from '../models/Settings.js';
import { AuditLog } from '../models/AuditLog.js';
import { audit } from './audit.js';
import { missingForSubmission } from './companyService.js';
import { cloudinaryReady, purgePrivateDocuments } from './media.js';
import { notifyAdmins } from './mailer.js';
import { checkPasswordStrength } from '../utils/password.js';

/**
 * Premier démarrage :
 * 1. premier super-administrateur (ADMIN_EMAIL / ADMIN_PASSWORD) s'il n'en existe aucun ;
 * 2. paramètres du club (identité de départ, tout reste modifiable) ;
 * 3. secteurs d'activité et pages de texte vides, seulement si la base n'en contient aucun.
 * Rien d'existant n'est jamais écrasé.
 */
export async function bootstrapAdmin() {
  const { email, password, reset } = env.admin;
  const count = await AdminUser.countDocuments();
  if (count > 0 && !reset) return;
  if (!email || !password) {
    if (count === 0) console.warn('[admin] Aucun administrateur : renseignez ADMIN_EMAIL et ADMIN_PASSWORD dans Render puis redémarrez.');
    return;
  }
  const issues = checkPasswordStrength(password);
  if (issues.length) {
    console.error(`[admin] ADMIN_PASSWORD refusé : ${issues.join(', ')}.`);
    return;
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const existing = await AdminUser.findOne({ email });
  if (existing && reset) {
    existing.passwordHash = passwordHash;
    existing.tokenVersion += 1;
    existing.failedAttempts = 0;
    existing.lockUntil = null;
    existing.active = true;
    await existing.save();
    console.log(`[admin] Mot de passe de ${email} réinitialisé. Retirez ADMIN_PASSWORD et ADMIN_RESET de Render.`);
  } else if (!existing) {
    await AdminUser.create({ email, passwordHash, role: 'superadmin', name: 'Super-administrateur', createdBy: 'démarrage' });
    console.log(`[admin] Super-administrateur ${email} créé. Retirez ADMIN_PASSWORD de Render.`);
  }
}

// Secteurs proposés au tout premier démarrage d'avant le dossier institutionnel (pour la mise à jour ci-dessous).
const OLD_SECTORS = [
  ['BTP et construction', 'Construction & public works', 'building'],
  ['Immobilier et promotion', 'Real estate & development', 'home'],
  ['Transport et logistique', 'Transport & logistics', 'truck'],
  ['Mines et industrie', 'Mining & industry', 'factory'],
  ['Agriculture et agro-industrie', 'Agriculture & agribusiness', 'leaf'],
  ['Énergie et environnement', 'Energy & environment', 'zap'],
  ['Conseil, finance et investissement', 'Consulting, finance & investment', 'chart'],
  ['Technologies et numérique', 'Technology & digital', 'cpu'],
  ['Commerce et distribution', 'Trade & distribution', 'shop'],
  ['Sport et infrastructures sportives', 'Sport & sports facilities', 'trophy'],
  ['Services aux entreprises', 'Business services', 'briefcase'],
];

const PAGES = [
  ['a-propos', 'À propos du club', 'About the club'],
  ['charte', 'Charte des membres', 'Members’ charter'],
  ['mentions-legales', 'Mentions légales', 'Legal notice'],
  ['confidentialite', 'Politique de confidentialité', 'Privacy policy'],
];

export async function bootstrapContent() {
  if (!(await Settings.exists({ _id: 'main' }))) {
    await Settings.create({
      _id: 'main',
      club: { name: 'Le Diadème', tagline: { fr: 'Club d’affaires', en: 'Business club' } },
      consortium: { name: 'Hassaman State' },
      founder: { name: 'Pape Assane NDOYE', title: { fr: 'Fondateur du club', en: 'Founder of the club' } },
      home: {
        heroTitle: { fr: 'Le Diadème, le club d’affaires des entreprises partenaires', en: 'Le Diadème, the business club of partner companies' },
        heroSubtitle: {
          fr: 'Rejoignez le réseau des entreprises membres du club : visibilité, mises en relation et opportunités d’affaires.',
          en: 'Join the club’s network of member companies: visibility, introductions and business opportunities.',
        },
        ctaJoin: { fr: 'Inscrire mon entreprise', en: 'Register my company' },
        ctaDirectory: { fr: 'Découvrir les membres', en: 'Discover the members' },
      },
      contact: { phone: '+221 33 838 43 50', whatsapp: '+221 77 972 92 92', address: 'Almadies', city: 'Dakar', country: 'Sénégal' },
    });
    console.log('[init] Paramètres du club créés (modifiables dans l’administration).');
  }
  if ((await Sector.countDocuments()) === 0) {
    await Sector.insertMany(DOSSIER_SECTORS.map(([fr, en, icon, d, dEn], i) => ({ name: { fr, en }, icon, description: { fr: d, en: dEn }, order: i })));
    console.log(`[init] ${DOSSIER_SECTORS.length} secteurs d’activité créés.`);
  }
  for (const [key, fr, en] of PAGES) {
    if (!(await Page.exists({ key }))) await Page.create({ key, title: { fr, en }, active: false });
  }
  await applyDossier();
  await fixFounderName();
  await fillEnglish();
  await enrichCharter();
  await retireDocuments();
  await faqWithoutDocuments();
  await consortiumSite();
  await queueOrder();
  await priorityOrder();
}

/**
 * Intègre le dossier institutionnel du club (une seule fois) :
 * page « Le club », charte des membres, cinq valeurs, signature du club et secteurs prioritaires.
 * Ne remplace jamais un contenu déjà saisi dans l'administration.
 */
const DOSSIER_MIGRATION = 'dossier-institutionnel-v1';
export async function applyDossier() {
  const st = await Settings.findById('main').select('appliedMigrations club membership');
  if (!st || (st.appliedMigrations || []).includes(DOSSIER_MIGRATION)) return;
  const done = [];

  if ((await ClubSection.countDocuments()) === 0) {
    await ClubSection.insertMany(DOSSIER_SECTIONS.map((x, i) => ({ ...x, order: i, active: true })));
    done.push(`${DOSSIER_SECTIONS.length} sections « Le club »`);
  }

  const charte = await Page.findOne({ key: 'charte' });
  if (charte && !charte.body?.fr) {
    charte.body = { fr: CHARTER_TEXT, en: charte.body?.en || CHARTER_TEXT_EN };
    charte.active = true;
    await charte.save();
    done.push('charte des membres');
  }
  const set = {};
  if (!st.membership?.charter?.fr) set['membership.charter.fr'] = CHARTER_TEXT;
  if (!st.membership?.charter?.en) set['membership.charter.en'] = CHARTER_TEXT_EN;
  const tagline = st.club?.tagline?.fr || '';
  if (!tagline || tagline === 'Club d’affaires') {
    set['club.tagline.fr'] = 'Club d’affaires, d’influence et de développement de projets';
    set['club.tagline.en'] = 'Business, influence and project development club';
  }
  if (!st.club?.intro?.fr) {
    set['club.intro.fr'] = CLUB_INTRO.fr;
    set['club.intro.en'] = CLUB_INTRO.en;
  }

  if ((await Value.countDocuments({ deletedAt: null })) === 0) {
    await Value.insertMany(DOSSIER_VALUES.map(([title, text, icon, titleEn, textEn], i) => ({ title: { fr: title, en: titleEn }, text: { fr: text, en: textEn }, icon, order: i, active: true })));
    done.push('cinq valeurs');
  }

  // Secteurs : on ne remplace la liste de départ que si elle n'a jamais été modifiée ni utilisée.
  const sectors = await Sector.find({ deletedAt: null }).select('name').lean();
  const untouched = sectors.length === OLD_SECTORS.length && sectors.every((x) => OLD_SECTORS.some(([fr]) => fr === x.name?.fr));
  const used = await Company.exists({ sector: mongoose.trusted({ $ne: null }) });
  if (untouched && !used) {
    await Sector.updateMany({ deletedAt: null }, { $set: { deletedAt: new Date(), active: false } });
    await Sector.insertMany(DOSSIER_SECTORS.map(([fr, en, icon, d, dEn], i) => ({ name: { fr, en }, icon, description: { fr: d, en: dEn }, order: i })));
    done.push('secteurs prioritaires');
  } else {
    // Liste déjà personnalisée : on complète seulement les secteurs du dossier qui manquent.
    let order = sectors.length;
    for (const [fr, en, icon, d, dEn] of DOSSIER_SECTORS) {
      if (!sectors.some((x) => x.name?.fr === fr)) {
        await Sector.create({ name: { fr, en }, icon, description: { fr: d, en: dEn }, order: order++ });
      }
    }
  }

  await Settings.updateOne({ _id: 'main' }, { $set: set, $addToSet: { appliedMigrations: DOSSIER_MIGRATION } });
  console.log(`[init] Dossier institutionnel intégré${done.length ? ` : ${done.join(', ')}` : ''}.`);
}

/** Correction (une seule fois) : le fondateur s'appelle Pape Assane NDOYE. */
const FOUNDER_MIGRATION = 'fondateur-pape-assane-ndoye-v1';
export async function fixFounderName() {
  const st = await Settings.findById('main').select('appliedMigrations founder');
  if (!st || (st.appliedMigrations || []).includes(FOUNDER_MIGRATION)) return;
  const FIELDS = ['kicker', 'title', 'intro', 'body', 'quote', 'itemsTitle', 'items', 'items2Title', 'items2'];
  let n = 0;
  for (const sec of await ClubSection.find({})) {
    let changed = false;
    for (const f of FIELDS) {
      for (const l of ['fr', 'en']) {
        const v = sec[f]?.[l];
        if (typeof v === 'string' && v.includes('NDOYE Assane')) {
          sec.set(`${f}.${l}`, v.replaceAll('NDOYE Assane', 'Pape Assane NDOYE'));
          changed = true;
        }
      }
    }
    if (changed) {
      await sec.save();
      n += 1;
    }
  }
  const set = {};
  if (!st.founder?.name || st.founder.name === 'NDOYE Assane') set['founder.name'] = 'Pape Assane NDOYE';
  await Settings.updateOne({ _id: 'main' }, { $set: set, $addToSet: { appliedMigrations: FOUNDER_MIGRATION } });
  console.log(`[init] Nom du fondateur corrigé (Pape Assane NDOYE) dans ${n} section(s).`);
}

/**
 * Traduction anglaise (une seule fois) : remplit les champs anglais encore vides du contenu déjà en base
 * (page « Le club », charte, présentation, valeurs, secteurs, pages). Un texte anglais déjà saisi n'est jamais remplacé.
 */
const ENGLISH_MIGRATION = 'traduction-anglaise-v1';
const PAGE_TITLES_EN = { 'a-propos': 'About the club', charte: 'Members’ charter', 'mentions-legales': 'Legal notice', confidentialite: 'Privacy policy' };
export async function fillEnglish() {
  const st = await Settings.findById('main').select('appliedMigrations club membership founder home');
  if (!st || (st.appliedMigrations || []).includes(ENGLISH_MIGRATION)) return;
  const empty = (v) => !v || !String(v).trim();
  let n = 0;
  const FIELDS = ['kicker', 'title', 'intro', 'body', 'quote', 'itemsTitle', 'items', 'items2Title', 'items2', 'ctaLabel'];
  for (const sec of await ClubSection.find({})) {
    const src = DOSSIER_SECTIONS.find((x) => x.key === sec.key);
    if (!src) continue;
    let changed = false;
    for (const f of FIELDS) {
      if (src[f]?.en && empty(sec[f]?.en)) {
        sec.set(`${f}.en`, src[f].en);
        changed = true;
      }
    }
    if (changed) {
      await sec.save();
      n += 1;
    }
  }
  for (const v of await Value.find({ deletedAt: null })) {
    const src = DOSSIER_VALUES.find(([fr]) => fr === v.title?.fr);
    if (!src) continue;
    if (empty(v.title?.en)) v.set('title.en', src[3]);
    if (empty(v.text?.en) && v.text?.fr === src[1]) v.set('text.en', src[4]);
    if (v.isModified()) await v.save();
  }
  for (const sec of await Sector.find({ deletedAt: null })) {
    const src = DOSSIER_SECTORS.find(([fr]) => fr === sec.name?.fr);
    if (!src) continue;
    if (empty(sec.name?.en)) sec.set('name.en', src[1]);
    if (empty(sec.description?.en) && src[4] && (empty(sec.description?.fr) || sec.description.fr === src[3])) sec.set('description.en', src[4]);
    if (sec.isModified()) await sec.save();
  }
  for (const p of await Page.find({})) {
    if (empty(p.title?.en) && PAGE_TITLES_EN[p.key]) p.set('title.en', PAGE_TITLES_EN[p.key]);
    if (p.key === 'charte' && empty(p.body?.en) && p.body?.fr === CHARTER_TEXT) p.set('body.en', CHARTER_TEXT_EN);
    if (p.isModified()) await p.save();
  }
  const set = {};
  if (empty(st.membership?.charter?.en) && st.membership?.charter?.fr === CHARTER_TEXT) set['membership.charter.en'] = CHARTER_TEXT_EN;
  if (empty(st.club?.intro?.en) && st.club?.intro?.fr === CLUB_INTRO.fr) set['club.intro.en'] = CLUB_INTRO.en;
  if (empty(st.club?.tagline?.en)) set['club.tagline.en'] = 'Business, influence and project development club';
  if (empty(st.founder?.title?.en) && st.founder?.title?.fr === 'Fondateur du club') set['founder.title.en'] = 'Founder of the club';
  await Settings.updateOne({ _id: 'main' }, { $set: set, $addToSet: { appliedMigrations: ENGLISH_MIGRATION } });
  console.log(`[init] Traduction anglaise ajoutée (${n} section(s) « Le club », charte, valeurs, secteurs, pages).`);
}

/**
 * Charte des membres complète (10 articles, français et anglais), construite à partir du dossier
 * institutionnel. Appliquée une seule fois, à la demande du club ; elle reste modifiable ensuite
 * dans l'administration (Pages › Charte des membres).
 */
const CHARTER_MIGRATION = 'charte-complete-v1';
export async function enrichCharter() {
  const st = await Settings.findById('main').select('appliedMigrations');
  if (!st || (st.appliedMigrations || []).includes(CHARTER_MIGRATION)) return;
  let page = await Page.findOne({ key: 'charte' });
  if (!page) page = new Page({ key: 'charte', title: { fr: 'Charte des membres', en: 'Members’ charter' }, order: 1 });
  page.set('body.fr', CHARTER_FULL_FR);
  page.set('body.en', CHARTER_FULL_EN);
  if (!page.title?.en) page.set('title.en', 'Members’ charter');
  page.active = true;
  await page.save();
  await Settings.updateOne({ _id: 'main' }, { $addToSet: { appliedMigrations: CHARTER_MIGRATION } });
  console.log('[init] Charte des membres complète intégrée (français et anglais).');
}

/**
 * Fin des pièces justificatives (décision du club, décembre 2026) : le NINEA et le RCCM s'écrivent
 * sur la fiche, mais plus aucun fichier n'est demandé ni conservé.
 * 1. Tous les fichiers privés déjà envoyés sont supprimés DÉFINITIVEMENT de Cloudinary.
 * 2. Les références sont effacées des fiches et le réglage « pièces obligatoires » est vidé.
 * 3. Les fiches en brouillon qui n'étaient bloquées que par les pièces sont envoyées au club (« en attente »).
 * Si Cloudinary ne répond pas, rien n'est marqué comme fait : la migration recommence au prochain démarrage.
 */
const DOCS_MIGRATION = 'pieces-retirees-v1';
const T = (x) => mongoose.trusted(x);
export async function retireDocuments() {
  const st = await Settings.findById('main').select('appliedMigrations');
  if (!st || (st.appliedMigrations || []).includes(DOCS_MIGRATION)) return;
  const withDocs = await Company.find({ 'documents.0': T({ $exists: true }) }).select('documents').lean();
  const ids = new Set(withDocs.flatMap((c) => (c.documents || []).map((d) => d.publicId).filter(Boolean)));
  const removed = await AuditLog.find({ action: 'company.document.remove' }).select('details').lean();
  for (const l of removed) if (l.details?.publicId) ids.add(String(l.details.publicId));

  let files = 0;
  if (cloudinaryReady()) {
    try {
      files = await purgePrivateDocuments([...ids]);
    } catch (err) {
      console.error('[init] Suppression des pièces sur Cloudinary impossible, nouvel essai au prochain démarrage :', err?.message || err);
      return;
    }
  } else if (ids.size) {
    console.warn('[init] Cloudinary non configuré : les anciennes pièces seront supprimées au prochain démarrage configuré.');
    return;
  }

  const cleared = await Company.updateMany({ 'documents.0': T({ $exists: true }) }, { $set: { documents: [] } });
  await Settings.updateOne({ _id: 'main' }, { $set: { 'membership.requiredDocuments': [] } });

  const submitted = [];
  const drafts = await Company.find({ deletedAt: null, status: 'draft', owner: T({ $ne: null }) });
  for (const c of drafts) {
    if (missingForSubmission(c).length) continue;
    c.status = 'pending';
    c.submittedAt = new Date();
    await c.save();
    submitted.push(c.name);
    await audit(null, { action: 'company.submit', targetType: 'company', targetId: c._id, label: c.name, details: { auto: true, reason: 'Pièces justificatives retirées : fiche déjà complète.' }, actor: { type: 'system' } });
  }
  await audit(null, {
    action: 'company.documents.purge',
    targetType: 'company',
    label: `Pièces justificatives retirées : ${files} fichier(s) supprimé(s), ${cleared.modifiedCount || 0} fiche(s) nettoyée(s)`,
    details: { files, companies: cleared.modifiedCount || 0, submitted },
    actor: { type: 'system' },
  });
  await Settings.updateOne({ _id: 'main' }, { $addToSet: { appliedMigrations: DOCS_MIGRATION } });
  console.log(`[init] Pièces justificatives retirées : ${files} fichier(s) supprimé(s), ${cleared.modifiedCount || 0} fiche(s), ${submitted.length} fiche(s) envoyée(s) au club.`);
  if (submitted.length) {
    notifyAdmins(`${submitted.length} fiche(s) à valider`, [
      'Les pièces justificatives ne sont plus demandées. Ces fiches étaient complètes et n’attendaient que les pièces : elles sont maintenant « en attente » de validation.',
      ...submitted.map((n) => `• ${n}`),
    ]).catch((e) => console.error('[mail]', e.message));
  }
}

/**
 * FAQ sans pièces justificatives (décision du club, décembre 2026) : les questions qui demandaient le RCCM,
 * le NINEA ou des documents sont réécrites une seule fois, en français et en anglais. Elles restent
 * modifiables ensuite dans l'administration (Questions fréquentes). Les autres questions ne sont pas touchées.
 */
const FAQ_MIGRATION = 'faq-sans-pieces-v1';
const DOC_WORDS = /pi[eè]ces?|justificati|documents?|RCCM|NINEA|registre du commerce|trade register|statuts|articles of association|attestation|plaquette|brochure/i;
const FAQ_TEXT = {
  docs: {
    question: { fr: 'Faut-il fournir des documents (RCCM, NINEA…) ?', en: 'Do I need to provide documents (trade register, NINEA…)?' },
    answer: {
      fr: 'Non. Aucun fichier ni copie de document n’est demandé pour rejoindre le club. Vous pouvez simplement saisir votre NINEA et votre numéro de registre du commerce (RCCM) sur votre fiche, de façon facultative. Seul votre logo est demandé, pour présenter votre entreprise dans l’annuaire.',
      en: 'No. No file or copy of any document is required to join the club. You can simply type your NINEA and trade register (RCCM) number on your profile, which is optional. Only your logo is requested, to present your company in the directory.',
    },
  },
  register: {
    fr: 'L’inscription se fait en 5 étapes simples : 1. vos coordonnées et le nom de l’entreprise ; 2. le code reçu par e-mail ; 3. l’entreprise (secteurs, pays, ville) ; 4. les contacts et une courte présentation ; 5. le logo, puis « Envoyer mon inscription au club ». Une barre de progression vous indique à tout moment ce qu’il reste à renseigner. Aucun document n’est demandé.',
    en: 'Registration takes 5 simple steps: 1. your details and the company name; 2. the code received by email; 3. the company (sectors, country, city); 4. contacts and a short presentation; 5. the logo, then “Send my registration to the club”. A progress bar shows you at all times what is left to fill in. No document is required.',
  },
  validation: {
    fr: 'Dès que vous envoyez votre inscription, le club vérifie les informations de votre fiche. Vous recevez un e-mail dès que votre entreprise est validée et publiée dans l’annuaire.',
    en: 'As soon as you send your registration, the club checks the information on your profile. You receive an email as soon as your company is approved and listed in the directory.',
  },
  data: {
    question: { fr: 'Mes données sont-elles protégées ?', en: 'Is my data protected?' },
    answer: {
      fr: 'Oui. Vos informations servent uniquement au fonctionnement du club, et vos coordonnées complètes ne sont visibles que par les membres connectés. Aucun document officiel n’est demandé ni conservé par la plateforme. Les membres s’engagent également à respecter la charte et la confidentialité des échanges.',
      en: 'Yes. Your information is used only to run the club, and your full contact details are visible only to signed-in members. No official document is requested or kept by the platform. Members also commit to the charter and to keeping exchanges confidential.',
    },
  },
};
export async function faqWithoutDocuments() {
  const st = await Settings.findById('main').select('appliedMigrations');
  if (!st || (st.appliedMigrations || []).includes(FAQ_MIGRATION)) return;
  const items = await Faq.find({ deletedAt: null });
  const changed = [];
  const left = [];
  for (const f of items) {
    const q = `${f.question?.fr || ''} ${f.question?.en || ''}`;
    const a = `${f.answer?.fr || ''} ${f.answer?.en || ''}`;
    const mentions = DOC_WORDS.test(q) || DOC_WORDS.test(a);
    let kind = '';
    if (/prot[eé]g|protect|confidenti|s[ée]curi/i.test(q)) kind = mentions ? 'data' : '';
    else if (DOC_WORDS.test(q)) kind = 'docs';
    else if (/comment.*inscri|how.*(register|sign up|join)/i.test(q)) kind = 'register';
    else if (/combien de temps|d[ée]lai|how long/i.test(q)) kind = mentions ? 'validation' : '';
    if (!kind) {
      if (mentions) left.push(f.question?.fr || f.question?.en || String(f._id));
      continue;
    }
    const t = FAQ_TEXT[kind];
    if (t.question) f.set('question', t.question);
    f.set('answer', t.answer || t);
    await f.save();
    changed.push(f.question?.fr);
  }
  await audit(null, { action: 'content.update', targetType: 'faq', label: `FAQ : ${changed.length} question(s) réécrite(s) sans pièces justificatives`, details: { changed, toCheck: left }, actor: { type: 'system' } });
  await Settings.updateOne({ _id: 'main' }, { $addToSet: { appliedMigrations: FAQ_MIGRATION } });
  console.log(`[init] FAQ sans pièces justificatives : ${changed.length} question(s) réécrite(s).${left.length ? ` À relire : ${left.join(' | ')}` : ''}`);
}

/** Site officiel du consortium Hassaman State, renseigné une seule fois (modifiable ensuite dans Réglages › Consortium). */
const CONSORTIUM_MIGRATION = 'consortium-site-v1';
export async function consortiumSite() {
  const st = await Settings.findById('main').select('appliedMigrations consortium.url');
  if (!st || (st.appliedMigrations || []).includes(CONSORTIUM_MIGRATION)) return;
  const update = { $addToSet: { appliedMigrations: CONSORTIUM_MIGRATION } };
  if (!st.consortium?.url) update.$set = { 'consortium.url': 'https://www.hassamanstate.com' };
  await Settings.updateOne({ _id: 'main' }, update);
}

/**
 * Classement en file d'attente : date de mise en avant pour les entreprises déjà mises en avant
 * (leur date de validation, pour garder l'ordre actuel), et date de validation manquante complétée.
 */
const QUEUE_MIGRATION = 'file-attente-v1';
export async function queueOrder() {
  const st = await Settings.findById('main').select('appliedMigrations');
  if (!st || (st.appliedMigrations || []).includes(QUEUE_MIGRATION)) return;
  const approved = await Company.find({ status: 'approved', approvedAt: null }).select('reviewedAt createdAt');
  for (const c of approved) await Company.updateOne({ _id: c._id }, { $set: { approvedAt: c.reviewedAt || c.createdAt } });
  const featured = await Company.find({ featured: true, featuredAt: null }).select('approvedAt createdAt');
  for (const c of featured) await Company.updateOne({ _id: c._id }, { $set: { featuredAt: c.approvedAt || c.createdAt } });
  await Settings.updateOne({ _id: 'main' }, { $addToSet: { appliedMigrations: QUEUE_MIGRATION } });
  console.log(`[init] File d'attente : ${approved.length} date(s) de validation complétée(s), ${featured.length} mise(s) en avant datée(s).`);
}

/** Ordre prioritaire du club : liste par défaut renseignée une fois, puis rangs recalculés à chaque démarrage. */
const PRIORITY_MIGRATION = 'ordre-prioritaire-v1';
export async function priorityOrder() {
  const st = await Settings.findById('main').select('appliedMigrations consortium.priority');
  if (!st) return;
  let list = st.consortium?.priority || [];
  if (!(st.appliedMigrations || []).includes(PRIORITY_MIGRATION)) {
    const { DEFAULT_PRIORITY } = await import('../utils/priority.js');
    if (!list.length) list = DEFAULT_PRIORITY;
    await Settings.updateOne({ _id: 'main' }, { $set: { 'consortium.priority': list }, $addToSet: { appliedMigrations: PRIORITY_MIGRATION } });
  }
  const { applyPriority } = await import('./companyService.js');
  const n = await applyPriority(list);
  if (n) console.log(`[init] Ordre prioritaire : ${n} entreprise(s) reclassée(s).`);
}
