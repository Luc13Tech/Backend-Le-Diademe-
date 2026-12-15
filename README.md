# Le Diadème — Backend (API, sécurité et administration)

Serveur Node.js (Express + MongoDB + Cloudinary + Brevo), protégé par Cloudflare, de la plateforme du **club d’affaires Le Diadème** :
annuaire des entreprises membres, inscription des sociétés avec pièces justificatives, opportunités d’affaires, mises en relation,
statistiques de fréquentation, et **administration complète** servie sur un **lien secret à part**.

**Aucun sous-domaine.** Le site est sur le domaine du club ; le serveur garde son adresse Render ; l'administration est un lien secret à part.

```
Visiteurs / membres ──► https://ton-domaine.com (Cloudflare + Vercel) ──/api/*──► serveur Render ──► MongoDB Atlas · Cloudinary · Brevo
                                     (fichiers : envoi direct au serveur avec un jeton de 10 min)
Administrateurs ──────► https://<service>.onrender.com/<ADMIN_PATH>/   (lien secret, jamais affiché sur le site)
```

## Parcours d’inscription d’une entreprise (objectif principal)

1. **Inscription** (gratuite, ouverte à toute entreprise) : le responsable donne son nom, son e-mail, sa fonction et l’entreprise (raison sociale, secteur, pays, ville, contacts…). Le compte **et** la fiche de l’entreprise sont créés ; un code arrive par e-mail.
2. **Connexion par code** : l’espace membre s’ouvre (session de 30 jours).
3. **Fiche complète** : présentation FR/EN, services, dirigeant, réseaux, logo, couverture, galerie et **pièces justificatives** (RCCM, NINEA… — liste réglable dans l’administration).
4. **Soumission** : la plateforme vérifie ce qui manque, puis la fiche passe « en attente » et les administrateurs sont alertés par e-mail.
5. **Validation** par le club (ou refus motivé, corrigeable) : l’entreprise apparaît dans l’annuaire et le membre est prévenu par e-mail. Elle peut alors publier des opportunités et contacter les autres membres.

Le club peut aussi inscrire directement une entreprise depuis l’administration (membres fondateurs, consortium Hassaman State) et lui rattacher plus tard le compte de son responsable.

## Ce que fait la plateforme

| Côté | Fonctions |
|---|---|
| **Visiteurs** | Accueil « club d’affaires » (chiffres clés, consortium Hassaman State, entreprises à la une, secteurs, valeurs, annonces, actualités, événements), annuaire avec recherche et filtres, fiches entreprises (sans coordonnées si non connecté), formulaire de contact. |
| **Membres** | Inscription gratuite (compte + entreprise), connexion par **code e-mail** (sans mot de passe), fiche complète, logo, couverture, galerie, **pièces justificatives privées**, soumission à validation, opportunités, **mises en relation** avec les autres membres (e-mail transmis à l’entreprise). |
| **Administration** | Tableau de bord (visiteurs, pages vues, pays, appareils, sources, heures, inscriptions, fiches par statut/secteur/pays), **en direct** (visiteurs, membres et administrateurs connectés), validation / refus / suspension des fiches avec e-mail au membre, examen des pièces, mise en avant, badge vérifié, consortium, ordre d’affichage, comptes membres, opportunités, mises en relation, messages avec réponse par e-mail, **tous les contenus du site** (secteurs, valeurs, actualités, événements, annonces, pages, FAQ), **tous les paramètres** (identité, accueil, consortium, fondateur, contacts, réseaux, adhésion, SEO, maintenance), administrateurs et rôles, journal d’activité, exports Excel, sauvegarde complète. |

## Sécurité

- **Administration sur un lien secret à part** (pas de sous-domaine) : `https://<service>.onrender.com/<ADMIN_PATH>/`. Interface **et** API d’administration vivent sous ce seul chemin ; la racine du serveur et toute autre adresse répondent 404. Aucun lien depuis le site.
  - `ADMIN_ORIGIN` (facultatif, plus tard) : un **nom de domaine séparé**, réservé à l’administration ; sur toute autre adresse, l’administration n’existe pas (404).
  - `ADMIN_ALLOWED_COUNTRIES` (facultatif, ex. `SN,FR`) : pays autorisés (Cloudflare) ; ailleurs, 404.
