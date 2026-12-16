import { DOC_LABELS, MEMBER_TYPE_LABELS } from '../models/Company.js';

/**
 * Présentation d'une fiche entreprise selon qui la regarde :
 * - « card »    : carte de l'annuaire (visible de tous) ;
 * - « public »  : fiche détaillée sans coordonnées (visiteur non connecté, si l'annuaire est réservé) ;
 * - « member »  : fiche complète pour un membre connecté ;
 * - « owner »   : tout, pièces comprises (sans lien de fichier), pour le propriétaire.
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
  // Propriétaire : tout, y compris l'état de validation et la liste des pièces.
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
    documents: (o.documents || []).map((d) => ({
      id: String(d._id),
      kind: d.kind,
      kindLabel: DOC_LABELS[d.kind] || d.kind,
      label: d.label || '',
      fileName: d.fileName || '',
      format: d.format,
      bytes: d.bytes,
      status: d.status,
      note: d.note || '',
      uploadedAt: d.uploadedAt,
    })),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

/** Champs et pièces manquants pour pouvoir soumettre la fiche à validation. */
export function missingForSubmission(c, requiredDocs = []) {
  const missing = [];
  if (!c.name) missing.push('Raison sociale');
  if (!c.sector && !c.sectorOther) missing.push('Secteur d’activité');
  if (!c.country) missing.push('Pays');
  if (!c.city) missing.push('Ville');
  if (!c.phone && !c.whatsapp) missing.push('Téléphone ou WhatsApp');
  if (!c.email) missing.push('E-mail de l’entreprise');
  if (!c.description?.fr || c.description.fr.length < 40) missing.push('Présentation (40 caractères minimum)');
  if (!c.logo?.url) missing.push('Logo');
  const kinds = new Set((c.documents || []).filter((d) => d.status !== 'rejected').map((d) => d.kind));
  for (const k of requiredDocs) if (!kinds.has(k)) missing.push(`Pièce : ${DOC_LABELS[k] || k}`);
  return missing;
}

/** Taux de remplissage de la fiche (même calcul que dans l'espace membre). */
export function completionOf(c, requiredDocs = []) {
  const total = 9 + requiredDocs.length;
  const missing = missingForSubmission(c, requiredDocs);
  return { pct: Math.max(5, Math.round(((total - missing.length) / total) * 100)), missing };
}

/** Champs de la fiche modifiables (par le membre ou l'administration). */
export const EDITABLE_FIELDS = [
  'name', 'acronym', 'memberType', 'sector', 'otherSectors', 'sectorOther', 'legalForm', 'ninea', 'rccm', 'foundedYear', 'size', 'country', 'city',
  'address', 'phone', 'whatsapp', 'email', 'website', 'socials', 'director', 'tagline', 'description', 'services',
];
// Après validation, l'identité légale ne change plus sans l'administration.
export const LOCKED_AFTER_APPROVAL = ['name', 'legalForm', 'ninea', 'rccm'];
