/**
 * Contenu du dossier institutionnel « LE DIADÈME — Club d'affaires, d'influence et de développement de projets ».
 * Repris tel quel, section par section, dans la page « Le club » du site (modifiable ensuite dans l'administration).
 *
 * Format des listes (champs items / items2) : un élément par ligne ; « | » sépare le titre du texte ;
 * « ; » sépare les puces d'un troisième bloc facultatif. Exemple : « Industrie | Développement industriel… ».
 */
const fr = (s) => ({ fr: s, en: '' });
const lines = (...a) => a.join('\n');

export const DOSSIER_SECTIONS = [
  {
    key: 'couverture',
    layout: 'cover',
    number: '',
    kicker: fr('Dossier institutionnel'),
    title: fr('Le Diadème'),
    intro: fr('Club d’affaires, d’influence et de développement de projets'),
    quote: fr('Interconnexion. Structuration d’opportunités. Développement de projets.'),
    body: fr(lines('Sénégal • Afrique de l’Ouest • International', 'Fondateur — Pape Assane NDOYE')),
  },
  {
    key: 'symbole',
    layout: 'statement',
    kicker: fr('Un symbole, une philosophie'),
    title: fr('Un symbole, une philosophie'),
    body: fr(lines(
      'Le Diadème est constitué de plusieurs éléments qui, une fois réunis, forment un objet symbolique et précieux.',
      'Un symbole de distinction, de royauté et de pouvoir : porter un diadème signifie, historiquement, une position de leadership et de prestige.'
    )),
    quote: fr('La réussite individuelle peut devenir une réussite collective lorsque les bonnes personnes sont réunies autour des bonnes opportunités.'),
  },
  {
    key: 'preambule',
    layout: 'text',
    number: '01',
    kicker: fr('Préambule'),
    title: fr('Une réponse à l’économie des alliances'),
    body: fr(lines(
      'L’économie moderne repose de plus en plus sur la capacité des acteurs à créer des alliances, à mutualiser leurs compétences et à accéder rapidement aux bonnes ressources.',
      'Un projet peut disposer d’un excellent potentiel, mais nécessiter simultanément une expertise technique, un financement, des équipements, des partenaires industriels, un accès au marché et des relations institutionnelles.'
    )),
    quote: fr('C’est dans cette logique qu’est créé LE DIADÈME, un Club d’Affaires — une plateforme relationnelle destinée à réunir, dans un même écosystème, les acteurs capables de contribuer à la création et au développement de projets à fort potentiel.'),
  },
  {
    key: 'identite',
    layout: 'table',
    number: '02',
    kicker: fr('Identité'),
    title: fr('Identité du Diadème'),
    items: fr(lines(
      'Nom | Le Diadème',
      'Nature | Club d’Affaires (plateforme relationnelle), d’Influence et de Développement de Projets',
      'Zone d’intervention | Sénégal — Afrique de l’Ouest — Afrique — International',
      'Positionnement | Un réseau privé et sélectif réunissant des acteurs économiques, techniques, financiers et institutionnels autour d’une ambition commune : créer des synergies capables d’accélérer le développement des entreprises et la réalisation de projets structurants.'
    )),
  },
  {
    key: 'symbolique',
    layout: 'figure',
    number: '03',
    kicker: fr('Symbolique'),
    title: fr('La symbolique du Diadème'),
    body: fr(lines(
      'Un diadème est constitué de plusieurs éléments précieux qui, réunis, forment un ensemble d’exception. Cette philosophie constitue l’identité du club.',
      'Chaque membre représente une valeur, une compétence, une relation ou une ressource. Pris individuellement, chaque élément possède sa propre valeur. Réunis autour d’une vision commune, ces éléments constituent une force collective.'
    )),
    items: fr(lines('Un réseau de compétences.', 'Un réseau de relations.', 'Un réseau d’opportunités.', 'Une force collective.')),
  },
  {
    key: 'vision',
    layout: 'grid',
    number: '04',
    kicker: fr('Vision'),
    title: fr('Notre vision'),
    intro: fr('Faire du Diadème une plateforme de référence en Afrique de l’Ouest pour la connexion entre les acteurs clés de l’écosystème économique :'),
    items: fr(lines(
      'Porteurs de projets', 'Entreprises', 'Investisseurs', 'Institutions financières', 'Experts', 'Ingénieurs',
      'Architectes', 'Industriels', 'Développeurs', 'Donneurs d’ordres', 'Grands groupes internationaux', 'Partenaires institutionnels'
    )),
    body: fr('Notre ambition est de contribuer à l’émergence d’un écosystème économique africain plus connecté, plus compétitif et plus ouvert sur l’international.'),
  },
  {
    key: 'mission',
    layout: 'mission',
    number: '05',
    kicker: fr('Mission'),
    title: fr('Notre mission'),
    intro: fr('Connecter ◆ Structurer ◆ Faciliter ◆ Accompagner ◆ Développer'),
    quote: fr('Le club facilite la rencontre entre les besoins et les solutions.'),
    itemsTitle: fr('Un porteur de projet recherche'),
    items: fr(lines('financement', 'expertise', 'technologie', 'équipements', 'partenaires', 'marchés')),
    items2Title: fr('Le Diadème recherche dans son écosystème'),
    items2: fr(lines('l’expert', 'l’investisseur', 'le partenaire industriel', 'le fournisseur', 'le donneur d’ordre', 'le groupe international / la compétence nécessaire')),
  },
  {
    key: 'objectifs',
    layout: 'steps',
    number: '06',
    kicker: fr('Objectifs'),
    title: fr('Nos objectifs stratégiques'),
    items: fr(lines(
      'Créer un réseau économique de haut niveau | Réunir des décideurs, entrepreneurs et experts capables de créer des opportunités.',
      'Faciliter la réalisation des projets | Mettre les porteurs de projets en relation avec les ressources nécessaires.',
      'Favoriser les investissements | Faciliter les connexions entre projets et investisseurs.',
      'Attirer les groupes internationaux | Créer un environnement permettant aux entreprises étrangères d’identifier des partenaires locaux fiables.',
      'Développer les partenariats | Favoriser les alliances commerciales, industrielles et technologiques.',
      'Encourager l’innovation | Créer un espace de réflexion autour des nouvelles technologies et des nouveaux modèles économiques.',
      'Participer au développement économique | Contribuer au développement de l’industrie, des infrastructures et des secteurs stratégiques.'
    )),
  },
  {
    key: 'secteurs',
    layout: 'cards',
    number: '07',
    kicker: fr('Secteurs'),
    title: fr('Les secteurs prioritaires'),
    items: fr(lines(
      'Industrie | Développement industriel, équipements, production et transformation.',
      'Infrastructures | Routes, ponts, bâtiments, infrastructures publiques et privées.',
      'BTP & Immobilier | Construction, promotion, ingénierie et développement immobilier.',
      'Énergie | Électricité, énergies renouvelables, hydrocarbures et solutions énergétiques.',
      'Mines | Exploitation minière, équipements, logistique et services miniers.',
      'Agriculture | Production, transformation, stockage et agro-industrie.',
      'Logistique & Transport | Transport terrestre, maritime, aérien et solutions logistiques.',
      'Technologie | Digitalisation, logiciels, intelligence artificielle, télécommunications.',
      'Finance | Investissement, financement de projets et structuration financière.',
      'Commerce international | Import-export, représentation commerciale, développement de marchés.'
    )),
    ctaLabel: fr('Voir les entreprises membres'),
    ctaLink: '/membres',
  },
  {
    key: 'membres',
    layout: 'cards',
    number: '08',
    kicker: fr('Membres'),
    title: fr('Les membres du Diadème'),
    items: fr(lines(
      'Entrepreneurs | Dirigeants et chefs d’entreprise souhaitant développer leurs activités.',
      'Entreprises | Entreprises nationales et internationales recherchant opportunités et partenaires.',
      'Porteurs de projets | Entrepreneurs disposant de projets nécessitant accompagnement, financement ou partenaires.',
      'Experts | Architectes, ingénieurs, développeurs, juristes, consultants, experts financiers, bureaux d’études.',
      'Investisseurs | Investisseurs privés, fonds, family offices, banques, institutions financières.',
      'Partenaires internationaux | Représentants de groupes internationaux souhaitant accéder au marché africain.',
      'Membres d’honneur | Personnalités reconnues pour leur expérience, contribution économique ou influence.'
    )),
    ctaLabel: fr('Inscrire mon entreprise'),
    ctaLink: '/adhesion',
  },
  {
    key: 'synergie',
    layout: 'equation',
    number: '09',
    kicker: fr('Modèle'),
    title: fr('Le modèle de synergie'),
    intro: fr('Le Diadème repose sur une équation simple :'),
    items: fr(lines('Projet + Expertise + Financement + Relations + Marché = Opportunité', 'Opportunité + Structuration + Partenariat = Projet réalisable')),
    quote: fr('Le club ne cherche donc pas uniquement à favoriser les rencontres. Il cherche à créer des connexions utiles et mesurables.'),
  },
  {
    key: 'reunions',
    layout: 'steps',
    number: '10',
    kicker: fr('Fonctionnement'),
    title: fr('Les réunions hebdomadaires'),
    intro: fr('Les réunions hebdomadaires constituent le cœur du fonctionnement du club.'),
    items: fr(lines(
      'Networking | Présentation des nouveaux membres et échanges professionnels.',
      'Opportunités | Présentation des opportunités commerciales et investissements.',
      'Projets | Présentation de projets sélectionnés.',
      'Expertise | Intervention d’un expert sur une problématique particulière.',
      'Business Connection | Identification des membres susceptibles de collaborer.',
      'Suivi | Évaluation des démarches engagées lors des précédentes réunions.'
    )),
  },
  {
    key: 'gouvernance',
    layout: 'split',
    number: '11',
    kicker: fr('Gouvernance'),
    title: fr('Comité Directeur & organigramme'),
    itemsTitle: fr('Organigramme'),
    items: fr(lines('Assemblée des membres', 'Président / Fondateur', 'Comité Directeur', 'Secrétariat Général')),
    body: fr('Le Comité Directeur constitue l’organe stratégique du Diadème : direction générale, stratégie, orientations, programme annuel, relations institutionnelles, sélection des partenaires et représentation du club.'),
    items2Title: fr('Commissions'),
    items2: fr(lines(
      'Développement des Affaires | Opportunités, partenariats, business development',
      'Projets & Investissements | Analyse, structuration, accompagnement',
      'Finance | Banques, investisseurs, financement',
      'Expertise & Innovation | Experts, technologies, ingénierie',
      'Relations Internationales | Groupes étrangers, missions économiques, partenariats',
      'Communication & Événementiel | Image, communication, afterworks, conférences',
      'Éthique & Confidentialité | Déontologie, confidentialité, conflits d’intérêts'
    )),
  },
  {
    key: 'comite-opportunites',
    layout: 'timeline',
    number: '12',
    kicker: fr('Évaluation'),
    title: fr('Le Comité des Opportunités'),
    intro: fr('Sa mission est d’étudier les projets et opportunités soumis par les membres. Chaque opportunité peut être classée selon cinq niveaux, permettant de mesurer concrètement l’efficacité du réseau.'),
    items: fr(lines(
      'Idée | Opportunité initiale.',
      'Projet | Projet identifié et défini.',
      'Projet structuré | Études, partenaires et modèle économique identifiés.',
      'Projet financé | Financement identifié ou en cours de finalisation.',
      'Projet en exécution | Contrats signés et réalisation engagée.'
    )),
    ctaLabel: fr('Voir les opportunités'),
    ctaLink: '/opportunites',
  },
  {
    key: 'diademe-connect',
    layout: 'split',
    number: '13',
    kicker: fr('Digital'),
    title: fr('Diadème Connect'),
    intro: fr('À moyen terme, le club pourra développer une plateforme numérique interne permettant de centraliser :'),
    items: fr(lines(
      'les profils des membres', 'leurs expertises', 'leurs entreprises', 'leurs projets', 'les besoins de financement',
      'les opportunités commerciales', 'les appels à partenaires', 'les offres de services', 'les opportunités internationales'
    )),
    items2Title: fr('Un membre pourra rechercher directement dans le réseau :'),
    items2: fr(lines(
      '« Je recherche un investisseur pour un projet industriel. »',
      '« Je recherche un ingénieur spécialisé dans les infrastructures. »',
      '« Je recherche un partenaire international pour développer ce projet en Afrique de l’Ouest. »'
    )),
    ctaLabel: fr('Rejoindre la plateforme'),
    ctaLink: '/adhesion',
  },
  {
    key: 'evenements',
    layout: 'columns',
    number: '14',
    kicker: fr('Événements'),
    title: fr('Afterworks, forums & missions'),
    items: fr(lines(
      'Les Afterworks | Rencontres professionnelles à forte valeur ajoutée réunissant dirigeants, investisseurs, décideurs, experts, représentants de groupes internationaux et institutions, autour d’un thème stratégique. | Investir dans les infrastructures africaines ; Les opportunités de l’industrie minière ; Financer les grands projets en Afrique de l’Ouest',
      'Le Forum Économique | Une fois par an : un événement réunissant les principaux acteurs de l’écosystème pour présenter des projets, rencontrer des investisseurs, accueillir des groupes internationaux et organiser des rencontres B2B. | Présenter des innovations ; Créer des partenariats ; Rencontres B2B ciblées',
      'Missions & voyages d’affaires | Missions économiques au Sénégal, en Afrique et à l’international, préparées autour d’un programme précis et d’objectifs mesurables. | Rencontrer investisseurs et industriels ; Négocier des partenariats ; Développer de nouveaux marchés'
    )),
    ctaLabel: fr('Voir l’agenda du club'),
    ctaLink: '/evenements',
  },
  {
    key: 'reseau-international',
    layout: 'timeline',
    number: '15',
    kicker: fr('Expansion'),
    title: fr('Le réseau international'),
    intro: fr('Le Diadème pourra progressivement développer un réseau de représentants ou partenaires dans plusieurs pays, facilitant les échanges entre entreprises africaines et partenaires internationaux.'),
    items: fr(lines('Diadème Sénégal', 'Diadème Afrique de l’Ouest', 'Diadème Afrique', 'Diadème International')),
    quote: fr('Cette organisation permettra de faciliter les échanges entre entreprises africaines et partenaires internationaux.'),
  },
  {
    key: 'charte-ethique',
    layout: 'cards',
    number: '16',
    kicker: fr('Éthique'),
    title: fr('Charte éthique'),
    intro: fr('Chaque membre du Diadème s’engage à respecter :'),
    items: fr(lines(
      'Confidentialité | Protéger les informations confidentielles communiquées dans le cadre du club.',
      'Intégrité | Agir avec honnêteté et professionnalisme.',
      'Respect | Respecter les autres membres et leurs intérêts.',
      'Non-contournement | Respecter les relations et introductions réalisées dans le cadre du club.',
      'Réciprocité | Contribuer au développement de la communauté.',
      'Responsabilité | Respecter ses engagements professionnels.'
    )),
  },
  {
    key: 'modele-economique',
    layout: 'split',
    number: '17',
    kicker: fr('Modèle économique'),
    title: fr('Modèle économique & programme annuel'),
    itemsTitle: fr('Sources de revenus'),
    items: fr(lines(
      'Droit d’entrée', 'Cotisation annuelle', 'Adhésion entreprise', 'Sponsoring & partenariats',
      'Événements & conférences', 'Missions économiques', 'Services aux membres', 'Accompagnement de projets'
    )),
    items2Title: fr('Programme annuel'),
    items2: fr(lines(
      'Chaque semaine | Réunion stratégique des membres',
      'Chaque mois | Afterwork du Diadème',
      'Chaque trimestre | Forum thématique ou rencontre avec un grand groupe',
      'Deux fois par an | Mission économique nationale ou internationale',
      'Une fois par an | Grand Forum Économique du Diadème'
    )),
  },
  {
    key: 'performance',
    layout: 'split',
    number: '18',
    kicker: fr('Performance & valeur'),
    title: fr('Indicateurs de performance & valeur du Diadème'),
    itemsTitle: fr('Indicateurs proposés'),
    items: fr(lines(
      'Membres actifs', 'Projets présentés', 'Mises en relation', 'Partenariats conclus', 'Investissements mobilisés',
      'Contrats générés', 'Groupes internationaux accueillis', 'Missions économiques', 'Projets financés', 'Volume d’affaires généré'
    )),
    items2Title: fr('Cinq valeurs'),
    items2: fr(lines(
      'Relations | Accès à un réseau qualifié.',
      'Expertise | Accès à des compétences spécialisées.',
      'Opportunités | Accès à des projets et marchés.',
      'Financement | Connexion avec des partenaires financiers.',
      'International | Ouverture vers les marchés et groupes internationaux.'
    )),
  },
  {
    key: 'philosophie',
    layout: 'pillars',
    number: '19',
    kicker: fr('Philosophie'),
    title: fr('Notre philosophie & notre ambition'),
    quote: fr('La réussite individuelle peut devenir une réussite collective lorsque les bonnes personnes sont réunies autour des bonnes opportunités.'),
    body: fr('Nous croyons que l’Afrique dispose de talents, d’entrepreneurs, de capitaux, de ressources et d’opportunités considérables. Le défi consiste souvent à connecter ces forces. Le Diadème a vocation à devenir l’un des espaces où cette connexion devient possible.'),
    items: fr(lines(
      'Réunir | les acteurs les plus pertinents',
      'Connecter | les compétences et les opportunités',
      'Structurer | les projets à fort potentiel',
      'Mobiliser | les ressources et les partenaires',
      'Accompagner | les initiatives jusqu’à leur concrétisation',
      'Développer | les entreprises et les territoires'
    )),
  },
  {
    key: 'conclusion',
    layout: 'closing',
    kicker: fr('Le Diadème'),
    title: fr('Le Diadème'),
    intro: fr('Connecter les talents • Structurer les opportunités • Construire les projets'),
    body: fr('Une communauté de talents. Un réseau de confiance. Une force pour les projets. Un pont vers l’international.'),
    quote: fr('Le Diadème rassemble celles et ceux qui ont les idées, les compétences, les capitaux, les marchés et les relations nécessaires pour construire les projets de demain.'),
    items: fr(lines('Fondateur — Pape Assane NDOYE', 'Sénégal • Afrique de l’Ouest • International')),
    ctaLabel: fr('Inscrire mon entreprise'),
    ctaLink: '/adhesion',
  },
];

