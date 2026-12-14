/** CSV lisible par Excel (séparateur « ; », BOM UTF-8, aucune formule exécutée à l'ouverture). */
export function toCsv(header, rows) {
  const cell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return `﻿${[header, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')}`;
}

export function sendCsv(res, name, header, rows) {
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.set('Cache-Control', 'no-store');
  res.send(toCsv(header, rows));
}

export const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
