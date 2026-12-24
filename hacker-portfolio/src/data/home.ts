/**
 * Copy for the home page, English (/) and French (/fr).
 *
 * Same rule as case-studies.ts: state only what can be checked. No client
 * quotes, no business results, no response-time promises.
 */

export type HomeLang = 'en' | 'fr';

export const EMAIL = 'msahel.medhabib@gmail.com';
export const LINKEDIN = 'https://www.linkedin.com/in/mohamed-habib-msahel/';
export const GITHUB = 'https://github.com/mohamedhabibmsahel';

/** Raw <a href> and <img src> do not get Next's basePath, so it is spelled out. */
export const ASSETS = '/portfolio-mohamed-habib-msahel/assets';
export const WORLD = '/portfolio-mohamed-habib-msahel/world';

/** The case studies are in English; these are the few words the French page borrows from them. */
export const FACTS_FR: Record<string, string> = {
  Screens: 'Écrans',
  'Dart files': 'Fichiers Dart',
  'API endpoints': 'Routes d’API',
  Endpoints: 'Routes d’API',
  'Data models': 'Modèles de données',
  'JS files': 'Fichiers JS',
  Target: 'Appareils',
  'Zebra handhelds': 'Terminaux Zebra',
};

export interface HomeCopy {
  navWork: string;
  navServices: string;
  navContact: string;
  otherLang: { href: string; label: string; lang: HomeLang };
  status: string;
  headline: string;
  intro: string;
  ctaProject: string;
  ctaCv: string;
  cvFile: string;
  photoAlt: string;
  facts: { value: string; label: string }[];
  workTitle: string;
  caseStudy: string;
  /** What the button beside each live screen does, by project id, and under the services. */
  demo: Record<string, string>;
  demoNote: string;
  store: string;
  servicesTitle: string;
  services: { title: string; body: string }[];
  backgroundTitle: string;
  background: { period: string; title: string; body: string }[];
  contactTitle: string;
  contactBody: string;
  mailSubject: string;
  mailBody: string;
  footerTown: string;
}

