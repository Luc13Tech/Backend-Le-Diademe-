import mongoose from 'mongoose';
import { baseOptions, str } from './_common.js';

/** Message envoyé au club depuis le formulaire de contact du site. */
export const MESSAGE_STATUSES = ['new', 'in_progress', 'done'];

const schema = new mongoose.Schema(
  {
    ref: { type: String, required: true, unique: true, maxlength: 24 },
    name: str(120, { required: true }),
    email: str(200, { required: true }),
    phone: str(40),
    company: str(160),
    subject: str(200),
    message: str(5000, { required: true }),
    country: str(80),
    lang: { type: String, enum: ['fr', 'en'], default: 'fr' },
    member: { type: mongoose.Schema.Types.ObjectId, ref: 'Member', default: null },
    status: { type: String, enum: MESSAGE_STATUSES, default: 'new', index: true },
    notes: str(3000),
    replies: [{ _id: false, at: { type: Date, default: Date.now }, by: str(200), subject: str(200), body: str(8000) }],
    deletedAt: { type: Date, default: null, index: true },
  },
  baseOptions
);

export const ContactMessage = mongoose.model('ContactMessage', schema);
