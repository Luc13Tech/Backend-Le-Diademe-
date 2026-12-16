/* Administration — Club d'affaires Le Diadème.
 * Application sans dépendance, servie par l'API (même origine) : aucune donnée n'est insérée
 * en HTML brut (textContent uniquement), jeton CSRF gardé en mémoire. */
(() => {
  'use strict';

  // ═════════ Outils ═════════
  const $app = document.getElementById('app');
  const $toast = document.getElementById('toast');
  const $modalRoot = document.getElementById('modal-root');
  const S = { csrf: '', admin: null, config: null, badges: {}, timers: [] };
  const SVGNS = 'http://www.w3.org/2000/svg';

  /** h('div', { class: 'x', onclick: fn }, 'texte', enfant…) */
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'value') el.value = v;
      else if (k === 'checked') el.checked = Boolean(v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else el.setAttribute(k, v === true ? '' : String(v));
    }
    for (const c of children.flat(Infinity)) {
      if (c === undefined || c === null || c === false) continue;
      el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  function s(tag, attrs, ...children) {
    const el = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs || {})) if (v !== undefined && v !== null) el.setAttribute(k, String(v));
    for (const c of children.flat(Infinity)) if (c) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
    return el;
  }

  // Icônes (traits simples, dessinées ici).
  const ICONS = {
    dashboard: 'M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z',
    live: 'M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M5.6 5.6a9 9 0 0 0 0 12.8M18.4 5.6a9 9 0 0 1 0 12.8M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7',
    building: 'M4 21V5l8-3 8 3v16M9 21v-4h6v4M8 8h.01M12 8h.01M16 8h.01M8 12h.01M12 12h.01M16 12h.01',
    users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
    briefcase: 'M3 7h18v13H3zM8 7V4h8v3M3 13h18',
    link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
    mail: 'M3 5h18v14H3zM3 6l9 7 9-7',
    layers: 'M12 2l10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5',
    news: 'M4 4h13v16H6a2 2 0 0 1-2-2zM17 8h3v10a2 2 0 0 1-2 2M8 8h5M8 12h5M8 16h3',
    calendar: 'M3 5h18v16H3zM3 10h18M8 3v4M16 3v4',
    megaphone: 'M3 11v3l12 5V6L3 11zM15 9a3 3 0 0 1 0 6M6 15l1 5h3l-1-4',
    file: 'M14 3H6v18h12V7zM14 3v4h4M9 13h6M9 17h6',
    help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01',
    star: 'M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
    settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
    shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10M9 12l2 2 4-4',
    list: 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01',
    user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
    logout: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
    search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16M21 21l-4.3-4.3',
    plus: 'M12 5v14M5 12h14',
    check: 'M20 6L9 17l-5-5',
    x: 'M18 6L6 18M6 6l12 12',
    eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6',
    download: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3',
    upload: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12',
    trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
    restore: 'M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5',
    up: 'M12 19V5M5 12l7-7 7 7',
    down: 'M12 5v14M19 12l-7 7-7-7',
    menu: 'M3 6h18M3 12h18M3 18h18',
    back: 'M19 12H5M12 19l-7-7 7-7',
    pause: 'M10 4H6v16h4zM18 4h-4v16h4z',
    external: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3',
    globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20M2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
    save: 'M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2zM17 21v-8H7v8M7 3v5h8',
    refresh: 'M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.8-3.4L23 10M1 14l4.7 4.4A9 9 0 0 0 20.5 15',
    crownMini: 'M3 18L5 7l5 5 2-7 2 7 5-5 2 11z',
    phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2',
    whatsapp: 'M3.5 20.5l1.3-4.2A8.5 8.5 0 1 1 8 19.4zM9 8.5c0 3.2 3.3 6.5 6.5 6.5l1-1.6-2-1-1 .9a5 5 0 0 1-2.3-2.3l.9-1-1-2z',
    bell: 'M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20a2 2 0 0 0 4 0',
  };
  const icon = (name, extra = {}) =>
    s('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', ...extra }, s('path', { d: ICONS[name] || '' }));
  const crown = () =>
    s('svg', { viewBox: '0 0 64 64', class: 'crown', 'aria-hidden': 'true' },
      s('path', { d: 'M10 44 L14 21 L24 33 L32 14 L40 33 L50 21 L54 44 Z', fill: 'none', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linejoin': 'round' }),
      s('circle', { cx: 32, cy: 11, r: 3, fill: 'currentColor' }), s('circle', { cx: 13.5, cy: 18, r: 2.4, fill: 'currentColor' }), s('circle', { cx: 50.5, cy: 18, r: 2.4, fill: 'currentColor' }),
      s('path', { d: 'M10 49 H54', stroke: 'currentColor', 'stroke-width': 3, 'stroke-linecap': 'round' }));

  const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
  const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—');
  const fmtDateTime = (d) => (d ? new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  const fmtNum = (n) => Number(n || 0).toLocaleString('fr-FR');
  const fmtBytes = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} Mo` : `${Math.max(1, Math.round((b || 0) / 1024))} Ko`);
  const ago = (d) => {
    if (!d) return '—';
    const sec = Math.round((Date.now() - new Date(d).getTime()) / 1000);
    if (sec < 60) return 'à l’instant';
    if (sec < 3600) return `il y a ${Math.round(sec / 60)} min`;
    if (sec < 86400) return `il y a ${Math.round(sec / 3600)} h`;
    return `il y a ${Math.round(sec / 86400)} j`;
  };
  const toLocalInput = (d) => (d ? new Date(new Date(d).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
  const get = (o, path) => path.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  const set = (o, path, v) => {
    const keys = path.split('.');
    let cur = o;
    keys.slice(0, -1).forEach((k) => { if (cur[k] == null || typeof cur[k] !== 'object') cur[k] = {}; cur = cur[k]; });
    cur[keys.at(-1)] = v;
  };
  const initials = (name) => String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const safeUrl = (u) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : '');

  function toast(message, error = false) {
    const el = h('div', { class: error ? 'error' : '' }, message);
    $toast.append(el);
    setTimeout(() => el.remove(), error ? 7000 : 3500);
  }

  // ═════════ API ═════════
  async function api(path, { method = 'GET', body, form } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (method !== 'GET') headers['X-CSRF-Token'] = S.csrf;
    const res = await fetch(`api${path}`, { method, headers, credentials: 'same-origin', body: form || (body !== undefined ? JSON.stringify(body) : undefined) });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && !path.startsWith('/auth/login') && !path.startsWith('/auth/verify')) {
      S.csrf = '';
      showLogin('Votre session a expiré. Reconnectez-vous.');
      throw new Error('Session expirée.');
    }
    if (!res.ok) {
      const details = Array.isArray(data.details) ? ` — ${data.details.map((d) => d.message || d).join(' ; ')}` : '';
      throw new Error((data.error || `Erreur ${res.status}`) + details);
    }
    return data;
  }
  const upload = (path, file, extra = {}) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(extra)) form.append(k, v);
    form.append('file', file);
    return api(path, { method: 'POST', form });
  };
  async function guarded(btn, fn) {
    if (btn) btn.disabled = true;
    try {
      return await fn();
    } catch (err) {
      if (err.message !== 'Session expirée.') toast(err.message, true);
      return undefined;
    } finally {
      if (btn) btn.disabled = false;
    }
  }
  const can = (...roles) => roles.includes(S.admin?.role);
  const canEdit = () => can('superadmin', 'admin');

  // ═════════ Petits composants ═════════
  const STATUS_TXT = {
    draft: 'Brouillon', pending: 'En attente', approved: 'Validée', rejected: 'Refusée', suspended: 'Suspendue', published: 'Publiée', closed: 'Clôturée',
    accepted: 'Acceptée', new: 'Nouveau', in_progress: 'En cours', done: 'Traité', read: 'Lue', replied: 'Répondue', archived: 'Archivée', active: 'Actif',
  };
  const badge = (st, txt) => h('span', { class: `badge-s s-${st}` }, txt || STATUS_TXT[st] || st);
  const newPill = () => h('span', { class: 'new-pill', title: 'Nouvelle inscription, pas encore ouverte par l’administration' }, 'Nouvelle');
  const fillBar = (pct) => h('div', { class: 'fill', title: `Fiche remplie à ${pct} %` }, h('div', { class: 'fill-bar' }, h('i', { style: { width: `${pct}%` } })), h('span', null, `${pct} %`));
  const waLink = (phone) => { const d = String(phone || '').replace(/[^\d]/g, ''); return d.length >= 8 ? `https://wa.me/${d}` : ''; };
  const contactLinks = (email, phone) => h('div', { class: 'contact-links', onclick: (e) => e.stopPropagation() },
    email ? h('a', { href: `mailto:${email}`, title: `Écrire à ${email}` }, icon('mail'), 'E-mail') : null,
    phone ? h('a', { href: `tel:${String(phone).replace(/[^\d+]/g, '')}`, title: phone }, icon('phone'), 'Appeler') : null,
    waLink(phone) ? h('a', { href: waLink(phone), target: '_blank', rel: 'noopener noreferrer' }, icon('whatsapp'), 'WhatsApp') : null);
  const btn = (label, onclick, cls = '', ic) => h('button', { class: `btn ${cls}`, type: 'button', onclick: (e) => onclick(e.currentTarget) }, ic ? icon(ic) : null, label);
  const spinner = () => h('div', { class: 'spinner' });
  const empty = (text, ic = 'list') => h('div', { class: 'empty-state' }, icon(ic), h('div', null, text));
  const logoImg = (url, name, cls = 'logo') => (safeUrl(url) ? h('img', { class: cls, src: safeUrl(url), alt: '', loading: 'lazy' }) : h('div', { class: `${cls} empty` }, initials(name)));
  const sw = (checked, onchange, disabled) => h('label', { class: 'switch' }, h('input', { type: 'checkbox', checked, disabled, onchange: (e) => onchange(e.target.checked, e.target) }), h('span'));
  const card = (title, body, extra) => h('div', { class: 'card' }, title ? h('div', { class: 'card-head' }, h('h3', null, title), h('div', { class: 'grow' }), extra || null) : null, h('div', { class: 'card-body' }, body));
  const pageHead = (eyebrow, title, actions = []) => h('div', { class: 'page-head' }, h('div', null, h('div', { class: 'eyebrow' }, eyebrow), h('h1', null, title)), h('div', { class: 'actions' }, actions));
  const searchBox = (value, oninput, placeholder = 'Rechercher…') => {
    let t;
    return h('div', { class: 'search' }, icon('search'), h('input', { class: 'input', type: 'search', placeholder, value: value || '', oninput: (e) => { clearTimeout(t); t = setTimeout(() => oninput(e.target.value), 350); } }));
  };
  const selectEl = (options, value, onchange, cls = 'input') =>
    h('select', { class: cls, onchange: (e) => onchange(e.target.value) }, options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value ?? '') }, l)));
  const pager = (page, pages, total, go) =>
    h('div', { class: 'pager' }, `${fmtNum(total)} élément${total > 1 ? 's' : ''}`, h('div', { class: 'grow' }),
      h('button', { class: 'btn sm', disabled: page <= 1, onclick: () => go(page - 1) }, '‹ Précédent'), `Page ${page} / ${pages}`,
      h('button', { class: 'btn sm', disabled: page >= pages, onclick: () => go(page + 1) }, 'Suivant ›'));
  const tabs = (items, active, onclick) =>
    h('div', { class: 'tabs' }, items.map(([key, label, count]) => h('button', { class: key === active ? 'active' : '', type: 'button', onclick: () => onclick(key) }, label, count !== undefined ? h('span', { class: 'count' }, fmtNum(count)) : null)));
  const sectorName = (sec) => (sec && typeof sec === 'object' ? sec.name?.fr || '' : (S.config?.sectors || []).find((x) => x.id === sec)?.name?.fr || '');
  // Secteur affiché dans les listes : secteur principal, sinon le domaine saisi par l'entreprise (« Autre »).
  const secLabel = (c) => sectorName(c.sector) || (c.sectorOther ? `${c.sectorOther} (autre, à classer)` : '');

  // ═════════ Fenêtre modale ═════════
  function modal({ title, body, actions = [], wide = false, onclose }) {
    const close = () => { back.remove(); document.removeEventListener('keydown', esc); onclose?.(); };
    const esc = (e) => { if (e.key === 'Escape') close(); };
    const back = h('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(); } },
      h('div', { class: `modal ${wide ? 'wide' : ''}`, role: 'dialog', 'aria-modal': 'true' },
        h('div', { class: 'modal-head' }, h('h2', null, title), h('div', { class: 'grow' }), h('button', { class: 'btn ghost', type: 'button', 'aria-label': 'Fermer', onclick: close }, icon('x'))),
        h('div', { class: 'modal-body' }, body),
        actions.length ? h('div', { class: 'modal-foot' }, actions.map((a) => (a instanceof Node ? a : btn(a.label, async (b) => { const r = await a.onclick(b); if (r !== false) close(); }, a.cls, a.icon)))) : null));
    document.addEventListener('keydown', esc);
    $modalRoot.append(back);
    back.querySelector('input,textarea,select')?.focus();
    return close;
  }
  function confirmBox(title, message, { label = 'Confirmer', cls = 'primary', input } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const field = input ? h('textarea', { class: 'input', placeholder: input, rows: 4 }) : null;
      modal({
        title,
        body: h('div', { class: 'stack' }, h('p', null, message), field),
        actions: [{ label: 'Annuler', onclick: () => { done = true; resolve(null); } }, { label, cls, onclick: () => { done = true; resolve(field ? field.value.trim() : true); } }],
        onclose: () => { if (!done) resolve(null); },
      });
    });
  }
  const pickFile = (accept) => new Promise((resolve) => {
    const i = h('input', { type: 'file', accept, onchange: () => resolve(i.files[0] || null) });
    i.click();
  });

  // ═════════ Formulaires ═════════
  /** Construit un formulaire lié à `draft` (objet modifié en place). */
  function form(fields, draft, { disabled = false } = {}) {
    return h('div', { class: 'form-grid' }, fields.map((f) => fieldEl(f, draft, disabled)));
  }
  function fieldEl(f, draft, disabled) {
    if (f.type === 'section') return h('div', { class: 'full', style: { marginTop: '8px' } }, h('h3', null, f.label), f.help ? h('div', { class: 'help' }, f.help) : null);
    const val = get(draft, f.key);
    const ro = disabled || f.readonly;
    const lab = (child) => h('label', { class: `field ${f.full || ['textarea', 'langArea', 'image', 'images', 'sectors', 'docKinds', 'tags'].includes(f.type) ? 'full' : ''}` }, h('span', { class: f.required ? 'req' : '' }, f.label), child, f.help ? h('span', { class: 'help' }, f.help) : null);
    const on = (v) => set(draft, f.key, v);
    switch (f.type) {
      case 'textarea':
        return lab(h('textarea', { class: 'input', rows: f.rows || 5, readonly: ro, value: val ?? '', oninput: (e) => on(e.target.value) }));
      case 'number':
        return lab(h('input', { class: 'input', type: 'number', readonly: ro, value: val ?? '', oninput: (e) => on(e.target.value === '' ? null : Number(e.target.value)) }));
      case 'date':
        return lab(h('input', { class: 'input', type: 'date', readonly: ro, value: val ? String(val).slice(0, 10) : '', oninput: (e) => on(e.target.value || null) }));
      case 'datetime':
        return lab(h('input', { class: 'input', type: 'datetime-local', readonly: ro, value: toLocalInput(val), oninput: (e) => on(e.target.value ? new Date(e.target.value).toISOString() : null) }));
      case 'select':
        return lab(selectEl(f.options, val, on, 'input'));
      case 'sector':
        return lab(selectEl([['', '— Choisir —'], ...(S.config?.sectors || []).map((x) => [x.id, x.name.fr])], typeof val === 'object' && val ? val.id : val, (v) => on(v || null)));
      case 'checkbox':
        return h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: Boolean(val), disabled: ro, onchange: (e) => on(e.target.checked) }), f.label);
      case 'lang':
      case 'langArea': {
        const v = val && typeof val === 'object' ? val : {};
        if (!val || typeof val !== 'object') on({ fr: '', en: '' });
        const inp = (lg) => (f.type === 'lang'
          ? h('input', { class: 'input', readonly: ro, value: v[lg] ?? '', oninput: (e) => set(draft, `${f.key}.${lg}`, e.target.value) })
          : h('textarea', { class: 'input', rows: f.rows || 5, readonly: ro, value: v[lg] ?? '', oninput: (e) => set(draft, `${f.key}.${lg}`, e.target.value) }));
        return h('div', { class: `field ${f.type === 'langArea' || f.full ? 'full' : ''}` },
          h('label', { class: 'field' }, h('span', { class: f.required ? 'req' : '' }, f.label)),
          h('div', { class: 'lang-pair' }, h('div', null, h('div', { class: 'tag' }, 'Français'), inp('fr')), h('div', null, h('div', { class: 'tag' }, 'English'), inp('en'))),
          f.help ? h('span', { class: 'help' }, f.help) : null);
      }
      case 'tags':
        return lab(h('textarea', { class: 'input', rows: 3, readonly: ro, value: (Array.isArray(val) ? val : []).join('\n'), oninput: (e) => on(e.target.value.split('\n').map((x) => x.trim()).filter(Boolean)) }));
      case 'sectors': {
        const cur = new Set((Array.isArray(val) ? val : []).map((x) => (typeof x === 'object' ? x.id : x)));
        return lab(h('div', { class: 'chips' }, (S.config?.sectors || []).map((x) => h('button', {
          type: 'button', class: `chip ${cur.has(x.id) ? 'active' : ''}`, disabled: ro,
          onclick: (e) => { if (cur.has(x.id)) cur.delete(x.id); else cur.add(x.id); e.currentTarget.classList.toggle('active'); on([...cur]); },
        }, x.name.fr))));
      }
      case 'docKinds': {
        const cur = new Set(Array.isArray(val) ? val : []);
        return lab(h('div', { class: 'chips' }, (S.config?.documentKinds || []).map((x) => h('button', {
          type: 'button', class: `chip ${cur.has(x.value) ? 'active' : ''}`,
          onclick: (e) => { if (cur.has(x.value)) cur.delete(x.value); else cur.add(x.value); e.currentTarget.classList.toggle('active'); on([...cur]); },
        }, x.label))));
      }
      case 'image': {
        const v = val && typeof val === 'object' ? val : {};
        const preview = h('div', { class: 'preview' }, safeUrl(v.url) ? h('img', { src: safeUrl(v.url), alt: '' }) : 'Aucune image');
        const refresh = (m) => { preview.replaceChildren(safeUrl(m?.url) ? h('img', { src: safeUrl(m.url), alt: '' }) : 'Aucune image'); };
        return lab(h('div', { class: 'media-box' }, preview,
          ro ? null : h('div', { class: 'stack' },
            btn('Choisir une image', async (b) => {
              const file = await pickFile('image/jpeg,image/png,image/webp');
              if (!file) return;
              await guarded(b, async () => {
                const m = await upload('/media', file, { folder: f.folder || 'settings' });
                on(m); refresh(m); toast('Image envoyée. Pensez à enregistrer.');
              });
            }, 'sm', 'upload'),
            safeUrl(v.url) ? btn('Retirer', () => { on({ url: '', publicId: '', width: 0, height: 0 }); refresh(null); }, 'sm danger', 'x') : null,
            h('span', { class: 'help' }, 'JPG, PNG ou WebP — 5 Mo maximum.'))));
      }
      case 'video': {
        const v = val && typeof val === 'object' ? val : {};
        const preview = h('div', { class: 'preview video' });
        const bar = h('div', { class: 'progress', hidden: true }, h('i'));
        const info = h('span', { class: 'help' });
        const draw = (m) => {
          preview.replaceChildren(safeUrl(m?.url) ? h('video', { src: safeUrl(m.url), controls: true, preload: 'metadata', playsinline: true }) : 'Aucune vidéo');
          info.textContent = safeUrl(m?.url) ? `${m.duration ? `${Math.floor(m.duration / 60)} min ${String(Math.round(m.duration % 60)).padStart(2, '0')} s · ` : ''}${m.bytes ? `${(m.bytes / 1048576).toFixed(1)} Mo` : ''}` : 'MP4, MOV ou WebM — 100 Mo maximum. Format paysage 16:9 conseillé.';
        };
        draw(v);
        return lab(h('div', { class: 'media-box' }, preview,
          ro ? null : h('div', { class: 'stack' },
            btn('Choisir une vidéo', async (b) => {
              const file = await pickFile('video/mp4,video/quicktime,video/webm,video/x-m4v,.mp4,.mov,.webm,.m4v');
              if (!file) return;
              await guarded(b, async () => {
                const sig = await api('/media/video-signature', { method: 'POST', body: { folder: f.folder || 'founder', name: file.name } });
                if (file.size > sig.maxBytes) throw new Error(`Vidéo trop lourde (${(file.size / 1048576).toFixed(0)} Mo). Maximum : ${Math.round(sig.maxBytes / 1048576)} Mo. Réduisez-la (par exemple en 1080p) puis réessayez.`);
                bar.hidden = false; bar.firstChild.style.width = '0%';
                const r = await new Promise((resolve, reject) => {
                  const form = new FormData();
                  form.append('file', file);
                  form.append('api_key', sig.apiKey);
                  form.append('timestamp', String(sig.timestamp));
                  form.append('folder', sig.folder);
                  form.append('allowed_formats', sig.allowed_formats);
                  form.append('signature', sig.signature);
                  const x = new XMLHttpRequest();
                  x.open('POST', sig.uploadUrl);
                  x.upload.onprogress = (e) => { if (e.lengthComputable) { const p = Math.round((e.loaded / e.total) * 100); bar.firstChild.style.width = `${p}%`; info.textContent = `Envoi en cours… ${p} %`; } };
                  x.onload = () => {
                    let d = {};
                    try { d = JSON.parse(x.responseText); } catch { /* réponse illisible */ }
                    if (x.status >= 200 && x.status < 300 && d.secure_url) resolve(d);
                    else reject(new Error(d?.error?.message ? `Cloudinary : ${d.error.message}` : `Envoi refusé (${x.status}).`));
                  };
                  x.onerror = () => reject(new Error('Connexion interrompue pendant l’envoi de la vidéo.'));
                  x.send(form);
                }).finally(() => { bar.hidden = true; });
                const m = { url: r.secure_url, publicId: r.public_id, duration: Math.round(r.duration || 0), width: r.width || 0, height: r.height || 0, bytes: r.bytes || 0 };
                on(m); draw(m); toast('Vidéo envoyée. Pensez à enregistrer.');
              });
            }, 'sm', 'upload'),
            safeUrl(v.url) ? btn('Retirer', () => { const m = { url: '', publicId: '', duration: 0, width: 0, height: 0, bytes: 0 }; on(m); draw(m); }, 'sm danger', 'x') : null,
            bar, info)));
      }
      case 'images': {
        const list = Array.isArray(val) ? val : [];
        if (!Array.isArray(val)) on(list);
        const wrap = h('div', { class: 'gallery' });
        const redraw = () => wrap.replaceChildren(...list.map((m, i) => h('div', { class: 'item' }, h('img', { src: safeUrl(m.url), alt: '' }),
          h('button', { class: 'btn sm', type: 'button', onclick: () => { list.splice(i, 1); redraw(); } }, icon('trash')))));
        redraw();
        return lab(h('div', { class: 'stack' }, wrap, btn('Ajouter une image', async (b) => {
          const file = await pickFile('image/jpeg,image/png,image/webp');
          if (!file) return;
          await guarded(b, async () => { list.push(await upload('/media', file, { folder: f.folder || 'settings' })); redraw(); toast('Image ajoutée. Pensez à enregistrer.'); });
        }, 'sm', 'plus')));
      }
      default:
        return lab(h('input', { class: 'input', type: f.type || 'text', readonly: ro, value: val ?? '', placeholder: f.placeholder || '', oninput: (e) => on(e.target.value) }));
    }
  }

  // ═════════ Graphiques (SVG dessinés ici) ═════════
  const PALETTE = ['#c6a052', '#0e0f12', '#7d8f6a', '#3a5a8c', '#b5603b', '#8a6fb0', '#5f9ea0', '#c48b9f', '#9c8a5b', '#4f6d7a'];
  function lineChart(series, labels, { height = 230 } = {}) {
    const W = 760, H = height, P = { l: 40, r: 12, t: 14, b: 26 };
    const max = Math.max(1, ...series.flatMap((x) => x.values));
    const nice = Math.ceil(max / 4) * 4 || 4;
    const n = labels.length;
    const X = (i) => P.l + (n <= 1 ? 0 : (i * (W - P.l - P.r)) / (n - 1));
    const Y = (v) => H - P.b - (v / nice) * (H - P.t - P.b);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img' });
    for (let g = 0; g <= 4; g += 1) {
      const v = (nice / 4) * g;
      svg.append(s('line', { x1: P.l, x2: W - P.r, y1: Y(v), y2: Y(v), stroke: '#efe8d8' }), s('text', { x: P.l - 6, y: Y(v) + 4, 'text-anchor': 'end' }, fmtNum(Math.round(v))));
    }
    const step = Math.max(1, Math.ceil(n / 8));
    labels.forEach((l, i) => { if ((i % step === 0 && n - 1 - i >= step / 2) || i === n - 1) svg.append(s('text', { x: X(i), y: H - 6, 'text-anchor': 'middle' }, l)); });
    series.forEach((ser, si) => {
      const pts = ser.values.map((v, i) => `${X(i)},${Y(v)}`).join(' ');
      if (si === 0) svg.append(s('polygon', { points: `${X(0)},${Y(0)} ${pts} ${X(n - 1)},${Y(0)}`, fill: ser.color, opacity: 0.12 }));
      svg.append(s('polyline', { points: pts, fill: 'none', stroke: ser.color, 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      ser.values.forEach((v, i) => { const c = s('circle', { cx: X(i), cy: Y(v), r: n > 40 ? 0 : 2.6, fill: ser.color }); c.append(s('title', null, `${labels[i]} — ${ser.name} : ${fmtNum(v)}`)); svg.append(c); });
    });
    return h('div', null, svg, h('div', { class: 'legend' }, series.map((x) => h('span', null, h('i', { style: { background: x.color } }), x.name))));
  }
  function barChart(values, labels, { color = '#c6a052', height = 180 } = {}) {
    const W = 760, H = height, P = { l: 34, r: 8, t: 10, b: 24 };
    const max = Math.max(1, ...values);
    const n = values.length;
    const bw = (W - P.l - P.r) / Math.max(1, n);
    const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart', role: 'img' });
    [0, 0.5, 1].forEach((g) => { const y = H - P.b - g * (H - P.t - P.b); svg.append(s('line', { x1: P.l, x2: W - P.r, y1: y, y2: y, stroke: '#efe8d8' }), s('text', { x: P.l - 6, y: y + 4, 'text-anchor': 'end' }, fmtNum(Math.round(max * g)))); });
    const step = Math.max(1, Math.ceil(n / 8));
    values.forEach((v, i) => {
      const bh = (v / max) * (H - P.t - P.b);
      const r = s('rect', { x: P.l + i * bw + bw * 0.15, y: H - P.b - bh, width: Math.max(1, bw * 0.7), height: Math.max(v ? 2 : 0, bh), rx: 2, fill: color });
      r.append(s('title', null, `${labels[i]} : ${fmtNum(v)}`));
      svg.append(r);
      if (i % step === 0) svg.append(s('text', { x: P.l + i * bw + bw / 2, y: H - 6, 'text-anchor': 'middle' }, labels[i]));
    });
    return svg;
  }
  function donut(items) {
    const total = items.reduce((a, x) => a + x.value, 0);
    const svg = s('svg', { viewBox: '0 0 42 42' });
    svg.append(s('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', stroke: '#f0eadb', 'stroke-width': 6 }));
    let offset = 25;
    items.forEach((x, i) => {
      if (!x.value) return;
      const pct = (x.value / Math.max(1, total)) * 100;
      const c = s('circle', { cx: 21, cy: 21, r: 15.9155, fill: 'none', stroke: x.color || PALETTE[i % PALETTE.length], 'stroke-width': 6, 'stroke-dasharray': `${pct} ${100 - pct}`, 'stroke-dashoffset': offset });
      c.append(s('title', null, `${x.label} : ${x.value}`));
      svg.append(c);
      offset -= pct;
    });
    svg.append(s('text', { x: 21, y: 22.5, 'text-anchor': 'middle', style: 'font-size:7px;fill:#0e0f12;font-family:Times New Roman' }, fmtNum(total)));
    return h('div', { class: 'donut-wrap' }, svg, h('div', { class: 'legend', style: { flexDirection: 'column', gap: '6px' } }, items.map((x, i) => h('span', null, h('i', { style: { background: x.color || PALETTE[i % PALETTE.length] } }), `${x.label} — ${fmtNum(x.value)}`))));
  }
  function hbars(items, { empty: emptyText = 'Pas encore de données.' } = {}) {
    if (!items?.length) return h('div', { class: 'muted small' }, emptyText);
    const max = Math.max(1, ...items.map((x) => x.value));
    return h('div', { class: 'hbars' }, items.map((x) => h('div', { class: 'hbar' }, h('span', { class: 'l', title: x.label }, x.label), h('div', { class: 'bar' }, h('span', { style: { width: `${(x.value / max) * 100}%` } })), h('span', { class: 'n' }, fmtNum(x.value)))));
  }
  const shortDay = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' });

  // ═════════ Connexion ═════════
  function showLogin(message) {
    S.timers.forEach(clearInterval);
    S.timers = [];
    document.querySelectorAll('.modal-back').forEach((m) => m.remove());
    const err = h('div', { class: 'missing hidden' });
    const fail = (m) => { err.textContent = m; err.classList.remove('hidden'); };
    const email = h('input', { class: 'input', type: 'email', autocomplete: 'username', required: true });
    const pass = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', required: true });
    const card1 = h('div', { class: 'login-card' },
      h('div', { class: 'login-logo' }, h('img', { src: 'logo-diademe.png', alt: 'Le Diadème — Club d’affaires' })),
      h('h2', { style: { marginBottom: '4px' } }, 'Administration'),
      h('p', { class: 'muted small', style: { marginTop: 0 } }, 'Accès réservé aux administrateurs du club.'),
      message ? h('div', { class: 'missing', style: { marginBottom: '12px' } }, message) : null,
      err,
      h('form', {
        onsubmit: async (e) => {
          e.preventDefault();
          const b = e.target.querySelector('button');
          b.disabled = true;
          try {
            const r = await api('/auth/login', { method: 'POST', body: { email: email.value, password: pass.value } });
            if (r.twoFactor) return showCode(r.challenge, r.sentTo);
            return afterLogin(r);
          } catch (x) {
            fail(x.message);
          } finally {
            b.disabled = false;
          }
          return undefined;
        },
      }, h('label', { class: 'field' }, 'E-mail', email), h('label', { class: 'field' }, 'Mot de passe', pass), h('button', { class: 'btn gold lg block', type: 'submit' }, 'Se connecter')),
      h('div', { class: 'login-foot' }, 'Connexion protégée'));
    $app.replaceChildren(h('div', { class: 'login' }, card1));
    email.focus();

    function showCode(challenge, sentTo) {
      const code = h('input', { class: 'input code-input', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, pattern: '[0-9]{6}', required: true });
      const err2 = h('div', { class: 'missing hidden' });
      $app.replaceChildren(h('div', { class: 'login' }, h('div', { class: 'login-card' },
        h('div', { class: 'login-logo' }, h('img', { src: 'logo-diademe.png', alt: 'Le Diadème — Club d’affaires' })),
        h('h2', null, 'Vérification'),
        h('p', { class: 'muted small' }, `Un code à 6 chiffres vient d’être envoyé à ${sentTo}. Il est valable 10 minutes.`),
        err2,
        h('form', {
          onsubmit: async (e) => {
            e.preventDefault();
            const b = e.target.querySelector('button');
            b.disabled = true;
            try {
              afterLogin(await api('/auth/verify', { method: 'POST', body: { challenge, code: code.value } }));
            } catch (x) {
              err2.textContent = x.message;
              err2.classList.remove('hidden');
            } finally {
              b.disabled = false;
            }
          },
        }, code, h('button', { class: 'btn gold lg block', type: 'submit' }, 'Valider')),
        h('div', { class: 'login-foot' }, h('a', { href: '#', onclick: (e) => { e.preventDefault(); showLogin(); } }, 'Recommencer')))));
      code.focus();
    }
  }
  function afterLogin(r) {
    S.csrf = r.csrfToken;
    S.admin = r.admin;
    boot();
  }

  // ═════════ Mise en page et navigation ═════════
  const NAV = [
    ['sep', 'Pilotage'],
    ['', 'Tableau de bord', 'dashboard'],
    ['live', 'En direct', 'live'],
    ['sep', 'Le club'],
    ['companies', 'Entreprises', 'building', 'companies'],
    ['members', 'Membres', 'users'],
    ['opportunities', 'Opportunités', 'briefcase', 'opportunities'],
    ['requests', 'Mises en relation', 'link'],
    ['messages', 'Messages', 'mail', 'messages'],
    ['sep', 'Contenu du site'],
    ['content/club', 'Page « Le club »', 'crownMini'],
    ['content/sectors', 'Secteurs', 'layers'],
    ['content/values', 'Valeurs du club', 'star'],
    ['content/news', 'Actualités', 'news'],
    ['content/events', 'Événements', 'calendar'],
    ['content/banners', 'Annonces et publicités', 'megaphone'],
    ['content/pages', 'Pages', 'file'],
    ['content/faqs', 'Questions fréquentes', 'help'],
    ['settings', 'Paramètres', 'settings'],
    ['sep', 'Sécurité'],
    ['admins', 'Administrateurs', 'shield', null, ['superadmin']],
    ['audit', 'Journal d’activité', 'list'],
    ['account', 'Mon compte', 'user'],
  ];
  let $content;
  let $nav;
  let $live;
  let $sidebar;

  function layout() {
    $nav = h('nav', { class: 'nav' });
    $live = h('a', { class: 'live-pill', href: '#/live' }, h('span', { class: 'live-dot' }), 'En ligne : …');
    $content = h('main', { class: 'content' });
    $sidebar = h('aside', { class: 'sidebar' },
      h('a', { class: 'brand', href: '#/' }, h('span', { class: 'brand-tile' }, h('img', { src: 'logo-embleme.png', alt: '' })), h('div', null, h('div', { class: 't2' }, 'Le Diadème'), h('div', { class: 't1' }, 'Administration'))),
      $nav,
      h('div', { class: 'side-foot' }, h('div', { class: 'who' }, S.admin.name || S.admin.email), h('div', { class: 'muted small' }, S.admin.roleLabel),
        h('button', { class: 'btn sm', style: { marginTop: '10px' }, onclick: logout }, icon('logout'), 'Se déconnecter')));
    const top = h('header', { class: 'topbar' },
      h('button', { class: 'btn ghost menu-btn', 'aria-label': 'Menu', onclick: () => $sidebar.classList.toggle('open') }, icon('menu')),
      $live, h('div', { class: 'grow' }),
      S.config?.siteUrl ? h('a', { class: 'btn sm', href: safeUrl(S.config.siteUrl), target: '_blank', rel: 'noopener' }, icon('external'), 'Voir le site') : null);
    $app.replaceChildren(h('div', { class: 'layout' }, $sidebar, h('div', { class: 'main' }, top, $content)));
    renderNav();
  }
  function renderNav() {
    const cur = location.hash.replace(/^#\/?/, '').split('?')[0];
    $nav.replaceChildren(...NAV.filter((n) => !n[4] || n[4].includes(S.admin.role)).map((n) => {
      if (n[0] === 'sep') return h('div', { class: 'sep' }, n[1]);
      const active = n[0] === '' ? cur === '' : cur === n[0] || cur.startsWith(`${n[0]}/`);
      const count = n[3] ? S.badges[n[3]] : 0;
      return h('a', { href: `#/${n[0]}`, class: active ? 'active' : '', onclick: () => $sidebar.classList.remove('open') }, icon(n[2]), n[1], count ? h('span', { class: 'badge' }, count) : null);
    }));
  }
  async function refreshBadges() {
    try {
      S.badges = await api('/badges');
      renderNav();
    } catch { /* silencieux */ }
  }
  async function refreshLive() {
    try {
      const l = await api('/live');
      $live.replaceChildren(h('span', { class: 'live-dot' }), `En ligne : ${l.visitors.length} visiteur${l.visitors.length > 1 ? 's' : ''} · ${l.members.length} membre${l.members.length > 1 ? 's' : ''}`);
    } catch { /* silencieux */ }
  }
  async function logout() {
    await api('/auth/logout', { method: 'POST' }).catch(() => {});
    S.csrf = '';
    showLogin('Vous êtes déconnecté.');
  }

  let routeTimers = [];
  function route() {
    routeTimers.forEach(clearInterval);
    routeTimers = [];
    const raw = location.hash.replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    const parts = path.split('/').filter(Boolean);
    renderNav();
    window.scrollTo(0, 0);
    $content.replaceChildren(spinner());
    const views = {
      '': () => viewDashboard(q),
      live: () => viewLive(),
      companies: () => (parts[1] ? viewCompany(parts[1], q) : q.view === 'reminders' ? viewReminders(q) : viewCompanies(q)),
      members: () => (parts[1] ? viewMember(parts[1]) : viewMembers(q)),
      opportunities: () => viewOpportunities(q),
      requests: () => viewRequests(q),
      messages: () => viewMessages(q),
      content: () => viewContent(parts[1], q),
      settings: () => viewSettings(q),
      admins: () => viewAdmins(),
      audit: () => viewAudit(q),
      account: () => viewAccount(),
    };
    const fn = views[parts[0] || ''] || views[''];
    Promise.resolve(fn()).catch((err) => {
      if (err.message !== 'Session expirée.') $content.replaceChildren(empty(err.message, 'x'));
    });
  }
  const go = (hash) => { location.hash = hash; };
  const setQuery = (base, q) => go(`${base}?${new URLSearchParams(Object.entries(q).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString()}`);

  async function boot() {
    try {
      S.config = await api('/config');
    } catch (err) {
      if (err.message !== 'Session expirée.') toast(err.message, true);
      return;
    }
    layout();
    route();
    refreshBadges();
    refreshLive();
    S.timers.forEach(clearInterval);
    S.timers = [setInterval(refreshBadges, 60000), setInterval(refreshLive, 30000)];
  }
  const reloadConfig = async () => { S.config = await api('/config'); };

  // ═════════ Tableau de bord ═════════
  async function viewDashboard(q) {
    const days = [7, 30, 90, 365].includes(Number(q.days)) ? Number(q.days) : 30;
    const d = await api(`/dashboard?days=${days}`);
    const labels = d.series.map((x) => shortDay(x.day));
    const kpi = (label, value, sub, cls = '', href) => h(href ? 'a' : 'div', { class: `kpi ${cls}`, href }, h('div', { class: 'label' }, label), h('div', { class: 'value' }, fmtNum(value)), sub ? h('div', { class: 'sub' }, sub) : null);
    const cs = d.companies.byStatus;
    $content.replaceChildren(
      pageHead('Vue d’ensemble', 'Tableau de bord', [
        h('div', { class: 'chips' }, [7, 30, 90, 365].map((n) => h('button', { class: `chip ${n === days ? 'active' : ''}`, onclick: () => go(`#/?days=${n}`) }, n === 365 ? '1 an' : `${n} jours`))),
        btn('Actualiser', () => route(), 'sm', 'refresh'),
      ]),
      h('div', { class: 'kpis' },
        kpi('En ligne maintenant', d.visitors.online, `${d.members.online} membre${d.members.online > 1 ? 's' : ''} connecté${d.members.online > 1 ? 's' : ''}`, 'dark', '#/live'),
        kpi('Visiteurs aujourd’hui', d.visitors.today, `${fmtNum(d.visitors.viewsToday)} pages vues`),
        kpi(`Visiteurs (${days} j)`, d.visitors.period, `${fmtNum(d.visitors.newInPeriod)} nouveaux · ${fmtNum(d.visitors.viewsPeriod)} pages`),
        kpi('Visiteurs depuis le début', d.visitors.total, `${fmtNum(d.visitors.returning)} revenus plusieurs fois`),
        kpi('Entreprises membres', cs.approved, `${d.companies.consortium} au consortium · ${d.companies.verified} vérifiées`, 'gold', '#/companies?status=approved'),
        kpi('Fiches à valider', cs.pending, `${cs.draft} brouillon${cs.draft > 1 ? 's' : ''} en cours`, '', '#/companies?status=pending'),
        kpi('Comptes membres', d.members.total, `${fmtNum(d.members.newInPeriod)} nouveaux · ${fmtNum(d.members.verified)} e-mails confirmés`, '', '#/members'),
        kpi('Opportunités publiées', d.opportunities.byStatus.published || 0, `${d.opportunities.byStatus.pending || 0} à modérer`, '', '#/opportunities'),
        kpi('Mises en relation', d.businessRequests.total, `${fmtNum(d.businessRequests.inPeriod)} sur la période`, '', '#/requests'),
        kpi('Messages non traités', d.messages.byStatus.new || 0, `${d.messages.byStatus.in_progress || 0} en cours`, '', '#/messages?status=new')),
      card(d.companies.fresh ? `Inscriptions récentes — ${d.companies.fresh} nouvelle${d.companies.fresh > 1 ? 's' : ''}` : 'Inscriptions récentes', d.companies.latest.length
        ? h('div', { class: 'stack' },
          h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
            h('thead', null, h('tr', null, ['Entreprise', 'Inscrit par', 'Contact', 'Statut', 'Inscription'].map((t) => h('th', null, t)))),
            h('tbody', null, d.companies.latest.map((c) => h('tr', { class: `click${c.isNew ? ' row-new' : ''}`, onclick: () => go(`#/companies/${c.id}`) },
              h('td', null, h('div', { class: 'name-cell' }, logoImg(c.logo?.url, c.name), h('div', null, h('div', { class: 't' }, c.name, c.isNew ? newPill() : null), h('div', { class: 'muted small' }, [secLabel(c), [c.city, c.country].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || '—')))),
              h('td', null, c.owner ? h('div', null, c.owner.name, h('div', { class: 'muted small' }, c.owner.email)) : h('span', { class: 'muted small' }, 'Administration')),
              h('td', null, contactLinks(c.owner?.email || c.email, c.owner?.phone || c.phone || c.whatsapp)),
              h('td', null, badge(c.status), ['draft', 'rejected'].includes(c.status) ? fillBar(c.completion) : null),
              h('td', { class: 'muted small nowrap' }, ago(c.createdAt))))))),
          h('div', { class: 'row' }, h('a', { class: 'btn sm', href: '#/companies?fresh=1' }, 'Voir les nouvelles inscriptions'), h('a', { class: 'btn sm ghost', href: '#/companies' }, 'Toutes les entreprises')))
        : h('div', { class: 'muted' }, 'Aucune inscription pour l’instant.')),
      h('div', { class: 'grid g3' },
        h('div', { class: 'span2' }, card('Fréquentation', lineChart([{ name: 'Visiteurs', color: '#c6a052', values: d.series.map((x) => x.visitors) }, { name: 'Pages vues', color: '#0e0f12', values: d.series.map((x) => x.views) }], labels))),
        card('Statut des fiches', donut([
          { label: 'Validées', value: cs.approved, color: '#2f7d55' }, { label: 'En attente', value: cs.pending, color: '#c6a052' }, { label: 'Brouillons', value: cs.draft, color: '#c9bfa8' },
          { label: 'Refusées', value: cs.rejected, color: '#b23b3b' }, { label: 'Suspendues', value: cs.suspended, color: '#6f685b' },
        ])),
        h('div', { class: 'span2' }, card('Inscriptions', h('div', null,
          lineChart([{ name: 'Comptes membres', color: '#c6a052', values: d.members.series.map((x) => x.n) }, { name: 'Entreprises créées', color: '#3a5a8c', values: d.companies.series.map((x) => x.n) }, { name: 'Mises en relation', color: '#0e0f12', values: d.businessRequests.series.map((x) => x.n) }], labels, { height: 200 })))),
        card('À valider en priorité', d.companies.pendingQueue.length
          ? h('ul', { class: 'list-plain' }, d.companies.pendingQueue.map((c) => h('li', null, logoImg(c.logo?.url, c.name), h('div', { class: 'grow' }, h('a', { href: `#/companies/${c.id}` }, c.name), h('div', { class: 'muted small' }, `${secLabel(c)} · soumise ${ago(c.submittedAt)}`)))))
          : h('div', { class: 'muted' }, 'Aucune fiche en attente.')),
        card('Entreprises par secteur', hbars(d.companies.bySector)),
        card('Entreprises par pays', hbars(d.companies.byCountry)),
        card('Pays des visiteurs', hbars(d.countries)),
        card('Provenance des visites', hbars(d.sources)),
        card('Appareils', hbars(d.devices)),
        card('Navigateurs', hbars(d.browsers)),
        h('div', { class: 'span2' }, card('Pages les plus vues', hbars(d.topPages))),
        card('Heures d’affluence (UTC)', h('div', null, h('div', { class: 'hours' }, d.hours.map((x) => { const max = Math.max(1, ...d.hours.map((y) => y.n)); return h('div', { title: `${x.hour} h : ${x.n} pages`, style: { height: `${(x.n / max) * 100}%` } }); })), h('div', { class: 'hours-labels' }, d.hours.map((x) => h('span', null, x.hour % 3 === 0 ? x.hour : ''))))),
        h('div', { class: 'span2' }, card('Langue des visiteurs', hbars(d.langs)))),
      h('p', { class: 'muted small', style: { marginTop: '18px' } }, `Statistiques anonymes (aucune adresse IP enregistrée pour les visiteurs). Comptage depuis le ${d.since ? fmtDate(d.since) : '—'}. Pays fournis par Cloudflare.`));
  }

  // ═════════ En direct ═════════
  async function viewLive() {
    const box = h('div');
    const draw = async () => {
      const l = await api('/live');
      box.replaceChildren(
        h('div', { class: 'kpis' },
          h('div', { class: 'kpi dark' }, h('div', { class: 'label' }, 'Visiteurs en ligne'), h('div', { class: 'value' }, fmtNum(l.visitors.length)), h('div', { class: 'sub' }, 'actifs ces 5 dernières minutes')),
          h('div', { class: 'kpi gold' }, h('div', { class: 'label' }, 'Membres connectés'), h('div', { class: 'value' }, fmtNum(l.members.length))),
          h('div', { class: 'kpi' }, h('div', { class: 'label' }, 'Administrateurs'), h('div', { class: 'value' }, fmtNum(l.admins.length)))),
        h('div', { class: 'grid g2' },
          card('Membres connectés', l.members.length ? h('ul', { class: 'list-plain' }, l.members.map((m) => h('li', null, h('span', { class: 'status-dot on' }), h('div', { class: 'grow' }, h('a', { href: `#/members/${m.id}` }, m.name), h('div', { class: 'muted small' }, [m.position, m.company?.name].filter(Boolean).join(' · ') || m.email)), h('span', { class: 'muted small' }, ago(m.lastSeenAt))))) : h('div', { class: 'muted' }, 'Aucun membre connecté.')),
          card('Administrateurs en ligne', h('ul', { class: 'list-plain' }, l.admins.map((a) => h('li', null, h('span', { class: 'status-dot on' }), h('div', { class: 'grow' }, a.name || a.email, h('div', { class: 'muted small' }, a.email)), h('span', { class: 'muted small' }, ago(a.lastSeenAt))))))),
        h('div', { style: { marginTop: '16px' } }, card('Visiteurs sur le site', l.visitors.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
          h('thead', null, h('tr', null, ['Page', 'Pays', 'Appareil', 'Profil', 'Pages vues', 'Dernière activité'].map((t) => h('th', null, t)))),
          h('tbody', null, l.visitors.map((v) => h('tr', null, h('td', { class: 'mono' }, v.page || '/'), h('td', null, v.country || '—'), h('td', null, v.device || '—'), h('td', null, v.isMember ? h('span', { class: 'flag ink' }, 'Membre') : v.returning ? 'Visiteur fidèle' : 'Nouveau visiteur'), h('td', null, fmtNum(v.views)), h('td', { class: 'muted' }, ago(v.lastSeen))))))) : h('div', { class: 'muted' }, 'Aucun visiteur en ce moment.'))),
        h('p', { class: 'muted small' }, `Mis à jour ${fmtDateTime(l.at)} — actualisation automatique toutes les 15 secondes.`));
    };
    $content.replaceChildren(pageHead('Temps réel', 'En direct', [btn('Actualiser', () => draw(), 'sm', 'refresh')]), box);
    await draw();
    routeTimers.push(setInterval(() => draw().catch(() => {}), 15000));
  }

  // ═════════ Entreprises ═════════
  const COMPANY_FIELDS = () => [
    { type: 'section', label: 'Identité' },
    { key: 'name', label: 'Raison sociale', required: true },
    { key: 'acronym', label: 'Sigle' },
    { key: 'memberType', label: 'Catégorie de membre', type: 'select', options: [['', '—'], ...(S.config?.memberTypes || []).map((x) => [x.value, x.label])] },
    { key: 'sector', label: 'Secteur principal', type: 'sector' },
    { key: 'legalForm', label: 'Forme juridique', placeholder: 'SARL, SA, SAS, SUARL…' },
    { key: 'otherSectors', label: 'Autres secteurs (5 maximum)', type: 'sectors' },
    { key: 'sectorOther', label: 'Autre domaine précisé par l’entreprise', full: true, help: 'Saisi par l’entreprise quand son domaine n’était pas dans la liste. Pour le transformer en vrai secteur et y rattacher toutes les entreprises concernées : Contenus › Secteurs › « Domaines proposés ».' },
    { key: 'ninea', label: 'NINEA / identifiant fiscal' },
    { key: 'rccm', label: 'RCCM' },
    { key: 'foundedYear', label: 'Année de création', type: 'number' },
    { key: 'size', label: 'Effectif', type: 'select', options: [['', '—'], ...(S.config?.sizes || []).map((x) => [x, `${x} salariés`])] },
    { type: 'section', label: 'Présentation' },
    { key: 'tagline', label: 'Accroche (une phrase)', type: 'lang', full: true },
    { key: 'description', label: 'Présentation de l’entreprise', type: 'langArea', rows: 7 },
    { key: 'services', label: 'Produits et services (un par ligne)', type: 'tags' },
    { type: 'section', label: 'Coordonnées' },
    { key: 'country', label: 'Pays' },
    { key: 'city', label: 'Ville' },
    { key: 'address', label: 'Adresse', full: true },
    { key: 'phone', label: 'Téléphone', type: 'tel' },
    { key: 'whatsapp', label: 'WhatsApp', type: 'tel' },
    { key: 'email', label: 'E-mail de l’entreprise', type: 'email' },
    { key: 'website', label: 'Site web', type: 'url', placeholder: 'https://' },
    { type: 'section', label: 'Dirigeant' },
    { key: 'director.name', label: 'Nom du dirigeant' },
    { key: 'director.title', label: 'Fonction' },
    { type: 'section', label: 'Réseaux sociaux' },
    ...['facebook', 'linkedin', 'instagram', 'youtube', 'tiktok', 'x'].map((k) => ({ key: `socials.${k}`, label: k === 'x' ? 'X (Twitter)' : k[0].toUpperCase() + k.slice(1), type: 'url', placeholder: 'https://' })),
  ];
  const companyPayload = (d) => ({
    ...d,
    sector: d.sector && typeof d.sector === 'object' ? d.sector.id : d.sector || null,
    otherSectors: (d.otherSectors || []).map((x) => (typeof x === 'object' ? x.id : x)),
  });


  // ═════════ Rappels : finir la fiche pour devenir membre ═════════
  function remindModal(company, onDone) {
    const note = h('textarea', { class: 'input', rows: 4, maxlength: 1000, placeholder: 'Message personnel ajouté au rappel (facultatif)' });
    const bulk = !company;
    const to = company?.owner?.email;
    modal({
      title: bulk ? 'Relancer les fiches inachevées' : `Rappel à « ${company.name} »`,
      body: h('div', { class: 'stack' },
        h('p', null, bulk
          ? 'Un e-mail est envoyé à l’adresse utilisée lors de l’inscription de chaque entreprise en brouillon ou refusée. Il explique que l’entreprise n’est pas encore comptée parmi les membres du club et liste ce qu’il reste à compléter.'
          : `Un e-mail est envoyé à ${to || 'l’adresse d’inscription'} : il explique que l’entreprise n’est pas encore comptée parmi les membres du club et liste ce qu’il reste à compléter.`),
        bulk ? h('p', { class: 'muted small' }, 'Les entreprises déjà relancées ces 3 derniers jours sont ignorées, pour ne pas les importuner. L’e-mail est rédigé en français ou en anglais selon la langue du membre.') : h('p', { class: 'muted small' }, 'L’e-mail est rédigé en français ou en anglais selon la langue du membre. Un seul rappel toutes les 12 heures par entreprise.'),
        h('label', { class: 'field' }, h('span', null, 'Message du club (facultatif)'), note)),
      actions: [{ label: 'Annuler', onclick: () => true }, {
        label: bulk ? 'Envoyer les rappels' : 'Envoyer le rappel', cls: 'gold', icon: 'mail', onclick: async (b) => {
          const r = await guarded(b, () => api(bulk ? '/companies/remind-drafts' : `/companies/${company.id}/remind`, { method: 'POST', body: { note: note.value } }));
          if (!r) return false;
          if (bulk) toast(r.sent ? `${r.sent} rappel${r.sent > 1 ? 's' : ''} envoyé${r.sent > 1 ? 's' : ''}.${r.failed ? ` ${r.failed} échec(s).` : ''}${r.recentlyReminded ? ` ${r.recentlyReminded} déjà relancée(s) récemment.` : ''}` : `Aucun rappel à envoyer${r.recentlyReminded ? ` : ${r.recentlyReminded} entreprise(s) déjà relancée(s) ces ${r.everyDays} derniers jours` : ''}.`);
          else toast(`Rappel envoyé à ${r.sentTo}.`);
          onDone?.(r);
          return true;
        },
      }],
    });
  }
  const remindInfo = (c) => (c.lastReminderAt ? h('div', { class: 'small', style: { color: 'var(--muted)', marginTop: '4px' } }, `Relancée ${ago(c.lastReminderAt)}${c.reminderCount > 1 ? ` (${c.reminderCount} fois)` : ''}`) : null);


  // ═════════ Historique des relances ═════════
  async function viewReminders(q) {
    const r = await api(`/companies/reminders?page=${q.page || 1}`);
    const sm = r.summary;
    const effect = (e) => (e === 'approved' ? h('span', { class: 'effect ok' }, icon('check'), 'Validée depuis')
      : e === 'submitted' ? h('span', { class: 'effect go' }, icon('check'), 'Fiche soumise depuis')
      : h('span', { class: 'effect wait' }, 'Pas encore complétée'));
    const rows = r.items.map((x) => h('tr', { class: x.company.deleted ? '' : 'click', onclick: () => { if (!x.company.deleted) go(`#/companies/${x.company.id}`); } },
      h('td', { class: 'nowrap' }, h('div', null, fmtDate(x.at)), h('div', { class: 'muted small' }, ago(x.at))),
      h('td', null, h('div', { class: 'name-cell' }, logoImg(x.company.logo?.url, x.company.name), h('div', null, h('div', { class: 't' }, x.company.name), x.company.deleted ? h('div', { class: 'muted small' }, 'Supprimée') : x.company.reminderCount > 1 ? h('div', { class: 'muted small' }, `${x.company.reminderCount} rappels au total`) : null))),
      h('td', null, h('div', null, x.name || '—'), h('div', { class: 'muted small' }, x.to)),
      h('td', null, x.missing.length ? h('details', { class: 'miss', onclick: (e) => e.stopPropagation() }, h('summary', null, `${x.missing.length} élément${x.missing.length > 1 ? 's' : ''} manquant${x.missing.length > 1 ? 's' : ''}`), h('ul', null, x.missing.map((m) => h('li', null, m)))) : h('span', { class: 'muted small' }, '—'),
        x.note ? h('div', { class: 'note-line', title: x.note }, `« ${x.note.length > 90 ? `${x.note.slice(0, 90)}…` : x.note} »`) : null),
      h('td', null, h('div', { class: 'small' }, x.bulk ? 'Relance groupée' : 'Rappel individuel'), h('div', { class: 'muted small' }, x.by)),
      h('td', null, x.company.status ? badge(x.company.status) : null, h('div', { style: { marginTop: '6px' } }, effect(x.effect)))));
    $content.replaceChildren(
      pageHead('Annuaire du club', 'Relances', [
        canEdit() ? btn('Relancer les fiches inachevées', () => remindModal(null, () => route()), 'gold', 'mail') : null,
        h('a', { class: 'btn', href: '#/companies' }, icon('back'), 'Entreprises'),
      ]),
      h('div', { class: 'kpis' },
        h('div', { class: 'kpi' }, h('div', { class: 'label' }, 'Rappels envoyés'), h('div', { class: 'value' }, fmtNum(sm.reminders)), h('div', { class: 'sub' }, 'depuis le début')),
        h('div', { class: 'kpi' }, h('div', { class: 'label' }, 'Entreprises relancées'), h('div', { class: 'value' }, fmtNum(sm.companies))),
        h('div', { class: 'kpi gold' }, h('div', { class: 'label' }, 'Fiches complétées depuis'), h('div', { class: 'value' }, fmtNum(sm.completed)), h('div', { class: 'sub' }, 'soumises ou validées après relance')),
        h('div', { class: 'kpi' }, h('div', { class: 'label' }, 'Encore à compléter'), h('div', { class: 'value' }, fmtNum(sm.waiting)), h('div', { class: 'sub' }, 'brouillons ou refusées relancés'))),
      h('div', { class: 'card' }, r.items.length
        ? h('div', null, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
          h('thead', null, h('tr', null, ['Envoyé le', 'Entreprise', 'Destinataire (e-mail d’inscription)', 'Contenu du rappel', 'Envoi', 'Résultat'].map((t) => h('th', null, t)))),
          h('tbody', null, rows))),
          pager(r.page, r.pages, r.total, (p) => setQuery('#/companies', { view: 'reminders', page: p })))
        : empty('Aucun rappel envoyé pour l’instant. Utilisez « Relancer les fiches inachevées » ou le bouton « Rappel » d’une entreprise.', 'mail')));
  }

  async function viewCompanies(q) {
    const status = q.status || '';
    const params = new URLSearchParams({ ...q, page: q.page || 1 });
    const r = await api(`/companies?${params}`);
    const total = Object.values(r.byStatus).reduce((a, n) => a + n, 0);
    const upd = (patch) => setQuery('#/companies', { ...q, page: 1, ...patch });
    const rows = r.items.map((c) => h('tr', { class: `click${c.isNew ? ' row-new' : ''}`, onclick: () => go(`#/companies/${c.id}`) },
      h('td', null, h('div', { class: 'name-cell' }, logoImg(c.logo?.url, c.name), h('div', null, h('div', { class: 't' }, c.name, c.isNew ? newPill() : null),
        h('div', { class: 'row', style: { gap: '4px' } }, c.consortium ? h('span', { class: 'flag ink' }, 'Hassaman State') : null, c.featured ? h('span', { class: 'flag' }, 'À la une') : null, c.verified ? h('span', { class: 'flag' }, 'Vérifiée') : null)))),
      h('td', null, secLabel(c) || h('span', { class: 'muted' }, '—')),
      h('td', null, [c.city, c.country].filter(Boolean).join(', ') || h('span', { class: 'muted' }, '—')),
      h('td', null, c.owner ? h('div', null, c.owner.name, h('div', { class: 'muted small' }, c.owner.email), c.owner.phone ? h('div', { class: 'muted small' }, c.owner.phone) : null) : h('span', { class: 'muted small' }, 'Sans compte')),
      h('td', null, c.docsCount ? `${c.docsCount} pièce${c.docsCount > 1 ? 's' : ''}` : h('span', { class: 'muted' }, 'Aucune'), c.pendingDocs ? h('div', { class: 'small', style: { color: 'var(--warn)' } }, `${c.pendingDocs} à vérifier`) : null),
      h('td', null, badge(c.status), ['draft', 'rejected'].includes(c.status) && typeof c.completion === 'number' ? fillBar(c.completion) : null,
        ['draft', 'rejected'].includes(c.status) ? remindInfo(c) : null,
        ['draft', 'rejected'].includes(c.status) && c.owner?.email && canEdit() ? h('button', { type: 'button', class: 'btn xs', style: { marginTop: '6px' }, onclick: (e) => { e.stopPropagation(); remindModal(c, () => route()); } }, icon('mail'), 'Rappel') : null),
      h('td', { class: 'muted small nowrap' }, c.status === 'pending' ? `Soumise ${ago(c.submittedAt)}` : c.isNew || c.status === 'draft' ? `Inscrite ${ago(c.createdAt)}` : fmtDate(c.updatedAt))));
    $content.replaceChildren(
      pageHead('Annuaire du club', 'Entreprises', [
        h('a', { class: 'btn', href: `api/companies/export.csv?${new URLSearchParams(q)}` }, icon('download'), 'Exporter (Excel)'),
        canEdit() && ((r.byStatus.draft || 0) + (r.byStatus.rejected || 0)) ? btn(`Relancer les fiches inachevées (${(r.byStatus.draft || 0) + (r.byStatus.rejected || 0)})`, () => remindModal(null, () => route()), '', 'mail') : null,
        canEdit() ? btn('Nouvelle entreprise', () => newCompany(), 'gold', 'plus') : null,
      ]),
      r.fresh ? h('div', { class: 'fresh-banner' }, icon('bell'), h('div', { class: 'grow' }, h('b', null, `${r.fresh} nouvelle${r.fresh > 1 ? 's' : ''} inscription${r.fresh > 1 ? 's' : ''}`), h('span', null, ' — repérées par la pastille « Nouvelle ». Elles cessent d’être nouvelles dès que vous ouvrez leur fiche.')),
        q.fresh === '1' ? null : btn('Les voir', () => setQuery('#/companies', { fresh: 1 }), 'sm gold'),
        btn('Tout marquer comme vu', async (b) => { if (await guarded(b, () => api('/companies/mark-seen', { method: 'POST', body: {} }))) { toast('Inscriptions marquées comme vues.'); refreshBadges(); setQuery('#/companies', { ...q, fresh: '' }); } }, 'sm')) : null,
      h('div', { class: 'help', style: { margin: '0 0 12px' } }, 'Brouillon : l’entreprise est inscrite mais le membre n’a pas encore soumis sa fiche au club (logo, présentation, pièces…). Elle passe « En attente » dès qu’il la soumet. Vous pouvez aussi la valider directement depuis sa fiche.'),
      tabs([['fresh', 'Nouvelles', r.fresh || 0], ['', 'Toutes', total], ['pending', 'En attente', r.byStatus.pending || 0], ['approved', 'Validées', r.byStatus.approved || 0], ['draft', 'Brouillons', r.byStatus.draft || 0], ['rejected', 'Refusées', r.byStatus.rejected || 0], ['suspended', 'Suspendues', r.byStatus.suspended || 0], ['reminders', 'Relances'], ['trash', 'Corbeille', r.trash]],
        q.trash === '1' ? 'trash' : q.fresh === '1' ? 'fresh' : status, (k) => (k === 'trash' ? setQuery('#/companies', { trash: 1 }) : k === 'fresh' ? setQuery('#/companies', { fresh: 1 }) : k === 'reminders' ? setQuery('#/companies', { view: 'reminders' }) : setQuery('#/companies', { status: k }))),
      h('div', { class: 'toolbar' },
        searchBox(q.q, (v) => upd({ q: v }), 'Nom, e-mail, téléphone, NINEA…'),
        selectEl([['', 'Tous les secteurs'], ...(S.config.sectors || []).map((x) => [x.id, x.name.fr])], q.sector, (v) => upd({ sector: v })),
        selectEl([['', 'Tous les pays'], ...r.countries.map((x) => [x, x])], q.country, (v) => upd({ country: v })),
        selectEl([['', 'Tous'], ['consortium', 'Consortium Hassaman State'], ['featured', 'Mises en avant'], ['verified', 'Vérifiées'], ['noowner', 'Sans compte membre'], ['othersector', 'Domaine « Autre » à classer']], q.flag, (v) => upd({ flag: v })),
        selectEl([['', 'Tri : dernière modification'], ['name', 'Tri : nom'], ['order', 'Tri : ordre d’affichage']], q.sort, (v) => upd({ sort: v }))),
      h('div', { class: 'card' }, r.items.length
        ? h('div', null, h('div', { class: 'table-wrap' }, h('table', { class: 'table' }, h('thead', null, h('tr', null, ['Entreprise', 'Secteur', 'Ville', 'Compte membre', 'Pièces', 'Statut', 'Date'].map((t) => h('th', null, t)))), h('tbody', null, rows))),
          pager(r.page, r.pages, r.total, (p) => setQuery('#/companies', { ...q, page: p })))
        : empty('Aucune entreprise ne correspond.', 'building')));
  }

  function newCompany() {
    const draft = { name: '', status: 'approved', consortium: false, featured: false, verified: false, ownerEmail: '', description: { fr: '', en: '' }, tagline: { fr: '', en: '' } };
    modal({
      title: 'Nouvelle entreprise',
      wide: true,
      body: h('div', { class: 'stack' },
        h('p', { class: 'muted small' }, 'Pour inscrire directement une entreprise (par exemple un membre fondateur). Le logo, la galerie et les pièces s’ajoutent ensuite sur sa fiche.'),
        form([
          { key: 'name', label: 'Raison sociale', required: true },
          { key: 'sector', label: 'Secteur principal', type: 'sector' },
          { key: 'country', label: 'Pays' },
          { key: 'city', label: 'Ville' },
          { key: 'status', label: 'Statut', type: 'select', options: [['approved', 'Validée (visible dans l’annuaire)'], ['draft', 'Brouillon']] },
          { key: 'ownerEmail', label: 'E-mail du compte membre (facultatif)', type: 'email', help: 'Le membre doit déjà être inscrit.' },
          { key: 'consortium', label: 'Membre du consortium Hassaman State', type: 'checkbox' },
          { key: 'featured', label: 'Mettre en avant sur l’accueil', type: 'checkbox' },
          { key: 'verified', label: 'Badge « Membre vérifié »', type: 'checkbox' },
        ], draft)),
      actions: [{ label: 'Annuler', onclick: () => true }, {
        label: 'Créer', cls: 'gold', icon: 'check', onclick: async (b) => {
          const c = await guarded(b, () => api('/companies', { method: 'POST', body: draft }));
          if (!c) return false;
          toast('Entreprise créée.');
          go(`#/companies/${c.id}`);
          return true;
        },
      }],
    });
  }

  async function viewCompany(id, q) {
    let c = await api(`/companies/${id}`);
    if (c.firstView) { toast('Nouvelle inscription : elle est maintenant marquée comme vue.'); refreshBadges(); }
    const tab = q.tab || 'fiche';
    const draw = () => {
      const draft = clone(c);
      const actions = [];
      const act = (path, msg, extra) => async (b) => {
        const r = await guarded(b, () => api(`/companies/${c.id}/${path}`, { method: 'POST', body: extra || {} }));
        if (r) { c = r; toast(`${msg}${r.emailed ? ' — e-mail envoyé au membre.' : ''}`); refreshBadges(); draw(); }
      };
      if (!c.deletedAt) {
        if (['draft', 'rejected'].includes(c.status) && c.owner?.email && canEdit()) {
          actions.push(btn('Envoyer un rappel', () => remindModal(c, (r) => { c = { ...c, lastReminderAt: r.lastReminderAt, reminderCount: r.reminderCount }; draw(); }), '', 'mail'));
          if (c.lastReminderAt) actions.push(remindInfo(c));
        }
        if (c.status !== 'approved') {
          actions.push(btn('Valider la fiche', async (b) => {
            const pending = (c.documents || []).filter((x) => x.status === 'pending').length;
            const okBox = h('input', { type: 'checkbox', checked: true });
            const ok = await new Promise((resolve) => {
              let done = false;
              modal({
                title: `Valider « ${c.name} » ?`,
                body: h('div', { class: 'stack' },
                  c.missing?.length ? h('div', { class: 'missing' }, 'Éléments encore manquants :', h('ul', null, c.missing.map((m) => h('li', null, m)))) : null,
                  h('p', null, `L’entreprise apparaîtra dans l’annuaire${pending ? ` et ses ${pending} pièce(s) en attente seront acceptées` : ''}. Le membre est prévenu par e-mail.`),
                  h('label', { class: 'check' }, okBox, 'Attribuer le badge « Membre vérifié »')),
                actions: [{ label: 'Annuler', onclick: () => { done = true; resolve(false); } }, { label: 'Valider', cls: 'ok', icon: 'check', onclick: () => { done = true; resolve(true); } }],
                onclose: () => { if (!done) resolve(false); },
              });
            });
            if (ok) await act('approve', 'Fiche validée.', { verified: okBox.checked })(b);
          }, 'ok', 'check'));
        }
        if (['pending', 'draft'].includes(c.status)) actions.push(btn('Refuser', async (b) => {
          const reason = await confirmBox('Refuser la fiche', 'Le motif est envoyé au membre, qui pourra corriger et soumettre à nouveau.', { label: 'Refuser', cls: 'solid-danger', input: 'Motif du refus (obligatoire)' });
          if (reason) await act('reject', 'Fiche refusée.', { reason })(b);
        }, 'danger', 'x'));
        if (c.status === 'approved') actions.push(btn('Suspendre', async (b) => {
          const reason = await confirmBox('Suspendre la fiche', 'La fiche est retirée de l’annuaire et ses opportunités ne sont plus visibles.', { label: 'Suspendre', cls: 'solid-danger', input: 'Motif (facultatif, envoyé au membre)' });
          if (reason !== null) await act('suspend', 'Fiche suspendue.', { reason })(b);
        }, 'danger', 'pause'));
        if (['rejected', 'suspended'].includes(c.status)) actions.push(btn('Remettre en attente', act('status', 'Fiche remise en attente.', { status: 'pending' }), '', 'restore'));
      }
      const siteLink = c.status === 'approved' && S.config.siteUrl ? h('a', { class: 'btn sm', href: `${safeUrl(S.config.siteUrl)}/membres/${encodeURIComponent(c.slug)}`, target: '_blank', rel: 'noopener' }, icon('external'), 'Voir sur le site') : null;
      const head = h('div', { class: 'card' },
        h('div', { class: 'profile-head' }, logoImg(c.logo?.url, c.name, 'big-logo'),
          h('div', { class: 'grow' }, h('div', { class: 'row' }, h('h1', null, c.name), badge(c.status)),
            h('div', { class: 'meta' }, [secLabel(c), [c.city, c.country].filter(Boolean).join(', '), c.owner ? `Géré par ${c.owner.name}` : 'Sans compte membre', `${fmtNum(c.views)} vues`].filter(Boolean).join(' · ')),
            h('div', { class: 'row', style: { marginTop: '8px', gap: '6px' } }, c.consortium ? h('span', { class: 'flag' }, 'Consortium Hassaman State') : null, c.featured ? h('span', { class: 'flag' }, 'Mise en avant') : null, c.verified ? h('span', { class: 'flag' }, 'Membre vérifié') : null, c.deletedAt ? h('span', { class: 'flag' }, 'Dans la corbeille') : null))),
        h('div', { class: 'decision-bar' }, h('a', { class: 'btn sm ghost', href: '#/companies' }, icon('back'), 'Liste'), ...actions, h('div', { class: 'grow' }), siteLink,
          canEdit() ? (c.deletedAt
            ? btn('Restaurer', async (b) => { const r = await guarded(b, () => api(`/companies/${c.id}/restore`, { method: 'POST' })); if (r) { c = r; toast('Entreprise restaurée.'); draw(); } }, 'sm', 'restore')
            : btn('Corbeille', async (b) => { if (await confirmBox('Mettre à la corbeille ?', `« ${c.name} » disparaît de l’annuaire. Elle reste restaurable à tout moment.`, { label: 'Mettre à la corbeille', cls: 'solid-danger' })) { if (await guarded(b, () => api(`/companies/${c.id}`, { method: 'DELETE' }))) { toast('Entreprise mise à la corbeille.'); go('#/companies'); } } }, 'sm danger', 'trash')) : null),
        c.status === 'rejected' && c.rejectionReason ? h('div', { class: 'card-body' }, h('div', { class: 'missing' }, `Motif du refus : ${c.rejectionReason}`)) : null,
        c.status === 'suspended' && c.rejectionReason ? h('div', { class: 'card-body' }, h('div', { class: 'missing' }, `Motif de la suspension : ${c.rejectionReason}`)) : null);
      const T = [['fiche', 'Fiche'], ['documents', 'Pièces justificatives', (c.documents || []).length], ['medias', 'Logo et galerie'], ['visibilite', 'Visibilité'], ['compte', 'Compte membre'], ['activite', 'Historique']];
      const body = h('div');
      const setTab = (k) => setQuery(`#/companies/${c.id}`, { tab: k });

      if (tab === 'fiche') {
        body.append(
          c.missing?.length && c.status !== 'approved' ? h('div', { class: 'missing', style: { marginBottom: '14px' } }, 'Pour pouvoir être soumise, la fiche doit encore comporter :', h('ul', null, c.missing.map((m) => h('li', null, m)))) : null,
          h('div', { class: 'card card-pad' }, form(COMPANY_FIELDS(), draft, { disabled: !canEdit() }),
            canEdit() ? h('div', { class: 'row', style: { marginTop: '18px' } },
              h('label', { class: 'field', style: { minWidth: '280px' } }, 'Adresse de la fiche sur le site (slug)', h('input', { class: 'input mono', value: draft.slug, oninput: (e) => { draft.slug = e.target.value; } })),
              h('div', { class: 'grow' }),
              btn('Enregistrer les modifications', async (b) => { const r = await guarded(b, () => api(`/companies/${c.id}`, { method: 'PUT', body: companyPayload(draft) })); if (r) { c = r; toast('Fiche enregistrée.'); draw(); } }, 'gold lg', 'save')) : null));
      }
      if (tab === 'documents') {
        const list = (c.documents || []);
        body.append(h('div', { class: 'card' }, h('div', { class: 'card-head' }, h('h3', null, 'Pièces justificatives'), h('span', { class: 'muted small' }, 'Fichiers privés : chaque ouverture crée un lien valable 10 minutes.'), h('div', { class: 'grow' }),
          canEdit() ? btn('Ajouter une pièce', async () => {
            const kind = h('select', { class: 'input' }, S.config.documentKinds.map((k) => h('option', { value: k.value }, k.label)));
            const label = h('input', { class: 'input', placeholder: 'Libellé (facultatif)' });
            modal({ title: 'Ajouter une pièce', body: h('div', { class: 'stack' }, h('label', { class: 'field' }, 'Type', kind), h('label', { class: 'field' }, 'Libellé', label), h('p', { class: 'help' }, 'PDF, JPG, PNG ou WebP — 10 Mo maximum. Une pièce ajoutée par l’administration est acceptée d’office.')),
              actions: [{ label: 'Annuler', onclick: () => true }, { label: 'Choisir le fichier', cls: 'gold', icon: 'upload', onclick: async (b) => { const file = await pickFile('application/pdf,image/jpeg,image/png,image/webp'); if (!file) return false; const r = await guarded(b, () => upload(`/companies/${c.id}/documents`, file, { kind: kind.value, label: label.value })); if (!r) return false; c = r; toast('Pièce ajoutée.'); draw(); return true; } }] });
          }, 'sm gold', 'upload') : null),
          h('div', { class: 'card-body' }, list.length ? list.map((d) => h('div', { class: 'doc-row' },
            h('div', { class: 'doc-icon' }, d.format.toUpperCase()),
            h('div', { class: 'grow' }, h('div', null, d.label || d.kindLabel), h('div', { class: 'muted small' }, `${d.kindLabel} · ${d.fileName || 'fichier'} · ${fmtBytes(d.bytes)} · ajoutée ${fmtDateTime(d.uploadedAt)} par ${d.uploadedBy === 'admin' ? 'l’administration' : 'le membre'}`), d.note ? h('div', { class: 'small', style: { color: 'var(--bad)' } }, `Note : ${d.note}`) : null),
            badge(d.status),
            btn('Ouvrir', async (b) => { const r = await guarded(b, () => api(`/companies/${c.id}/documents/${d.id}/url`)); if (r?.url) window.open(r.url, '_blank', 'noopener'); }, 'sm', 'eye'),
            d.status !== 'accepted' ? btn('Accepter', async (b) => { const r = await guarded(b, () => api(`/companies/${c.id}/documents/${d.id}`, { method: 'PATCH', body: { status: 'accepted', note: '' } })); if (r) { c = r; draw(); } }, 'sm ok', 'check') : null,
            d.status !== 'rejected' ? btn('Refuser', async (b) => { const note = await confirmBox('Refuser la pièce', 'Indiquez au membre ce qui ne va pas (illisible, périmée…).', { label: 'Refuser', cls: 'solid-danger', input: 'Note pour le membre' }); if (note === null) return; const r = await guarded(b, () => api(`/companies/${c.id}/documents/${d.id}`, { method: 'PATCH', body: { status: 'rejected', note } })); if (r) { c = r; draw(); } }, 'sm danger', 'x') : null,
            canEdit() ? btn('', async (b) => { if (await confirmBox('Retirer la pièce ?', 'La pièce est retirée de la fiche (sa trace reste au journal).', { label: 'Retirer', cls: 'solid-danger' })) { const r = await guarded(b, () => api(`/companies/${c.id}/documents/${d.id}`, { method: 'DELETE' })); if (r) { c = r; draw(); } } }, 'sm ghost', 'trash') : null))
            : empty('Aucune pièce envoyée.', 'file'))));
      }
      if (tab === 'medias') {
        const mediaCard = (field, label, help) => h('div', { class: 'card card-pad' }, h('h3', null, label), h('p', { class: 'help' }, help),
          h('div', { class: 'media-box' }, h('div', { class: 'preview', style: { width: field === 'cover' ? '260px' : '140px', height: field === 'cover' ? '120px' : '140px' } }, safeUrl(c[field]?.url) ? h('img', { src: safeUrl(c[field].url), alt: '' }) : 'Aucune image'),
            canEdit() ? btn(safeUrl(c[field]?.url) ? 'Remplacer' : 'Envoyer', async (b) => { const file = await pickFile('image/jpeg,image/png,image/webp'); if (!file) return; const r = await guarded(b, () => upload(`/companies/${c.id}/${field}`, file)); if (r) { c = r; toast('Image enregistrée.'); draw(); } }, 'sm', 'upload') : null));
        body.append(h('div', { class: 'grid g2' }, mediaCard('logo', 'Logo', 'Format carré conseillé, fond transparent (PNG) ou blanc.'), mediaCard('cover', 'Image de couverture', 'Bandeau de la fiche : format paysage (ex. 1600 × 600).')),
          h('div', { class: 'card', style: { marginTop: '16px' } }, h('div', { class: 'card-head' }, h('h3', null, `Galerie (${(c.gallery || []).length})`), h('div', { class: 'grow' }),
            canEdit() ? btn('Ajouter une image', async (b) => { const file = await pickFile('image/jpeg,image/png,image/webp'); if (!file) return; const r = await guarded(b, () => upload(`/companies/${c.id}/gallery`, file)); if (r) { c = r; draw(); } }, 'sm gold', 'plus') : null),
            h('div', { class: 'card-body' }, (c.gallery || []).length ? h('div', { class: 'gallery' }, c.gallery.map((g) => h('div', { class: 'item' }, h('img', { src: safeUrl(g.url), alt: g.caption || '' }),
              canEdit() ? h('button', { class: 'btn sm', type: 'button', onclick: async (e) => { const r = await guarded(e.currentTarget, () => api(`/companies/${c.id}/gallery/${g.id}`, { method: 'DELETE' })); if (r) { c = r; draw(); } } }, icon('trash')) : null))) : empty('Aucune image.', 'layers'))));
      }
      if (tab === 'visibilite') {
        const flag = (key, label, help) => h('div', { class: 'row', style: { padding: '12px 0', borderBottom: '1px solid #f0ebdf' } }, h('div', { class: 'grow' }, h('div', null, label), h('div', { class: 'help' }, help)),
          sw(c[key], async (v, el) => { const r = await guarded(null, () => api(`/companies/${c.id}/flags`, { method: 'PATCH', body: { [key]: v } })); if (r) { c = r; toast('Enregistré.'); } else el.checked = !v; }, !canEdit()));
        const order = h('input', { class: 'input', type: 'number', min: 0, value: c.order, style: { width: '120px' } });
        const notes = h('textarea', { class: 'input', rows: 6, value: c.notes || '' });
        body.append(h('div', { class: 'grid g2' },
          card('Mise en valeur', h('div', null,
            flag('consortium', 'Membre du consortium Hassaman State', 'Affichée dans la section du consortium sur l’accueil.'),
            flag('featured', 'Mise en avant', 'Affichée parmi les entreprises à la une de l’accueil.'),
            flag('verified', 'Membre vérifié', 'Badge de confiance sur la fiche et dans l’annuaire.'),
            h('div', { class: 'row', style: { paddingTop: '14px' } }, h('div', { class: 'grow' }, h('div', null, 'Ordre d’affichage'), h('div', { class: 'help' }, 'Plus le nombre est petit, plus l’entreprise apparaît tôt.')), order,
              canEdit() ? btn('OK', async (b) => { const r = await guarded(b, () => api(`/companies/${c.id}/flags`, { method: 'PATCH', body: { order: order.value } })); if (r) { c = r; toast('Ordre enregistré.'); } }, 'sm') : null))),
          card('Notes internes', h('div', { class: 'stack' }, h('p', { class: 'help' }, 'Visibles uniquement par l’administration.'), notes,
            canEdit() ? btn('Enregistrer les notes', async (b) => { const r = await guarded(b, () => api(`/companies/${c.id}/flags`, { method: 'PATCH', body: { notes: notes.value } })); if (r) { c = r; toast('Notes enregistrées.'); } }, 'sm', 'save') : null)),
          card('Activité', h('dl', { class: 'kv' }, h('dt', null, 'Vues de la fiche'), h('dd', null, fmtNum(c.views)), h('dt', null, 'Opportunités'), h('dd', null, h('a', { href: `#/opportunities?company=${c.id}` }, fmtNum(c.counts.opportunities))),
            h('dt', null, 'Demandes envoyées'), h('dd', null, h('a', { href: `#/requests?company=${c.id}` }, fmtNum(c.counts.requestsSent))), h('dt', null, 'Demandes reçues'), h('dd', null, h('a', { href: `#/requests?company=${c.id}` }, fmtNum(c.counts.requestsReceived))),
            h('dt', null, 'Inscrite le'), h('dd', null, fmtDateTime(c.createdAt)), h('dt', null, 'Soumise le'), h('dd', null, fmtDateTime(c.submittedAt)), h('dt', null, 'Validée le'), h('dd', null, fmtDateTime(c.approvedAt)),
            h('dt', null, 'Dernière décision'), h('dd', null, c.reviewedBy ? `${c.reviewedBy}, ${fmtDateTime(c.reviewedAt)}` : '—')))));
      }
      if (tab === 'compte') {
        const email = h('input', { class: 'input', type: 'email', placeholder: 'email@entreprise.com', value: c.owner?.email || '' });
        body.append(h('div', { class: 'grid g2' },
          card('Compte qui gère la fiche', c.owner ? h('dl', { class: 'kv' }, h('dt', null, 'Nom'), h('dd', null, h('a', { href: `#/members/${c.owner.id}` }, c.owner.name)), h('dt', null, 'E-mail'), h('dd', null, c.owner.email), h('dt', null, 'Téléphone'), h('dd', null, c.owner.phone || '—'),
            h('dt', null, 'Fonction'), h('dd', null, c.owner.position || '—'), h('dt', null, 'Statut'), h('dd', null, badge(c.owner.status)), h('dt', null, 'Inscrit le'), h('dd', null, fmtDateTime(c.owner.createdAt)), h('dt', null, 'Dernière connexion'), h('dd', null, fmtDateTime(c.owner.lastLoginAt)))
            : h('p', { class: 'muted' }, 'Aucun compte membre n’est rattaché à cette entreprise.')),
          canEdit() ? card('Changer le compte rattaché', h('div', { class: 'stack' }, h('p', { class: 'help' }, 'Saisissez l’e-mail d’un membre déjà inscrit. Laissez vide pour détacher le compte.'), email,
            btn('Enregistrer', async (b) => { const r = await guarded(b, () => api(`/companies/${c.id}/owner`, { method: 'PATCH', body: { email: email.value } })); if (r) { c = r; toast('Compte mis à jour.'); draw(); } }, 'gold', 'save'))) : null));
      }
      if (tab === 'activite') {
        body.append(card('Historique de la fiche', c.history?.length ? h('ul', { class: 'timeline' }, c.history.map((x) => h('li', null, h('div', null, actionLabel(x.action), x.label ? h('span', { class: 'muted' }, ` — ${x.label}`) : null), h('div', { class: 'when' }, `${fmtDateTime(x.at)} · ${x.by || (x.actorType === 'system' ? 'système' : '—')}`), x.details?.reason ? h('div', { class: 'small' }, `Motif : ${x.details.reason}`) : null))) : h('div', { class: 'muted' }, 'Aucun événement.')));
      }
      $content.replaceChildren(head, h('div', { style: { height: '16px' } }), tabs(T.map(([k, l, n]) => [k, l, n]), tab, setTab), body);
    };
    draw();
  }

  const ACTIONS = {
    'member.register': 'Inscription', 'member.login': 'Connexion', 'company.update': 'Fiche modifiée', 'company.submit': 'Fiche soumise', 'company.approved': 'Fiche validée', 'company.rejected': 'Fiche refusée',
    'company.suspended': 'Fiche suspendue', 'company.pending': 'Remise en attente', 'company.draft': 'Remise en brouillon', 'company.create': 'Entreprise créée', 'company.reminder': 'E-mail de rappel envoyé', 'company.remind.bulk': 'Relance groupée des fiches inachevées', 'company.flags': 'Visibilité modifiée', 'company.owner': 'Compte rattaché modifié',
    'company.logo': 'Logo changé', 'company.cover': 'Couverture changée', 'company.document.add': 'Pièce ajoutée', 'company.document.remove': 'Pièce retirée', 'company.document.review': 'Pièce examinée', 'company.document.view': 'Pièce consultée',
    'company.trash': 'Mise à la corbeille', 'company.restore': 'Restaurée', 'opportunity.create': 'Opportunité créée', 'opportunity.update': 'Opportunité modifiée', 'opportunity.published': 'Opportunité publiée', 'opportunity.rejected': 'Opportunité refusée',
    'opportunity.closed': 'Opportunité clôturée', 'opportunity.delete': 'Opportunité supprimée', 'opportunity.trash': 'Opportunité à la corbeille', 'request.create': 'Mise en relation', 'contact.create': 'Message de contact', 'message.reply': 'Réponse envoyée',
    'admin.login': 'Connexion administrateur', 'admin.locked': 'Compte administrateur bloqué', 'admin.password': 'Mot de passe changé', 'admin.create': 'Administrateur créé', 'admin.update': 'Administrateur modifié', 'settings.update': 'Paramètres modifiés',
    'member.suspended': 'Compte suspendu', 'member.active': 'Compte réactivé', 'member.update': 'Compte modifié', 'member.trash': 'Compte à la corbeille', 'member.restore': 'Compte restauré', 'member.logout_all': 'Sessions fermées', 'media.upload': 'Image envoyée', 'backup.download': 'Sauvegarde téléchargée',
  };
  const actionLabel = (a) => ACTIONS[a] || a.replace(/\./g, ' › ');

  // ═════════ Membres ═════════
  async function viewMembers(q) {
    const r = await api(`/members?${new URLSearchParams({ ...q, page: q.page || 1 })}`);
    const upd = (patch) => setQuery('#/members', { ...q, page: 1, ...patch });
    const active = q.trash === '1' ? 'trash' : q.status || (q.online === '1' ? 'online' : '');
    $content.replaceChildren(
      pageHead('Comptes', 'Membres inscrits', [h('a', { class: 'btn', href: `api/members/export.csv?${new URLSearchParams(q)}` }, icon('download'), 'Exporter (Excel)')]),
      tabs([['', 'Tous', r.counts.active + r.counts.suspended], ['online', 'En ligne'], ['active', 'Actifs', r.counts.active], ['suspended', 'Suspendus', r.counts.suspended], ['trash', 'Corbeille', r.counts.trash]], active,
        (k) => setQuery('#/members', k === 'trash' ? { trash: 1 } : k === 'online' ? { online: 1 } : { status: k })),
      h('div', { class: 'toolbar' }, searchBox(q.q, (v) => upd({ q: v }), 'Nom, e-mail, téléphone…'),
        selectEl([['', 'E-mail : tous'], ['1', 'E-mail confirmé'], ['0', 'E-mail non confirmé']], q.verified, (v) => upd({ verified: v }))),
      h('div', { class: 'card' }, r.items.length ? h('div', null, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Membre', 'Entreprise', 'Téléphone', 'Inscription', 'Dernière connexion', 'Statut'].map((t) => h('th', null, t)))),
        h('tbody', null, r.items.map((m) => h('tr', { class: 'click', onclick: () => go(`#/members/${m.id}`) },
          h('td', null, h('div', { class: 'name-cell' }, h('span', { class: `status-dot ${m.online ? 'on' : 'off'}`, title: m.online ? 'En ligne' : 'Hors ligne' }), h('div', null, h('div', { class: 't' }, m.name), h('div', { class: 'muted small' }, m.email)))),
          h('td', null, m.company ? h('div', null, m.company.name, h('div', null, badge(m.company.status))) : h('span', { class: 'muted' }, '—')),
          h('td', null, m.phone || h('span', { class: 'muted' }, '—')),
          h('td', { class: 'nowrap' }, fmtDate(m.createdAt), h('div', { class: 'muted small' }, m.verifiedAt ? 'E-mail confirmé' : 'Non confirmé')),
          h('td', { class: 'muted small nowrap' }, m.lastLoginAt ? `${fmtDateTime(m.lastLoginAt)} (${m.logins})` : 'Jamais'),
          h('td', null, badge(m.status, m.status === 'active' ? 'Actif' : 'Suspendu'))))))),
        pager(r.page, r.pages, r.total, (p) => setQuery('#/members', { ...q, page: p }))) : empty('Aucun membre.', 'users')));
  }

  async function viewMember(id) {
    let m = await api(`/members/${id}`);
    const draw = () => {
      const draft = clone(m);
      $content.replaceChildren(
        pageHead('Compte membre', m.name, [
          h('a', { class: 'btn', href: '#/members' }, icon('back'), 'Liste'),
          canEdit() ? btn(m.status === 'active' ? 'Suspendre le compte' : 'Réactiver le compte', async (b) => {
            const next = m.status === 'active' ? 'suspended' : 'active';
            if (next === 'suspended' && !(await confirmBox('Suspendre ce compte ?', 'Le membre est déconnecté immédiatement et ne peut plus se connecter.', { label: 'Suspendre', cls: 'solid-danger' }))) return;
            const r = await guarded(b, () => api(`/members/${m.id}`, { method: 'PATCH', body: { status: next } }));
            if (r) { m = { ...m, ...r }; toast('Compte mis à jour.'); draw(); }
          }, m.status === 'active' ? 'danger' : 'ok', m.status === 'active' ? 'pause' : 'check') : null,
          canEdit() ? btn('Fermer ses sessions', async (b) => { if (await guarded(b, () => api(`/members/${m.id}/logout-all`, { method: 'POST' }))) toast('Toutes ses sessions sont fermées.'); }, '', 'logout') : null,
          canEdit() ? (m.deletedAt ? btn('Restaurer', async (b) => { const r = await guarded(b, () => api(`/members/${m.id}/restore`, { method: 'POST' })); if (r) { m = { ...m, ...r }; draw(); } }, '', 'restore')
            : btn('Corbeille', async (b) => { if (await confirmBox('Mettre ce compte à la corbeille ?', 'Le membre ne pourra plus se connecter. Restaurable à tout moment.', { label: 'Mettre à la corbeille', cls: 'solid-danger' })) { if (await guarded(b, () => api(`/members/${m.id}`, { method: 'DELETE' }))) { toast('Compte mis à la corbeille.'); go('#/members'); } } }, 'danger', 'trash')) : null,
        ]),
        h('div', { class: 'grid g3' },
          h('div', { class: 'span2 stack' },
            card('Informations', h('div', null, form([
              { key: 'name', label: 'Nom et prénom', required: true }, { key: 'email', label: 'E-mail (identifiant)', readonly: true }, { key: 'phone', label: 'Téléphone', type: 'tel' }, { key: 'position', label: 'Fonction' },
              { key: 'notes', label: 'Notes internes', type: 'textarea', rows: 4 },
            ], draft, { disabled: !canEdit() }),
            canEdit() ? h('div', { class: 'row', style: { marginTop: '14px', justifyContent: 'flex-end' } }, btn('Enregistrer', async (b) => { const r = await guarded(b, () => api(`/members/${m.id}`, { method: 'PATCH', body: { name: draft.name, phone: draft.phone, position: draft.position, notes: draft.notes } })); if (r) { m = { ...m, ...r }; toast('Enregistré.'); draw(); } }, 'gold', 'save')) : null)),
            card('Activité du compte', m.history?.length ? h('ul', { class: 'timeline' }, m.history.map((x) => h('li', null, h('div', null, actionLabel(x.action), x.label ? h('span', { class: 'muted' }, ` — ${x.label}`) : null), h('div', { class: 'when' }, `${fmtDateTime(x.at)}${x.country ? ` · ${x.country}` : ''}`)))) : h('div', { class: 'muted' }, 'Aucune activité.'))),
          h('div', { class: 'stack' },
            card('Statut', h('dl', { class: 'kv' }, h('dt', null, 'Compte'), h('dd', null, badge(m.status, m.status === 'active' ? 'Actif' : 'Suspendu')), h('dt', null, 'En ligne'), h('dd', null, h('span', { class: `status-dot ${m.online ? 'on' : 'off'}` }), m.online ? ' Oui' : ` Non (${ago(m.lastSeenAt)})`),
              h('dt', null, 'Inscrit le'), h('dd', null, fmtDateTime(m.createdAt)), h('dt', null, 'E-mail confirmé'), h('dd', null, m.verifiedAt ? fmtDateTime(m.verifiedAt) : 'Non'), h('dt', null, 'Connexions'), h('dd', null, fmtNum(m.logins)),
              h('dt', null, 'Dernière connexion'), h('dd', null, fmtDateTime(m.lastLoginAt)), h('dt', null, 'Pays d’inscription'), h('dd', null, m.country || '—'), h('dt', null, 'Langue'), h('dd', null, m.lang === 'en' ? 'English' : 'Français'))),
            card('Entreprise', m.company ? h('div', { class: 'row' }, logoImg(m.company.logo, m.company.name), h('div', { class: 'grow' }, h('a', { href: `#/companies/${m.company.id}` }, m.company.name), h('div', null, badge(m.company.status)))) : h('div', { class: 'muted' }, 'Aucune entreprise rattachée.')))));
    };
    draw();
  }

  // ═════════ Opportunités ═════════
  async function viewOpportunities(q) {
    const r = await api(`/opportunities?${new URLSearchParams({ ...q, page: q.page || 1 })}`);
    const typeLabel = (t) => r.types.find((x) => x.value === t)?.label || t;
    const upd = (patch) => setQuery('#/opportunities', { ...q, page: 1, ...patch });
    const total = Object.values(r.byStatus).reduce((a, n) => a + n, 0);
    $content.replaceChildren(
      pageHead('Affaires', 'Opportunités'),
      tabs([['', 'Toutes', total], ['pending', 'À modérer', r.byStatus.pending || 0], ['published', 'Publiées', r.byStatus.published || 0], ['rejected', 'Refusées', r.byStatus.rejected || 0], ['closed', 'Clôturées', r.byStatus.closed || 0], ['trash', 'Corbeille']],
        q.trash === '1' ? 'trash' : q.status || '', (k) => setQuery('#/opportunities', k === 'trash' ? { trash: 1 } : { status: k, company: q.company })),
      h('div', { class: 'toolbar' }, searchBox(q.q, (v) => upd({ q: v })), selectEl([['', 'Tous les types'], ...r.types.map((t) => [t.value, t.label])], q.type, (v) => upd({ type: v })),
        q.company ? btn('Toutes les entreprises', () => upd({ company: '' }), 'sm', 'x') : null),
      h('div', { class: 'card' }, r.items.length ? h('div', null, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Opportunité', 'Entreprise', 'Type', 'Date limite', 'Vues', 'Statut'].map((t) => h('th', null, t)))),
        h('tbody', null, r.items.map((o) => h('tr', { class: 'click', onclick: () => openOpportunity(o.id, r.types) },
          h('td', null, h('div', { class: 't' }, o.title), h('div', { class: 'muted small' }, `Créée ${ago(o.createdAt)}`)),
          h('td', null, o.company?.name || '—'), h('td', null, typeLabel(o.type)), h('td', null, o.deadline ? fmtDate(o.deadline) : '—'), h('td', null, fmtNum(o.views)), h('td', null, badge(o.status))))))),
        pager(r.page, r.pages, r.total, (p) => setQuery('#/opportunities', { ...q, page: p }))) : empty('Aucune opportunité.', 'briefcase')));
  }

  async function openOpportunity(id, types) {
    const o = await api(`/opportunities/${id}`);
    const draft = clone(o);
    draft.sector = o.sector?.id || o.sector || '';
    draft.translations = draft.translations || { en: {} };
    const setStatus = (status, reason) => api(`/opportunities/${o.id}/status`, { method: 'POST', body: { status, reason } });
    const done = (msg) => { toast(msg); refreshBadges(); route(); return true; };
    modal({
      title: o.title,
      wide: true,
      body: h('div', { class: 'stack' },
        h('div', { class: 'row' }, badge(o.status), h('span', { class: 'muted small' }, `${o.company?.name || ''} · créée le ${fmtDateTime(o.createdAt)} · ${fmtNum(o.views)} vues`)),
        o.rejectionReason ? h('div', { class: 'missing' }, `Motif du refus : ${o.rejectionReason}`) : null,
        form([
          { key: 'type', label: 'Type', type: 'select', options: types.map((t) => [t.value, t.label]) }, { key: 'sector', label: 'Secteur', type: 'sector' },
          { key: 'stage', label: 'Niveau (Comité des Opportunités)', type: 'select', options: (S.config?.opportunityStages || []).map((x) => [x.value, x.label]) },
          { key: 'title', label: 'Titre', required: true, full: true }, { key: 'summary', label: 'Résumé', full: true },
          { key: 'description', label: 'Description', type: 'textarea', rows: 8 },
          { key: 'location', label: 'Lieu' }, { key: 'budget', label: 'Budget' }, { key: 'deadline', label: 'Date limite', type: 'date' },
          { type: 'section', label: 'Version anglaise (facultative)' },
          { key: 'translations.en.title', label: 'Title', full: true }, { key: 'translations.en.summary', label: 'Summary', full: true }, { key: 'translations.en.description', label: 'Description', type: 'textarea', rows: 5 },
        ], draft, { disabled: !canEdit() })),
      actions: [
        ...(o.deletedAt ? [canEdit() ? { label: 'Restaurer', icon: 'restore', onclick: async (b) => (await guarded(b, () => api(`/opportunities/${o.id}/restore`, { method: 'POST' })) ? done('Restaurée.') : false) } : null] : [
          canEdit() ? { label: 'Corbeille', cls: 'danger', icon: 'trash', onclick: async (b) => (await guarded(b, () => api(`/opportunities/${o.id}`, { method: 'DELETE' })) ? done('Mise à la corbeille.') : false) } : null,
          o.status !== 'rejected' ? { label: 'Refuser', cls: 'danger', icon: 'x', onclick: async (b) => { const reason = await confirmBox('Refuser l’opportunité', 'Le motif reste visible par le membre dans son espace.', { label: 'Refuser', cls: 'solid-danger', input: 'Motif (obligatoire)' }); if (!reason) return false; return (await guarded(b, () => setStatus('rejected', reason))) ? done('Opportunité refusée.') : false; } } : null,
          o.status === 'published' ? { label: 'Clôturer', icon: 'pause', onclick: async (b) => ((await guarded(b, () => setStatus('closed'))) ? done('Opportunité clôturée.') : false) } : null,
          canEdit() ? { label: 'Enregistrer', icon: 'save', onclick: async (b) => ((await guarded(b, () => api(`/opportunities/${o.id}`, { method: 'PUT', body: draft }))) ? done('Opportunité enregistrée.') : false) } : null,
          o.status !== 'published' ? { label: 'Publier', cls: 'ok', icon: 'check', onclick: async (b) => ((await guarded(b, () => setStatus('published'))) ? done('Opportunité publiée.') : false) } : null,
        ]),
      ].filter(Boolean),
    });
  }

  // ═════════ Mises en relation ═════════
  async function viewRequests(q) {
    const r = await api(`/requests?${new URLSearchParams({ ...q, page: q.page || 1 })}`);
    $content.replaceChildren(
      pageHead('Réseau', 'Mises en relation'),
      h('div', { class: 'toolbar' }, searchBox(q.q, (v) => setQuery('#/requests', { q: v })), selectEl([['', 'Tous les statuts'], ['new', 'Nouvelles'], ['read', 'Lues'], ['replied', 'Répondues'], ['archived', 'Archivées']], q.status, (v) => setQuery('#/requests', { ...q, status: v, page: 1 })),
        q.company ? btn('Toutes les entreprises', () => setQuery('#/requests', {}), 'sm', 'x') : null, h('div', { class: 'chips' }, h('button', { class: `chip ${q.trash === '1' ? 'active' : ''}`, onclick: () => setQuery('#/requests', q.trash === '1' ? {} : { trash: 1 }) }, 'Corbeille'))),
      h('div', { class: 'card' }, r.items.length ? h('div', null, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Réf.', 'De', 'À', 'Objet', 'Date', 'Statut'].map((t) => h('th', null, t)))),
        h('tbody', null, r.items.map((x) => h('tr', { class: 'click', onclick: () => modal({
          title: x.subject,
          wide: true,
          body: h('div', { class: 'stack' }, h('dl', { class: 'kv' }, h('dt', null, 'Référence'), h('dd', { class: 'mono' }, x.ref), h('dt', null, 'De'), h('dd', null, `${x.fromCompany?.name || '—'} — ${x.fromMember?.name || ''} (${x.fromMember?.email || ''}${x.fromMember?.phone ? `, ${x.fromMember.phone}` : ''})`),
            h('dt', null, 'À'), h('dd', null, x.toCompany?.name || '—'), x.opportunity ? [h('dt', null, 'Opportunité'), h('dd', null, x.opportunity.title)] : null, h('dt', null, 'Envoyée le'), h('dd', null, fmtDateTime(x.createdAt)),
            h('dt', null, 'E-mail transmis'), h('dd', null, x.emailSent ? 'Oui' : 'Non'), h('dt', null, 'Statut'), h('dd', null, badge(x.status))), h('div', { class: 'quote' }, x.message)),
          actions: canEdit() ? [x.deletedAt ? { label: 'Restaurer', icon: 'restore', onclick: async (b) => { if (await guarded(b, () => api(`/requests/${x.id}/restore`, { method: 'POST' }))) route(); } } : { label: 'Corbeille', cls: 'danger', icon: 'trash', onclick: async (b) => { if (await guarded(b, () => api(`/requests/${x.id}`, { method: 'DELETE' }))) route(); } }] : [],
        }) },
          h('td', { class: 'mono' }, x.ref), h('td', null, x.fromCompany?.name || '—'), h('td', null, x.toCompany?.name || '—'), h('td', null, x.subject), h('td', { class: 'nowrap muted small' }, fmtDateTime(x.createdAt)), h('td', null, badge(x.status))))))),
        pager(r.page, r.pages, r.total, (p) => setQuery('#/requests', { ...q, page: p }))) : empty('Aucune mise en relation.', 'link')));
  }

  // ═════════ Messages de contact ═════════
  async function viewMessages(q) {
    const r = await api(`/messages?${new URLSearchParams({ ...q, page: q.page || 1 })}`);
    const total = Object.values(r.byStatus).reduce((a, n) => a + n, 0);
    $content.replaceChildren(
      pageHead('Contact', 'Messages reçus', [h('a', { class: 'btn', href: 'api/messages/export.csv' }, icon('download'), 'Exporter (Excel)')]),
      tabs([['', 'Tous', total], ['new', 'Nouveaux', r.byStatus.new || 0], ['in_progress', 'En cours', r.byStatus.in_progress || 0], ['done', 'Traités', r.byStatus.done || 0], ['trash', 'Corbeille']], q.trash === '1' ? 'trash' : q.status || '',
        (k) => setQuery('#/messages', k === 'trash' ? { trash: 1 } : { status: k })),
      h('div', { class: 'toolbar' }, searchBox(q.q, (v) => setQuery('#/messages', { ...q, q: v, page: 1 }))),
      h('div', { class: 'card' }, r.items.length ? h('div', null, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['De', 'Objet', 'Date', 'Statut'].map((t) => h('th', null, t)))),
        h('tbody', null, r.items.map((m) => h('tr', { class: 'click', onclick: () => openMessage(m, r.mailEnabled) },
          h('td', null, h('div', { class: 't' }, m.name), h('div', { class: 'muted small' }, [m.email, m.company].filter(Boolean).join(' · '))),
          h('td', null, m.subject || h('span', { class: 'muted' }, '(sans objet)'), h('div', { class: 'muted small' }, m.message.slice(0, 90))), h('td', { class: 'nowrap muted small' }, fmtDateTime(m.createdAt)), h('td', null, badge(m.status))))))),
        pager(r.page, r.pages, r.total, (p) => setQuery('#/messages', { ...q, page: p }))) : empty('Aucun message.', 'mail')));
  }

  function openMessage(m, mailOn) {
    const notes = h('textarea', { class: 'input', rows: 3, value: m.notes || '' });
    const subject = h('input', { class: 'input', value: `Re : ${m.subject || 'votre message'}` });
    const reply = h('textarea', { class: 'input', rows: 6, placeholder: 'Votre réponse…' });
    const status = selectEl([['new', 'Nouveau'], ['in_progress', 'En cours'], ['done', 'Traité']], m.status, () => {});
    modal({
      title: m.subject || `Message de ${m.name}`,
      wide: true,
      body: h('div', { class: 'stack' },
        h('dl', { class: 'kv' }, h('dt', null, 'Référence'), h('dd', { class: 'mono' }, m.ref), h('dt', null, 'Nom'), h('dd', null, m.name), h('dt', null, 'E-mail'), h('dd', null, h('a', { href: `mailto:${m.email}` }, m.email)),
          h('dt', null, 'Téléphone'), h('dd', null, m.phone || '—'), h('dt', null, 'Entreprise'), h('dd', null, m.company || '—'), h('dt', null, 'Pays'), h('dd', null, m.country || '—'), h('dt', null, 'Reçu le'), h('dd', null, fmtDateTime(m.createdAt))),
        h('div', { class: 'quote' }, m.message),
        (m.replies || []).length ? h('div', null, h('h3', null, 'Réponses envoyées'), (m.replies || []).map((x) => h('div', { class: 'quote', style: { marginTop: '8px', borderLeftColor: 'var(--ok)' } }, h('div', { class: 'muted small' }, `${fmtDateTime(x.at)} — ${x.by}`), x.body))) : null,
        h('div', { class: 'form-grid' }, h('label', { class: 'field' }, 'Statut', status), h('label', { class: 'field full' }, 'Notes internes', notes)),
        mailOn ? h('div', { class: 'fieldset stack' }, h('div', { class: 'fieldset-title' }, 'Répondre par e-mail'), subject, reply) : h('p', { class: 'help' }, 'Configurez Brevo pour répondre directement depuis l’administration.')),
      actions: [
        canEdit() ? (m.deletedAt ? { label: 'Restaurer', icon: 'restore', onclick: async (b) => { if (await guarded(b, () => api(`/messages/${m.id}/restore`, { method: 'POST' }))) route(); } } : { label: 'Corbeille', cls: 'danger', icon: 'trash', onclick: async (b) => { if (await guarded(b, () => api(`/messages/${m.id}`, { method: 'DELETE' }))) { refreshBadges(); route(); } } }) : null,
        { label: 'Enregistrer', icon: 'save', onclick: async (b) => { const r = await guarded(b, () => api(`/messages/${m.id}`, { method: 'PATCH', body: { status: status.value, notes: notes.value } })); if (!r) return false; refreshBadges(); route(); return true; } },
        mailOn ? { label: 'Envoyer la réponse', cls: 'gold', icon: 'mail', onclick: async (b) => { const r = await guarded(b, () => api(`/messages/${m.id}/reply`, { method: 'POST', body: { subject: subject.value, body: reply.value } })); if (!r) return false; toast('Réponse envoyée.'); refreshBadges(); route(); return true; } } : null,
      ].filter(Boolean),
    });
  }

  // ═════════ Contenus du site ═════════
  const ICON_CHOICES = ['building', 'home', 'truck', 'factory', 'leaf', 'zap', 'chart', 'cpu', 'shop', 'trophy', 'briefcase', 'handshake', 'globe', 'shield', 'star', 'crown', 'users', 'award', 'target', 'gem'].map((x) => [x, x]);
  const CONTENT = {
    sectors: {
      title: 'Secteurs d’activité', eyebrow: 'Annuaire', ordered: true, folder: 'sectors', name: (d) => d.name?.fr,
      help: 'Les secteurs servent de filtres dans l’annuaire et de choix lors de l’inscription.',
      fields: [{ key: 'name', label: 'Nom', type: 'lang', required: true, full: true }, { key: 'icon', label: 'Icône', type: 'select', options: ICON_CHOICES }, { key: 'description', label: 'Description', type: 'langArea', rows: 3 }],
      cols: [['Secteur', (d) => d.name?.fr], ['Entreprises', (d) => fmtNum(d.companies)]],
    },
    values: {
      title: 'Valeurs du club', eyebrow: 'Accueil', ordered: true, name: (d) => d.title?.fr,
      help: 'Les atouts du club présentés sur l’accueil (réseau, confiance, opportunités…).',
      fields: [{ key: 'title', label: 'Titre', type: 'lang', required: true, full: true }, { key: 'icon', label: 'Icône', type: 'select', options: ICON_CHOICES }, { key: 'text', label: 'Texte', type: 'langArea', rows: 4 }],
      cols: [['Valeur', (d) => d.title?.fr]],
    },
    news: {
      title: 'Actualités', eyebrow: 'Vie du club', name: (d) => d.title?.fr,
      fields: [{ key: 'title', label: 'Titre', type: 'lang', required: true, full: true }, { key: 'slug', label: 'Adresse (slug)', help: 'Laissez vide pour la créer à partir du titre.' }, { key: 'publishedAt', label: 'Date de publication', type: 'datetime' },
        { key: 'cover', label: 'Image', type: 'image', folder: 'news' }, { key: 'excerpt', label: 'Chapeau', type: 'langArea', rows: 3 }, { key: 'body', label: 'Article', type: 'langArea', rows: 14 }],
      cols: [['Titre', (d) => d.title?.fr], ['Publication', (d) => fmtDateTime(d.publishedAt)]],
    },
    events: {
      title: 'Événements', eyebrow: 'Vie du club', name: (d) => d.title?.fr,
      fields: [{ key: 'title', label: 'Titre', type: 'lang', required: true, full: true }, { key: 'startsAt', label: 'Début', type: 'datetime', required: true }, { key: 'endsAt', label: 'Fin', type: 'datetime' },
        { key: 'place', label: 'Lieu' }, { key: 'registrationLink', label: 'Lien d’inscription', type: 'url' }, { key: 'membersOnly', label: 'Réservé aux membres', type: 'checkbox' },
        { key: 'cover', label: 'Image', type: 'image', folder: 'events' }, { key: 'description', label: 'Description', type: 'langArea', rows: 8 }],
      cols: [['Événement', (d) => d.title?.fr], ['Date', (d) => fmtDateTime(d.startsAt)], ['Lieu', (d) => d.place || '—']],
    },
    banners: {
      title: 'Annonces et publicités', eyebrow: 'Accueil', ordered: true, name: (d) => d.title?.fr || 'Publicité',
      help: 'Carrousel affiché en haut de l’accueil, juste sous l’en-tête. Format paysage : 1600 × 600 pixels (rapport 8:3), JPG ou PNG. L’image s’affiche toujours en entier, sans être coupée, sur ordinateur, tablette et téléphone. Laissez le titre vide si le texte est déjà dans l’image. Lien : une page du site (ex. /adhesion) ou une adresse https://…',
      fields: [{ key: 'title', label: 'Titre (facultatif)', type: 'lang', full: true }, { key: 'image', label: 'Image paysage (1600 × 600)', type: 'image', folder: 'banners' }, { key: 'link', label: 'Lien au clic (facultatif, ex. /adhesion)', type: 'url' },
        { key: 'startsAt', label: 'Afficher à partir du', type: 'datetime' }, { key: 'endsAt', label: 'Afficher jusqu’au', type: 'datetime' }],
      cols: [['Annonce', (d) => h('div', { class: 'name-cell' }, safeUrl(d.image?.url) ? h('img', { class: 'logo', src: safeUrl(d.image.url), alt: '', style: { width: '80px', objectFit: 'cover' } }) : null, d.title?.fr || 'Annonce')], ['Période', (d) => (d.startsAt || d.endsAt ? `${d.startsAt ? fmtDate(d.startsAt) : '…'} → ${d.endsAt ? fmtDate(d.endsAt) : '…'}` : 'Toujours')]],
    },
    club: {
      title: 'Page « Le club »', eyebrow: 'Dossier institutionnel', ordered: true, name: (d) => d.title?.fr || d.key,
      help: 'Chaque ligne est une section de la page « Le club » (contenu du dossier institutionnel). Listes : un élément par ligne ; « | » sépare le titre du texte ; « ; » sépare les puces (colonnes). Modifiez l’ordre avec les flèches, masquez une section avec l’interrupteur.',
      fields: [
        { key: 'layout', label: 'Mise en page', type: 'select', options: [['cover', 'En-tête de la page'], ['statement', 'Déclaration centrée'], ['text', 'Texte sur deux colonnes'], ['table', 'Tableau (intitulé | valeur)'], ['figure', 'Logo et texte'], ['grid', 'Texte et liste'], ['mission', 'Mission (mots-clés et deux listes)'], ['steps', 'Étapes numérotées'], ['cards', 'Cartes'], ['equation', 'Équations'], ['split', 'Deux colonnes de listes'], ['timeline', 'Frise'], ['columns', 'Trois colonnes avec puces'], ['pillars', 'Citation et piliers'], ['closing', 'Encadré de conclusion']] },
        { key: 'key', label: 'Ancre (ex. vision)', help: 'Lettres minuscules et tirets ; sert au sommaire de la page.' },
        { key: 'number', label: 'Numéro (ex. 04)' },
        { key: 'kicker', label: 'Surtitre', type: 'lang', full: true }, { key: 'title', label: 'Titre', type: 'lang', full: true },
        { key: 'intro', label: 'Introduction', type: 'langArea', rows: 3 }, { key: 'body', label: 'Texte (un paragraphe par ligne)', type: 'langArea', rows: 5 },
        { key: 'quote', label: 'Citation / phrase mise en avant', type: 'langArea', rows: 2 },
        { key: 'itemsTitle', label: 'Titre de la liste 1', type: 'lang', full: true }, { key: 'items', label: 'Liste 1', type: 'langArea', rows: 8 },
        { key: 'items2Title', label: 'Titre de la liste 2', type: 'lang', full: true }, { key: 'items2', label: 'Liste 2', type: 'langArea', rows: 6 },
        { key: 'ctaLabel', label: 'Bouton (texte)', type: 'lang', full: true }, { key: 'ctaLink', label: 'Bouton (lien, ex. /adhesion)' },
        { key: 'image', label: 'Image (en-tête uniquement)', type: 'image', folder: 'pages' },
      ],
      cols: [['Section', (d) => h('div', null, d.number ? h('span', { class: 'mono muted' }, `${d.number} · `) : null, d.title?.fr || d.key)], ['Ancre', (d) => h('span', { class: 'mono' }, d.key || '—')]],
    },
    pages: {
      title: 'Pages', eyebrow: 'Textes du site', ordered: true, name: (d) => d.title?.fr || d.key,
      help: 'À propos, charte des membres, mentions légales, confidentialité… Une page masquée n’apparaît pas sur le site. Mise en forme du contenu : « ## Titre » commence un article numéroté ; « - Titre | texte » crée une carte avec icône ; « - texte » une liste élégante ; « 1. Titre | texte » une étape numérotée ; « > texte » une citation ; « !! texte » un encadré important ; une ligne vide sépare les blocs.',
      fields: [{ key: 'title', label: 'Titre', type: 'lang', required: true, full: true }, { key: 'key', label: 'Identifiant (ex. a-propos)', required: true }, { key: 'cover', label: 'Image', type: 'image', folder: 'pages' }, { key: 'body', label: 'Contenu', type: 'langArea', rows: 22 }],
      cols: [['Page', (d) => d.title?.fr], ['Identifiant', (d) => h('span', { class: 'mono' }, d.key)], ['Modifiée', (d) => fmtDate(d.updatedAt)]],
    },
    faqs: {
      title: 'Questions fréquentes', eyebrow: 'Aide', ordered: true, name: (d) => d.question?.fr,
      fields: [{ key: 'question', label: 'Question', type: 'lang', required: true, full: true }, { key: 'answer', label: 'Réponse', type: 'langArea', rows: 6 }],
      cols: [['Question', (d) => d.question?.fr]],
    },
  };

  // Domaines saisis par les entreprises dans « Autre » : rattacher à un secteur existant ou créer le secteur.
  function sectorProposals(list, sectors) {
    const adopt = async (b, body) => {
      const res = await guarded(b, () => api('/companies/sector-proposals/adopt', { method: 'POST', body }));
      if (!res) return false;
      toast(`${res.updated} entreprise${res.updated > 1 ? 's' : ''} rattachée${res.updated > 1 ? 's' : ''} à « ${res.sector.name.fr} ».`);
      await reloadConfig();
      route();
      return true;
    };
    const create = (p) => {
      const d = { fr: p.text.charAt(0).toUpperCase() + p.text.slice(1), en: '' };
      modal({
        title: 'Créer un nouveau secteur',
        body: h('div', null,
          h('p', { class: 'muted' }, `Le secteur sera ajouté à la liste du site, et les ${p.count} entreprise${p.count > 1 ? 's' : ''} qui ont saisi « ${p.text} » y seront rattachées.`),
          form([{ key: 'fr', label: 'Nom du secteur — français', required: true }, { key: 'en', label: 'Nom du secteur — anglais', required: true, help: 'Affiché quand le visiteur choisit l’anglais.' }], d)),
        actions: [{ label: 'Annuler', onclick: () => true }, { label: 'Créer et rattacher', cls: 'gold', icon: 'plus', onclick: (b) => adopt(b, { text: p.text, name: d }) }],
      });
    };
    return h('div', { class: 'card proposals' },
      h('div', { class: 'card-head' }, h('h3', null, icon('bell'), ' Domaines proposés par les entreprises'), h('span', { class: 'count' }, fmtNum(list.length))),
      h('p', { class: 'help' }, 'Ces entreprises n’ont pas trouvé leur domaine dans la liste et l’ont écrit elles-mêmes. Rattachez chaque domaine à un secteur existant, ou créez-le : il apparaîtra alors dans les filtres de l’annuaire.'),
      h('ul', { class: 'list-plain prop-list' }, list.map((p) => {
        let pick = '';
        return h('li', null,
          h('div', { class: 'grow' },
            h('b', null, `« ${p.text} »`), h('span', { class: 'muted small' }, ` — ${p.count} entreprise${p.count > 1 ? 's' : ''}`),
            h('div', { class: 'muted small' }, p.companies.map((c, i) => [i ? ', ' : '', h('a', { href: `#/companies/${c.id}` }, c.name)]))),
          canEdit() ? h('div', { class: 'prop-actions' },
            selectEl([['', 'Secteur existant…'], ...sectors.map((x) => [x.id, x.name?.fr])], '', (v) => { pick = v; }),
            btn('Rattacher', (b) => (pick ? adopt(b, { text: p.text, sectorId: pick }) : toast('Choisissez d’abord un secteur.', 'err')), 'sm'),
            btn('Créer ce secteur', () => create(p), 'sm gold', 'plus')) : null);
      })));
  }

  async function viewContent(type, q) {
    const def = CONTENT[type];
    if (!def) return go('#/');
    const inTrash = q.trash === '1';
    const [r, props] = await Promise.all([
      api(`/content/${type}${inTrash ? '?trash=1' : ''}`),
      type === 'sectors' && !inTrash ? api('/companies/sector-proposals').catch(() => ({ items: [] })) : null,
    ]);
    const items = r.items;
    const edit = (doc) => {
      const draft = doc ? clone(doc) : { active: true };
      modal({
        title: doc ? `Modifier : ${def.name(doc) || ''}` : `Nouveau — ${def.title}`,
        wide: true,
        body: form(def.fields, draft, { disabled: !canEdit() }),
        actions: canEdit() ? [{ label: 'Annuler', onclick: () => true }, {
          label: 'Enregistrer', cls: 'gold', icon: 'save', onclick: async (b) => {
            const res = await guarded(b, () => api(doc ? `/content/${type}/${doc.id}` : `/content/${type}`, { method: doc ? 'PUT' : 'POST', body: draft }));
            if (!res) return false;
            toast('Enregistré.');
            if (type === 'sectors') await reloadConfig();
            route();
            return true;
          },
        }] : [],
      });
    };
    const move = async (i, dir) => {
      const ids = items.map((x) => x.id);
      const j = i + dir;
      if (j < 0 || j >= ids.length) return;
      [ids[i], ids[j]] = [ids[j], ids[i]];
      if (await guarded(null, () => api(`/content/${type}/reorder`, { method: 'PUT', body: { ids } }))) route();
    };
    $content.replaceChildren(
      pageHead(def.eyebrow, def.title, [canEdit() && !inTrash ? btn('Ajouter', () => edit(null), 'gold', 'plus') : null]),
      def.help ? h('p', { class: 'muted', style: { marginTop: '-10px' } }, def.help) : null,
      props?.items?.length ? sectorProposals(props.items, items) : null,
      tabs([['', 'Éléments', inTrash ? undefined : items.length], ['trash', 'Corbeille', r.trash]], inTrash ? 'trash' : '', (k) => setQuery(`#/content/${type}`, k ? { trash: 1 } : {})),
      h('div', { class: 'card' }, items.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, def.cols.map(([t]) => h('th', null, t)), h('th', null, 'Visible'), h('th', { class: 'right' }, 'Actions'))),
        h('tbody', null, items.map((d, i) => h('tr', null, def.cols.map(([, fn]) => h('td', null, fn(d) ?? '—')),
          h('td', null, sw(d.active, async (v, el) => { if (!(await guarded(null, () => api(`/content/${type}/${d.id}/active`, { method: 'PATCH', body: { active: v } })))) el.checked = !v; }, !canEdit() || inTrash)),
          h('td', { class: 'right nowrap' },
            def.ordered && !inTrash && canEdit() ? [btn('', () => move(i, -1), 'sm ghost', 'up'), btn('', () => move(i, 1), 'sm ghost', 'down')] : null,
            inTrash ? (canEdit() ? btn('Restaurer', async (b) => { if (await guarded(b, () => api(`/content/${type}/${d.id}/restore`, { method: 'POST' }))) route(); }, 'sm', 'restore') : null)
              : [btn(canEdit() ? 'Modifier' : 'Voir', () => edit(d), 'sm'), canEdit() ? btn('', async (b) => { if (await confirmBox('Mettre à la corbeille ?', `« ${def.name(d) || 'Élément'} » sera retiré du site (restaurable).`, { label: 'Mettre à la corbeille', cls: 'solid-danger' })) { if (await guarded(b, () => api(`/content/${type}/${d.id}`, { method: 'DELETE' }))) { if (type === 'sectors') await reloadConfig(); route(); } } }, 'sm ghost', 'trash') : null]))))))
        : empty(inTrash ? 'La corbeille est vide.' : 'Aucun élément pour l’instant.', 'layers')));
    return undefined;
  }

  // ═════════ Paramètres ═════════
  const SETTINGS_TABS = [
    ['club', 'Identité du club', [
      { key: 'club.name', label: 'Nom du club', required: true }, { key: 'club.tagline', label: 'Signature', type: 'lang', full: true },
      { key: 'club.intro', label: 'Présentation du club', type: 'langArea', rows: 6 },
      { key: 'club.logo', label: 'Logo (fond clair)', type: 'image' }, { key: 'club.logoLight', label: 'Logo (fond sombre)', type: 'image' }, { key: 'club.favicon', label: 'Icône du site (carrée)', type: 'image' },
    ]],
    ['home', 'Page d’accueil', [
      { key: 'home.heroTitle', label: 'Grand titre', type: 'lang', full: true }, { key: 'home.heroSubtitle', label: 'Sous-titre', type: 'langArea', rows: 3 },
      { key: 'home.heroImage', label: 'Image principale', type: 'image' }, { key: 'home.heroImages', label: 'Diaporama de l’accueil (facultatif)', type: 'images' },
      { key: 'home.ctaJoin', label: 'Bouton « inscription »', type: 'lang', full: true }, { key: 'home.ctaDirectory', label: 'Bouton « annuaire »', type: 'lang', full: true },
      { key: 'home.joinTitle', label: 'Titre de l’appel à rejoindre le club', type: 'lang', full: true }, { key: 'home.joinText', label: 'Texte de l’appel à rejoindre le club', type: 'langArea', rows: 4 },
      { type: 'section', label: 'Sections affichées' },
      { key: 'home.showStats', label: 'Chiffres clés', type: 'checkbox' }, { key: 'home.showConsortium', label: 'Consortium Hassaman State', type: 'checkbox' }, { key: 'home.showFeatured', label: 'Entreprises à la une', type: 'checkbox' },
      { key: 'home.showOpportunities', label: 'Opportunités récentes', type: 'checkbox' }, { key: 'home.showNews', label: 'Actualités', type: 'checkbox' }, { key: 'home.showEvents', label: 'Événements', type: 'checkbox' },
    ]],
    ['consortium', 'Consortium et fondateur', [
      { type: 'section', label: 'Consortium' }, { key: 'consortium.name', label: 'Nom du consortium' }, { key: 'consortium.logo', label: 'Logo du consortium', type: 'image' }, { key: 'consortium.description', label: 'Présentation', type: 'langArea', rows: 5 },
      { type: 'section', label: 'Fondateur' }, { key: 'founder.name', label: 'Nom' }, { key: 'founder.title', label: 'Titre', type: 'lang', full: true }, { key: 'founder.photo', label: 'Photo', type: 'image' }, { key: 'founder.message', label: 'Mot du fondateur', help: 'Affiché sur l’accueil. Un clic dessus ouvre la page « Le fondateur ».', type: 'langArea', rows: 6 },
      { type: 'section', label: 'Page « Le fondateur »', help: 'Page ouverte en cliquant sur le mot du fondateur de l’accueil (adresse : /le-fondateur).' },
      { key: 'founder.pageActive', label: 'Afficher la page « Le fondateur »', type: 'checkbox' },
      { key: 'founder.video', label: 'Vidéo de présentation', type: 'video', folder: 'founder' },
      { key: 'founder.videoLink', label: 'Ou lien YouTube / Vimeo (si pas de vidéo envoyée)', type: 'url', placeholder: 'https://www.youtube.com/watch?v=…', help: 'La vidéo envoyée ci-dessus est prioritaire.' },
      { key: 'founder.cover', label: 'Image de bandeau de la page', type: 'image' },
      { key: 'founder.quote', label: 'Citation mise en avant', type: 'lang', full: true },
      { key: 'founder.bio', label: 'Biographie et parcours', type: 'langArea', rows: 16, help: 'Mise en forme : « ## Titre » pour une partie ; « - Titre | texte » pour une carte ; « - texte » pour une liste ; « 1. Année | étape » pour une étape du parcours ; « > texte » pour une citation ; une ligne vide sépare les blocs.' },
    ]],
    ['contact', 'Contacts et réseaux', [
      { key: 'contact.phone', label: 'Téléphone', type: 'tel' }, { key: 'contact.whatsapp', label: 'WhatsApp', type: 'tel' }, { key: 'contact.email', label: 'E-mail', type: 'email' }, { key: 'contact.address', label: 'Adresse' },
      { key: 'contact.city', label: 'Ville' }, { key: 'contact.country', label: 'Pays' }, { key: 'contact.mapUrl', label: 'Lien Google Maps', type: 'url' }, { key: 'contact.hours', label: 'Horaires', type: 'lang', full: true },
      { key: 'contact.latitude', label: 'Latitude', type: 'number' }, { key: 'contact.longitude', label: 'Longitude', type: 'number' },
      { type: 'section', label: 'Réseaux sociaux' },
      ...['facebook', 'linkedin', 'instagram', 'youtube', 'tiktok', 'x', 'website'].map((k) => ({ key: `socials.${k}`, label: k === 'x' ? 'X (Twitter)' : k === 'website' ? 'Autre site' : k[0].toUpperCase() + k.slice(1), type: 'url', placeholder: 'https://' })),
    ]],
    ['membership', 'Adhésion', [
      { key: 'membership.registrationOpen', label: 'Inscriptions ouvertes', type: 'checkbox' }, { key: 'membership.free', label: 'Adhésion gratuite', type: 'checkbox' },
      { key: 'membership.directoryRequiresLogin', label: 'Annuaire complet réservé aux membres connectés', type: 'checkbox' }, { key: 'membership.moderateOpportunities', label: 'Relire les opportunités avant publication', type: 'checkbox' },
      { key: 'membership.requiredDocuments', label: 'Pièces obligatoires pour soumettre une fiche', type: 'docKinds' },
      { key: 'membership.welcomeMessage', label: 'Message de bienvenue (espace membre)', help: 'Affiché en haut de l’accueil de l’espace membre.', type: 'langArea', rows: 4 },
      { type: 'section', label: 'Charte des membres', help: 'La charte affichée sur le site (page « Charte des membres », lien du formulaire d’inscription) se modifie dans le menu Pages › Charte des membres.' },
    ]],
    ['seo', 'Référencement', [
      { key: 'seo.title', label: 'Titre pour Google', type: 'lang', full: true, help: '60 caractères environ.' }, { key: 'seo.description', label: 'Description pour Google', type: 'langArea', rows: 3, help: '160 caractères environ.' },
      { key: 'seo.keywords', label: 'Mots-clés (séparés par des virgules)', full: true }, { key: 'seo.ogImage', label: 'Image de partage (réseaux sociaux, 1200 × 630)', type: 'image' },
    ]],
    ['pageImages', 'Images des pages', [
      { type: 'section', label: 'Arrière-plan de l’en-tête de chaque page', help: 'Laissez vide pour garder la photo par défaut du site. Format paysage conseillé (au moins 1920 × 800).' },
      { key: 'pageImages.club', label: 'Le club (dossier institutionnel)', type: 'image' }, { key: 'pageImages.membres', label: 'Annuaire des membres', type: 'image' }, { key: 'pageImages.opportunites', label: 'Opportunités', type: 'image' },
      { key: 'pageImages.actualites', label: 'Actualités', type: 'image' }, { key: 'pageImages.evenements', label: 'Événements', type: 'image' },
      { key: 'pageImages.contact', label: 'Contact', type: 'image' }, { key: 'pageImages.adhesion', label: 'Adhésion (inscription)', type: 'image' },
      { key: 'pageImages.connexion', label: 'Connexion', type: 'image' }, { key: 'pageImages.espace', label: 'Espace membre', type: 'image' },
      { key: 'pageImages.pages', label: 'Pages de texte (à propos, charte…)', type: 'image' }, { key: 'pageImages.entreprise', label: 'Fiche entreprise sans couverture', type: 'image' },
    ]],
    ['maintenance', 'Maintenance', [
      { key: 'maintenance.enabled', label: 'Afficher la page de maintenance sur le site', type: 'checkbox' }, { key: 'maintenance.message', label: 'Message affiché', type: 'langArea', rows: 3 },
    ]],
  ];

  async function viewSettings(q) {
    const st = await api('/settings');
    const draft = clone(st);
    const tab = SETTINGS_TABS.find((t) => t[0] === q.tab) ? q.tab : 'club';
    const [, , fields] = SETTINGS_TABS.find((t) => t[0] === tab);
    const groups = ['club', 'consortium', 'founder', 'home', 'contact', 'socials', 'membership', 'seo', 'pageImages', 'maintenance'];
    $content.replaceChildren(
      pageHead('Configuration', 'Paramètres du club', [canEdit() ? btn('Enregistrer', async (b) => {
        const payload = Object.fromEntries(groups.map((g) => [g, draft[g] || {}]));
        if (await guarded(b, () => api('/settings', { method: 'PUT', body: payload }))) toast('Paramètres enregistrés. Le site les affiche sous 30 secondes.');
      }, 'gold', 'save') : null]),
      tabs(SETTINGS_TABS.map(([k, l]) => [k, l]), tab, (k) => setQuery('#/settings', { tab: k })),
      h('div', { class: 'card card-pad' }, form(fields.map((f) => (f.type === 'image' || f.type === 'images' ? { ...f, folder: 'settings' } : f)), draft, { disabled: !canEdit() })),
      h('p', { class: 'muted small' }, st.updatedBy ? `Dernière modification par ${st.updatedBy}, ${fmtDateTime(st.updatedAt)}.` : ''));
  }

  // ═════════ Administrateurs ═════════
  async function viewAdmins() {
    const items = await api('/admins');
    const roleOpts = S.config.roles.map((r) => [r.value, r.label]);
    const editAdmin = (a) => {
      const draft = a ? { name: a.name, role: a.role, active: a.active, password: '' } : { email: '', name: '', role: 'admin', password: '' };
      modal({
        title: a ? `Modifier ${a.email}` : 'Nouvel administrateur',
        body: h('div', { class: 'stack' }, form([
          ...(a ? [] : [{ key: 'email', label: 'E-mail', type: 'email', required: true, full: true }]),
          { key: 'name', label: 'Nom' }, { key: 'role', label: 'Rôle', type: 'select', options: roleOpts },
          { key: 'password', label: a ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe', type: 'password', required: !a, full: true, help: '12 caractères minimum, avec majuscule, minuscule, chiffre et symbole.' },
          ...(a ? [{ key: 'active', label: 'Compte actif', type: 'checkbox' }] : []),
        ], draft),
        h('div', { class: 'help' }, 'Super-administrateur : tout, y compris les administrateurs et la sauvegarde. Administrateur : tout le contenu et les paramètres. Modérateur : validation des fiches, des pièces, des opportunités et messages.')),
        actions: [{ label: 'Annuler', onclick: () => true }, { label: 'Enregistrer', cls: 'gold', icon: 'save', onclick: async (b) => {
          const body = { ...draft };
          if (!body.password) delete body.password;
          const r = await guarded(b, () => api(a ? `/admins/${a.id}` : '/admins', { method: a ? 'PATCH' : 'POST', body }));
          if (!r) return false;
          toast('Enregistré.');
          route();
          return true;
        } }],
      });
    };
    $content.replaceChildren(
      pageHead('Sécurité', 'Administrateurs', [btn('Ajouter', () => editAdmin(null), 'gold', 'plus')]),
      h('div', { class: 'card' }, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Administrateur', 'Rôle', 'Dernière connexion', 'Statut', ''].map((t) => h('th', null, t)))),
        h('tbody', null, items.map((a) => h('tr', null, h('td', null, h('div', { class: 't' }, a.name || '—'), h('div', { class: 'muted small' }, a.email)), h('td', null, a.roleLabel),
          h('td', { class: 'muted small' }, fmtDateTime(a.lastLoginAt)), h('td', null, a.active ? badge('active', 'Actif') : badge('suspended', 'Désactivé'), a.lockUntil && new Date(a.lockUntil) > new Date() ? h('div', { class: 'small', style: { color: 'var(--bad)' } }, 'Bloqué temporairement') : null),
          h('td', { class: 'right' }, btn('Modifier', () => editAdmin(a), 'sm')))))))));
  }

  // ═════════ Journal d'activité ═════════
  async function viewAudit(q) {
    const r = await api(`/audit?${new URLSearchParams({ ...q, page: q.page || 1 })}`);
    const upd = (patch) => setQuery('#/audit', { ...q, page: 1, ...patch });
    $content.replaceChildren(
      pageHead('Sécurité', 'Journal d’activité', [canEdit() ? h('a', { class: 'btn', href: `api/audit/export.csv?${new URLSearchParams(q)}` }, icon('download'), 'Exporter (Excel)') : null]),
      h('div', { class: 'toolbar' }, searchBox(q.q, (v) => upd({ q: v }), 'Libellé, e-mail, action…'),
        selectEl([['', 'Tous les auteurs'], ['admin', 'Administration'], ['member', 'Membres'], ['system', 'Système et visiteurs']], q.actorType, (v) => upd({ actorType: v })),
        selectEl([['', 'Tous les objets'], ['company', 'Entreprises'], ['member', 'Membres'], ['opportunity', 'Opportunités'], ['request', 'Mises en relation'], ['message', 'Messages'], ['settings', 'Paramètres'], ['admin', 'Administrateurs']], q.targetType, (v) => upd({ targetType: v }))),
      h('div', { class: 'card' }, r.items.length ? h('div', null, h('div', { class: 'table-wrap' }, h('table', { class: 'table' },
        h('thead', null, h('tr', null, ['Date', 'Auteur', 'Action', 'Détail', 'Pays', 'IP'].map((t) => h('th', null, t)))),
        h('tbody', null, r.items.map((a) => h('tr', null, h('td', { class: 'nowrap muted small' }, fmtDateTime(a.at)), h('td', null, a.actorEmail || (a.actorType === 'system' ? 'Système' : '—'), h('div', { class: 'muted small' }, { admin: 'Administration', member: 'Membre', system: 'Système' }[a.actorType])),
          h('td', null, actionLabel(a.action)), h('td', null, a.label), h('td', { class: 'muted small' }, a.country || ''), h('td', { class: 'mono muted' }, a.ip || '')))))),
        pager(r.page, r.pages, r.total, (p) => setQuery('#/audit', { ...q, page: p }))) : empty('Aucune activité enregistrée.', 'list')));
  }

  // ═════════ Mon compte ═════════
  async function viewAccount() {
    await reloadConfig();
    const sv = S.config.services;
    const name = h('input', { class: 'input', value: S.admin.name || '' });
    const cur = h('input', { class: 'input', type: 'password', autocomplete: 'current-password' });
    const next = h('input', { class: 'input', type: 'password', autocomplete: 'new-password' });
    const line = (ok, label, help) => h('li', null, h('span', { class: `status-dot ${ok ? 'on' : 'off'}` }), h('div', { class: 'grow' }, label, h('div', { class: 'help' }, help)), h('span', { class: 'small' }, ok ? 'Actif' : 'Inactif'));
    $content.replaceChildren(
      pageHead('Profil', 'Mon compte'),
      h('div', { class: 'grid g2' },
        card('Profil', h('div', { class: 'stack' }, h('dl', { class: 'kv' }, h('dt', null, 'E-mail'), h('dd', null, S.admin.email), h('dt', null, 'Rôle'), h('dd', null, S.admin.roleLabel)),
          h('label', { class: 'field' }, 'Nom affiché', name), btn('Enregistrer', async (b) => { const r = await guarded(b, () => api('/auth/profile', { method: 'PATCH', body: { name: name.value } })); if (r) { S.admin = r.admin; toast('Profil enregistré.'); layout(); route(); } }, 'sm', 'save'))),
        card('Changer de mot de passe', h('div', { class: 'stack' }, h('label', { class: 'field' }, 'Mot de passe actuel', cur), h('label', { class: 'field' }, 'Nouveau mot de passe', next),
          h('p', { class: 'help' }, '12 caractères minimum, avec majuscule, minuscule, chiffre et symbole. Vos autres sessions seront fermées.'),
          btn('Changer le mot de passe', async (b) => { const r = await guarded(b, () => api('/auth/password', { method: 'PUT', body: { currentPassword: cur.value, newPassword: next.value } })); if (r) { S.csrf = r.csrfToken; cur.value = ''; next.value = ''; toast('Mot de passe changé.'); } }, 'gold', 'shield'))),
        card('Services et sécurité', h('ul', { class: 'list-plain' },
          line(sv.cloudinary, 'Cloudinary', 'Logos, images et pièces justificatives (pièces privées).'),
          line(sv.mail, 'E-mails Brevo', 'Codes de connexion, décisions, mises en relation, réponses.'),
          line(sv.twoFactor, 'Double vérification des administrateurs', 'Code envoyé par e-mail après le mot de passe.'),
          line(sv.notify, 'Alertes aux administrateurs', 'E-mail à chaque fiche soumise ou message reçu (ADMIN_NOTIFY_EMAIL).'),
          line(sv.turnstile, 'Cloudflare Turnstile', 'Anti-robots sur l’inscription, les codes et le contact.'),
          line(sv.cloudflareLock, 'Verrou Cloudflare', 'Le serveur refuse toute requête qui ne passe pas par Cloudflare.'),
          line(sv.viaCloudflare, 'Cette connexion passe par Cloudflare', sv.country ? `Pays détecté : ${sv.country}` : 'Pays non détecté.'))),
        can('superadmin') ? card('Sauvegarde', h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Téléchargez toutes les données de la plateforme (entreprises, membres, contenus, paramètres) dans un fichier JSON.'),
          h('a', { class: 'btn', href: 'api/backup' }, icon('download'), 'Télécharger une sauvegarde'))) : null));
  }

  // ═════════ Démarrage ═════════
  window.addEventListener('hashchange', () => { if (S.csrf) route(); });
  (async () => {
    try {
      const r = await fetch('api/auth/me', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
      if (!r.ok) return showLogin();
      afterLogin(await r.json());
    } catch {
      showLogin('Serveur injoignable. Réessayez dans un instant.');
    }
    return undefined;
  })();
})();
