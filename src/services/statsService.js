import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { DayVisitor, StatDay, Visitor } from '../models/activity.js';
import { AdminUser } from '../models/AdminUser.js';
import { BusinessRequest } from '../models/BusinessRequest.js';
import { Company } from '../models/Company.js';
import { completionOf } from './companyService.js';
import { getSettings } from './settingsService.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { Sector } from '../models/content.js';
import { Member } from '../models/Member.js';
import { Opportunity } from '../models/Opportunity.js';
import { countryName } from '../utils/countries.js';

/* ───────── Comptage des visites (anonyme) ───────── */

export const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
export const ONLINE_MS = 5 * 60 * 1000;

const hashVisitor = (vid) => crypto.createHmac('sha256', `${env.jwtSecret}:visiteurs`).update(vid).digest('hex').slice(0, 40);

const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp\/|curl|wget|python|axios|node-fetch|monitor|uptime|render|cloudflare/i;
export const isBot = (ua = '') => !ua || BOT_RE.test(ua);

export function sourceOf(ref = '') {
  let host = '';
  try {
    host = ref ? new URL(ref).hostname.replace(/^www\./, '').toLowerCase() : '';
  } catch {
    host = '';
  }
  if (!host) return 'Accès direct';
  if (env.origins.some((o) => o.includes(host))) return 'Accès direct';
  const rules = [
    [/google\./, 'Google'],
    [/bing\.|yahoo\.|duckduckgo\.|ecosia\.|qwant\./, 'Autres moteurs'],
    [/facebook\.|fb\.|messenger\./, 'Facebook'],
    [/instagram\./, 'Instagram'],
    [/tiktok\./, 'TikTok'],
    [/whatsapp\.|wa\.me/, 'WhatsApp'],
    [/youtube\.|youtu\.be/, 'YouTube'],
    [/linkedin\.|lnkd\.in/, 'LinkedIn'],
    [/t\.co$|twitter\.|x\.com/, 'X (Twitter)'],
    [/groupendoyeafrica\.com$/, 'Groupe Ndoye Africa Holding'],
  ];
  for (const [re, label] of rules) if (re.test(host)) return label;
  return 'Autres sites';
}

export function deviceOf(w, ua = '') {
  const n = Number(w) || 0;
  if (!n) return /mobile|android|iphone/i.test(ua) ? 'Mobile' : 'Inconnu';
  if (n < 768) return 'Mobile';
  if (n < 1100) return 'Tablette';
  return 'Ordinateur';
}

export function browserOf(ua = '') {
  if (/edg\//i.test(ua)) return 'Edge';
  if (/opr\/|opera/i.test(ua)) return 'Opera';
  if (/samsungbrowser/i.test(ua)) return 'Samsung Internet';
  if (/chrome|crios/i.test(ua)) return 'Chrome';
  if (/firefox|fxios/i.test(ua)) return 'Firefox';
  if (/safari/i.test(ua)) return 'Safari';
  return 'Autre';
}

const k = (s) => String(s || 'Inconnu').replace(/[.$]/g, '·').slice(0, 80);

/** Page vue (ou simple signal de présence si `ping`). */
export async function trackView({ vid, path, ref, lang, w, ua, countryCode, memberId, ping }, now = new Date()) {
  const v = hashVisitor(vid);
  const country = countryName(countryCode) || 'Inconnu';
  const device = deviceOf(w, ua);
  if (ping) {
    await Visitor.updateOne({ _id: v }, { $set: { lastSeen: now, ...(path ? { lastPath: path } : {}), ...(memberId ? { member: memberId } : {}) } });
    return;
  }
  const day = dayKey(now);
  const inc = { views: 1, [`pages.${k(path)}`]: 1, [`hours.${now.getUTCHours()}`]: 1 };
  let firstToday = false;
  try {
    await DayVisitor.create({ day, v });
    firstToday = true;
  } catch (err) {
    if (err?.code !== 11000) throw err;
  }
  const prev = await Visitor.findOneAndUpdate(
    { _id: v },
    {
      $set: { lastSeen: now, lastPath: path, country, device, ...(memberId ? { member: memberId } : {}) },
      $setOnInsert: { firstSeen: now },
      $inc: { views: 1, ...(firstToday ? { days: 1 } : {}) },
    },
    { upsert: true, new: false }
  );
  if (firstToday) {
    inc.visitors = 1;
    if (!prev) inc.newVisitors = 1;
    Object.assign(inc, {
      [`sources.${k(sourceOf(ref))}`]: 1,
      [`devices.${k(device)}`]: 1,
      [`browsers.${k(browserOf(ua))}`]: 1,
      [`langs.${k(lang === 'en' ? 'English' : 'Français')}`]: 1,
      [`countries.${k(country)}`]: 1,
    });
  }
  await StatDay.updateOne({ _id: day }, { $inc: inc }, { upsert: true });
}

/* ───────── Tableau de bord ───────── */

const T = (x) => mongoose.trusted(x);
const addInto = (acc, obj) => {
  for (const [key, n] of Object.entries(obj || {})) acc[key] = (acc[key] || 0) + (Number(n) || 0);
  return acc;
};
const top = (obj, n = 8) =>
  Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([label, value]) => ({ label, value }));

