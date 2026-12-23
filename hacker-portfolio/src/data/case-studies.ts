/**
 * Long-form project write-ups behind /projects/[slug].
 *
 * These pages exist for two reasons: they are what a technical reader actually
 * wants (the terminal gives two lines per project), and they are the only part
 * of this site a search engine can read — the terminal is client-rendered.
 *
 * Every figure here is measured from the repository it describes, not estimated.
 * Nothing claims a business outcome that is not directly observable.
 */

export interface CaseStudy {
  slug: string;
  projectId: string;
  title: string;
  tagline: string;
  period: string;
  role: string;
  /** Short, factual, measured from the repo. Rendered as a stat strip. */
  facts: { label: string; value: string }[];
  context: string;
  problem: string;
  approach: { heading: string; body: string }[];
  stack: { group: string; items: string[] }[];
  appStore?: string;
  playStore?: string;
  repo?: string;
}

export const CASE_STUDIES: CaseStudy[] = [
  {
    slug: 'librairie-le-bosphore',
    projectId: 'librairie_bosphore',
    title: 'Librairie Le Bosphore',
    tagline: 'Retail catalogue and ordering app for a Tunisian bookstore chain, shipped to the App Store.',
    period: 'Sep 2025 – Aug 2026',
    role: 'Mobile engineer — Flutter app and Node.js API',
    facts: [
      { label: 'Screens', value: '25' },
      { label: 'Dart files', value: '180' },
      { label: 'API endpoints', value: '149' },
      { label: 'App Store', value: 'v1.0' },
    ],
    context:
      'Le Bosphore is a cultural and school-supplies retailer operating in Tunisia since 2014. The brief was to put their full catalogue in customers’ hands: browse stock, place orders, and get told when something changes — without the shop having to run a separate storefront.',
    problem:
      'A consumer retail app has a different failure mode to an internal tool. Anyone can install it, so the sign-in flow has to be forgiving, sessions have to survive being backgrounded for weeks, and the catalogue has to stay responsive over the uneven mobile connectivity that is normal outside the city centre.',
    approach: [
      {
        heading: 'Authentication that survives the background',
        body: 'Firebase Authentication handles identity, with tokens held in flutter_secure_storage rather than shared preferences — the Keychain on iOS, Keystore on Android. A customer who opens the app a month later is still signed in, and the token never sits in plain text.',
      },
      {
        heading: 'Push as a retail channel, not a notification',
        body: 'Firebase Cloud Messaging is wired to order state, so the app tells a customer their order moved rather than expecting them to come back and check. This is the part that turns a catalogue into something people reopen.',
      },
      {
        heading: 'One backend, owned end to end',
        body: 'The API is Node.js and Express over MySQL with Sequelize, 149 endpoints across 58 models. Building both halves meant the response shapes could be designed around what the screens actually render, instead of the app reshaping whatever the server happened to return.',
      },
    ],
    stack: [
      { group: 'Mobile', items: ['Flutter', 'Dart', 'GetX', 'flutter_secure_storage', 'geolocator'] },
      { group: 'Backend', items: ['Node.js', 'Express', 'Sequelize', 'MySQL'] },
      { group: 'Platform', items: ['Firebase Auth', 'Firebase Cloud Messaging', 'App Store Connect'] },
    ],
    appStore: 'https://apps.apple.com/tn/app/librairie-le-bosphore/id6784185155',
  },
  {
    slug: 'bosphore-statistics',
    projectId: 'bosphore_statistics',
    title: 'Bosphore Statistics',
    tagline: 'Management reporting on mobile, with spreadsheet export generated on the device.',
    period: 'May 2026 – Sep 2026',
    role: 'Mobile engineer',
    facts: [
      { label: 'Screens', value: '27' },
      { label: 'Dart files', value: '217' },
      { label: 'Commits', value: '113' },
      { label: 'App Store', value: 'v1.2.2' },
    ],
    context:
      'Managers needed the group’s operating numbers somewhere other than a desktop — takings, stock movement and activity, readable between meetings rather than at the end of the week.',
    problem:
      'Dashboards on a phone usually fail in one of two ways: they shrink a desktop chart until it is unreadable, or they simplify until there is nothing left to decide on. And the moment a manager wants to do their own analysis, a read-only dashboard is a dead end.',
    approach: [
      {
        heading: 'Charts built for the thumb, not the mouse',
        body: 'fl_chart renders the visualisations with touch targets and label density chosen for a phone, rather than a desktop chart scaled down. Each screen answers one question instead of showing everything at once.',
      },
      {
        heading: 'Excel export without a server round trip',
        body: 'The sticking point was always the same request: "can I have this in Excel?". syncfusion_flutter_xlsio writes a real .xlsx on the device, so export works offline and no reporting endpoint had to be built, secured and maintained to serve files.',
      },
      {
        heading: 'Shipped, then kept shipping',
        body: 'Released and iterated through to v1.2.2 — three published updates rather than a launch and a long silence. The version history is the honest measure here: the app is in use and still being corrected.',
      },
    ],
    stack: [
      { group: 'Mobile', items: ['Flutter', 'Dart', 'GetX'] },
      { group: 'Reporting', items: ['fl_chart', 'syncfusion_flutter_xlsio'] },
      { group: 'Platform', items: ['App Store Connect'] },
    ],
    appStore: 'https://apps.apple.com/tn/app/bosphore-statistics/id6788696519',
  },
  {
    slug: 'bosphore-dispatching',
    projectId: 'bosphore_dispatching',
    title: 'Bosphore Dispatching',
    tagline: 'Warehouse and delivery dispatch that keeps working when the signal does not.',
    period: 'Jan 2026 – Dec 2026',
    role: 'Mobile engineer — Flutter app and Node.js API',
    facts: [
      { label: 'Screens', value: '32' },
      { label: 'Dart files', value: '185' },
      { label: 'API endpoints', value: '78' },
      { label: 'App Store', value: 'v2.3.0' },
    ],
    context:
      'Dispatch covers the stretch between a warehouse shelf and a customer door: what was picked, who is carrying it, where they are, and whether it arrived. Warehouse staff and drivers use the same app from opposite ends of that journey.',
    problem:
      'Connectivity is the whole problem. Warehouse aisles and stairwells drop signal, and a driver may be out of coverage for stretches at a time. An app that needs the network to record a scan loses the scan — and a dispatch tool that silently loses work is worse than a paper sheet.',
    approach: [
      {
        heading: 'Offline-first, not offline-tolerant',
        body: 'Scans and state changes are written to a local SQLite store through sqflite and treated as the source of truth until they sync. The distinction matters: the app never blocks on the network, so losing signal mid-aisle costs nothing.',
      },
      {
        heading: 'The camera as the scanner',
        body: 'mobile_scanner reads barcodes through the device camera, so the workflow runs on ordinary phones rather than requiring dedicated hardware for every operator.',
      },
      {
        heading: 'Live dispatch over Socket.io',
        body: 'The Node.js and Express backend pushes assignment and status changes over Socket.io with Redis behind it, so the dispatcher’s view reflects the field without polling. 78 endpoints across 32 Sequelize models on MySQL.',
      },
    ],
    stack: [
      { group: 'Mobile', items: ['Flutter', 'Dart', 'GetX', 'sqflite', 'mobile_scanner', 'geolocator'] },
      { group: 'Backend', items: ['Node.js', 'Express', 'Sequelize', 'MySQL', 'Redis', 'Socket.io'] },
      { group: 'Platform', items: ['App Store Connect'] },
    ],
    appStore: 'https://apps.apple.com/tn/app/bosphore-dispatching/id6783056595',
  },
  {
    slug: 'le-bosphore-rh',
    projectId: 'bosphore_rh',
    title: 'Le Bosphore RH',
    tagline: 'The group’s HR platform — attendance, staff records and documents, on mobile.',
    period: 'Jun 2026 – Nov 2026',
    role: 'Mobile engineer — Flutter app and Node.js API',
    facts: [
      { label: 'Screens', value: '44' },
      { label: 'Dart files', value: '206' },
      { label: 'API endpoints', value: '297' },
      { label: 'App Store', value: 'v1.7.1' },
    ],
    context:
      'HR work is wide rather than deep: staff records, attendance, leave, documents, and the approvals threaded between them. At 44 screens this is the largest of the group’s apps by surface area.',
    problem:
      'Breadth is the difficulty. Every one of those flows is individually simple, which makes it tempting to build forty-four loosely related screens. That produces an app nobody can navigate and no one can maintain — and HR data carries real consequences if permissions are wrong.',
    approach: [
      {
        heading: 'Geolocated attendance',
        body: 'Clock-in is tied to position through geolocator, so attendance is recorded where it happened rather than asserted after the fact — without the cost or maintenance of fixed badge terminals.',
      },
      {
        heading: 'Documents out of the database',
        body: 'Uploads go to Cloudinary via multer rather than into the database, keeping the records store lean and letting images be served and transformed without the API sitting in the path of every download.',
      },
      {
        heading: 'A typed schema, and a door that does not get kicked in',
        body: 'The backend runs Prisma against MariaDB, so the 27 models are typed at the call site instead of relying on hand-written queries staying correct. express-rate-limit guards the authentication surface, which on an HR system is the one that matters.',
      },
    ],
    stack: [
      { group: 'Mobile', items: ['Flutter', 'Dart', 'GetX', 'geolocator', 'mobile_scanner'] },
      { group: 'Backend', items: ['Node.js', 'Express', 'Prisma', 'MariaDB', 'Socket.io', 'express-rate-limit'] },
      { group: 'Platform', items: ['Firebase Cloud Messaging', 'Cloudinary', 'App Store Connect'] },
    ],
    appStore: 'https://apps.apple.com/tn/app/le-bosphore-rh/id6797465768',
    playStore: 'https://play.google.com/store/apps/details?id=tn.microzed.bosphorerh',
  },
  {
    slug: 'visites-equipe',
    projectId: 'visites_equipe',
    title: 'Visites Équipe',
    tagline: 'Supplier visits planned, scored and discussed by one team, in one app.',
    period: 'Released Dec 2026',
    role: 'Mobile engineer — Flutter app and Node.js API',
    facts: [
      { label: 'Screens', value: '27' },
      { label: 'Data models', value: '32' },
      { label: 'Backend', value: 'TypeScript' },
      { label: 'App Store', value: 'v1.0.1' },
    ],
    context:
      'Buyers visit suppliers, compare products and place orders. Visites Équipe is the internal app for that work: trips and visits planned day by day, supplier records, products, orders, and the conversation around them. Accounts are created by a company administrator.',
    problem:
      'A supplier visit produces photos, business cards, prices, impressions and promises, usually spread across a camera roll, a notebook and a group chat. By the time the team compares suppliers, the details are in several places and the scores are a matter of memory.',
    approach: [
      {
        heading: 'Notes and photos taken on site',
        body: 'Each visit holds its own photos and notes, and supplier records keep the photographed business card. Text is kept if the user leaves the screen part-way, because on a visit someone always interrupts.',
      },
      {
        heading: 'A score the team can explain',
        body: 'Products are rated on weighted criteria, and the API computes one score from them. A manual override sits beside the calculated value instead of replacing it, so it can always be undone. The scoring logic is covered by tests.',
      },
      {
        heading: 'Messaging and calls beside the work',
        body: 'Groups, files, voice messages, read receipts and voice calls are built in. Calls run over WebRTC, and Firebase Cloud Messaging with the native call screen lets a phone ring when the app is closed.',
      },
    ],
    stack: [
      { group: 'Mobile', items: ['Flutter', 'Dart', 'Riverpod', 'go_router', 'flutter_webrtc', 'flutter_map'] },
      { group: 'Backend', items: ['Node.js', 'Express', 'TypeScript', 'Prisma', 'MySQL', 'Zod'] },
      { group: 'Platform', items: ['Firebase Cloud Messaging', 'App Store Connect'] },
    ],
    appStore: 'https://apps.apple.com/tn/app/visites-%C3%A9quipe/id6846070073',
  },
  {
    slug: 'zebra-inventory-scanner',
    projectId: 'inventory_scanner',
    title: 'Zebra Inventory Scanner',
    tagline: 'Stock counting on rugged industrial handhelds, built for aisles with no signal.',
    period: 'Mar 2026 – Jul 2026',
    role: 'Mobile engineer',
    facts: [
      { label: 'Screens', value: '9' },
      { label: 'Dart files', value: '67' },
      { label: 'Target', value: 'Zebra handhelds' },
      { label: 'Storage', value: 'Offline SQLite' },
    ],
    context:
      'Stock counting across a multi-zone warehouse, run on Zebra rugged handhelds rather than phones — the devices warehouse staff already carry, with physical triggers and gloves in mind.',
    problem:
      'Counting is unforgiving: an interrupted count is a count that has to start again. The two hard constraints are that the deep warehouse has no reliable signal, and that the operator is often working one-handed in gloves while holding stock.',
    approach: [
      {
        heading: 'Nine screens on purpose',
        body: 'The smallest app in the group, and deliberately so. Every screen is reachable one-handed and readable at arm’s length; anything that was not part of counting stock was left out. Breadth here would be a defect, not a feature.',
      },
      {
        heading: 'The count survives the aisle',
        body: 'Counts persist to SQLite through sqflite as they are taken, so walking out of coverage — or a battery swap mid-count — costs nothing. Reconciliation happens on reconnect rather than during the work.',
      },
      {
        heading: 'Multi-zone by design',
        body: 'Stock is counted per zone and reconciled afterwards, which lets several operators work the warehouse in parallel without their counts colliding.',
      },
    ],
    stack: [
      { group: 'Mobile', items: ['Flutter', 'Dart', 'GetX', 'sqflite', 'mobile_scanner'] },
      { group: 'Hardware', items: ['Zebra rugged handhelds', 'Barcode scanning'] },
    ],
  },
  {
    slug: 'pos-finance-backend',
    projectId: 'pos_finance',
    title: 'POS & Finance Backend',
    tagline: 'The point-of-sale and finance system behind the group — the largest codebase of the set.',
    period: 'Jun 2025 – Sep 2026',
    role: 'Backend engineer',
    facts: [
      { label: 'Endpoints', value: '1 486' },
      { label: 'Commits', value: '1 641' },
      { label: 'JS files', value: '429' },
      { label: 'Duration', value: '15 months' },
    ],
    context:
      'Point of sale and the finance layer underneath it: tills, transactions, stock movement and the reporting built on top. Fifteen months of continuous work and the largest system described here.',
    problem:
      'A till cannot be slow and cannot be wrong. Those pull against each other — correctness wants to go to the database, speed wants to avoid it — and at this size the third problem appears: nobody can hold 1 486 endpoints in their head, including the person who wrote them.',
    approach: [
      {
        heading: 'Redis in front of the read path',
        body: 'ioredis caches what is read constantly and changes rarely, keeping the till responsive without putting that load on MySQL on every lookup.',
      },
      {
        heading: 'Socket.io for the things that must be seen now',
        body: 'Till and stock events are pushed rather than polled, so a second terminal reflects the first without a refresh — which is what people actually expect from a till.',
      },
      {
        heading: 'Swagger because memory does not scale',
        body: 'The API is documented with swagger-jsdoc and served through swagger-ui-express. At this endpoint count documentation stops being a nicety: it is how the surface stays usable by anyone building against it, including its author a year later.',
      },
    ],
    stack: [
      { group: 'Core', items: ['Node.js', 'Express', 'MySQL'] },
      { group: 'Performance', items: ['Redis (ioredis)', 'Socket.io'] },
      { group: 'Platform', items: ['JWT', 'Swagger', 'multer', 'nodemailer', 'bcrypt'] },
    ],
  },
];

export const CASE_STUDY_BY_SLUG = Object.fromEntries(
  CASE_STUDIES.map((c) => [c.slug, c]),
) as Record<string, CaseStudy>;
