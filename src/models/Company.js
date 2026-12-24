import mongoose from 'mongoose';
import { baseOptions, lang, link, media, mediaSchema, str } from './_common.js';

/**
 * Fiche d'une entreprise membre du club.
 * Parcours : brouillon → en attente (soumise) → validée | refusée ; suspendue possible.
 * Aucune pièce justificative n'est demandée : le NINEA et le RCCM s'écrivent sur la fiche (facultatifs).
 * Le champ « documents » ne sert plus qu'à l'ancienne migration de suppression (voir bootstrap.retireDocuments).
 */
export const COMPANY_STATUSES = ['draft', 'pending', 'approved', 'rejected', 'suspended'];
export const STATUS_LABELS = { draft: 'Brouillon', pending: 'En attente', approved: 'Validée', rejected: 'Refusée', suspended: 'Suspendue' };
export const DOC_KINDS = ['rccm', 'ninea', 'statuts', 'identite', 'attestation', 'plaquette', 'autre'];
export const DOC_LABELS = {
  rccm: 'Registre du commerce (RCCM)',
  ninea: 'NINEA / identifiant fiscal',
  statuts: 'Statuts de la société',
  identite: 'Pièce d’identité du dirigeant',
  attestation: 'Attestation / agrément',
  plaquette: 'Plaquette de présentation',
  autre: 'Autre document',
};
export const SIZES = ['1-10', '11-50', '51-200', '201-500', '500+'];
// Les membres du Diadème (dossier institutionnel, section 08).
export const MEMBER_TYPES = ['entrepreneur', 'entreprise', 'porteur', 'expert', 'investisseur', 'international', 'honneur'];
export const MEMBER_TYPE_LABELS = {
  entrepreneur: 'Entrepreneur',
  entreprise: 'Entreprise',
  porteur: 'Porteur de projet',
  expert: 'Expert',
  investisseur: 'Investisseur',
  international: 'Partenaire international',
  honneur: 'Membre d’honneur',
};

const documentSchema = new mongoose.Schema(
  {
    kind: { type: String, enum: DOC_KINDS, required: true },
    label: str(160),
    fileName: str(160),
    publicId: { type: String, required: true, maxlength: 300 },
    resourceType: { type: String, enum: ['image', 'raw'], required: true },
    format: { type: String, enum: ['jpg', 'png', 'webp', 'pdf'], required: true },
    bytes: { type: Number, default: 0 },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' },
    note: str(500),
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: String, enum: ['member', 'admin'], default: 'member' },
  },
  { _id: true }
);

const gallerySchema = new mongoose.Schema({ ...mediaSchema.obj, caption: str(200) }, { _id: true });

const schema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null, index: true },
    name: str(160, { required: true }),
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180, match: /^[a-z0-9-]+$/ },
    acronym: str(40),
    memberType: { type: String, enum: ['', ...MEMBER_TYPES], default: '', index: true },
    logo: media(),
    cover: media(),
    sector: { type: mongoose.Schema.Types.ObjectId, ref: 'Sector', default: null, index: true },
    otherSectors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Sector' }],
    // Domaine d'activité saisi librement quand l'entreprise ne le trouve pas dans la liste.
    sectorOther: str(160),
    legalForm: str(60),
    ninea: str(60),
    rccm: str(80),
    foundedYear: { type: Number, min: 1800, max: 2100, default: null },
    size: { type: String, enum: ['', ...SIZES], default: '' },
    country: str(80, { index: true }),
    city: str(80),
    address: str(300),
    phone: str(40),
    whatsapp: str(40),
    email: str(200),
    website: link(),
    socials: { facebook: link(), linkedin: link(), instagram: link(), youtube: link(), tiktok: link(), x: link() },
    director: { name: str(120), title: str(120) },
    tagline: lang(200),
    description: lang(5000),
    services: [str(120)],
    gallery: { type: [gallerySchema], default: [] },
    documents: { type: [documentSchema], default: [] },

    status: { type: String, enum: COMPANY_STATUSES, default: 'draft', index: true },
    rejectionReason: str(1000),
    submittedAt: { type: Date, default: null },
    // Première consultation de la fiche par l'administration (null = nouvelle inscription à découvrir).
    adminSeenAt: { type: Date, default: null },
    // Rappels envoyés par l'administration pour finir la fiche.
    lastReminderAt: { type: Date, default: null },
    // E-mail « votre entreprise est validée » envoyé au compte membre (null = pas encore prévenue).
    approvalMailedAt: { type: Date, default: null },
    reminderCount: { type: Number, default: 0, min: 0 },
    reviewedAt: { type: Date, default: null },
    reviewedBy: str(200),
    approvedAt: { type: Date, default: null },

    verified: { type: Boolean, default: false }, // badge « Membre vérifié »
    featured: { type: Boolean, default: false, index: true }, // mise en avant sur l'accueil
    consortium: { type: Boolean, default: false, index: true }, // membre du consortium Hassaman State
    order: { type: Number, default: 1000, min: 0, max: 100000 },
    // Date de mise en avant : les entreprises mises en avant passent dans l'ordre où elles ont été ajoutées (file d'attente).
    featuredAt: { type: Date, default: null },
    // Rang dans l'ordre prioritaire du club (1 = toujours en premier) ; 9999 = file d'attente normale.
    priority: { type: Number, default: 9999 },
    views: { type: Number, default: 0 },
    createdByAdmin: { type: Boolean, default: false },
    notes: str(3000), // notes internes de l'administration
    deletedAt: { type: Date, default: null, index: true },
  },
  baseOptions
);
schema.index({ status: 1, deletedAt: 1, order: 1 });
schema.index({ status: 1, deletedAt: 1, featured: -1, featuredAt: 1, approvedAt: 1 });
schema.index({ status: 1, deletedAt: 1, priority: 1 });

// Rang prioritaire recalculé dès qu'une entreprise est créée ou renommée.
schema.pre('save', async function setPriority() {
  if (!this.isNew && !this.isModified('name') && !this.isModified('acronym')) return;
  const [{ getSettings }, { priorityOf }] = await Promise.all([import('../services/settingsService.js'), import('../utils/priority.js')]);
  const s = await getSettings().catch(() => null);
  this.priority = priorityOf(this, s?.consortium?.priority || []);
});

export const Company = mongoose.model('Company', schema);
