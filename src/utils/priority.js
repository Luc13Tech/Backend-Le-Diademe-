/**
 * Ordre prioritaire des entreprises du club (Réglages › Consortium › « Ordre prioritaire »).
 * Quel que soit le tri, ces entreprises passent TOUJOURS en premier, dans l'ordre de la liste :
 * 1. Groupe Ndoye Africa Holding, 2. LTC Advisory, 3. Terratransport, 4. Citrine Holding…
 * Les autres suivent ensuite, en file d'attente (ordre de validation).
 * Une ligne peut donner plusieurs noms séparés par « / » (ex. « Groupe Ndoye Africa Holding / GNAH »).
 */
export const NO_PRIORITY = 9999;

export const DEFAULT_PRIORITY = [
  'Groupe Ndoye Africa Holding / GNAH',
  'LTC Advisory',
  'Terratransport',
  'Citrine Holding',
  'Sobus Group / Sobus',
  '18 Safar Industrie / 18 Safar',
  'Belle Cité',
  'Guélewar Industrie',
  'Delta Green',
  'Nebeday Corporation / Nebeday',
  'Ougkou Technologie',
  'Intracon Corporation / Intracon',
  'W2B / We Business Billion',
  'ACIMMO Group / ACIMMO',
];

/** Minuscules, sans accents ni ponctuation : « Citrine holding SUARL » → « citrine holding suarl ». */
export const normName = (s) =>
  ` ${String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `;

/** Rang (1, 2, 3…) de l'entreprise dans la liste prioritaire, ou NO_PRIORITY si elle n'y figure pas. */
export function priorityOf(company, list = []) {
  const text = `${normName(company?.name)}${normName(company?.acronym)}`;
  for (let i = 0; i < list.length; i += 1) {
    const names = String(list[i] || '').split('/').map(normName).filter((x) => x.trim().length >= 2);
    if (names.some((n) => text.includes(n))) return i + 1;
  }
  return NO_PRIORITY;
}
