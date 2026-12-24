import { applyPriority } from '../services/companyService.js';
import { Router } from 'express';
import mongoose from 'mongoose';
import { allow } from '../middleware/auth.js';
import { imageUpload, readFile } from '../middleware/upload.js';
import { Company } from '../models/Company.js';
import { Banner, ClubSection, Event, Faq, News, Page, Sector, Value } from '../models/content.js';
import { Settings } from '../models/Settings.js';
import { audit } from '../services/audit.js';
import { cloudinaryReady, uploadImage, videoUploadSignature } from '../services/media.js';
import { getSettings, invalidateSettings } from '../services/settingsService.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { HttpError } from '../utils/httpError.js';
import { isPlainObject } from '../utils/safe.js';
import { body, clean, isId } from '../utils/validate.js';
import { slugify, uniqueSlug } from '../utils/slug.js';

/** Contenus du site (secteurs, actualités, événements, annonces, pages, FAQ, valeurs), images et paramètres. */
const router = Router();
const T = (x) => mongoose.trusted(x);
const EDIT = allow('superadmin', 'admin');
const SYSTEM = new Set(['_id', '__v', 'id', 'createdAt', 'updatedAt', 'deletedAt']);

export const CONTENT_TYPES = {
  sectors: { Model: Sector, label: 'Secteur', title: (d) => d.name?.fr },
  news: { Model: News, label: 'Actualité', title: (d) => d.title?.fr },
  events: { Model: Event, label: 'Événement', title: (d) => d.title?.fr },
  banners: { Model: Banner, label: 'Publicité', title: (d) => d.title?.fr || 'Publicité' },
  pages: { Model: Page, label: 'Page', title: (d) => d.title?.fr || d.key },
  faqs: { Model: Faq, label: 'Question', title: (d) => d.question?.fr },
  values: { Model: Value, label: 'Valeur', title: (d) => d.title?.fr },
  club: { Model: ClubSection, label: 'Section « Le club »', title: (d) => d.title?.fr || d.key },
};

const fieldsOf = (Model) => [...new Set(Object.keys(Model.schema.paths).map((p) => p.split('.')[0]))].filter((f) => !SYSTEM.has(f));

router.param('type', (req, _res, next, type) => {
  if (!Object.prototype.hasOwnProperty.call(CONTENT_TYPES, type)) return next(new HttpError(404, 'Rubrique inconnue.'));
  req.ct = CONTENT_TYPES[type];
  req.ctType = type;
  return next();
});
router.param('id', (_req, _res, next, id) => (isId(id) ? next() : next(new HttpError(400, 'Identifiant invalide.'))));

function pick(Model, raw) {
  if (!isPlainObject(raw)) throw new HttpError(400, 'Corps de requête invalide.');
  const out = {};
  for (const f of fieldsOf(Model)) if (Object.prototype.hasOwnProperty.call(raw, f)) out[f] = raw[f];
  return out;
}

async function withCounts(type, items) {
  if (type !== 'sectors') return items.map((d) => d.toJSON());
  const counts = await Company.aggregate([{ $match: { deletedAt: null, status: 'approved' } }, { $group: { _id: '$sector', n: { $sum: 1 } } }]);
  const m = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  return items.map((d) => ({ ...d.toJSON(), companies: m[String(d._id)] || 0 }));
}

router.get(
  '/content/:type',
  asyncHandler(async (req, res) => {
    const inTrash = req.query.trash === '1';
    const { Model } = req.ct;
    const sort = req.ctType === 'news' ? { publishedAt: -1 } : req.ctType === 'events' ? { startsAt: -1 } : { order: 1, createdAt: 1 };
    const items = await Model.find({ deletedAt: inTrash ? T({ $ne: null }) : null }).sort(inTrash ? { deletedAt: -1 } : sort);
    const trash = await Model.countDocuments({ deletedAt: T({ $ne: null }) });
    res.json({ items: await withCounts(req.ctType, items), trash });
  })
);

router.post(
  '/content/:type',
  EDIT,
  asyncHandler(async (req, res) => {
    const { Model, label, title } = req.ct;
    const data = pick(Model, req.body);
    if (req.ctType === 'news') data.slug = await uniqueSlug(News, clean(data.slug, 180) || data.title?.fr || 'actualite');
    if (req.ctType === 'pages') data.key = slugify(clean(data.key, 60) || data.title?.fr || 'page').slice(0, 60);
    if (data.order === undefined && Model.schema.paths.order) {
      const last = await Model.findOne({ deletedAt: null }).sort({ order: -1 }).select('order');
      data.order = last ? (last.order ?? 0) + 1 : 0;
    }
    const doc = await Model.create(data);
    await audit(req, { action: `${req.ctType}.create`, targetType: req.ctType, targetId: doc._id, label: `${label} : ${title(doc) || ''}` });
    res.status(201).json(doc);
  })
);

router.put(
  '/content/:type/reorder',
  EDIT,
  asyncHandler(async (req, res) => {
    const ids = Array.isArray(body(req).ids) ? body(req).ids.filter(isId).slice(0, 500) : [];
    if (!ids.length) throw new HttpError(400, 'Liste vide.');
    await req.ct.Model.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: i } } } })));
    await audit(req, { action: `${req.ctType}.reorder`, targetType: req.ctType, label: `Ordre : ${req.ct.label}` });
    res.json({ ok: true });
  })
);

const findDoc = async (req) => {
  const doc = await req.ct.Model.findById(req.params.id);
  if (!doc) throw new HttpError(404, 'Élément introuvable.');
  return doc;
};

