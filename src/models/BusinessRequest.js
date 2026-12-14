import mongoose from 'mongoose';
import { baseOptions, str } from './_common.js';

/** Mise en relation : une entreprise membre écrit à une autre (avec ou sans opportunité liée). */
export const BR_STATUSES = ['new', 'read', 'replied', 'archived'];

const schema = new mongoose.Schema(
  {
    ref: { type: String, required: true, unique: true, maxlength: 24 },
    fromCompany: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    fromMember: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', required: true },
    toCompany: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true, index: true },
    opportunity: { type: mongoose.Schema.Types.ObjectId, ref: 'Opportunity', default: null },
    subject: str(200, { required: true }),
    message: str(5000, { required: true }),
    status: { type: String, enum: BR_STATUSES, default: 'new', index: true },
    readAt: { type: Date, default: null },
    emailSent: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null, index: true },
  },
  baseOptions
);

export const BusinessRequest = mongoose.model('BusinessRequest', schema);
