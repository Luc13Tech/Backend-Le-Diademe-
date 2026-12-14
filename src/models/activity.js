import mongoose from 'mongoose';

/**
 * Statistiques de fréquentation, anonymes : un visiteur n'est connu que par l'empreinte (hachée)
 * d'un identifiant aléatoire créé par son navigateur. Le pays vient de Cloudflare (CF-IPCountry) ;
 * aucune adresse IP n'est enregistrée pour les visiteurs.
 */
const opts = { versionKey: false };

const visitorSchema = new mongoose.Schema(
  {
    _id: { type: String, maxlength: 64 },
    firstSeen: { type: Date, required: true, index: true },
    lastSeen: { type: Date, required: true, index: true },
    lastPath: { type: String, maxlength: 140, default: '' },
    country: { type: String, maxlength: 80, default: '' },
    device: { type: String, maxlength: 20, default: '' },
    days: { type: Number, default: 1 },
    views: { type: Number, default: 0 },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
  },
  opts
);
export const Visitor = mongoose.model('Visitor', visitorSchema);

const dayVisitorSchema = new mongoose.Schema(
  {
    day: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    v: { type: String, required: true, maxlength: 64 },
    at: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 400 },
  },
  opts
);
dayVisitorSchema.index({ day: 1, v: 1 }, { unique: true });
export const DayVisitor = mongoose.model('DayVisitor', dayVisitorSchema);

const statDaySchema = new mongoose.Schema(
  {
    _id: { type: String, match: /^\d{4}-\d{2}-\d{2}$/ },
    views: { type: Number, default: 0 },
    visitors: { type: Number, default: 0 },
    newVisitors: { type: Number, default: 0 },
    hours: { type: mongoose.Schema.Types.Mixed, default: {} },
    pages: { type: mongoose.Schema.Types.Mixed, default: {} },
    sources: { type: mongoose.Schema.Types.Mixed, default: {} },
    devices: { type: mongoose.Schema.Types.Mixed, default: {} },
    browsers: { type: mongoose.Schema.Types.Mixed, default: {} },
    langs: { type: mongoose.Schema.Types.Mixed, default: {} },
    countries: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { ...opts, minimize: false }
);
export const StatDay = mongoose.model('StatDay', statDaySchema);