- **Connexion administrateur** : mot de passe fort (bcrypt coût 12, 12 caractères min.), **code à 6 chiffres par e-mail** (double vérification), blocage 15 min après 5 échecs, **alerte e-mail à chaque connexion** (date, pays, IP), déconnexion après **30 min d’inactivité** (`ADMIN_IDLE_MINUTES`), session de 4 h maximum, cookie `__Host-` HttpOnly Secure SameSite=Strict, jeton **CSRF** sur chaque écriture, contrôle d’origine, rôles (super-administrateur, administrateur, modérateur).
- **Cloudflare** protège le domaine du site ; **Turnstile** anti-robots sur l’inscription, les codes et le contact. Le site relaie les appels vers le serveur avec un secret partagé (`PROXY_SECRET`) qui transmet l’adresse IP et le pays réels du visiteur (limites de débit, statistiques, journal).
- Verrou Cloudflare de l’origine (`CLOUDFLARE_ORIGIN_SECRET`) : disponible seulement si le serveur a un jour un nom de domaine passant par Cloudflare (une adresse `onrender.com` ne peut pas l’être).
- **Envoi des fichiers** directement au serveur avec un jeton personnel de 10 minutes (jamais par le cookie), jusqu’à 10 Mo.
- **Pièces justificatives privées** sur Cloudinary (type `authenticated`) : ouvertes uniquement par un lien signé valable 10 minutes ; chaque consultation est journalisée.
- **Fichiers vérifiés par leur contenu réel** (PDF, JPG, PNG, WebP) : un fichier renommé ou un SVG est refusé ; jamais écrit sur le disque.
- **Membres** : connexion par code e-mail (haché, 10 min, 5 essais), réponses identiques que le compte existe ou non, cookie HttpOnly séparé de l’administration.
- En-têtes : CSP stricte (aucun script externe ni en ligne), HSTS 2 ans + preload, `Permissions-Policy`, `Referrer-Policy: no-referrer`, `X-Frame-Options`, COOP ; API et administration non indexées.
- Filtres anti-injection NoSQL, validation de chaque champ, limites de débit par adresse réelle, champ piège anti-spam, journal d’activité de 2 ans, **aucune suppression définitive** (corbeille restaurable partout).
- `npm audit` : **0 vulnérabilité** au moment de la livraison.

## SEO (site public)

L’API fournit au site, pour chaque page, `seo: { title, description, image, canonical, alternates, jsonLd }` :
données structurées **schema.org** (Organization du club, WebSite, Organization de chaque entreprise membre `memberOf` le club, fil d’Ariane, NewsArticle, Event).
- `GET /api/public/sitemap.xml` — plan du site complet (accueil, annuaire, chaque entreprise validée, actualités, pages), versions FR/EN (`hreflang`).
- `GET /api/public/robots.txt` — robots du site (espace membre non indexé).

Côté Vercel, réécrire `/sitemap.xml` et `/robots.txt` vers ces deux adresses. Adresses du site attendues :
`/` · `/membres` · `/membres/<slug>` · `/opportunites` · `/adhesion` · `/actualites` · `/actualites/<slug>` · `/evenements` · `/pages/<clé>` · `/contact` · `/espace-membre` · `/connexion`.

## Mise en service

### 1. MongoDB Atlas
Cluster, utilisateur avec mot de passe fort, **Network Access** `0.0.0.0/0`, chaîne de connexion avec le nom de base : `…mongodb.net/diademe?retryWrites=true&w=majority`.

### 2. Cloudinary
**Dashboard → API Keys** : Cloud name, API Key, API Secret. Les fichiers sont rangés dans `diademe/…`.

### 3. Brevo
Clé API (**SMTP & API → API Keys**) et adresse d’expédition validée (**Senders**).

### 4. Render (service web)
Runtime **Node** · Build `npm install` · Start `npm start` · Health Check Path `/api/health` · région Frankfurt. Pas de domaine personnalisé : le service garde son adresse `…onrender.com`.
Variables d’environnement : voir `.env.example`. Générer les secrets :
```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"                       # JWT_SECRET
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"                       # PROXY_SECRET (même valeur dans Vercel)
node -e "console.log('gestion-' + require('node:crypto').randomBytes(12).toString('base64url'))"    # ADMIN_PATH
```

### 5. Cloudflare (domaine du site)
1. Le domaine du site pointe vers Vercel (enregistrements fournis par Vercel), proxy Cloudflare activé ; **SSL/TLS** en mode **Full (strict)**, **Always Use HTTPS**.
2. **Turnstile** : widget pour le domaine du site ; clé publique → `TURNSTILE_SITE_KEY`, clé secrète → `TURNSTILE_SECRET_KEY`.
3. Conseillé : **WAF** (règles gérées) et **Bot Fight Mode**.

### 6. Premier démarrage
S’il n’existe aucun administrateur, `ADMIN_EMAIL` / `ADMIN_PASSWORD` crée le **super-administrateur**. Les paramètres du club, 11 secteurs et 4 pages (vides, masquées) sont créés ; rien d’existant n’est écrasé.
Connectez-vous sur `https://<service>.onrender.com/<ADMIN_PATH>/`, puis **retirez `ADMIN_PASSWORD`** de Render.
Mot de passe oublié : `ADMIN_PASSWORD` + `ADMIN_RESET=true`, redémarrage, connexion, puis retirer ces deux variables.

### 7. Contrôle
```bash
npm run smoke-test -- https://<service>.onrender.com <ADMIN_PATH> https://ton-domaine.com
```

## Points d’accès pour le site public

