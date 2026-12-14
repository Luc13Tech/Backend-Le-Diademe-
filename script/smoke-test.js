/**
 * Contrôle rapide du serveur déployé :
 *   npm run smoke-test -- https://api.exemple-diademe.com <ADMIN_PATH> https://www.exemple-diademe.com
 * (si l'administration a son propre domaine, donnez https://admin.exemple.com/<ADMIN_PATH> comme 2e argument)
 * Vérifie la santé, les en-têtes de sécurité, la lecture publique et le refus des accès non autorisés.
 */
const api = (process.argv[2] || 'http://localhost:5000').replace(/\/+$/, '');
const adminArg = (process.argv[3] || '').replace(/\/+$/, '');
const adminBase = /^https?:\/\//.test(adminArg) ? adminArg : `${api}/${adminArg}`;
const adminOrigin = new URL(adminBase).origin;
const site = (process.argv[4] || '').replace(/\/+$/, '');
let failed = 0;
const ok = (cond, label) => {
  console.log(`${cond ? '✔' : '✘'} ${label}`);
  if (!cond) failed += 1;
};

const health = await fetch(`${api}/api/health`).then((r) => r.json()).catch(() => ({}));
ok(health.status === 'ok' && health.db === 'up', `Santé : ${JSON.stringify(health)}`);

ok((await fetch(`${api}/`)).status === 404, 'Racine du serveur muette (404)');
const home = await fetch(`${adminBase}/`);
ok(home.ok && /Administration/.test(await home.text()), 'Administration servie sur le lien secret');
ok(/default-src 'self'/.test(home.headers.get('content-security-policy') || ''), 'Politique CSP stricte');
ok((home.headers.get('x-robots-tag') || '').includes('noindex'), 'Non indexé par les moteurs');

const settings = await fetch(`${api}/api/public/settings`);
ok(settings.ok, 'Lecture publique des paramètres');

const me = await fetch(`${adminBase}/api/auth/me`);
ok(me.status === 401, 'Administration fermée sans session (401)');

const forged = await fetch(`${adminBase}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://pirate.example' }, body: '{}' });
ok(forged.status === 403, `Connexion refusée depuis une autre origine que ${adminOrigin} (403)`);
const xml = await fetch(`${api}/api/public/sitemap.xml`);
ok(xml.ok && /<urlset/.test(await xml.text()), 'sitemap.xml généré');

const reg = await fetch(`${api}/api/member/register`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://pirate.example' }, body: '{}' });
ok(reg.status === 403, 'Inscription refusée depuis une autre origine (403)');

if (site) {
  const cors = await fetch(`${api}/api/public/home`, { headers: { origin: site } });
  ok(cors.headers.get('access-control-allow-origin') === site, `CORS autorisé pour ${site}`);
}

console.log(failed ? `\n${failed} contrôle(s) en échec.` : '\nTous les contrôles sont passés.');
process.exit(failed ? 1 : 0);
