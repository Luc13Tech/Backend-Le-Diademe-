import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { AdminUser } from '../models/AdminUser.js';
import { Page, Sector } from '../models/content.js';
import { Settings } from '../models/Settings.js';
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

const SECTORS = [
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
    await Sector.insertMany(SECTORS.map(([fr, en, icon], i) => ({ name: { fr, en }, icon, order: i })));
    console.log(`[init] ${SECTORS.length} secteurs d’activité créés.`);
  }
  for (const [key, fr, en] of PAGES) {
    if (!(await Page.exists({ key }))) await Page.create({ key, title: { fr, en }, active: false });
  }
}
