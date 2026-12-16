import { randomUUID } from 'node:crypto';
import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';

/**
 * Envoi vers Cloudinary.
 * - Images publiques (logos, couvertures, galeries, contenus) : type « upload ».
 * - Pièces justificatives : type « authenticated » (PRIVÉES) ; un PDF est stocké en « raw ».
 *   Elles ne s'ouvrent qu'avec un lien de téléchargement signé, valable 10 minutes.
 * Aucun fichier n'est effacé automatiquement de Cloudinary (pas de perte de données).
 */
const root = () => env.cloudinary.folder;

function uploadStream(buffer, options) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (err, result) => (err ? reject(err) : resolve(result)));
    stream.end(buffer);
  });
}

/** folder : ex. « companies/<id>/logo », « content/news ». */
export async function uploadImage(buffer, folder) {
  const r = await uploadStream(buffer, {
    folder: `${root()}/${folder}`,
    resource_type: 'image',
    type: 'upload',
    overwrite: false,
    unique_filename: true,
    // Retire les métadonnées (position GPS…) et limite la taille.
    transformation: [{ width: 2400, height: 2400, crop: 'limit', quality: 'auto' }],
  });
  return { url: r.secure_url, publicId: r.public_id, width: r.width || 0, height: r.height || 0 };
}

export async function uploadPrivateDocument(buffer, format, folder) {
  const resourceType = format === 'pdf' ? 'raw' : 'image';
  const r = await uploadStream(buffer, {
    folder: `${root()}/${folder}`,
    resource_type: resourceType,
    type: 'authenticated',
    overwrite: false,
    // Un fichier « raw » garde son extension dans son identifiant (ouverture correcte du PDF).
    ...(resourceType === 'raw' ? { public_id: `${randomUUID()}.pdf` } : { unique_filename: true }),
  });
  return { publicId: r.public_id, resourceType, format, bytes: r.bytes || 0 };
}

/** Lien de consultation temporaire d'une pièce privée (10 minutes). */
export function privateDocumentUrl(doc, { download = false } = {}) {
  const expires = Math.round(Date.now() / 1000) + 600;
  return cloudinary.utils.private_download_url(doc.publicId, doc.resourceType === 'raw' ? '' : doc.format, {
    resource_type: doc.resourceType,
    type: 'authenticated',
    expires_at: expires,
    attachment: download,
  });
}

export const cloudinaryReady = () => Boolean(env.cloudinary.cloudName && env.cloudinary.apiKey && env.cloudinary.apiSecret);

/**
 * Envoi d'une vidéo directement du navigateur de l'administrateur vers Cloudinary (sans passer par
 * ce serveur, qui n'a pas la mémoire nécessaire pour des fichiers de cette taille).
 * Le serveur ne fournit qu'une signature valable une heure, limitée au dossier et aux formats vidéo.
 */
export const VIDEO_FORMATS = 'mp4,mov,webm,m4v';
export const VIDEO_MAX_BYTES = 100 * 1024 * 1024; // limite d'un envoi simple sur l'offre gratuite de Cloudinary

export function videoUploadSignature(folder) {
  const timestamp = Math.round(Date.now() / 1000);
  const params = { allowed_formats: VIDEO_FORMATS, folder: `${root()}/${folder}`, timestamp };
  const signature = cloudinary.utils.api_sign_request(params, env.cloudinary.apiSecret);
  return {
    uploadUrl: `https://api.cloudinary.com/v1_1/${env.cloudinary.cloudName}/video/upload`,
    apiKey: env.cloudinary.apiKey,
    maxBytes: VIDEO_MAX_BYTES,
    ...params,
    signature,
  };
}