Le site appelle ces adresses **sur son propre domaine** (`/api/...`), relayées vers Render avec `PROXY_SECRET` : le cookie de l’espace membre reste celui du site.
Envoi de fichiers : `GET /api/member/upload-token` puis envoi direct à `uploadUrl` avec `Authorization: Bearer <token>`.
Formulaires protégés : envoyer `turnstileToken` (et laisser vide le champ piège `website`).

| Méthode | Adresse | Rôle |
|---|---|---|
| GET | `/api/public/settings` | Paramètres publics du club (+ `turnstileSiteKey`) |
| GET | `/api/public/home?lang=fr` | Tout l’accueil en une requête (+ `seo`) |
| GET | `/api/public/sectors` | Secteurs et nombre d’entreprises |
| GET | `/api/public/companies?q=&sector=&country=&city=&consortium=1&featured=1&sort=name\|recent&page=` | Annuaire (cartes) |
| GET | `/api/public/companies/:slug` | Fiche (complète si membre connecté) + opportunités + `seo` |
| GET | `/api/public/opportunities?type=&sector=&q=&page=` · `/opportunities/:id` | Opportunités (détail réservé aux membres si l’annuaire est réservé) |
| GET | `/api/public/news` · `/news/:slug` · `/events?past=1` · `/pages/:key` · `/faq` | Contenus |
| GET | `/api/public/sitemap.xml` · `/robots.txt` · `/sitemap` | Référencement |
| POST | `/api/public/contact` | Message au club |
| POST | `/api/public/track` | Page vue `{ vid, path, ref, lang, w }` ; présence `{ …, ping: true }` toutes les 60 s |
| POST | `/api/member/register` | Inscription `{ name, email, phone, position, companyName, company: { sector, legalForm, country, city, address, phone, whatsapp, email, website, tagline, description, director }, lang, consent: true, turnstileToken }` → compte + fiche entreprise créés, code envoyé |
| POST | `/api/member/code` · `/api/member/verify` | Demande / vérification du code → session |
| GET/PATCH | `/api/member/me` | Mon compte, ma fiche, éléments manquants, pièces requises |
| POST | `/api/member/logout` · `/logout-all` | Déconnexion |
| GET/PUT | `/api/member/company` | Ma fiche |
| POST | `/api/member/company/submit` | Soumettre à validation |
| POST | `/api/member/company/logo` · `/cover` · `/gallery` (multipart `file`) | Images |
| POST/DELETE | `/api/member/company/documents` (multipart `file`, `kind`, `label`) · `/documents/:id` | Pièces justificatives |
| GET | `/api/member/company/documents/:id/url` | Lien signé (10 min) |
| GET | `/api/member/upload-token` | Jeton d’envoi direct des fichiers (10 min) |
| GET/POST/PUT/DELETE | `/api/member/opportunities` (+ `/:id/close`) | Mes opportunités |
| GET/POST/PATCH | `/api/member/requests?box=inbox\|sent` · `/requests/:id` | Mises en relation |

## Organisation

```
admin/            interface d'administration (HTML, CSS, JS sans dépendance) — servie sous /<ADMIN_PATH>/
script/           createAdmin, smoke-test
src/config/       environnement, MongoDB, Cloudinary
src/middleware/   Cloudflare, sessions et rôles, limites, fichiers, erreurs, assainissement
src/models/       Company, Member, Opportunity, BusinessRequest, ContactMessage, contenus, Settings, statistiques, journal
src/routes/       site (public + membre), administration (auth, entreprises, membres, activité, contenus, système)
src/services/     e-mails, médias, statistiques, SEO, sessions, codes, journal, démarrage
src/utils/        validation, CSV, slugs, pays, mots de passe
```

## Dossier institutionnel (page « Le club »)

Au démarrage, le serveur intègre une seule fois le dossier institutionnel du club (`src/data/dossier.js`) :
les 21 sections de la page « Le club », la charte des membres (page « Charte » et paramètre d'adhésion),
les cinq valeurs de l'accueil, la signature du club et les secteurs prioritaires. Un contenu déjà saisi
dans l'administration n'est jamais remplacé. Tout reste modifiable dans **Administration → Page « Le club »**.
Les entreprises ont une **catégorie de membre** (entrepreneur, entreprise, porteur de projet, expert,
investisseur, partenaire international, membre d'honneur) et chaque opportunité un **niveau** du Comité des
Opportunités (idée → projet en exécution).

## Traduction automatique en anglais

Quand un contenu est enregistré sans version anglaise (actualité, événement, annonce, page, paramètres,
fiche ou opportunité d'une entreprise), le serveur remplit seul les champs anglais vides, en arrière-plan,
avec le service gratuit MyMemory (api.mymemory.translated.net). Un texte anglais saisi à la main n'est jamais
remplacé ; une traduction automatique est refaite si le texte français change. Au démarrage, tout ce qui n'a
pas encore d'anglais est complété. Variables facultatives : `AUTO_TRANSLATE=false` pour désactiver,
`TRANSLATE_EMAIL` pour l'adresse de contact transmise au service (par défaut la première de ADMIN_NOTIFY_EMAIL),
qui relève la limite gratuite à 50 000 caractères par jour.