export const HOME: Record<HomeLang, HomeCopy> = {
  en: {
    navWork: 'Work',
    navServices: 'Services',
    navContact: 'Contact',
    otherLang: { href: '/fr', label: 'Français', lang: 'fr' },
    status: 'Available for freelance projects',
    headline: 'I build Flutter apps, and the backends they run on.',
    intro:
      'I’m Mohamed Habib Msahel, a mobile engineer in Tunis. I take business apps from first screen to App Store release: the Flutter app, the Node.js API and the database behind it.',
    ctaProject: 'Tell me about your project',
    ctaCv: 'Download CV',
    cvFile: 'cv_mohamedhabibmsahel_en.pdf',
    photoAlt: 'Portrait of Mohamed Habib Msahel',
    facts: [
      { value: '5', label: 'apps live on the App Store, one also on Google Play' },
      { value: '164', label: 'screens across six Flutter apps' },
      { value: '5', label: 'Node.js backends in production' },
    ],
    workTitle: 'Recent work',
    caseStudy: 'Read the case study',
    demo: {
      librairie_bosphore: 'Add a product', bosphore_statistics: 'Change the period', bosphore_dispatching: 'Scan a carton', bosphore_rh: 'Clock in',
      visites_equipe: 'Score a supplier', inventory_scanner: 'Pull the trigger', pos_finance: 'Ring up a sale', request: 'Send a request',
    },
    demoNote: 'Working demo with sample data',
    store: 'App Store',
    servicesTitle: 'What I can build for you',
    services: [
      {
        title: 'A mobile app, start to release',
        body: 'One Flutter codebase for iOS and Android: sign-in, push notifications, ordering, and the App Store submission.',
      },
      {
        title: 'Apps for teams in the field',
        body: 'Barcode scanning, GPS, geolocated clock-in and Zebra handhelds, with local storage so work continues without a signal.',
      },
      {
        title: 'APIs and real-time backends',
        body: 'Node.js and Express on MySQL or MariaDB, with Redis, Socket.io and Swagger documentation your other developers can use.',
      },
      {
        title: 'Dashboards and reporting',
        body: 'Charts readable on a phone and Excel files generated on the device, for managers who are rarely at a desk.',
      },
    ],
    backgroundTitle: 'Background',
    background: [
      {
        period: 'Since Aug 2025',
        title: 'Mobile engineer, Microzed Tunisie (formerly Le Bosphore)',
        body: 'Six Flutter apps and the Node.js backends behind them.',
      },
      {
        period: 'Feb – Jul 2025',
        title: 'Flutter and Node.js developer, The Landlord',
        body: 'Mobile and web app for managing rental property, with a Node.js and MySQL backend.',
      },
      {
        period: 'Jan – Sep 2024',
        title: 'Freelance mobile developer, ArcanaSoft',
        body: 'Flutter app for cleaning and sterilisation services, for individuals and companies.',
      },
      {
        period: '2018 – 2023',
        title: 'National Engineering Diploma in Computer Science, ESPRIT',
        body: 'Engineering school in Tunis. Diploma issued in February 2024.',
      },
    ],
    contactTitle: 'Have an app in mind?',
    contactBody:
      'Send a few lines: what the app should do, who will use it, and when you need it. I work in English, French and Arabic.',
    mailSubject: 'Freelance project',
    mailBody:
      'Hello Mohamed Habib,\n\nWhat the app should do:\n\nWho will use it:\n\nDeadline and budget:\n\n',
    footerTown: 'Explore the 3D town',
  },
  fr: {
    navWork: 'Réalisations',
    navServices: 'Services',
    navContact: 'Contact',
    otherLang: { href: '/', label: 'English', lang: 'en' },
    status: 'Disponible pour des missions freelance',
    headline: 'Je crée des applications Flutter et les backends qui les font tourner.',
    intro:
      'Je suis Mohamed Habib Msahel, ingénieur mobile à Tunis. Je mène des applications métier du premier écran à la publication sur l’App Store : l’application Flutter, l’API Node.js et la base de données.',
    ctaProject: 'Parlez-moi de votre projet',
    ctaCv: 'Télécharger le CV',
    cvFile: 'cv_mohamedhabibmsahel.pdf',
    photoAlt: 'Portrait de Mohamed Habib Msahel',
    facts: [
      { value: '5', label: 'applications publiées sur l’App Store, dont une aussi sur Google Play' },
      { value: '164', label: 'écrans sur six applications Flutter' },
      { value: '5', label: 'backends Node.js en production' },
    ],
    workTitle: 'Réalisations récentes',
    caseStudy: 'Étude de cas (en anglais)',
    demo: {
      librairie_bosphore: 'Ajouter un article', bosphore_statistics: 'Changer la période', bosphore_dispatching: 'Scanner un carton', bosphore_rh: 'Pointer',
      visites_equipe: 'Noter un fournisseur', inventory_scanner: 'Presser la gâchette', pos_finance: 'Encaisser une vente', request: 'Envoyer une requête',
    },
    demoNote: 'Démo interactive, données fictives',
    store: 'App Store',
    servicesTitle: 'Ce que je peux développer pour vous',
    services: [
      {
        title: 'Une application mobile, jusqu’à la publication',
        body: 'Un seul code Flutter pour iOS et Android : connexion, notifications push, commandes et soumission à l’App Store.',
      },
      {
        title: 'Des applications pour les équipes de terrain',
        body: 'Scan de codes-barres, GPS, pointage géolocalisé et terminaux Zebra, avec stockage local pour continuer à travailler sans réseau.',
      },
      {
        title: 'Des API et backends temps réel',
        body: 'Node.js et Express sur MySQL ou MariaDB, avec Redis, Socket.io et une documentation Swagger exploitable par vos autres développeurs.',
      },
      {
        title: 'Des tableaux de bord et du reporting',
        body: 'Des graphiques lisibles sur téléphone et des fichiers Excel générés sur l’appareil, pour des responsables rarement à leur bureau.',
      },
    ],
    backgroundTitle: 'Parcours',
    background: [
      {
        period: 'Depuis août 2025',
        title: 'Ingénieur mobile, Microzed Tunisie (ex-Le Bosphore)',
        body: 'Six applications Flutter et les backends Node.js qui les alimentent.',
      },
      {
        period: 'Fév. – juil. 2025',
        title: 'Développeur Flutter et Node.js, The Landlord',
        body: 'Application mobile et web de gestion de locations immobilières, avec un backend Node.js et MySQL.',
      },
      {
        period: 'Janv. – sept. 2024',
        title: 'Développeur mobile freelance, ArcanaSoft',
        body: 'Application Flutter de services de nettoyage et de stérilisation, pour les particuliers et les entreprises.',
      },
      {
        period: '2018 – 2023',
        title: 'Diplôme national d’ingénieur en informatique, ESPRIT',
        body: 'École d’ingénieurs à Tunis. Diplôme délivré en février 2024.',
      },
    ],
    contactTitle: 'Un projet d’application ?',
    contactBody:
      'Écrivez-moi en quelques lignes : ce que l’application doit faire, qui l’utilisera et pour quand. Je travaille en français, en anglais et en arabe.',
    mailSubject: 'Projet freelance',
    mailBody:
      'Bonjour Mohamed Habib,\n\nCe que l’application doit faire :\n\nQui l’utilisera :\n\nDélai et budget :\n\n',
    footerTown: 'Explorer la ville 3D',
  },
};

export function mailto(c: HomeCopy): string {
  return `mailto:${EMAIL}?subject=${encodeURIComponent(c.mailSubject)}&body=${encodeURIComponent(c.mailBody)}`;
}