const perDay = (rows, keys) => {
  const m = Object.fromEntries(rows.map((r) => [r._id, r.n]));
  return keys.map((day) => ({ day, n: m[day] || 0 }));
};
const byDay = (Model, match, since) =>
  Model.aggregate([{ $match: { ...match, createdAt: { $gte: since } } }, { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, n: { $sum: 1 } } }]);
const countBy = (Model, match, field) => Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, n: { $sum: 1 } } }]);
const asMap = (rows) => Object.fromEntries(rows.map((r) => [r._id ?? 'aucun', r.n]));

export async function getDashboard(days = 30) {
  const now = new Date();
  const span = Math.min(Math.max(Number(days) || 30, 7), 365);
  const keys = Array.from({ length: span }, (_, i) => dayKey(new Date(now.getTime() - (span - 1 - i) * 86400000)));
  const since = new Date(`${keys[0]}T00:00:00.000Z`);
  const onlineSince = new Date(now.getTime() - ONLINE_MS);
  const live = { deletedAt: null };

  const [statDocs, totalVisitors, onlineVisitors, returning, firstDay, allViewsAgg] = await Promise.all([
    StatDay.find({ _id: T({ $gte: keys[0] }) }).lean(),
    Visitor.estimatedDocumentCount(),
    Visitor.countDocuments({ lastSeen: T({ $gte: onlineSince }) }),
    Visitor.countDocuments({ days: T({ $gte: 2 }) }),
    StatDay.findOne().sort({ _id: 1 }).select('_id').lean(),
    StatDay.aggregate([{ $group: { _id: null, views: { $sum: '$views' } } }]),
  ]);
  const stat = Object.fromEntries(statDocs.map((d) => [d._id, d]));
  const series = keys.map((day) => ({ day, visitors: stat[day]?.visitors || 0, views: stat[day]?.views || 0 }));
  const sum = (from, field) => series.slice(-from).reduce((a, d) => a + d[field], 0);
  const merged = { pages: {}, sources: {}, devices: {}, browsers: {}, langs: {}, countries: {}, hours: {} };
  let newVisitors = 0;
  for (const d of statDocs) {
    for (const f of Object.keys(merged)) addInto(merged[f], d[f]);
    newVisitors += d.newVisitors || 0;
  }

  const [
    companiesByStatus, companiesSeries, companiesBySector, companiesByCountry, consortiumCount, featuredCount, verifiedCount,
    membersTotal, membersNew, membersOnline, membersVerified, membersSeries, membersSuspended,
    oppByStatus, oppSeries, brTotal, brNew, brSeries, msgByStatus, msgSeries, sectors, pendingQueue, latestCompanies,
  ] = await Promise.all([
    countBy(Company, live, 'status'),
    byDay(Company, live, since),
    countBy(Company, { ...live, status: 'approved' }, 'sector'),
    countBy(Company, { ...live, status: 'approved' }, 'country'),
    Company.countDocuments({ ...live, status: 'approved', consortium: true }),
    Company.countDocuments({ ...live, status: 'approved', featured: true }),
    Company.countDocuments({ ...live, status: 'approved', verified: true }),
    Member.countDocuments(live),
    Member.countDocuments({ ...live, createdAt: T({ $gte: since }) }),
    Member.countDocuments({ ...live, lastSeenAt: T({ $gte: onlineSince }) }),
    Member.countDocuments({ ...live, verifiedAt: T({ $ne: null }) }),
    byDay(Member, live, since),
    Member.countDocuments({ ...live, status: 'suspended' }),
    countBy(Opportunity, live, 'status'),
    byDay(Opportunity, live, since),
    BusinessRequest.countDocuments(live),
    BusinessRequest.countDocuments({ ...live, createdAt: T({ $gte: since }) }),
    byDay(BusinessRequest, live, since),
    countBy(ContactMessage, live, 'status'),
    byDay(ContactMessage, live, since),
    Sector.find({ deletedAt: null }).select('name').lean(),
    Company.find({ ...live, status: 'pending' }).sort({ submittedAt: 1 }).limit(8).select('name slug logo city country submittedAt sector sectorOther').populate('sector', 'name'),
    Company.find(live).sort({ createdAt: -1 }).limit(8).select('name slug logo status createdAt city country adminSeenAt owner phone whatsapp email sector sectorOther description.fr documents.kind documents.status').populate('owner', 'name email phone').populate('sector', 'name'),
  ]);
  const requiredDocs = (await getSettings()).membership?.requiredDocuments || [];
  const sectorName = Object.fromEntries(sectors.map((s) => [String(s._id), s.name?.fr || 'Secteur']));
  const cs = asMap(companiesByStatus);

  return {
    days: span,
    since: firstDay?._id || null,
    generatedAt: now,
    visitors: {
      online: onlineVisitors,
      today: series.at(-1).visitors,
      week: sum(7, 'visitors'),
      period: sum(span, 'visitors'),
      total: totalVisitors,
      returning,
      newInPeriod: newVisitors,
      viewsToday: series.at(-1).views,
      viewsPeriod: sum(span, 'views'),
      viewsTotal: allViewsAgg[0]?.views || 0,
    },
    series,
    hours: Array.from({ length: 24 }, (_, h) => ({ hour: h, n: merged.hours[h] || 0 })),
    topPages: top(merged.pages, 12),
    sources: top(merged.sources),
    devices: top(merged.devices),
    browsers: top(merged.browsers),
    langs: top(merged.langs),
    countries: top(merged.countries, 12),
    companies: {
      total: Object.values(cs).reduce((a, n) => a + n, 0),
      byStatus: { draft: cs.draft || 0, pending: cs.pending || 0, approved: cs.approved || 0, rejected: cs.rejected || 0, suspended: cs.suspended || 0 },
      consortium: consortiumCount,
      featured: featuredCount,
      verified: verifiedCount,
      series: perDay(companiesSeries, keys),
      bySector: companiesBySector.map((r) => ({ label: r._id ? sectorName[String(r._id)] || 'Secteur supprimé' : 'Sans secteur', value: r.n })).sort((a, b) => b.value - a.value),
      byCountry: companiesByCountry.map((r) => ({ label: r._id || 'Non précisé', value: r.n })).sort((a, b) => b.value - a.value),
      pendingQueue,
      latest: latestCompanies.map((c) => {
        const o = c.toJSON();
        o.isNew = Boolean(o.owner) && !o.adminSeenAt;
        o.completion = completionOf(c, requiredDocs).pct;
        delete o.description;
        delete o.documents;
        return o;
      }),
      fresh: await Company.countDocuments({ ...live, adminSeenAt: null, owner: T({ $ne: null }) }),
    },
    members: { total: membersTotal, newInPeriod: membersNew, online: membersOnline, verified: membersVerified, suspended: membersSuspended, series: perDay(membersSeries, keys) },
    opportunities: { byStatus: asMap(oppByStatus), series: perDay(oppSeries, keys) },
    businessRequests: { total: brTotal, inPeriod: brNew, series: perDay(brSeries, keys) },
    messages: { byStatus: asMap(msgByStatus), series: perDay(msgSeries, keys) },
  };
}

