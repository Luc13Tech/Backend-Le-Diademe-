import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { isOwnCloudinaryUrl, isOwnCloudinaryVideo, isSafeLink, isSafeString, isVideoLink } from '../utils/safe.js';

export const { Schema } = mongoose;

export const baseOptions = {
  timestamps: true,
  strict: true,
  minimize: false,
  toJSON: {
    versionKey: false,
    transform(_doc, ret) {
      ret.id = String(ret._id);
      delete ret._id;
      return ret;
    },
  },
};

/** Texte assaini, longueur bornée. */
export const str = (max = 200, opts = {}) => ({
  type: String,
  trim: true,
  maxlength: max,
  default: '',
  ...opts,
  validate: { validator: (v) => !v || isSafeString(v, max), message: 'Texte non autorisé.' },
});

/** Texte bilingue { fr, en }. */
export const lang = (max = 300) => ({ fr: str(max), en: str(max) });

export const link = () => ({
  type: String,
  trim: true,
  maxlength: 600,
  default: '',
  // Les espaces n'ont rien à faire dans un lien (souvent ajoutés par le clavier du téléphone après « / »).
  set: (v) => (typeof v === 'string' ? v.replace(/\s+/g, '') : v),
  validate: { validator: (v) => !v || isSafeLink(v), message: 'Lien non autorisé : saisissez une adresse https://… ou une page du site comme /adhesion.' },
});

/** Image publique hébergée sur notre compte Cloudinary. */
export const mediaSchema = new Schema(
  {
    url: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
      validate: { validator: (v) => !v || isOwnCloudinaryUrl(v, env.cloudinary.cloudName), message: 'Image non autorisée.' },
    },
    publicId: { type: String, trim: true, maxlength: 300, default: '' },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
  },
  { _id: false }
);
export const media = () => ({ type: mediaSchema, default: () => ({}) });

/** Vidéo publique hébergée sur notre compte Cloudinary. */
export const videoSchema = new Schema(
  {
    url: {
      type: String,
      trim: true,
      maxlength: 600,
      default: '',
      validate: { validator: (v) => !v || isOwnCloudinaryVideo(v, env.cloudinary.cloudName), message: 'Vidéo non autorisée.' },
    },
    publicId: { type: String, trim: true, maxlength: 300, default: '' },
    duration: { type: Number, default: 0, min: 0, max: 36000 },
    width: { type: Number, default: 0 },
    height: { type: Number, default: 0 },
    bytes: { type: Number, default: 0 },
  },
  { _id: false }
);
export const video = () => ({ type: videoSchema, default: () => ({}) });

/** Lien YouTube ou Vimeo. */
export const videoLink = () => ({
  type: String,
  trim: true,
  maxlength: 300,
  default: '',
  set: (v) => (typeof v === 'string' ? v.trim() : v),
  validate: { validator: (v) => !v || isVideoLink(v), message: 'Lien vidéo non autorisé : collez un lien YouTube ou Vimeo (https://…).' },
});

/** Champs communs des contenus éditoriaux : ordre, visibilité, corbeille. */
export const orderActive = {
  order: { type: Number, default: 0, min: 0, max: 100000 },
  active: { type: Boolean, default: true },
  // Corbeille : un élément « supprimé » est seulement masqué, restaurable à tout moment.
  deletedAt: { type: Date, default: null, index: true },
};
