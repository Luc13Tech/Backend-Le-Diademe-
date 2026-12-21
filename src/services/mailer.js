import { env } from '../config/env.js';
import { getSettings } from './settingsService.js';

/**
 * E-mails envoyés par Brevo (API HTTP). Variables Render : BREVO_API_KEY, MAIL_FROM (adresse validée
 * dans Brevo), MAIL_FROM_NAME. Sans clé, aucun e-mail ne part.
 */
export const mailEnabled = () => Boolean(env.mail.apiKey && env.mail.from);

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nl2br = (s) => esc(s).replace(/\n/g, '<br>');

export async function sendMail({ to, name, subject, html, text, replyTo }) {
  if (!mailEnabled()) throw new Error('E-mail non configuré (BREVO_API_KEY / MAIL_FROM).');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.mail.apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({
        sender: { email: env.mail.from, name: env.mail.fromName },
        to: (Array.isArray(to) ? to : [to]).map((email) => ({ email, ...(name ? { name } : {}) })),
        ...(replyTo ? { replyTo: { email: replyTo } } : {}),
        subject,
        htmlContent: html,
        textContent: text,
      }),
      signal: ctrl.signal,
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => '');
      throw new Error(`Brevo ${res.status} ${detail.slice(0, 200)}`);
    }
  } finally {
    clearTimeout(timer);
  }
}

