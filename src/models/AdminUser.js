import mongoose from 'mongoose';
import { ROLES } from '../middleware/roles.js';
import { baseOptions, str } from './_common.js';

const schema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200, match: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/ },
    name: str(120),
    role: { type: String, enum: ROLES, default: 'admin' },
    active: { type: Boolean, default: true },
    passwordHash: { type: String, required: true, select: false },
    failedAttempts: { type: Number, default: 0 },
    lockUntil: { type: Date, default: null },
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: { type: Date, default: null },
    lastSeenAt: { type: Date, default: null },
    // Double vérification par e-mail (code haché, jamais stocké en clair).
    loginCode: {
      hash: { type: String, default: '', select: false },
      expiresAt: { type: Date, default: null, select: false },
      tries: { type: Number, default: 0, select: false },
      challenge: { type: String, default: '', select: false },
    },
    createdBy: str(200),
  },
  baseOptions
);
schema.set('toJSON', { ...baseOptions.toJSON, transform: (_d, r) => { r.id = String(r._id); delete r._id; delete r.passwordHash; delete r.loginCode; delete r.tokenVersion; return r; } });

export const AdminUser = mongoose.model('AdminUser', schema);
