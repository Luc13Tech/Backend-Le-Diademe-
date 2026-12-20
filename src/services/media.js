import cloudinary from '../config/cloudinary.js';
import { env } from '../config/env.js';

/**
 * Envoi vers Cloudinary.
 * - Images publiques (logos, couvertures, galeries, contenus) : type « upload ».
 * Les pièces justificatives (fichiers privés) ne sont plus acceptées : voir purgePrivateDocuments.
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

/**
 * Suppression DÉFINITIVE des anciennes pièces justificatives privées (NINEA, RCCM…), à la demande du club :
 * le club ne conserve plus aucune copie de ces documents. Les fichiers listés sont effacés, puis tout
 * ce qui reste en privé (« authenticated ») dans le dossier des entreprises, y compris les pièces
 * retirées autrefois mais restées sur Cloudinary. Logos, couvertures et galeries (publics) ne sont pas touchés.
 */
export async function purgePrivateDocuments(publicIds = []) {
  const prefix = `${root() ? `${root()}/` : ''}companies/`;
  const count = (r) => Object.values(r?.deleted || {}).filter((v) => v === 'deleted').length;
  let deleted = 0;
  for (const resourceType of ['image', 'raw']) {
    const opts = { resource_type: resourceType, type: 'authenticated', invalidate: true };
    for (let i = 0; i < publicIds.length; i += 100) deleted += count(await cloudinary.api.delete_resources(publicIds.slice(i, i + 100), opts));
    for (let n = 0; n < 50; n += 1) {
      const r = await cloudinary.api.delete_resources_by_prefix(prefix, opts);
      deleted += count(r);
      if (!r.partial) break;
    }
  }
  return deleted;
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
