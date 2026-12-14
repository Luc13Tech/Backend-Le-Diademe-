import multer from 'multer';
import { HttpError } from '../utils/httpError.js';

/**
 * Réception des fichiers en mémoire (jamais écrits sur le disque du serveur), puis contrôle
 * de la signature binaire réelle : un fichier renommé (.exe → .pdf) ou un SVG est refusé.
 */
export const IMAGE_MAX = 5 * 1024 * 1024;
export const DOC_MAX = 10 * 1024 * 1024;

const SIGNATURES = {
  jpg: (b) => b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  png: (b) => b.length > 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
  webp: (b) => b.length > 12 && b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP',
  pdf: (b) => b.length > 5 && b.subarray(0, 5).toString('latin1') === '%PDF-',
};

/** Format réel du fichier d'après son contenu (ou null). */
export function sniff(buffer, allowed) {
  for (const fmt of allowed) if (SIGNATURES[fmt]?.(buffer)) return fmt;
  return null;
}

const make = (max) =>
  multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: max, files: 1, fields: 10, fieldSize: 2000, parts: 12 },
  });

export const imageUpload = make(IMAGE_MAX).single('file');
export const documentUpload = make(DOC_MAX).single('file');

/** Vérifie la présence et le format du fichier reçu ; renvoie { buffer, format, bytes, name }. */
export function readFile(req, allowed) {
  const f = req.file;
  if (!f?.buffer?.length) throw new HttpError(400, 'Aucun fichier reçu.');
  const format = sniff(f.buffer, allowed);
  if (!format) throw new HttpError(400, `Format non accepté. Formats autorisés : ${allowed.join(', ').toUpperCase()}.`);
  const name = String(f.originalname || 'fichier').replace(/[^\p{L}\p{N}._ -]/gu, '').slice(0, 120) || 'fichier';
  return { buffer: f.buffer, format, bytes: f.size, name };
}
