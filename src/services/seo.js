import { env } from '../config/env.js';

/**
 * Référencement : titres, descriptions, adresses canoniques et données structurées (JSON-LD, schema.org)
 * fournis au site public pour chaque page. Adresses du site :
 *   /  ·  /membres  ·  /membres/<slug>  ·  /opportunites  ·  /actualites/<slug>  ·  /evenements  ·  /pages/<clé>  ·  /contact  ·  /adhesion
 */
const site = () => env.siteUrl || '';
const abs = (path) => `${site()}${path}`;
const cut = (s, n) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1).replace(/\s+\S*$/, '')}…` : t;
};
const pick = (o, lang) => (o && typeof o === 'object' ? o[lang] || o.fr || '' : String(o || ''));
const sameAs = (socials = {}) => Object.values(socials).filter((u) => typeof u === 'string' && u.startsWith('https://'));

/** Le club (Organization) : utilisé sur toutes les pages. */
export function clubJsonLd(s) {
  const c = s.contact || {};
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': abs('/#club'),
    name: s.club?.name || 'Le Diadème',
    alternateName: 'Club d’affaires Le Diadème',
    url: abs('/'),
    ...(s.club?.logo?.url ? { logo: s.club.logo.url } : {}),
    ...(pick(s.club?.intro, 'fr') ? { description: cut(pick(s.club.intro, 'fr'), 300) } : {}),
    ...(s.founder?.name ? { founder: { '@type': 'Person', name: s.founder.name } } : {}),
    ...(c.address || c.city ? { address: { '@type': 'PostalAddress', streetAddress: c.address || undefined, addressLocality: c.city || undefined, addressCountry: c.country || undefined } } : {}),
    ...(c.phone || c.email ? { contactPoint: [{ '@type': 'ContactPoint', contactType: 'customer service', telephone: c.phone || undefined, email: c.email || undefined, availableLanguage: ['French', 'English'] }] } : {}),
    sameAs: sameAs(s.socials),
  };
}

export function homeSeo(s, lang = 'fr') {
  const title = pick(s.seo?.title, lang) || `${s.club?.name || 'Le Diadème'} — ${pick(s.club?.tagline, lang) || 'Club d’affaires'}`;
  const description = pick(s.seo?.description, lang) || cut(pick(s.home?.heroSubtitle, lang) || pick(s.club?.intro, lang), 160);
  return {
    title: cut(title, 70),
    description: cut(description, 160),
    keywords: s.seo?.keywords || '',
    image: s.seo?.ogImage?.url || s.home?.heroImage?.url || s.club?.logo?.url || '',
    canonical: abs('/'),
    alternates: { fr: abs('/'), en: abs('/?lang=en') },
    jsonLd: [clubJsonLd(s), { '@context': 'https://schema.org', '@type': 'WebSite', '@id': abs('/#site'), url: abs('/'), name: s.club?.name || 'Le Diadème', inLanguage: ['fr', 'en'], publisher: { '@id': abs('/#club') } }],
  };
}

export function companySeo(c, s, lang = 'fr') {
  const club = s.club?.name || 'Le Diadème';
  const sector = pick(c.sector?.name, lang);
  const place = [c.city, c.country].filter(Boolean).join(', ');
  const description = cut(pick(c.tagline, lang) || pick(c.description, lang) || `${c.name}${sector ? `, ${sector}` : ''}${place ? ` à ${place}` : ''} — entreprise membre du club d’affaires ${club}.`, 160);
  const url = abs(`/membres/${c.slug}`);
  return {
    title: cut(`${c.name}${sector ? ` — ${sector}` : ''} | ${club}`, 70),
    description,
    image: c.cover?.url || c.logo?.url || s.seo?.ogImage?.url || '',
    canonical: url,
    alternates: { fr: url, en: `${url}?lang=en` },
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        '@id': `${url}#entreprise`,
        name: c.name,
        ...(c.acronym ? { alternateName: c.acronym } : {}),
        url: c.website || url,
        ...(c.logo?.url ? { logo: c.logo.url } : {}),
        description,
        ...(c.foundedYear ? { foundingDate: String(c.foundedYear) } : {}),
        ...(place ? { address: { '@type': 'PostalAddress', addressLocality: c.city || undefined, addressCountry: c.country || undefined } } : {}),
        ...(c.director?.name ? { founder: { '@type': 'Person', name: c.director.name, jobTitle: c.director.title || undefined } } : {}),
        memberOf: { '@id': abs('/#club') },
        sameAs: sameAs(c.socials),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: club, item: abs('/') },
          { '@type': 'ListItem', position: 2, name: lang === 'en' ? 'Members' : 'Membres', item: abs('/membres') },
          { '@type': 'ListItem', position: 3, name: c.name, item: url },
        ],
      },
    ],
  };
}

