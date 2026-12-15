/**
 * Contenu du dossier institutionnel « LE DIADÈME — Club d'affaires, d'influence et de développement de projets »,
 * en français (texte du dossier) et en anglais (traduction), repris section par section dans la page « Le club ».
 * Tout reste modifiable dans l'administration.
 *
 * Format des listes (champs items / items2) : un élément par ligne ; « | » sépare le titre du texte ;
 * « ; » sépare les puces d'un troisième bloc facultatif. Exemple : « Industrie | Développement industriel… ».
 * La version anglaise suit exactement le même ordre de lignes que la version française.
 */
const t = (fr, en) => ({ fr, en });
const lines = (...a) => a.join('\n');

export const DOSSIER_SECTIONS = [
  {
    key: 'couverture',
    layout: 'cover',
    number: '',
    kicker: t('Dossier institutionnel', 'Institutional profile'),
    title: t('Le Diadème', 'Le Diadème'),
    intro: t('Club d’affaires, d’influence et de développement de projets', 'Business, influence and project development club'),
    quote: t('Interconnexion. Structuration d’opportunités. Développement de projets.', 'Interconnection. Structuring opportunities. Developing projects.'),
    body: t(
      lines('Sénégal • Afrique de l’Ouest • International', 'Fondateur — Pape Assane NDOYE'),
      lines('Senegal • West Africa • International', 'Founder — Pape Assane NDOYE')
    ),
  },
  {
    key: 'symbole',
    layout: 'statement',
    kicker: t('Un symbole, une philosophie', 'A symbol, a philosophy'),
    title: t('Un symbole, une philosophie', 'A symbol, a philosophy'),
    body: t(
      lines(
        'Le Diadème est constitué de plusieurs éléments qui, une fois réunis, forment un objet symbolique et précieux.',
        'Un symbole de distinction, de royauté et de pouvoir : porter un diadème signifie, historiquement, une position de leadership et de prestige.'
      ),
      lines(
        'A diadem is made of several elements which, once brought together, form a symbolic and precious object.',
        'A symbol of distinction, royalty and power: historically, wearing a diadem signifies a position of leadership and prestige.'
      )
    ),
    quote: t(
      'La réussite individuelle peut devenir une réussite collective lorsque les bonnes personnes sont réunies autour des bonnes opportunités.',
      'Individual success can become collective success when the right people come together around the right opportunities.'
    ),
  },
  {
    key: 'preambule',
    layout: 'text',
    number: '01',
    kicker: t('Préambule', 'Preamble'),
    title: t('Une réponse à l’économie des alliances', 'A response to the economy of alliances'),
    body: t(
      lines(
        'L’économie moderne repose de plus en plus sur la capacité des acteurs à créer des alliances, à mutualiser leurs compétences et à accéder rapidement aux bonnes ressources.',
        'Un projet peut disposer d’un excellent potentiel, mais nécessiter simultanément une expertise technique, un financement, des équipements, des partenaires industriels, un accès au marché et des relations institutionnelles.'
      ),
      lines(
        'The modern economy increasingly depends on the ability of its players to build alliances, pool their skills and quickly access the right resources.',
        'A project may have excellent potential yet simultaneously require technical expertise, financing, equipment, industrial partners, market access and institutional relationships.'
      )
    ),
    quote: t(
      'C’est dans cette logique qu’est créé LE DIADÈME, un Club d’Affaires — une plateforme relationnelle destinée à réunir, dans un même écosystème, les acteurs capables de contribuer à la création et au développement de projets à fort potentiel.',
      'It is with this in mind that LE DIADÈME was created: a Business Club — a relationship platform designed to bring together, within a single ecosystem, the players able to contribute to the creation and development of high-potential projects.'
    ),
  },
  {
    key: 'identite',
    layout: 'table',
    number: '02',
    kicker: t('Identité', 'Identity'),
    title: t('Identité du Diadème', 'Identity of Le Diadème'),
    items: t(
      lines(
        'Nom | Le Diadème',
        'Nature | Club d’Affaires (plateforme relationnelle), d’Influence et de Développement de Projets',
        'Zone d’intervention | Sénégal — Afrique de l’Ouest — Afrique — International',
        'Positionnement | Un réseau privé et sélectif réunissant des acteurs économiques, techniques, financiers et institutionnels autour d’une ambition commune : créer des synergies capables d’accélérer le développement des entreprises et la réalisation de projets structurants.'
      ),
      lines(
        'Name | Le Diadème',
        'Nature | Business Club (relationship platform), Influence and Project Development Club',
        'Area of operation | Senegal — West Africa — Africa — International',
        'Positioning | A private and selective network bringing together economic, technical, financial and institutional players around a shared ambition: creating synergies that accelerate business growth and the delivery of structuring projects.'
      )
    ),
  },
  {
    key: 'symbolique',
    layout: 'figure',
    number: '03',
    kicker: t('Symbolique', 'Symbolism'),
    title: t('La symbolique du Diadème', 'The symbolism of Le Diadème'),
    body: t(
      lines(
        'Un diadème est constitué de plusieurs éléments précieux qui, réunis, forment un ensemble d’exception. Cette philosophie constitue l’identité du club.',
        'Chaque membre représente une valeur, une compétence, une relation ou une ressource. Pris individuellement, chaque élément possède sa propre valeur. Réunis autour d’une vision commune, ces éléments constituent une force collective.'
      ),
      lines(
        'A diadem is made of several precious elements which, brought together, form an exceptional whole. This philosophy is the identity of the club.',
        'Each member represents a value, a skill, a relationship or a resource. Taken individually, each element has its own value. Brought together around a shared vision, these elements form a collective force.'
      )
    ),
    items: t(
      lines('Un réseau de compétences.', 'Un réseau de relations.', 'Un réseau d’opportunités.', 'Une force collective.'),
      lines('A network of skills.', 'A network of relationships.', 'A network of opportunities.', 'A collective force.')
    ),
  },
  {
    key: 'vision',
    layout: 'grid',
    number: '04',
    kicker: t('Vision', 'Vision'),
    title: t('Notre vision', 'Our vision'),
    intro: t(
      'Faire du Diadème une plateforme de référence en Afrique de l’Ouest pour la connexion entre les acteurs clés de l’écosystème économique :',
      'To make Le Diadème a leading platform in West Africa for connecting the key players of the economic ecosystem:'
    ),
    items: t(
      lines(
        'Porteurs de projets', 'Entreprises', 'Investisseurs', 'Institutions financières', 'Experts', 'Ingénieurs',
        'Architectes', 'Industriels', 'Développeurs', 'Donneurs d’ordres', 'Grands groupes internationaux', 'Partenaires institutionnels'
      ),
      lines(
        'Project owners', 'Companies', 'Investors', 'Financial institutions', 'Experts', 'Engineers',
        'Architects', 'Manufacturers', 'Developers', 'Contracting authorities', 'Major international groups', 'Institutional partners'
      )
    ),
    body: t(
      'Notre ambition est de contribuer à l’émergence d’un écosystème économique africain plus connecté, plus compétitif et plus ouvert sur l’international.',
      'Our ambition is to contribute to the emergence of an African economic ecosystem that is more connected, more competitive and more open to the world.'
    ),
  },
  {
    key: 'mission',
    layout: 'mission',
    number: '05',
    kicker: t('Mission', 'Mission'),
    title: t('Notre mission', 'Our mission'),
    intro: t('Connecter ◆ Structurer ◆ Faciliter ◆ Accompagner ◆ Développer', 'Connect ◆ Structure ◆ Facilitate ◆ Support ◆ Develop'),
    quote: t('Le club facilite la rencontre entre les besoins et les solutions.', 'The club brings needs and solutions together.'),
    itemsTitle: t('Un porteur de projet recherche', 'A project owner is looking for'),
    items: t(
      lines('financement', 'expertise', 'technologie', 'équipements', 'partenaires', 'marchés'),
      lines('financing', 'expertise', 'technology', 'equipment', 'partners', 'markets')
    ),
    items2Title: t('Le Diadème recherche dans son écosystème', 'Le Diadème searches its ecosystem for'),
    items2: t(
      lines('l’expert', 'l’investisseur', 'le partenaire industriel', 'le fournisseur', 'le donneur d’ordre', 'le groupe international / la compétence nécessaire'),
      lines('the expert', 'the investor', 'the industrial partner', 'the supplier', 'the contracting authority', 'the international group / the skills required')
    ),
  },
  {
    key: 'objectifs',
    layout: 'steps',
    number: '06',
    kicker: t('Objectifs', 'Objectives'),
    title: t('Nos objectifs stratégiques', 'Our strategic objectives'),
    items: t(
      lines(
        'Créer un réseau économique de haut niveau | Réunir des décideurs, entrepreneurs et experts capables de créer des opportunités.',
        'Faciliter la réalisation des projets | Mettre les porteurs de projets en relation avec les ressources nécessaires.',
        'Favoriser les investissements | Faciliter les connexions entre projets et investisseurs.',
        'Attirer les groupes internationaux | Créer un environnement permettant aux entreprises étrangères d’identifier des partenaires locaux fiables.',
        'Développer les partenariats | Favoriser les alliances commerciales, industrielles et technologiques.',
        'Encourager l’innovation | Créer un espace de réflexion autour des nouvelles technologies et des nouveaux modèles économiques.',
        'Participer au développement économique | Contribuer au développement de l’industrie, des infrastructures et des secteurs stratégiques.'
      ),
      lines(
        'Build a high-level economic network | Bring together decision-makers, entrepreneurs and experts able to create opportunities.',
        'Facilitate project delivery | Connect project owners with the resources they need.',
        'Encourage investment | Facilitate connections between projects and investors.',
        'Attract international groups | Create an environment that helps foreign companies identify reliable local partners.',
        'Develop partnerships | Foster commercial, industrial and technological alliances.',
        'Encourage innovation | Create a space for reflection on new technologies and new business models.',
        'Contribute to economic development | Support the development of industry, infrastructure and strategic sectors.'
      )
    ),
  },
  {
    key: 'secteurs',
    layout: 'cards',
    number: '07',
    kicker: t('Secteurs', 'Sectors'),
    title: t('Les secteurs prioritaires', 'Priority sectors'),
    items: t(
      lines(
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
      ),
      lines(
        'Industry | Industrial development, equipment, production and processing.',
        'Infrastructure | Roads, bridges, buildings, public and private infrastructure.',
        'Construction & Real Estate | Construction, property development, engineering and real estate.',
        'Energy | Electricity, renewable energy, hydrocarbons and energy solutions.',
        'Mining | Mining operations, equipment, logistics and mining services.',
        'Agriculture | Production, processing, storage and agribusiness.',
        'Logistics & Transport | Land, sea and air transport and logistics solutions.',
        'Technology | Digitalisation, software, artificial intelligence, telecommunications.',
        'Finance | Investment, project finance and financial structuring.',
        'International trade | Import-export, commercial representation, market development.'
      )
    ),
    ctaLabel: t('Voir les entreprises membres', 'See member companies'),
    ctaLink: '/membres',
  },
  {
    key: 'membres',
    layout: 'cards',
    number: '08',
    kicker: t('Membres', 'Members'),
    title: t('Les membres du Diadème', 'The members of Le Diadème'),
    items: t(
      lines(
        'Entrepreneurs | Dirigeants et chefs d’entreprise souhaitant développer leurs activités.',
        'Entreprises | Entreprises nationales et internationales recherchant opportunités et partenaires.',
        'Porteurs de projets | Entrepreneurs disposant de projets nécessitant accompagnement, financement ou partenaires.',
        'Experts | Architectes, ingénieurs, développeurs, juristes, consultants, experts financiers, bureaux d’études.',
        'Investisseurs | Investisseurs privés, fonds, family offices, banques, institutions financières.',
        'Partenaires internationaux | Représentants de groupes internationaux souhaitant accéder au marché africain.',
        'Membres d’honneur | Personnalités reconnues pour leur expérience, contribution économique ou influence.'
      ),
      lines(
        'Entrepreneurs | Business leaders and company heads looking to grow their activities.',
        'Companies | National and international companies seeking opportunities and partners.',
        'Project owners | Entrepreneurs with projects that need support, financing or partners.',
        'Experts | Architects, engineers, developers, lawyers, consultants, financial experts, engineering firms.',
        'Investors | Private investors, funds, family offices, banks, financial institutions.',
        'International partners | Representatives of international groups seeking access to the African market.',
        'Honorary members | Figures recognised for their experience, economic contribution or influence.'
      )
    ),
    ctaLabel: t('Inscrire mon entreprise', 'Register my company'),
    ctaLink: '/adhesion',
  },
  {
    key: 'synergie',
    layout: 'equation',
    number: '09',
    kicker: t('Modèle', 'Model'),
    title: t('Le modèle de synergie', 'The synergy model'),
    intro: t('Le Diadème repose sur une équation simple :', 'Le Diadème is built on a simple equation:'),
    items: t(
      lines('Projet + Expertise + Financement + Relations + Marché = Opportunité', 'Opportunité + Structuration + Partenariat = Projet réalisable'),
      lines('Project + Expertise + Financing + Relationships + Market = Opportunity', 'Opportunity + Structuring + Partnership = Feasible project')
    ),
    quote: t(
      'Le club ne cherche donc pas uniquement à favoriser les rencontres. Il cherche à créer des connexions utiles et mesurables.',
      'The club therefore does not merely seek to encourage meetings. It seeks to create useful and measurable connections.'
    ),
  },
  {
    key: 'reunions',
    layout: 'steps',
    number: '10',
    kicker: t('Fonctionnement', 'How it works'),
    title: t('Les réunions hebdomadaires', 'Weekly meetings'),
    intro: t('Les réunions hebdomadaires constituent le cœur du fonctionnement du club.', 'Weekly meetings are at the heart of how the club works.'),
    items: t(
      lines(
        'Networking | Présentation des nouveaux membres et échanges professionnels.',
        'Opportunités | Présentation des opportunités commerciales et investissements.',
        'Projets | Présentation de projets sélectionnés.',
        'Expertise | Intervention d’un expert sur une problématique particulière.',
        'Business Connection | Identification des membres susceptibles de collaborer.',
        'Suivi | Évaluation des démarches engagées lors des précédentes réunions.'
      ),
      lines(
        'Networking | Introduction of new members and professional exchanges.',
        'Opportunities | Presentation of business opportunities and investments.',
        'Projects | Presentation of selected projects.',
        'Expertise | An expert addresses a specific issue.',
        'Business Connection | Identifying members likely to work together.',
        'Follow-up | Review of the actions launched at previous meetings.'
      )
    ),
  },
  {
    key: 'gouvernance',
    layout: 'split',
    number: '11',
    kicker: t('Gouvernance', 'Governance'),
    title: t('Comité Directeur & organigramme', 'Steering Committee & organisation chart'),
    itemsTitle: t('Organigramme', 'Organisation chart'),
    items: t(
      lines('Assemblée des membres', 'Président / Fondateur', 'Comité Directeur', 'Secrétariat Général'),
      lines('Members’ Assembly', 'President / Founder', 'Steering Committee', 'General Secretariat')
    ),
    body: t(
      'Le Comité Directeur constitue l’organe stratégique du Diadème : direction générale, stratégie, orientations, programme annuel, relations institutionnelles, sélection des partenaires et représentation du club.',
      'The Steering Committee is the strategic body of Le Diadème: general management, strategy, direction, annual programme, institutional relations, partner selection and representation of the club.'
    ),
    items2Title: t('Commissions', 'Committees'),
    items2: t(
      lines(
        'Développement des Affaires | Opportunités, partenariats, business development',
        'Projets & Investissements | Analyse, structuration, accompagnement',
        'Finance | Banques, investisseurs, financement',
        'Expertise & Innovation | Experts, technologies, ingénierie',
        'Relations Internationales | Groupes étrangers, missions économiques, partenariats',
        'Communication & Événementiel | Image, communication, afterworks, conférences',
        'Éthique & Confidentialité | Déontologie, confidentialité, conflits d’intérêts'
      ),
      lines(
        'Business Development | Opportunities, partnerships, business development',
        'Projects & Investments | Analysis, structuring, support',
        'Finance | Banks, investors, financing',
        'Expertise & Innovation | Experts, technologies, engineering',
        'International Relations | Foreign groups, trade missions, partnerships',
        'Communication & Events | Image, communication, afterworks, conferences',
        'Ethics & Confidentiality | Professional ethics, confidentiality, conflicts of interest'
      )
    ),
  },
  {
    key: 'comite-opportunites',
    layout: 'timeline',
    number: '12',
    kicker: t('Évaluation', 'Assessment'),
    title: t('Le Comité des Opportunités', 'The Opportunities Committee'),
    intro: t(
      'Sa mission est d’étudier les projets et opportunités soumis par les membres. Chaque opportunité peut être classée selon cinq niveaux, permettant de mesurer concrètement l’efficacité du réseau.',
      'Its role is to review the projects and opportunities submitted by members. Each opportunity can be ranked at one of five levels, giving a concrete measure of the network’s effectiveness.'
    ),
    items: t(
      lines(
        'Idée | Opportunité initiale.',
        'Projet | Projet identifié et défini.',
        'Projet structuré | Études, partenaires et modèle économique identifiés.',
        'Projet financé | Financement identifié ou en cours de finalisation.',
        'Projet en exécution | Contrats signés et réalisation engagée.'
      ),
      lines(
        'Idea | Initial opportunity.',
        'Project | Project identified and defined.',
        'Structured project | Studies, partners and business model identified.',
        'Funded project | Financing identified or being finalised.',
        'Project under way | Contracts signed and delivery started.'
      )
    ),
    ctaLabel: t('Voir les opportunités', 'See opportunities'),
    ctaLink: '/opportunites',
  },
  {
    key: 'diademe-connect',
    layout: 'split',
    number: '13',
    kicker: t('Digital', 'Digital'),
    title: t('Diadème Connect', 'Diadème Connect'),
    intro: t(
      'À moyen terme, le club pourra développer une plateforme numérique interne permettant de centraliser :',
      'In the medium term, the club may develop an internal digital platform to centralise:'
    ),
    items: t(
      lines(
        'les profils des membres', 'leurs expertises', 'leurs entreprises', 'leurs projets', 'les besoins de financement',
        'les opportunités commerciales', 'les appels à partenaires', 'les offres de services', 'les opportunités internationales'
      ),
      lines(
        'members’ profiles', 'their expertise', 'their companies', 'their projects', 'financing needs',
        'business opportunities', 'calls for partners', 'service offers', 'international opportunities'
      )
    ),
    items2Title: t('Un membre pourra rechercher directement dans le réseau :', 'A member will be able to search the network directly:'),
    items2: t(
      lines(
        '« Je recherche un investisseur pour un projet industriel. »',
        '« Je recherche un ingénieur spécialisé dans les infrastructures. »',
        '« Je recherche un partenaire international pour développer ce projet en Afrique de l’Ouest. »'
      ),
      lines(
        '“I am looking for an investor for an industrial project.”',
        '“I am looking for an engineer specialising in infrastructure.”',
        '“I am looking for an international partner to develop this project in West Africa.”'
      )
    ),
    ctaLabel: t('Rejoindre la plateforme', 'Join the platform'),
    ctaLink: '/adhesion',
  },
  {
    key: 'evenements',
    layout: 'columns',
    number: '14',
    kicker: t('Événements', 'Events'),
    title: t('Afterworks, forums & missions', 'Afterworks, forums & missions'),
    items: t(
      lines(
        'Les Afterworks | Rencontres professionnelles à forte valeur ajoutée réunissant dirigeants, investisseurs, décideurs, experts, représentants de groupes internationaux et institutions, autour d’un thème stratégique. | Investir dans les infrastructures africaines ; Les opportunités de l’industrie minière ; Financer les grands projets en Afrique de l’Ouest',
        'Le Forum Économique | Une fois par an : un événement réunissant les principaux acteurs de l’écosystème pour présenter des projets, rencontrer des investisseurs, accueillir des groupes internationaux et organiser des rencontres B2B. | Présenter des innovations ; Créer des partenariats ; Rencontres B2B ciblées',
        'Missions & voyages d’affaires | Missions économiques au Sénégal, en Afrique et à l’international, préparées autour d’un programme précis et d’objectifs mesurables. | Rencontrer investisseurs et industriels ; Négocier des partenariats ; Développer de nouveaux marchés'
      ),
      lines(
        'Afterworks | High-value professional gatherings bringing together business leaders, investors, decision-makers, experts, representatives of international groups and institutions around a strategic theme. | Investing in African infrastructure ; Opportunities in the mining industry ; Financing major projects in West Africa',
        'The Economic Forum | Once a year: an event bringing together the main players of the ecosystem to present projects, meet investors, welcome international groups and hold B2B meetings. | Showcasing innovations ; Building partnerships ; Targeted B2B meetings',
        'Missions & business trips | Trade missions in Senegal, across Africa and internationally, built around a precise programme and measurable objectives. | Meeting investors and manufacturers ; Negotiating partnerships ; Developing new markets'
      )
    ),
    ctaLabel: t('Voir l’agenda du club', 'See the club’s calendar'),
    ctaLink: '/evenements',
  },
  {
    key: 'reseau-international',
    layout: 'timeline',
    number: '15',
    kicker: t('Expansion', 'Expansion'),
    title: t('Le réseau international', 'The international network'),
    intro: t(
      'Le Diadème pourra progressivement développer un réseau de représentants ou partenaires dans plusieurs pays, facilitant les échanges entre entreprises africaines et partenaires internationaux.',
      'Le Diadème may gradually build a network of representatives or partners in several countries, facilitating exchanges between African companies and international partners.'
    ),
    items: t(
      lines('Diadème Sénégal', 'Diadème Afrique de l’Ouest', 'Diadème Afrique', 'Diadème International'),
      lines('Diadème Senegal', 'Diadème West Africa', 'Diadème Africa', 'Diadème International')
    ),
    quote: t(
      'Cette organisation permettra de faciliter les échanges entre entreprises africaines et partenaires internationaux.',
      'This organisation will make it easier for African companies and international partners to work together.'
    ),
  },
  {
    key: 'charte-ethique',
    layout: 'cards',
    number: '16',
    kicker: t('Éthique', 'Ethics'),
    title: t('Charte éthique', 'Code of ethics'),
    intro: t('Chaque membre du Diadème s’engage à respecter :', 'Every member of Le Diadème undertakes to respect:'),
    items: t(
      lines(
        'Confidentialité | Protéger les informations confidentielles communiquées dans le cadre du club.',
        'Intégrité | Agir avec honnêteté et professionnalisme.',
        'Respect | Respecter les autres membres et leurs intérêts.',
        'Non-contournement | Respecter les relations et introductions réalisées dans le cadre du club.',
        'Réciprocité | Contribuer au développement de la communauté.',
        'Responsabilité | Respecter ses engagements professionnels.'
      ),
      lines(
        'Confidentiality | Protect confidential information shared within the club.',
        'Integrity | Act with honesty and professionalism.',
        'Respect | Respect other members and their interests.',
        'Non-circumvention | Respect the relationships and introductions made within the club.',
        'Reciprocity | Contribute to the development of the community.',
        'Accountability | Honour one’s professional commitments.'
      )
    ),
  },
  {
    key: 'modele-economique',
    layout: 'split',
    number: '17',
    kicker: t('Modèle économique', 'Business model'),
    title: t('Modèle économique & programme annuel', 'Business model & annual programme'),
    itemsTitle: t('Sources de revenus', 'Revenue streams'),
    items: t(
      lines(
        'Droit d’entrée', 'Cotisation annuelle', 'Adhésion entreprise', 'Sponsoring & partenariats',
        'Événements & conférences', 'Missions économiques', 'Services aux membres', 'Accompagnement de projets'
      ),
      lines(
        'Entry fee', 'Annual subscription', 'Corporate membership', 'Sponsorship & partnerships',
        'Events & conferences', 'Trade missions', 'Member services', 'Project support'
      )
    ),
    items2Title: t('Programme annuel', 'Annual programme'),
    items2: t(
      lines(
        'Chaque semaine | Réunion stratégique des membres',
        'Chaque mois | Afterwork du Diadème',
        'Chaque trimestre | Forum thématique ou rencontre avec un grand groupe',
        'Deux fois par an | Mission économique nationale ou internationale',
        'Une fois par an | Grand Forum Économique du Diadème'
      ),
      lines(
        'Every week | Members’ strategic meeting',
        'Every month | Le Diadème Afterwork',
        'Every quarter | Thematic forum or meeting with a major group',
        'Twice a year | National or international trade mission',
        'Once a year | Le Diadème Grand Economic Forum'
      )
    ),
  },
  {
    key: 'performance',
    layout: 'split',
    number: '18',
    kicker: t('Performance & valeur', 'Performance & value'),
    title: t('Indicateurs de performance & valeur du Diadème', 'Performance indicators & value of Le Diadème'),
    itemsTitle: t('Indicateurs proposés', 'Proposed indicators'),
    items: t(
      lines(
        'Membres actifs', 'Projets présentés', 'Mises en relation', 'Partenariats conclus', 'Investissements mobilisés',
        'Contrats générés', 'Groupes internationaux accueillis', 'Missions économiques', 'Projets financés', 'Volume d’affaires généré'
      ),
      lines(
        'Active members', 'Projects presented', 'Introductions made', 'Partnerships concluded', 'Investment mobilised',
        'Contracts generated', 'International groups hosted', 'Trade missions', 'Projects funded', 'Business volume generated'
      )
    ),
    items2Title: t('Cinq valeurs', 'Five values'),
    items2: t(
      lines(
        'Relations | Accès à un réseau qualifié.',
        'Expertise | Accès à des compétences spécialisées.',
        'Opportunités | Accès à des projets et marchés.',
        'Financement | Connexion avec des partenaires financiers.',
        'International | Ouverture vers les marchés et groupes internationaux.'
      ),
      lines(
        'Relationships | Access to a qualified network.',
        'Expertise | Access to specialised skills.',
        'Opportunities | Access to projects and markets.',
        'Financing | Connection with financial partners.',
        'International | Opening up to international markets and groups.'
      )
    ),
  },
  {
    key: 'philosophie',
    layout: 'pillars',
    number: '19',
    kicker: t('Philosophie', 'Philosophy'),
    title: t('Notre philosophie & notre ambition', 'Our philosophy & our ambition'),
    quote: t(
      'La réussite individuelle peut devenir une réussite collective lorsque les bonnes personnes sont réunies autour des bonnes opportunités.',
      'Individual success can become collective success when the right people come together around the right opportunities.'
    ),
    body: t(
      'Nous croyons que l’Afrique dispose de talents, d’entrepreneurs, de capitaux, de ressources et d’opportunités considérables. Le défi consiste souvent à connecter ces forces. Le Diadème a vocation à devenir l’un des espaces où cette connexion devient possible.',
      'We believe that Africa has considerable talent, entrepreneurs, capital, resources and opportunities. The challenge is often to connect these strengths. Le Diadème aims to become one of the places where this connection becomes possible.'
    ),
    items: t(
      lines(
        'Réunir | les acteurs les plus pertinents',
        'Connecter | les compétences et les opportunités',
        'Structurer | les projets à fort potentiel',
        'Mobiliser | les ressources et les partenaires',
        'Accompagner | les initiatives jusqu’à leur concrétisation',
        'Développer | les entreprises et les territoires'
      ),
      lines(
        'Bring together | the most relevant players',
        'Connect | skills and opportunities',
        'Structure | high-potential projects',
        'Mobilise | resources and partners',
        'Support | initiatives through to completion',
        'Develop | companies and regions'
      )
    ),
  },
  {
    key: 'conclusion',
    layout: 'closing',
    kicker: t('Le Diadème', 'Le Diadème'),
    title: t('Le Diadème', 'Le Diadème'),
    intro: t('Connecter les talents • Structurer les opportunités • Construire les projets', 'Connecting talent • Structuring opportunities • Building projects'),
    body: t(
      'Une communauté de talents. Un réseau de confiance. Une force pour les projets. Un pont vers l’international.',
      'A community of talent. A network of trust. A force for projects. A bridge to the world.'
    ),
    quote: t(
      'Le Diadème rassemble celles et ceux qui ont les idées, les compétences, les capitaux, les marchés et les relations nécessaires pour construire les projets de demain.',
      'Le Diadème brings together those who have the ideas, skills, capital, markets and relationships needed to build the projects of tomorrow.'
    ),
    items: t(
      lines('Fondateur — Pape Assane NDOYE', 'Sénégal • Afrique de l’Ouest • International'),
      lines('Founder — Pape Assane NDOYE', 'Senegal • West Africa • International')
    ),
    ctaLabel: t('Inscrire mon entreprise', 'Register my company'),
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
export const CHARTER_TEXT_EN = lines(
  'Every member of Le Diadème undertakes to respect:',
  '',
  'Confidentiality — Protect confidential information shared within the club.',
  'Integrity — Act with honesty and professionalism.',
  'Respect — Respect other members and their interests.',
  'Non-circumvention — Respect the relationships and introductions made within the club.',
  'Reciprocity — Contribute to the development of the community.',
  'Accountability — Honour one’s professional commitments.'
);

/** Présentation courte du club (accueil). */
export const CLUB_INTRO = t(
  'Un Club d’Affaires — une plateforme relationnelle destinée à réunir, dans un même écosystème, les acteurs capables de contribuer à la création et au développement de projets à fort potentiel.',
  'A Business Club — a relationship platform designed to bring together, within a single ecosystem, the players able to contribute to the creation and development of high-potential projects.'
);

/** Les cinq valeurs (section 18), affichées sur l'accueil : [titre FR, texte FR, icône, titre EN, texte EN]. */
export const DOSSIER_VALUES = [
  ['Relations', 'Accès à un réseau qualifié.', 'users', 'Relationships', 'Access to a qualified network.'],
  ['Expertise', 'Accès à des compétences spécialisées.', 'award', 'Expertise', 'Access to specialised skills.'],
  ['Opportunités', 'Accès à des projets et marchés.', 'target', 'Opportunities', 'Access to projects and markets.'],
  ['Financement', 'Connexion avec des partenaires financiers.', 'chart', 'Financing', 'Connection with financial partners.'],
  ['International', 'Ouverture vers les marchés et groupes internationaux.', 'globe', 'International', 'Opening up to international markets and groups.'],
];

/**
 * Les secteurs prioritaires (section 07) + une entrée ouverte, l'inscription étant ouverte à toutes les entreprises :
 * [nom FR, nom EN, icône, description FR, description EN].
 */
export const DOSSIER_SECTORS = [
  ['Industrie', 'Industry', 'factory', 'Développement industriel, équipements, production et transformation.', 'Industrial development, equipment, production and processing.'],
  ['Infrastructures', 'Infrastructure', 'building', 'Routes, ponts, bâtiments, infrastructures publiques et privées.', 'Roads, bridges, buildings, public and private infrastructure.'],
  ['BTP & Immobilier', 'Construction & real estate', 'home', 'Construction, promotion, ingénierie et développement immobilier.', 'Construction, property development, engineering and real estate.'],
  ['Énergie', 'Energy', 'zap', 'Électricité, énergies renouvelables, hydrocarbures et solutions énergétiques.', 'Electricity, renewable energy, hydrocarbons and energy solutions.'],
  ['Mines', 'Mining', 'gem', 'Exploitation minière, équipements, logistique et services miniers.', 'Mining operations, equipment, logistics and mining services.'],
  ['Agriculture', 'Agriculture', 'leaf', 'Production, transformation, stockage et agro-industrie.', 'Production, processing, storage and agribusiness.'],
  ['Logistique & Transport', 'Logistics & transport', 'truck', 'Transport terrestre, maritime, aérien et solutions logistiques.', 'Land, sea and air transport and logistics solutions.'],
  ['Technologie', 'Technology', 'cpu', 'Digitalisation, logiciels, intelligence artificielle, télécommunications.', 'Digitalisation, software, artificial intelligence, telecommunications.'],
  ['Finance', 'Finance', 'chart', 'Investissement, financement de projets et structuration financière.', 'Investment, project finance and financial structuring.'],
  ['Commerce international', 'International trade', 'globe', 'Import-export, représentation commerciale, développement de marchés.', 'Import-export, commercial representation, market development.'],
  ['Autres secteurs', 'Other sectors', 'briefcase', '', ''],
];
