import mongoose from 'mongoose';

/** « Société Générale & Fils » → « societe-generale-fils ». */
export function slugify(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' et ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 150) || 'entreprise';
}

/** Slug libre pour le modèle donné (ajoute -2, -3… si déjà pris). */
export async function uniqueSlug(Model, base, excludeId) {
  const root = slugify(base);
  for (let i = 1; i < 500; i += 1) {
    const slug = i === 1 ? root : `${root}-${i}`;
    const exists = await Model.exists(excludeId ? { slug, _id: mongoose.trusted({ $ne: excludeId }) } : { slug });
    if (!exists) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}