export function newsSeo(n, s, lang = 'fr') {
  const url = abs(`/actualites/${n.slug}`);
  const title = pick(n.title, lang);
  return {
    title: cut(`${title} | ${s.club?.name || 'Le Diadème'}`, 70),
    description: cut(pick(n.excerpt, lang) || pick(n.body, lang), 160),
    image: n.cover?.url || s.seo?.ogImage?.url || '',
    canonical: url,
    jsonLd: [{ '@context': 'https://schema.org', '@type': 'NewsArticle', headline: cut(title, 110), datePublished: n.publishedAt, dateModified: n.updatedAt, ...(n.cover?.url ? { image: [n.cover.url] } : {}), mainEntityOfPage: url, publisher: { '@id': abs('/#club') } }],
  };
}

export function pageSeo(p, s, lang = 'fr') {
  const url = abs(`/pages/${p.key}`);
  return { title: cut(`${pick(p.title, lang)} | ${s.club?.name || 'Le Diadème'}`, 70), description: cut(pick(p.body, lang), 160), image: p.cover?.url || s.seo?.ogImage?.url || '', canonical: url };
}

export function eventJsonLd(e, s) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: pick(e.title, 'fr'),
    startDate: e.startsAt,
    ...(e.endsAt ? { endDate: e.endsAt } : {}),
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: 'https://schema.org/EventScheduled',
    ...(e.place ? { location: { '@type': 'Place', name: e.place, address: e.place } } : {}),
    ...(e.cover?.url ? { image: [e.cover.url] } : {}),
    description: cut(pick(e.description, 'fr'), 300),
    organizer: { '@type': 'Organization', name: s.club?.name || 'Le Diadème', url: abs('/') },
  };
}

const xmlEsc = (v) => String(v).replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]);

/** sitemap.xml complet (versions française et anglaise de chaque page). */
export function sitemapXml({ companies, news, pages }) {
  const now = new Date().toISOString();
  const entries = [
    ['/', now, 'daily', '1.0'],
    ['/le-club', now, 'monthly', '0.9'],
    ['/le-fondateur', now, 'monthly', '0.8'],
    ['/questions-frequentes', now, 'monthly', '0.6'],
    ['/membres', now, 'daily', '0.9'],
    ['/opportunites', now, 'daily', '0.8'],
    ['/adhesion', now, 'monthly', '0.8'],
    ['/actualites', now, 'weekly', '0.7'],
    ['/evenements', now, 'weekly', '0.7'],
    ['/contact', now, 'yearly', '0.6'],
    ...companies.map((c) => [`/membres/${c.slug}`, c.updatedAt, 'weekly', '0.8']),
    ...news.map((n) => [`/actualites/${n.slug}`, n.updatedAt, 'monthly', '0.6']),
    ...pages.map((p) => [`/pages/${p.key}`, p.updatedAt, 'yearly', '0.4']),
  ];
  const urls = entries
    .map(([path, mod, freq, prio]) => {
      const loc = abs(path);
      const en = `${loc}${loc.includes('?') ? '&' : '?'}lang=en`;
      return `  <url><loc>${xmlEsc(loc)}</loc><lastmod>${new Date(mod || now).toISOString()}</lastmod><changefreq>${freq}</changefreq><priority>${prio}</priority><xhtml:link rel="alternate" hreflang="fr" href="${xmlEsc(loc)}"/><xhtml:link rel="alternate" hreflang="en" href="${xmlEsc(en)}"/><xhtml:link rel="alternate" hreflang="x-default" href="${xmlEsc(loc)}"/></url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`;
}

/** robots.txt du site public (l'espace membre n'est pas indexé). */
export const siteRobots = () => `User-agent: *\nAllow: /\nDisallow: /espace-membre\nDisallow: /connexion\n\nSitemap: ${abs('/sitemap.xml')}\n`;
