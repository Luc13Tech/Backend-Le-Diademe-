import { Settings } from '../models/Settings.js';

/** Paramètres du club, gardés en mémoire 30 s (invalidés à chaque modification). */
let cache = null;
let cachedAt = 0;

export async function getSettings() {
  if (cache && Date.now() - cachedAt < 30000) return cache;
  let doc = await Settings.findById('main');
  if (!doc) doc = await Settings.create({ _id: 'main' });
  cache = doc.toObject();
  cachedAt = Date.now();
  return cache;
}

export function invalidateSettings() {
  cache = null;
}

/** Paramètres visibles par le site public (jamais les informations internes). */
export function publicSettings(s, { turnstileSiteKey = '', docLabels = {} } = {}) {
  const m = s.membership || {};
  return {
    club: s.club,
    consortium: s.consortium,
    founder: s.founder,
    home: s.home,
    contact: s.contact,
    socials: s.socials,
    membership: {
      registrationOpen: m.registrationOpen !== false,
      free: m.free !== false,
      directoryRequiresLogin: m.directoryRequiresLogin !== false,
      requiredDocuments: (m.requiredDocuments || []).map((k) => ({ kind: k, label: docLabels[k] || k })),
      charter: m.charter,
      welcomeMessage: m.welcomeMessage,
    },
    seo: s.seo,
    pageImages: Object.fromEntries(Object.entries(s.pageImages || {}).map(([k, v]) => [k, v?.url || ''])),
    maintenance: s.maintenance,
    turnstileSiteKey,
  };
}