/** Charte des membres (section 16 du dossier), pour la page « Charte » et l'inscription. */
export const CHARTER_TEXT = lines(
  'Chaque membre du Diadème s’engage à respecter :',
  '',
  'Confidentialité — Protéger les informations confidentielles communiquées dans le cadre du club.',
  'Intégrité — Agir avec honnêteté et professionnalisme.',
  'Respect — Respecter les autres membres et leurs intérêts.',
  'Non-contournement — Respecter les relations et introductions réalisées dans le cadre du club.',
  'Réciprocité — Contribuer au développement de la communauté.',
  'Responsabilité — Respecter ses engagements professionnels.'
);

/** Les cinq valeurs (section 18), affichées sur l'accueil. */
export const DOSSIER_VALUES = [
  ['Relations', 'Accès à un réseau qualifié.', 'users'],
  ['Expertise', 'Accès à des compétences spécialisées.', 'award'],
  ['Opportunités', 'Accès à des projets et marchés.', 'target'],
  ['Financement', 'Connexion avec des partenaires financiers.', 'chart'],
  ['International', 'Ouverture vers les marchés et groupes internationaux.', 'globe'],
];

/** Les secteurs prioritaires (section 07) + une entrée ouverte, l'inscription étant ouverte à toutes les entreprises. */
export const DOSSIER_SECTORS = [
  ['Industrie', 'Industry', 'factory', 'Développement industriel, équipements, production et transformation.'],
  ['Infrastructures', 'Infrastructure', 'building', 'Routes, ponts, bâtiments, infrastructures publiques et privées.'],
  ['BTP & Immobilier', 'Construction & real estate', 'home', 'Construction, promotion, ingénierie et développement immobilier.'],
  ['Énergie', 'Energy', 'zap', 'Électricité, énergies renouvelables, hydrocarbures et solutions énergétiques.'],
  ['Mines', 'Mining', 'gem', 'Exploitation minière, équipements, logistique et services miniers.'],
  ['Agriculture', 'Agriculture', 'leaf', 'Production, transformation, stockage et agro-industrie.'],
  ['Logistique & Transport', 'Logistics & transport', 'truck', 'Transport terrestre, maritime, aérien et solutions logistiques.'],
  ['Technologie', 'Technology', 'cpu', 'Digitalisation, logiciels, intelligence artificielle, télécommunications.'],
  ['Finance', 'Finance', 'chart', 'Investissement, financement de projets et structuration financière.'],
  ['Commerce international', 'International trade', 'globe', 'Import-export, représentation commerciale, développement de marchés.'],
  ['Autres secteurs', 'Other sectors', 'briefcase', ''],
];
