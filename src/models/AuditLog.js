import mongoose from 'mongoose';

/** Journal d'activité : chaque action de l'administration et les actions clés des membres. Conservé 2 ans. */
const schema = new mongoose.Schema(
  {
    at: { type: Date, default: Date.now, expires: 60 * 60 * 24 * 730 },
    actorType: { type: String, enum: ['admin', 'member', 'system'], required: true, index: true },
    actorId: { type: String, maxlength: 40, default: '' },
    actorEmail: { type: String, maxlength: 200, default: '' },
    action: { type: String, maxlength: 80, required: true, index: true },
    targetType: { type: String, maxlength: 40, default: '', index: true },
    targetId: { type: String, maxlength: 40, default: '', index: true },
    label: { type: String, maxlength: 300, default: '' },
    details: { type: mongoose.Schema.Types.Mixed, default: null },
    ip: { type: String, maxlength: 60, default: '' },
    country: { type: String, maxlength: 4, default: '' },
  },
  { versionKey: false }
);
schema.index({ at: -1 });
schema.set('toJSON', { transform: (_d, r) => { r.id = String(r._id); delete r._id; return r; } });

export const AuditLog = mongoose.model('AuditLog', schema);
