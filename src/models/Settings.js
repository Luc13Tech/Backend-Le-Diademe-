import mongoose from 'mongoose';
import { DOC_KINDS } from './Company.js';
import { baseOptions, lang, link, media, str, video, videoLink } from './_common.js';

/**
 * Paramètres du club (un seul document, _id = « main ») : identité, accueil, contacts,
 * réseaux sociaux, règles d'adhésion, référencement, maintenance. Tout est modifiable dans l'administration.
 */
const schema = new mongoose.Schema(
  {
    _id: { type: String, default: 'main' },
    club: {
      name: str(120),
      tagline: lang(200),
      intro: lang(3000),
      logo: media(),
      logoLight: media(),
      favicon: media(),
    },
    consortium: {
      name: str(120),
      description: lang(3000),
      logo: media(),
      url: link(),
      // Entreprises toujours affichées en premier, dans cet ordre (une par ligne ; « / » pour un autre nom).
      priority: { type: [{ type: String, trim: true, maxlength: 160 }], default: [], validate: { validator: (v) => v.length <= 60, message: '60 entreprises au maximum.' } },
    },
    founder: {
      name: str(120),
      title: lang(160),
      message: lang(4000),
      photo: media(),
      // Page « Le fondateur » (ouverte en cliquant sur le mot du fondateur de l'accueil).
      pageActive: { type: Boolean, default: true },
      quote: lang(400),
      bio: lang(15000),
      cover: media(),
      video: video(),
      videoLink: videoLink(),
    },
    home: {
      heroTitle: lang(200),
      heroSubtitle: lang(600),
      heroImage: media(),
      heroImages: { type: [{ _id: false, url: str(600), publicId: str(300), width: Number, height: Number }], default: [] },
      ctaJoin: lang(60),
      ctaDirectory: lang(60),
      showStats: { type: Boolean, default: true },
      showConsortium: { type: Boolean, default: true },
      showFeatured: { type: Boolean, default: true },
      showOpportunities: { type: Boolean, default: true },
      showNews: { type: Boolean, default: true },
      showEvents: { type: Boolean, default: true },
      joinTitle: lang(200),
      joinText: lang(1500),
    },
    contact: {
      phone: str(40),
      whatsapp: str(40),
      email: str(200),
      address: str(300),
      city: str(80),
      country: str(80),
      mapUrl: link(),
      latitude: { type: Number, default: null },
      longitude: { type: Number, default: null },
      hours: lang(200),
    },
    socials: { facebook: link(), linkedin: link(), instagram: link(), youtube: link(), tiktok: link(), x: link(), website: link() },
    membership: {
      registrationOpen: { type: Boolean, default: true },
      free: { type: Boolean, default: true },
      // L'annuaire complet (coordonnées, opportunités) n'est visible qu'après inscription et connexion.
      directoryRequiresLogin: { type: Boolean, default: true },
      moderateOpportunities: { type: Boolean, default: true },
      // Ancien réglage (pièces justificatives) : plus utilisé, vidé à la migration « pieces-retirees-v1 ».
      requiredDocuments: { type: [{ type: String, enum: DOC_KINDS }], default: [] },
      charter: lang(10000),
      welcomeMessage: lang(2000),
    },
    seo: { title: lang(120), description: lang(300), keywords: str(500), ogImage: media() },
    // Images d'arrière-plan de l'en-tête de chaque page (vides = images par défaut du site).
    pageImages: {
      club: media(), membres: media(), opportunites: media(), actualites: media(), evenements: media(), contact: media(),
      adhesion: media(), connexion: media(), espace: media(), pages: media(), entreprise: media(),
    },
    maintenance: { enabled: { type: Boolean, default: false }, message: lang(500) },
    updatedBy: str(200),
    // Mises à jour de contenu déjà appliquées (jamais rejouées).
    appliedMigrations: { type: [String], default: [] },
  },
  baseOptions
);

export const Settings = mongoose.model('Settings', schema);