/** Gabarit « Le Diadème » : noir profond, or et ivoire. */
async function layout({ title, paragraphs = [], code, button, footerNote }) {
  const s = await getSettings().catch(() => null);
  const club = s?.club?.name || 'Le Diadème';
  const c = s?.contact || {};
  const contactLine = [env.siteUrl.replace(/^https:\/\//, ''), c.phone, c.whatsapp ? `WhatsApp ${c.whatsapp}` : ''].filter(Boolean).join(' · ');
  const html = `<!doctype html><html><body style="margin:0;background:#f5f1e8;font-family:Georgia,'Times New Roman',serif;color:#1d1b16">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f1e8;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff">
<tr><td style="background:#0e0f12;padding:24px 32px;border-bottom:3px solid #c6a052"><table role="presentation" cellpadding="0" cellspacing="0"><tr>${env.siteUrl ? `<td style="padding-right:16px"><div style="width:54px;height:54px;border-radius:12px;background:#faf7f0;text-align:center"><img src="${esc(env.siteUrl)}/logo-embleme.png" alt="" width="36" style="margin-top:4px;height:auto"></div></td>` : ''}<td><div style="font-size:26px;color:#f5f1e8;letter-spacing:.04em">${esc(club)}</div><div style="font-size:12px;letter-spacing:.32em;text-transform:uppercase;color:#c6a052;margin-top:4px">Club d’affaires</div></td></tr></table></td></tr>
<tr><td style="padding:28px 32px 6px;font-size:20px;color:#0e0f12">${esc(title)}</td></tr>
${paragraphs.map((p) => `<tr><td style="padding:8px 32px;font-size:15px;line-height:1.7">${nl2br(p)}</td></tr>`).join('')}
${code ? `<tr><td style="padding:18px 32px"><div style="font-size:34px;letter-spacing:.34em;font-weight:bold;color:#0e0f12;background:#f5f1e8;border:1px solid #e4d6b4;padding:16px 0;text-align:center">${esc(code)}</div></td></tr>` : ''}
${button?.url ? `<tr><td style="padding:16px 32px"><a href="${esc(button.url)}" style="display:inline-block;background:#c6a052;color:#0e0f12;text-decoration:none;padding:13px 26px;font-size:14px;letter-spacing:.08em;text-transform:uppercase">${esc(button.label)}</a></td></tr>` : ''}
${footerNote ? `<tr><td style="padding:10px 32px 24px;font-size:12px;line-height:1.6;color:#6d665a">${nl2br(footerNote)}</td></tr>` : '<tr><td style="padding:12px"></td></tr>'}
<tr><td style="padding:16px 32px;background:#0e0f12;color:#cfc6b4;font-size:12px;line-height:1.6">${esc(club)}${contactLine ? ` · ${esc(contactLine)}` : ''}</td></tr>
</table></td></tr></table></body></html>`;
  const text = [title, ...paragraphs, code ? `\n${code}\n` : '', button?.url ? `${button.label} : ${button.url}` : '', footerNote || '', `— ${club}`].filter(Boolean).join('\n\n');
  return { html, text };
}

const T = {
  fr: {
    codeSubject: (c) => `Votre code de connexion : ${c}`,
    codeTitle: 'Votre code de connexion',
    codeBody: (n) => `Bonjour${n ? ` ${n}` : ''},\nVoici votre code pour accéder à votre espace membre.`,
    codeNote: 'Ce code est valable 10 minutes. Si vous n’êtes pas à l’origine de cette demande, ignorez cet e-mail.',
    open: 'Ouvrir mon espace',
  },
  en: {
    codeSubject: (c) => `Your sign-in code: ${c}`,
    codeTitle: 'Your sign-in code',
    codeBody: (n) => `Hello${n ? ` ${n}` : ''},\nHere is your code to access your member area.`,
    codeNote: 'This code is valid for 10 minutes. If you did not request it, simply ignore this e-mail.',
    open: 'Open my area',
  },
};
const t = (l) => T[l] || T.fr;

export async function sendMemberCode({ to, name, code, lang }) {
  const x = t(lang);
  const { html, text } = await layout({ title: x.codeTitle, paragraphs: [x.codeBody(name)], code, footerNote: x.codeNote });
  return sendMail({ to, name, subject: x.codeSubject(code), html, text });
}

export async function sendAdminCode({ to, code }) {
  const { html, text } = await layout({
    title: 'Code de connexion à l’administration',
    paragraphs: ['Une connexion à l’administration de la plateforme vient d’être demandée avec votre mot de passe.'],
    code,
    footerNote: 'Valable 10 minutes. Si ce n’est pas vous, changez immédiatement votre mot de passe.',
  });
  return sendMail({ to, subject: `Administration — code ${code}`, html, text });
}

/** Décision sur la fiche d'une entreprise (validée, refusée, suspendue). */
export async function sendCompanyDecision({ to, name, company, status, reason, lang }) {
  const fr = {
    approved: [`La fiche de « ${company} » est validée`, `Bonjour${name ? ` ${name}` : ''},\nVotre entreprise « ${company} » est désormais membre du club et visible dans l’annuaire. Vous pouvez publier des opportunités et entrer en relation avec les autres membres.`],
    rejected: [`La fiche de « ${company} » n’a pas été validée`, `Bonjour${name ? ` ${name}` : ''},\nAprès examen, la fiche de « ${company} » n’a pas pu être validée.${reason ? `\n\nMotif : ${reason}` : ''}\n\nVous pouvez la corriger depuis votre espace et la soumettre à nouveau.`],
    suspended: [`La fiche de « ${company} » est suspendue`, `Bonjour${name ? ` ${name}` : ''},\nLa fiche de « ${company} » est temporairement retirée de l’annuaire.${reason ? `\n\nMotif : ${reason}` : ''}\n\nContactez le club pour plus d’informations.`],
  };
  const en = {
    approved: [`“${company}” has been approved`, `Hello${name ? ` ${name}` : ''},\nYour company “${company}” is now a member of the club and listed in the directory.`],
    rejected: [`“${company}” was not approved`, `Hello${name ? ` ${name}` : ''},\nAfter review, the profile of “${company}” could not be approved.${reason ? `\n\nReason: ${reason}` : ''}\n\nYou can update it from your area and submit it again.`],
    suspended: [`“${company}” is suspended`, `Hello${name ? ` ${name}` : ''},\nThe profile of “${company}” has been temporarily removed from the directory.${reason ? `\n\nReason: ${reason}` : ''}`],
  };
  const [title, body] = (lang === 'en' ? en : fr)[status] || fr[status];
  const { html, text } = await layout({ title, paragraphs: [body], button: env.siteUrl ? { url: `${env.siteUrl}/espace-membre`, label: t(lang).open } : null });
  return sendMail({ to, name, subject: title, html, text });
}

/** « Votre entreprise est validée » : envoyé automatiquement au compte membre dès la validation. */
export async function sendCompanyApproved({ to, name, company, slug, lang }) {
  const club = (await getSettings().catch(() => null))?.club?.name || 'Le Diadème';
  const site = env.siteUrl || '';
  const hello = lang === 'en' ? `Hello${name ? ` ${name}` : ''},` : `Bonjour${name ? ` ${name}` : ''},`;
  const fr = {
    subject: `Félicitations : « ${company} » est validée par ${club}`,
    title: `Votre entreprise est validée`,
    paragraphs: [
      `${hello}\nBonne nouvelle : la fiche de votre entreprise « ${company} » a été validée par le club. Elle fait désormais partie des membres de ${club} et apparaît dans l’annuaire.`,
      `Dès maintenant, vous pouvez :\n• publier vos opportunités d’affaires ;\n• être contacté par les autres membres et entrer en relation avec eux ;\n• mettre à jour votre fiche (logo, présentation, galerie) depuis votre espace membre.`,
      `Bienvenue dans le club !`,
    ],
    button: 'Voir ma fiche dans l’annuaire',
    note: site ? `Votre espace membre : ${site}/espace-membre\nConnexion avec un code envoyé à cette adresse e-mail, sans mot de passe.` : '',
  };
  const en = {
    subject: `Congratulations: “${company}” has been approved by ${club}`,
    title: 'Your company has been approved',
    paragraphs: [
      `${hello}\nGood news: the profile of your company “${company}” has been approved by the club. It is now a member of ${club} and listed in the directory.`,
      `From now on, you can:\n• publish your business opportunities;\n• be contacted by other members and connect with them;\n• update your profile (logo, presentation, gallery) from your member area.`,
      'Welcome to the club!',
    ],
    button: 'See my company in the directory',
    note: site ? `Your member area: ${site}/espace-membre\nSign in with a code sent to this e-mail address, no password needed.` : '',
  };
  const m = lang === 'en' ? en : fr;
  const url = site ? (slug ? `${site}/membres/${encodeURIComponent(slug)}` : `${site}/espace-membre`) : '';
  const { html, text } = await layout({ title: m.title, paragraphs: m.paragraphs, button: url ? { url, label: m.button } : null, footerNote: m.note });
  return sendMail({ to, name, subject: m.subject, html, text });
}

/** Traduction des éléments manquants d'une fiche (libellés produits en français par le serveur). */
const MISSING_EN = {
  'Raison sociale': 'Company name', 'Secteur d’activité': 'Business sector', Pays: 'Country', Ville: 'City',
  'Téléphone ou WhatsApp': 'Phone or WhatsApp', 'E-mail de l’entreprise': 'Company e-mail',
  'Présentation (40 caractères minimum)': 'Company description (at least 40 characters)', Logo: 'Logo',
};
const missingEn = (m) => (m.startsWith('Pièce : ') ? `Document: ${m.slice(8)}` : MISSING_EN[m] || m);

/** Rappel : finir de remplir la fiche pour devenir membre du club. */
export async function sendCompletionReminder({ to, name, company, missing = [], status, lang, note }) {
  const en = lang === 'en';
  const list = missing.length ? missing.map((m) => `•  ${en ? missingEn(m) : m}`).join('\n') : '';
  const title = en ? `Complete the profile of “${company}” to join the club` : `Finalisez la fiche de « ${company} » pour rejoindre le club`;
  const hello = en ? `Hello${name ? ` ${name}` : ''},` : `Bonjour${name ? ` ${name}` : ''},`;
  const intro = en
    ? `Thank you for registering “${company}” on Le Diadème platform. Your company is not yet counted among the club’s members: its profile still has to be completed and submitted to the club for validation.`
    : `Merci d’avoir inscrit « ${company} » sur la plateforme du club Le Diadème. Votre entreprise n’est pas encore comptée parmi les membres du club : sa fiche doit encore être complétée puis soumise au club pour validation.`;
  const rejected = status === 'rejected'
    ? (en ? 'Your profile was sent back for changes: please update it and submit it again.' : 'Votre fiche vous a été renvoyée pour corrections : merci de la mettre à jour puis de la soumettre à nouveau.')
    : '';
  const todo = list ? `${en ? 'Still to complete:' : 'Il reste à compléter :'}\n${list}` : '';
  const steps = en
    ? 'Sign in to your member area with your e-mail address (a code is sent to you), complete the missing information, then click “Submit my profile to the club”. Membership is free.'
    : 'Connectez-vous à votre espace membre avec votre adresse e-mail (un code vous est envoyé), complétez les informations manquantes, puis cliquez sur « Soumettre ma fiche au club ». L’adhésion est gratuite.';
  const paragraphs = [hello, intro, rejected, todo, note ? (en ? `Message from the club:\n${note}` : `Message du club :\n${note}`) : '', steps].filter(Boolean);
  const { html, text } = await layout({
    title,
    paragraphs,
    button: env.siteUrl ? { url: `${env.siteUrl}/espace-membre`, label: en ? 'Complete my profile' : 'Compléter ma fiche' } : null,
    footerNote: en ? 'Need help? Simply reply to this e-mail.' : 'Besoin d’aide ? Répondez simplement à cet e-mail.',
  });
  const replyTo = env.mail.notify[0] || undefined;
  return sendMail({ to, name, subject: title, html, text, ...(replyTo ? { replyTo } : {}) });
}

/** Alerte aux administrateurs : nouvelle fiche soumise, nouveau message… */
export async function notifyAdmins(subject, lines) {
  if (!mailEnabled() || !env.mail.notify.length) return;
  const { html, text } = await layout({ title: subject, paragraphs: lines, button: { url: `${env.admin.origin}/${env.admin.path}/`, label: 'Ouvrir l’administration' } });
  await sendMail({ to: env.mail.notify, subject: `[Administration] ${subject}`, html, text });
}

/** Mise en relation : prévient l'entreprise destinataire. */
export async function sendBusinessRequest({ to, toCompany, fromCompany, fromName, subject, message, replyTo, ref }) {
  const { html, text } = await layout({
    title: `Nouvelle demande de mise en relation`,
    paragraphs: [`« ${fromCompany} » (${fromName}) souhaite entrer en relation avec « ${toCompany} ».`, `Objet : ${subject}`, message],
    button: env.siteUrl ? { url: `${env.siteUrl}/espace-membre`, label: 'Voir dans mon espace' } : null,
    footerNote: `Référence ${ref}. Répondez directement à cet e-mail pour écrire à ${fromName}.`,
  });
  return sendMail({ to, subject: `Mise en relation : ${subject}`, html, text, replyTo });
}

/** Réponse de l'administration à un message de contact. */
export async function sendReply({ to, name, subject, body }) {
  const { html, text } = await layout({ title: subject, paragraphs: [`Bonjour${name ? ` ${name}` : ''},`, body] });
  return sendMail({ to, name, subject, html, text });
}

/** Alerte de sécurité : nouvelle connexion à l'administration. */
export async function sendLoginAlert({ to, when, country, ip, agent }) {
  const { html, text } = await layout({
    title: 'Nouvelle connexion à l’administration',
    paragraphs: [`Une connexion à votre compte d’administration vient d’avoir lieu.`, `Date : ${when}\nPays : ${country || 'inconnu'}\nAdresse IP : ${ip || 'inconnue'}\nNavigateur : ${agent || 'inconnu'}`],
    footerNote: 'Si ce n’est pas vous, changez immédiatement votre mot de passe et prévenez le super-administrateur.',
  });
  return sendMail({ to, subject: 'Alerte : connexion à l’administration', html, text });
}