router.get('/content/:type/:id', asyncHandler(async (req, res) => res.json(await findDoc(req))));

router.put(
  '/content/:type/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const doc = await findDoc(req);
    const data = pick(req.ct.Model, req.body);
    if (req.ctType === 'news' && data.slug !== undefined) {
      const slug = slugify(clean(data.slug, 180));
      if (await News.exists({ slug, _id: T({ $ne: doc._id }) })) throw new HttpError(409, 'Cette adresse est déjà utilisée.');
      data.slug = slug;
    }
    if (req.ctType === 'pages' && data.key !== undefined) data.key = slugify(clean(data.key, 60)).slice(0, 60);
    const before = doc.toJSON();
    for (const [k, v] of Object.entries(data)) doc.set(k, v);
    await doc.save();
    await audit(req, { action: `${req.ctType}.update`, targetType: req.ctType, targetId: doc._id, label: `${req.ct.label} : ${req.ct.title(doc) || ''}`, details: { before } });
    res.json(doc);
  })
);

router.patch(
  '/content/:type/:id/active',
  EDIT,
  asyncHandler(async (req, res) => {
    const doc = await findDoc(req);
    doc.active = body(req).active === true;
    await doc.save();
    await audit(req, { action: `${req.ctType}.${doc.active ? 'show' : 'hide'}`, targetType: req.ctType, targetId: doc._id, label: `${req.ct.label} : ${req.ct.title(doc) || ''}` });
    res.json(doc);
  })
);

router.delete(
  '/content/:type/:id',
  EDIT,
  asyncHandler(async (req, res) => {
    const doc = await findDoc(req);
    if (req.ctType === 'sectors' && (await Company.exists({ sector: doc._id, deletedAt: null }))) {
      throw new HttpError(409, 'Des entreprises utilisent ce secteur : déplacez-les ou masquez le secteur.');
    }
    doc.deletedAt = new Date();
    await doc.save();
    await audit(req, { action: `${req.ctType}.trash`, targetType: req.ctType, targetId: doc._id, label: `${req.ct.label} : ${req.ct.title(doc) || ''}` });
    res.json({ ok: true });
  })
);

router.post(
  '/content/:type/:id/restore',
  EDIT,
  asyncHandler(async (req, res) => {
    const doc = await findDoc(req);
    doc.deletedAt = null;
    await doc.save();
    await audit(req, { action: `${req.ctType}.restore`, targetType: req.ctType, targetId: doc._id, label: `${req.ct.label} : ${req.ct.title(doc) || ''}` });
    res.json(doc);
  })
);

// ───────── Images des contenus et des paramètres ─────────

const MEDIA_FOLDERS = new Set(['news', 'events', 'banners', 'pages', 'settings', 'sectors', 'values']);

router.post(
  '/media',
  EDIT,
  imageUpload,
  asyncHandler(async (req, res) => {
    const folder = MEDIA_FOLDERS.has(req.body?.folder) ? req.body.folder : 'settings';
    const f = readFile(req, ['jpg', 'png', 'webp']);
    const img = await uploadImage(f.buffer, `content/${folder}`);
    await audit(req, { action: 'media.upload', targetType: 'media', label: `${folder} — ${f.name}`, details: { publicId: img.publicId } });
    res.status(201).json(img);
  })
);

// Vidéos : signature d'un envoi direct vers Cloudinary (le fichier ne transite pas par ce serveur).
const VIDEO_FOLDERS = new Set(['founder', 'pages', 'news', 'events']);

router.post(
  '/media/video-signature',
  EDIT,
  asyncHandler(async (req, res) => {
    if (!cloudinaryReady()) throw new HttpError(503, 'Cloudinary n’est pas configuré.');
    const folder = VIDEO_FOLDERS.has(req.body?.folder) ? req.body.folder : 'founder';
    const name = typeof req.body?.name === 'string' ? req.body.name.slice(0, 120) : 'vidéo';
    await audit(req, { action: 'media.video', targetType: 'media', label: `Envoi de vidéo (${folder}) — ${name}` });
    res.json(videoUploadSignature(`content/videos/${folder}`));
  })
);

// ───────── Paramètres du club ─────────

const SETTINGS_GROUPS = ['club', 'consortium', 'founder', 'home', 'contact', 'socials', 'membership', 'seo', 'pageImages', 'maintenance'];

router.get(
  '/settings',
  asyncHandler(async (_req, res) => {
    await getSettings(); // crée le document s'il n'existe pas
    res.json(await Settings.findById('main'));
  })
);

router.put(
  '/settings',
  EDIT,
  asyncHandler(async (req, res) => {
    const b = body(req);
    const doc = (await Settings.findById('main')) || new Settings({ _id: 'main' });
    const before = doc.toJSON();
    const changed = [];
    for (const g of SETTINGS_GROUPS) {
      if (isPlainObject(b[g])) {
        doc.set(g, b[g]);
        changed.push(g);
      }
    }
    if (!changed.length) throw new HttpError(400, 'Aucun paramètre reçu.');
    doc.updatedBy = req.admin.email;
    await doc.save();
    invalidateSettings();
    if (changed.includes('consortium')) await applyPriority(doc.consortium?.priority || []);
    await audit(req, { action: 'settings.update', targetType: 'settings', targetId: 'main', label: `Paramètres : ${changed.join(', ')}`, details: { before: Object.fromEntries(changed.map((g) => [g, before[g]])) } });
    res.json(doc);
  })
);

export default router;
