/** Nom français d'un pays à partir de son code ISO (fourni par Cloudflare : SN, FR, CI…). */
let names;
try {
  names = new Intl.DisplayNames(['fr'], { type: 'region' });
} catch {
  names = null;
}

export function countryName(code) {
  const c = String(code || '').toUpperCase();
  if (!/^[A-Z]{2}$/.test(c)) return '';
  try {
    return names?.of(c) || c;
  } catch {
    return c;
  }
}