/** Qui est en ligne maintenant : visiteurs, membres connectés, administrateurs. */
export async function getLive() {
  const since = new Date(Date.now() - ONLINE_MS);
  const [visitors, members, admins] = await Promise.all([
    Visitor.find({ lastSeen: T({ $gte: since }) }).sort({ lastSeen: -1 }).limit(200).select('lastSeen lastPath country device member firstSeen views').lean(),
    Member.find({ deletedAt: null, lastSeenAt: T({ $gte: since }) }).sort({ lastSeenAt: -1 }).limit(200).select('name email lastSeenAt country position').lean(),
    AdminUser.find({ lastSeenAt: T({ $gte: since }) }).select('name email role lastSeenAt').lean(),
  ]);
  const companies = await Company.find({ owner: T({ $in: members.map((m) => m._id) }), deletedAt: null }).select('owner name slug status').lean();
  const byOwner = Object.fromEntries(companies.map((c) => [String(c.owner), c]));
  return {
    at: new Date(),
    visitors: visitors.map((v) => ({ lastSeen: v.lastSeen, page: v.lastPath, country: v.country, device: v.device, isMember: Boolean(v.member), returning: v.firstSeen < new Date(Date.now() - 86400000), views: v.views })),
    members: members.map((m) => ({ id: String(m._id), name: m.name, email: m.email, position: m.position, lastSeenAt: m.lastSeenAt, country: m.country, company: byOwner[String(m._id)] ? { name: byOwner[String(m._id)].name, status: byOwner[String(m._id)].status, id: String(byOwner[String(m._id)]._id) } : null })),
    admins: admins.map((a) => ({ name: a.name, email: a.email, role: a.role, lastSeenAt: a.lastSeenAt })),
  };
}
