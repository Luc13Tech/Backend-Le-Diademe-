import { Company, MEMBER_TYPE_LABELS } from '../models/Company.js';

/**
 * Présentation d'une fiche entreprise selon qui la regarde :
 * - « card »    : carte de l'annuaire (visible de tous) ;
 * - « public »  : fiche détaillée sans coordonnées (visiteur non connecté, si l'annuaire est réservé) ;
 * - « member »  : fiche complète pour un membre connecté ;
 * - « owner »   : tout, pour le propriétaire (état de validation compris).
 */
const sectorOf = (s) => (s && typeof s === 'object' && s.name ? { id: String(s._id || s.id), name: s.name, icon: s.icon || '' } : null);

export function companyView(c, level = 'card') {
  if (!c) return null;
  const o = typeof c.toObject === 'function' ? c.toObject() : c;
  const base = {
    id: String(o._id || o.id),
    name: o.name,
    slug: o.slug,
    acronym: o.acronym || '',
    memberType: o.memberType || '',
    memberTypeLabel: MEMBER_TYPE_LABELS[o.memberType] || '',
    logo: o.logo?.url || '',
    cover: o.cover?.url || '',
    sector: sectorOf(o.sector),
    sectorOther: o.sectorOther || '',
    city: o.city || '',
    country: o.country || '',
    tagline: o.tagline || { fr: '', en: '' },
    verified: Boolean(o.verified),
    featured: Boolean(o.featured),
    consortium: Boolean(o.consortium),
    memberSince: o.approvedAt || null,
  };
  if (level === 'card') return base;
  const detail = {
    ...base,
    otherSectors: (o.otherSectors || []).map(sectorOf).filter(Boolean),
    legalForm: o.legalForm || '',
    foundedYear: o.foundedYear || null,
    size: o.size || '',
    director: o.director || { name: '', title: '' },
    description: o.description || { fr: '', en: '' },
    services: o.services || [],
    gallery: (o.gallery || []).map((g) => ({ id: String(g._id), url: g.url, caption: g.caption || '' })),
    website: o.website || '',
    socials: o.socials || {},
    views: o.views || 0,
  };
  if (level === 'public') return { ...detail, contactsHidden: true };
  const contacts = { phone: o.phone || '', whatsapp: o.whatsapp || '', email: o.email || '', address: o.address || '' };
  if (level === 'member') return { ...detail, ...contacts };
  // Propriétaire : tout, y compris l'état de validation.
  return {
    ...detail,
    ...contacts,
    sector: o.sector && typeof o.sector === 'object' ? sectorOf(o.sector) : o.sector ? { id: String(o.sector) } : null,
    ninea: o.ninea || '',
    rccm: o.rccm || '',
    status: o.status,
    rejectionReason: o.rejectionReason || '',
    submittedAt: o.submittedAt,
    reviewedAt: o.reviewedAt,
    approvedAt: o.approvedAt,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

/**
 * Informations manquantes pour pouvoir envoyer la fiche au club.
 * Aucune pièce justificative n'est demandée : le NINEA et le RCCM s'écrivent (facultatifs), sans fichier.
 */
export const REQUIRED_TOTAL = 8;

/**
 * Classement « file d'attente » : chaque entreprise prend place DERRIÈRE celles déjà présentes.
 * - Mises en avant : dans l'ordre où elles ont été mises en avant (featuredAt), la première d'abord.
 * - Les autres : dans l'ordre de validation (approvedAt), la première validée d'abord.
 * Le champ « ordre d'affichage » (1000 par défaut) permet seulement de faire passer une entreprise devant.
 */
// « priority » d'abord : l'ordre prioritaire du club (GNAH, LTC Advisory, Terratransport, Citrine Holding…) passe avant tout.
export const QUEUE_SORT = { priority: 1, order: 1, approvedAt: 1, _id: 1 };
export const DIRECTORY_SORT = { priority: 1, consortium: -1, featured: -1, order: 1, featuredAt: 1, approvedAt: 1, _id: 1 };
export const FEATURED_SORT = { priority: 1, order: 1, featuredAt: 1, approvedAt: 1, _id: 1 };

/** Recalcule le rang prioritaire de toutes les entreprises (au démarrage et après modification de la liste). */
export async function applyPriority(list) {
  const { priorityOf } = await import('../utils/priority.js');
  const all = await Company.find({}).select('name acronym priority').lean();
  let changed = 0;
  for (const c of all) {
    const p = priorityOf(c, list);
    if (p !== c.priority) {
      await Company.updateOne({ _id: c._id }, { $set: { priority: p } });
      changed += 1;
    }
  }
  return changed;
}
export function missingForSubmission(c) {
  const missing = [];
  if (!c.name) missing.push('Raison sociale');
  if (!c.sector && !c.sectorOther) missing.push('Secteur d’activité');
  if (!c.country) missing.push('Pays');
  if (!c.city) missing.push('Ville');
  if (!c.phone && !c.whatsapp) missing.push('Téléphone ou WhatsApp');
  if (!c.email) missing.push('E-mail de l’entreprise');
  if (String(c.description?.fr || c.description?.en || '').trim().length < 40) missing.push('Présentation (40 caractères minimum)');
  if (!c.logo?.url) missing.push('Logo');
  return missing;
}

/** Taux de remplissage de la fiche (même calcul que dans l'espace membre). */
export function completionOf(c) {
  const missing = missingForSubmission(c);
  return { pct: Math.max(5, Math.round(((REQUIRED_TOTAL - missing.length) / REQUIRED_TOTAL) * 100)), missing };
}

/** Champs de la fiche modifiables (par le membre ou l'administration). */
export const EDITABLE_FIELDS = [
  'name', 'acronym', 'memberType', 'sector', 'otherSectors', 'sectorOther', 'legalForm', 'ninea', 'rccm', 'foundedYear', 'size', 'country', 'city',
  'address', 'phone', 'whatsapp', 'email', 'website', 'socials', 'director', 'tagline', 'description', 'services',
];
// Après validation, l'identité légale ne change plus sans l'administration.
export const LOCKED_AFTER_APPROVAL = ['name', 'legalForm', 'ninea', 'rccm'];
