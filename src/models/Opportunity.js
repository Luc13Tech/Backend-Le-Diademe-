import mongoose from 'mongoose';
import { baseOptions, str } from './_common.js';

/** Opportunité d'affaires publiée par une entreprise membre (projet, partenariat, appel d'offres…). */
export const OPPORTUNITY_TYPES = ['projet', 'partenariat', 'appel_offres', 'fournisseur', 'investissement', 'offre_service'];
export const OPPORTUNITY_LABELS = {
  projet: 'Projet',
  partenariat: 'Recherche de partenaire',
  appel_offres: 'Appel d’offres',
  fournisseur: 'Recherche de fournisseur',
  investissement: 'Investissement',
  offre_service: 'Offre de service',
};
export const OPPORTUNITY_STATUSES = ['pending', 'published', 'rejected', 'closed'];
// Les cinq niveaux du Comité des Opportunités (dossier institutionnel, section 12).
export const STAGES = ['idee', 'projet', 'structure', 'finance', 'execution'];
export const STAGE_LABELS = { idee: 'Idée', projet: 'Projet', structure: 'Projet structuré', finance: 'Projet financé', execution: 'Projet en exécution' };

const schema = new mongoose.Schema(
  {
    company: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    type: { type: String, enum: OPPORTUNITY_TYPES, required: true },
    title: str(200, { required: true }),
    stage: { type: String, enum: STAGES, default: 'idee', index: true },
    summary: str(400),
    description: str(8000),
    sector: { type: mongoose.Schema.Types.ObjectId, ref: 'Sector', default: null },
    location: str(160),
    budget: str(120),
    deadline: { type: Date, default: null },
    translations: { en: { title: str(200), summary: str(400), description: str(8000) } },
    status: { type: String, enum: OPPORTUNITY_STATUSES, default: 'pending', index: true },
    rejectionReason: str(1000),
    publishedAt: { type: Date, default: null },
    views: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null, index: true },
  },
  baseOptions
);

export const Opportunity = mongoose.model('Opportunity', schema);
