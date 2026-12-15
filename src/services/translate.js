import { createHash } from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';

/**
 * Traduction automatique français → anglais des contenus saisis sans version anglaise
 * (administration, fiches des entreprises, opportunités), pour que le site soit entièrement en anglais
 * quand le visiteur choisit l'anglais.
 *
 * - Ne remplit que les champs anglais vides, ou ceux qu'elle a elle-même remplis et dont le français a changé.
 *   Un texte anglais saisi à la main n'est jamais remplacé.
 * - Se fait en arrière-plan, après l'enregistrement : la réponse à l'utilisateur n'attend pas.
 * - Service gratuit MyMemory (api.mymemory.translated.net). Désactivable avec AUTO_TRANSLATE=false.
 */
const ENABLED = String(process.env.AUTO_TRANSLATE ?? 'true').toLowerCase() !== 'false';
const CONTACT = (process.env.TRANSLATE_EMAIL || env.mail.notify?.[0] || env.mail.from || '').trim();
const MAX_CHUNK = 450;

// Mémoire des traductions automatiques : sait quels champs anglais ont été remplis automatiquement.
const Memo =
  mongoose.models.TranslationMemo ||
  mongoose.model(
    'TranslationMemo',
    new mongoose.Schema(
      { _id: { type: String }, src: { type: String, default: '' }, out: { type: String, default: '' } },
      { timestamps: true, versionKey: false }
    )
  );

const hash = (s) => createHash('sha256').update(String(s)).digest('base64url').slice(0, 24);
const decode = (s) =>
  String(s)
    .replace(/&#39;|&#039;|&apos;/g, '’')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');

let quotaHitUntil = 0;

async function translateChunk(text) {
  if (!text.trim() || !/[A-Za-zÀ-ÿ]/.test(text)) return text;
  if (Date.now() < quotaHitUntil) throw new Error('quota');
  const url = new URL('https://api.mymemory.translated.net/get');
  url.searchParams.set('q', text);
  url.searchParams.set('langpair', 'fr|en');
  if (CONTACT) url.searchParams.set('de', CONTACT);
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  const data = await res.json().catch(() => ({}));
  const out = data?.responseData?.translatedText;
  if (Number(data?.responseStatus) === 429 || /MYMEMORY WARNING|QUOTA/i.test(String(out))) {
    quotaHitUntil = Date.now() + 60 * 60 * 1000;
    throw new Error('quota');
  }
  if (!res.ok || typeof out !== 'string' || !out.trim()) throw new Error(`traduction ${res.status}`);
  return decode(out);
}

/** Découpe une ligne trop longue en phrases de moins de MAX_CHUNK caractères. */
function pieces(line) {
  if (line.length <= MAX_CHUNK) return [line];
  const out = [];
  let cur = '';
  for (const s of line.split(/(?<=[.!?;:])\s+/)) {
    if ((cur + ' ' + s).trim().length > MAX_CHUNK && cur) {
      out.push(cur);
      cur = s;
    } else cur = cur ? `${cur} ${s}` : s;
  }
  if (cur) out.push(cur);
  return out.flatMap((p) => (p.length > MAX_CHUNK ? p.match(new RegExp(`.{1,${MAX_CHUNK}}(\\s|$)`, 'g')) || [p] : [p]));
}

/** Traduit un texte en gardant les lignes et les séparateurs des listes (« | » et « ; »). */
export async function translateText(text) {
  const lines = String(text).split('\n');
  const done = [];
  for (const line of lines) {
    const segs = line.split(/( \| | ; )/);
    const outSegs = [];
    for (const seg of segs) {
      if (seg === ' | ' || seg === ' ; ') outSegs.push(seg);
      else {
        const parts = [];
        for (const p of pieces(seg)) parts.push(await translateChunk(p));
        outSegs.push(parts.join(' '));
      }
    }
    done.push(outSegs.join(''));
  }
  return done.join('\n');
}

/** Paires [chemin français, chemin anglais] d'un modèle : champs bilingues { fr, en } + cas particuliers. */
function pairsOf(Model) {
  const paths = Object.keys(Model.schema.paths);
  const pairs = paths.filter((p) => p.endsWith('.fr') && Model.schema.path(`${p.slice(0, -3)}.en`)).map((p) => [p, `${p.slice(0, -3)}.en`]);
  if (Model.schema.path('translations.en.title')) {
    pairs.push(['title', 'translations.en.title'], ['summary', 'translations.en.summary'], ['description', 'translations.en.description']);
  }
  return pairs;
}

const queue = [];
let running = false;

/** Programme la traduction anglaise d'un document après son enregistrement. */
export function queueEnglish(Model, id, after) {
  if (!ENABLED || !Model || id == null) return;
  queue.push({ Model, id, after });
  if (!running) setImmediate(run);
}

async function run() {
  running = true;
  while (queue.length) {
    const job = queue.shift();
    try {
      await fillDoc(job.Model, job.id);
      if (job.after) await job.after();
    } catch (e) {
      if (e.message !== 'quota') console.error('[traduction]', job.Model.modelName, String(job.id), e.message);
    }
  }
  running = false;
}

async function fillDoc(Model, id) {
  const doc = await Model.findById(id);
  if (!doc) return;
  const set = {};
  const memos = [];
  for (const [frPath, enPath] of pairsOf(Model)) {
    const fr = doc.get(frPath);
    if (typeof fr !== 'string' || !fr.trim()) continue;
    const en = doc.get(enPath);
    const key = `${Model.modelName}:${id}:${enPath}`;
    let todo = !en || !String(en).trim();
    if (!todo) {
      const memo = await Memo.findById(key).lean();
      // Anglais rempli automatiquement et français modifié depuis : on retraduit.
      todo = Boolean(memo && memo.out === en && memo.src !== hash(fr));
    }
    if (!todo) continue;
    let out = await translateText(fr);
    const max = Model.schema.path(enPath)?.options?.maxlength;
    if (typeof max === 'number' && out.length > max) out = out.slice(0, max);
    if (out && out.trim()) {
      set[enPath] = out;
      memos.push({ key, src: hash(fr), out });
    }
  }
  if (!Object.keys(set).length) return;
  await Model.collection.updateOne({ _id: doc._id }, { $set: set });
  for (const m of memos) await Memo.updateOne({ _id: m.key }, { $set: { src: m.src, out: m.out } }, { upsert: true });
  console.log(`[traduction] ${Model.modelName} ${String(id)} : ${Object.keys(set).length} champ(s) traduit(s) en anglais.`);
}

/** Au démarrage : complète l'anglais des contenus déjà en base (sans toucher à l'anglais saisi à la main). */
export async function backfillEnglish(models) {
  if (!ENABLED) return;
  for (const Model of models) {
    const docs = await Model.find({}).select('_id').lean();
    for (const d of docs) queueEnglish(Model, d._id);
  }
}
