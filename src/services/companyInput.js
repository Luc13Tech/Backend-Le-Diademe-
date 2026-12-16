import mongoose from 'mongoose';
import { MEMBER_TYPES, SIZES } from '../models/Company.js';
import { Sector } from '../models/content.js';
import { HttpError } from '../utils/httpError.js';
import { isPlainObject } from '../utils/safe.js';
import { EMAIL_RE, PHONE_RE, clean, isId, langText, link } from '../utils/validate.js';
import { EDITABLE_FIELDS } from './companyService.js';

/** Lit et valide les champs d'une fiche envoyés par le membre ou l'administration. */
export async function parseCompanyInput(raw, { allowed = EDITABLE_FIELDS } = {}) {
  const b = isPlainObject(raw) ? raw : {};
  const out = {};
  const issues = [];
  const has = (k) => allowed.includes(k) && Object.prototype.hasOwnProperty.call(b, k);
  const s = (k, max) => { if (has(k)) out[k] = clean(b[k], max); };

  s('name', 160); s('acronym', 40); s('legalForm', 60); s('ninea', 60); s('rccm', 80); s('country', 80); s('city', 80); s('address', 300);
  if (has('name') && out.name.length < 2) issues.push({ path: 'name', message: 'Raison sociale requise.' });
  for (const k of ['phone', 'whatsapp']) {
    if (has(k)) {
      out[k] = clean(b[k], 40);
      if (out[k] && !PHONE_RE.test(out[k])) issues.push({ path: k, message: 'Numéro invalide.' });
    }
  }
  if (has('email')) {
    out.email = clean(b.email, 200).toLowerCase();
    if (out.email && !EMAIL_RE.test(out.email)) issues.push({ path: 'email', message: 'E-mail invalide.' });
  }
  if (has('website')) {
    const w = link(b.website);
    if (w === null) issues.push({ path: 'website', message: 'Site web invalide (ex. www.monentreprise.com). Laissez le champ vide si l’entreprise n’a pas de site : il est facultatif.' });
    else out.website = w;
  }
  if (has('socials')) {
    const so = isPlainObject(b.socials) ? b.socials : {};
    out.socials = {};
    for (const k of ['facebook', 'linkedin', 'instagram', 'youtube', 'tiktok', 'x']) {
      const v = link(so[k]);
      if (v === null) issues.push({ path: `socials.${k}`, message: 'Lien invalide.' });
      else out.socials[k] = v;
    }
  }
  if (has('foundedYear')) {
    const y = b.foundedYear === '' || b.foundedYear === null ? null : Number.parseInt(b.foundedYear, 10);
    if (y !== null && (!Number.isFinite(y) || y < 1800 || y > new Date().getFullYear())) issues.push({ path: 'foundedYear', message: 'Année invalide.' });
    else out.foundedYear = y;
  }
  if (has('memberType')) {
    if (b.memberType && !MEMBER_TYPES.includes(b.memberType)) issues.push({ path: 'memberType', message: 'Catégorie de membre inconnue.' });
    else out.memberType = b.memberType || '';
  }
  if (has('size')) {
    if (b.size && !SIZES.includes(b.size)) issues.push({ path: 'size', message: 'Effectif invalide.' });
    else out.size = b.size || '';
  }
  if (has('director')) {
    const d = isPlainObject(b.director) ? b.director : {};
    out.director = { name: clean(d.name, 120), title: clean(d.title, 120) };
  }
  if (has('tagline')) out.tagline = langText(b.tagline, 200, false);
  if (has('description')) out.description = langText(b.description, 5000);
  if (has('services')) out.services = (Array.isArray(b.services) ? b.services : []).map((x) => clean(x, 120)).filter(Boolean).slice(0, 30);

  const sectorIds = async (ids) => {
    const valid = ids.filter(isId);
    if (!valid.length) return [];
    const found = await Sector.find({ _id: mongoose.trusted({ $in: valid }), deletedAt: null }).select('_id');
    return found.map((x) => x._id);
  };
  if (has('sector')) {
    if (!b.sector) out.sector = null;
    else {
      const [id] = await sectorIds([String(b.sector)]);
      if (!id) issues.push({ path: 'sector', message: 'Secteur inconnu.' });
      else out.sector = id;
    }
  }
  if (has('otherSectors')) {
    const main = out.sector ? String(out.sector) : String(b.sector || '');
    const ids = [...new Set((Array.isArray(b.otherSectors) ? b.otherSectors : []).map(String))].filter((x) => x !== main).slice(0, 5);
    out.otherSectors = await sectorIds(ids);
  }
  // « Autre » : domaine que l'entreprise n'a pas trouvé dans la liste (plusieurs séparés par des virgules).
  if (has('sectorOther')) out.sectorOther = clean(b.sectorOther, 160);

  if (issues.length) throw new HttpError(400, 'Données invalides.', issues);
  return out;
}
