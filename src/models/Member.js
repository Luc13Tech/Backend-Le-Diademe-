import mongoose from 'mongoose';
import { baseOptions, str } from './_common.js';

/**
 * Compte d'un membre (la personne qui gère la fiche de son entreprise).
 * Connexion sans mot de passe : code à 6 chiffres envoyé par e-mail (haché en base).
 */
export const MEMBER_STATUSES = ['active', 'suspended'];

const schema = new mongoose.Schema(
  {
    name: str(120, { required: true }),
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200, match: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/ },
    phone: str(40),
    position: str(120), // fonction dans l'entreprise
    lang: { type: String, enum: ['fr', 'en'], default: 'fr' },
    status: { type: String, enum: MEMBER_STATUSES, default: 'active', index: true },
    consentAt: { type: Date, required: true },
    verifiedAt: { type: Date, default: null }, // première connexion réussie = e-mail confirmé
    lastLoginAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: null, index: true },
    logins: { type: Number, default: 0 },
    country: str(80), // pays d'inscription (Cloudflare)
    tokenVersion: { type: Number, default: 0 },
    loginCode: {
      hash: { type: String, default: '', select: false },
      expiresAt: { type: Date, default: null, select: false },
      tries: { type: Number, default: 0, select: false },
      sentAt: { type: Date, default: null, select: false },
    },
    notes: str(3000), // notes internes de l'administration
    deletedAt: { type: Date, default: null, index: true },
  },
  baseOptions
);
schema.set('toJSON', { ...baseOptions.toJSON, transform: (_d, r) => { r.id = String(r._id); delete r._id; delete r.loginCode; delete r.tokenVersion; return r; } });

export const Member = mongoose.model('Member', schema);
