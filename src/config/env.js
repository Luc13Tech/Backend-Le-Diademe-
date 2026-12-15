import 'dotenv/config';

const get = (key, fallback = '') => String(process.env[key] ?? fallback).trim();
const bool = (key, fallback) => {
  const v = get(key).toLowerCase();
  if (!v) return fallback;
  return ['1', 'true', 'oui', 'yes', 'on'].includes(v);
};
const list = (key) =>
  get(key)
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const isProd = get('NODE_ENV') === 'production';
const port = Number(get('PORT')) || 5000;

export const env = {
  isProd,
  port,
  mongoUri: get('MONGODB_URI'),
  jwtSecret: get('JWT_SECRET'),
  // Site public (Vercel) : seules ces adresses peuvent appeler l'API depuis un navigateur.
  origins: list('FRONTEND_ORIGIN'),
  // Adresse publique de l'API : elle sert aussi l'espace d'administration (même origine).
  publicOrigin: (get('API_PUBLIC_ORIGIN') || `http://localhost:${port}`).replace(/\/+$/, ''),
  // Adresse du site public utilisée dans les e-mails (liens « ouvrir mon espace »…).
  siteUrl: (get('SITE_URL') || list('FRONTEND_ORIGIN')[0] || '').replace(/\/+$/, ''),
  cloudinary: {
    cloudName: get('CLOUDINARY_CLOUD_NAME'),
    apiKey: get('CLOUDINARY_API_KEY'),
    apiSecret: get('CLOUDINARY_API_SECRET'),
    folder: get('CLOUDINARY_FOLDER', 'diademe').replace(/[^A-Za-z0-9_-]/g, '') || 'diademe',
  },
  mail: {
    apiKey: get('BREVO_API_KEY'),
    from: get('MAIL_FROM'),
    fromName: get('MAIL_FROM_NAME', 'Club d’affaires Le Diadème'),
    notify: list('ADMIN_NOTIFY_EMAIL').map((s) => s.toLowerCase()),
  },
  admin: {
    // Lien secret de l'administration : https://<ADMIN_ORIGIN>/<ADMIN_PATH>/ (jamais affiché sur le site).
    path: get('ADMIN_PATH', isProd ? '' : 'admin-local').replace(/^\/+|\/+$/g, ''),
    // Adresse (domaine) dédiée à l'administration, distincte du site. Par défaut : celle de l'API.
    origin: (get('ADMIN_ORIGIN') || get('API_PUBLIC_ORIGIN') || `http://localhost:${port}`).replace(/\/+$/, ''),
    originLocked: Boolean(get('ADMIN_ORIGIN')),
    // Pays autorisés à ouvrir l'administration (codes Cloudflare, ex. SN,FR). Vide = tous.
    countries: list('ADMIN_ALLOWED_COUNTRIES').map((c) => c.toUpperCase()),
    // Déconnexion automatique après inactivité (minutes).
    idleMinutes: Math.min(Math.max(Number(get('ADMIN_IDLE_MINUTES')) || 30, 5), 240),
    email: get('ADMIN_EMAIL').toLowerCase(),
    password: String(process.env.ADMIN_PASSWORD ?? ''),
    reset: bool('ADMIN_RESET', false),
    // Double vérification : mot de passe + code envoyé par e-mail (actif dès que Brevo est configuré).
    twoFactor: bool('ADMIN_2FA', true),
  },
  // Secret partagé avec le site (Vercel) : le site relaie les appels du navigateur vers l'API
  // et transmet l'adresse IP et le pays réels du visiteur. Sans ce secret, ces informations sont ignorées.
  proxySecret: get('PROXY_SECRET'),
  cloudflare: {
    // Clé secrète de Cloudflare Turnstile (anti-robots des formulaires). Vide = désactivé.
    turnstileSecret: get('TURNSTILE_SECRET_KEY'),
    // Clé publique Turnstile (transmise au site par /api/public/settings).
    turnstileSiteKey: get('TURNSTILE_SITE_KEY'),
    // En-tête secret ajouté par Cloudflare (règle de transformation) : bloque tout accès direct à Render.
    originSecret: get('CLOUDFLARE_ORIGIN_SECRET'),
    originHeader: get('CLOUDFLARE_ORIGIN_HEADER', 'x-diademe-origin').toLowerCase(),
  },
};

export const SERVER_KEYS = [
  'MONGODB_URI',
  'JWT_SECRET',
  'FRONTEND_ORIGIN',
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

/** Arrête le processus si une variable obligatoire manque ou est trop faible. */
export function assertEnv(keys) {
  const missing = keys.filter((k) => !get(k));
  if (isProd && !get('API_PUBLIC_ORIGIN')) missing.push('API_PUBLIC_ORIGIN');
  if (missing.length) {
    console.error(`[config] Variables d'environnement manquantes : ${missing.join(', ')}`);
    process.exit(1);
  }
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(env.admin.path) && isProd) {
    const p = env.admin.path;
    const bad = [...new Set(p.replace(/[A-Za-z0-9_-]/g, ''))].map((c) => (c === ' ' ? '(espace)' : JSON.stringify(c))).join(' ');
    console.error(`[config] ADMIN_PATH doit contenir 16 à 64 caractères (lettres, chiffres, - ou _) : c’est le lien secret de l’administration. Valeur reçue : ${p.length} caractère(s)${bad ? `, caractères refusés : ${bad}` : ''}.`);
    process.exit(1);
  }
  if (env.jwtSecret.length < 32) {
    console.error('[config] JWT_SECRET doit contenir au moins 32 caractères.');
    process.exit(1);
  }
  if (isProd && [...env.origins, env.publicOrigin, env.admin.origin].some((o) => !o.startsWith('https://'))) {
    console.error('[config] En production, FRONTEND_ORIGIN, API_PUBLIC_ORIGIN et ADMIN_ORIGIN doivent utiliser https://.');
    process.exit(1);
  }
  if (!env.mail.apiKey || !env.mail.from) {
    console.warn('[config] BREVO_API_KEY / MAIL_FROM absents : aucun e-mail ne partira (inscription par code indisponible).');
  }
  if (isProd && env.proxySecret.length < 24) console.warn('[config] PROXY_SECRET absent ou trop court : adresse IP et pays des visiteurs du site non transmis.');
  if (!env.cloudflare.turnstileSecret) console.warn('[config] TURNSTILE_SECRET_KEY absent : protection anti-robots Turnstile désactivée.');
  if (isProd && !env.cloudflare.originSecret) console.warn('[config] CLOUDFLARE_ORIGIN_SECRET absent : le serveur reste joignable sans passer par Cloudflare.');
}
