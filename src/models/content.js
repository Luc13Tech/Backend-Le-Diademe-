import mongoose from 'mongoose';
import { baseOptions, lang, link, media, orderActive, str } from './_common.js';

/** Contenus éditoriaux du site, tous modifiables depuis l'administration. */

// Secteurs d'activité (filtres de l'annuaire).
export const Sector = mongoose.model(
  'Sector',
  new mongoose.Schema({ name: lang(120), icon: str(40), description: lang(400), ...orderActive }, baseOptions)
);

// Actualités du club.
export const News = mongoose.model(
  'News',
  new mongoose.Schema(
    {
      title: lang(200),
      slug: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 180, match: /^[a-z0-9-]+$/ },
      excerpt: lang(400),
      body: lang(20000),
      cover: media(),
      publishedAt: { type: Date, default: Date.now },
      ...orderActive,
    },
    baseOptions
  )
);

// Événements (rencontres, forums, dîners d'affaires…).
export const Event = mongoose.model(
  'Event',
  new mongoose.Schema(
    {
      title: lang(200),
      description: lang(8000),
      startsAt: { type: Date, required: true },
      endsAt: { type: Date, default: null },
      place: str(200),
      cover: media(),
      registrationLink: link(),
      membersOnly: { type: Boolean, default: false },
      ...orderActive,
    },
    baseOptions
  )
);

// Bandeau d'annonces / publicités de l'accueil.
export const Banner = mongoose.model(
  'Banner',
  new mongoose.Schema(
    { title: lang(160), image: media(), link: link(), startsAt: { type: Date, default: null }, endsAt: { type: Date, default: null }, ...orderActive },
    baseOptions
  )
);

// Pages de texte : à propos, charte des membres, mentions légales, confidentialité…
export const Page = mongoose.model(
  'Page',
  new mongoose.Schema(
    {
      key: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 60, match: /^[a-z0-9-]+$/ },
      title: lang(200),
      body: lang(30000),
      cover: media(),
      ...orderActive,
    },
    baseOptions
  )
);

// Questions fréquentes.
export const Faq = mongoose.model('Faq', new mongoose.Schema({ question: lang(300), answer: lang(3000), ...orderActive }, baseOptions));

// Valeurs / avantages du club affichés sur l'accueil.
export const Value = mongoose.model(
  'Value',
  new mongoose.Schema({ icon: str(40), title: lang(120), text: lang(600), ...orderActive }, baseOptions)
);
