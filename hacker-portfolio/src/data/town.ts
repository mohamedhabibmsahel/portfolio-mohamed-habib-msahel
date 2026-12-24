/** What each building in the 3D town says. Geometry comes from /blender/city.py. */
import { CASE_STUDIES } from './case-studies';
import { GITHUB, HOME, LINKEDIN, mailto, type HomeLang } from './home';
import { PROJECTS } from './portfolio';

export interface Stop {
  id: string;
  name: string;
  body: string;
  tags?: string[];
  rows?: { period: string; title: string }[];
  links: { label: string; href: string; main?: boolean; download?: boolean }[];
}

/** Picked up around the town, one per spot in layout.json. */
export const SKILLS = ['Flutter', 'Dart', 'Node.js', 'TypeScript', 'Firebase', 'Prisma', 'MySQL', 'SQLite', 'Socket.io', 'Redis', 'Riverpod', 'GetX'];

export const UI = {
  en: {
    explore: 'Explore the town', loading: 'Building the town', simple: 'Main site', simpleHref: '/',
    failed: 'The 3D town could not load here.', places: 'Places', close: 'Close', sound: 'Sound', mute: 'Mute',
    jump: 'Jump', hook: 'Ring', visited: 'rooftops visited', caseStudy: 'Case study', hide: 'Hide', show: 'Show',
    welcome: 'Each rooftop is a project. Throw your ring at the glowing ones to get there, and pick up the skills on the way.',
    keys: [['WASD', 'or arrows to run'], ['Space', 'jump twice, hold to glide'], ['E', 'throw your ring'], ['Drag', 'look around']],
    touch: [['Stick', 'run'], ['Jump', 'hold to glide'], ['Ring', 'or tap a building'], ['Drag', 'look around']],
    done: 'You have seen every rooftop. The lighthouse is where we talk.',
    night: 'Night', dusk: 'Sunset', skills: 'Skills', gotSkill: 'Skill collected', allSkills: 'That is the whole toolbox!', tidy: 'Put things back',
    move: 'Move', about: 'About me', home: 'Start',
    craft: 'How it’s made', step: 'Step', back: 'Back', next: 'Next', leave: 'Back to the town', hire: 'Let’s talk',
  },
  fr: {
    explore: 'Explorer la ville', loading: 'Construction de la ville', simple: 'Site principal', simpleHref: '/fr',
    failed: 'La ville 3D n’a pas pu se charger ici.', places: 'Lieux', close: 'Fermer', sound: 'Son', mute: 'Muet',
    jump: 'Sauter', hook: 'Anneau', visited: 'toits visités', caseStudy: 'Étude de cas (en anglais)', hide: 'Masquer', show: 'Afficher',
    welcome: 'Chaque toit est un projet. Lancez votre anneau sur ceux qui brillent, et ramassez les compétences en chemin.',
    keys: [['ZQSD', 'ou flèches pour courir'], ['Espace', 'double saut, maintenir pour planer'], ['E', 'lancer l’anneau'], ['Glisser', 'regarder autour']],
    touch: [['Stick', 'courir'], ['Sauter', 'maintenir pour planer'], ['Anneau', 'ou touchez un bâtiment'], ['Glisser', 'regarder autour']],
    done: 'Vous avez vu tous les toits. Le phare, c’est pour discuter.',
    night: 'Nuit', dusk: 'Coucher de soleil', skills: 'Compétences', gotSkill: 'Compétence trouvée', allSkills: 'Vous avez toute la boîte à outils !', tidy: 'Tout remettre en place',
    move: 'Se déplacer', about: 'À propos', home: 'Départ',
    craft: 'Les coulisses', step: 'Étape', back: 'Retour', next: 'Suivant', leave: 'Revenir en ville', hire: 'Parlons-en',
  },
} as const;

/** The "How it's made" tour. Entry 0 is the bare model, then one technique at a time, in the order of FX in world/materials.ts. */
export const CRAFT: Record<HomeLang, [string, string][]> = {
  en: [
    ['The bare model', 'Shapes and flat colours, as they leave Blender. Every step adds one technique.'],
    ['Baked light', 'Soft shadows and bounced light, worked out in Blender and stored in the town. Your device gets them almost for free.'],
    ['Drawn textures', 'Paving, plaster, wood and sand are calculated for each pixel. There are no texture files to download.'],
    ['Relief', 'Tiny bumps tilt the light, so stone looks cracked and wood has a grain.'],
    ['Fractal trees', 'Each branch splits into three smaller copies of itself, and the last ones carry the leaves.'],
    ['Cut-out plants', 'Grass, ferns and poppies are flat cards. Everything between the blades is cut away.'],
    ['Mirror water', 'The town is drawn a second time, upside down, and the bay shows it.'],
    ['Moving water', 'Ripples and foam follow the current along the coast.'],
    ['Particles', 'Mist and spray rise from the sea wall, and dust hangs in the air.'],
    ['Sun shafts', 'The air catches the light, and buildings cut dark streaks through it.'],
    ['Glow', 'Lamps, windows and signs spill light around them. That is everything on.'],
  ],
  fr: [
    ['Le modèle brut', 'Des formes et des couleurs unies, à la sortie de Blender. Chaque étape ajoute une technique.'],
    ['Lumière précalculée', 'Ombres douces et lumière réfléchie, calculées dans Blender et enregistrées dans la ville. Votre appareil n’a presque rien à faire.'],
    ['Textures dessinées', 'Pavés, enduit, bois et sable sont calculés pour chaque pixel. Aucun fichier de texture à télécharger.'],
    ['Relief', 'De minuscules bosses dévient la lumière : la pierre paraît fissurée et le bois a des veines.'],
    ['Arbres fractals', 'Chaque branche se divise en trois copies plus petites, et les dernières portent les feuilles.'],
    ['Plantes découpées', 'Herbes, fougères et coquelicots sont des cartes plates. Tout ce qui est entre les brins est découpé.'],
    ['Eau miroir', 'La ville est dessinée une deuxième fois, à l’envers, et la baie la reflète.'],
    ['Eau en mouvement', 'Les rides et l’écume suivent le courant le long de la côte.'],
    ['Particules', 'La brume et les embruns montent de la digue, et la poussière flotte dans l’air.'],
    ['Rayons de soleil', 'L’air accroche la lumière, et les bâtiments y découpent des traînées sombres.'],
    ['Halos', 'Les lampes, les fenêtres et les enseignes éclairent autour d’elles. Tout est allumé.'],
  ],
};

export function stops(lang: HomeLang, base: string): Stop[] {
  const c = HOME[lang];
  const cv = `${base}/assets/${c.cvFile}`;
  return [
    ...CASE_STUDIES.map((s): Stop => {
      const p = PROJECTS.find((x) => x.id === s.projectId);
      return {
        id: s.slug,
        name: s.title,
        body: p?.desc[lang] ?? s.tagline,
        tags: p?.tags,
        links: [
          ...(s.appStore ? [{ label: 'App Store', href: s.appStore, main: true }] : []),
          ...(s.playStore ? [{ label: 'Google Play', href: s.playStore }] : []),
          { label: UI[lang].caseStudy, href: `${base}/projects/${s.slug}`, main: !s.appStore },
        ],
      };
    }),
    {
      id: 'about',
      name: 'Mohamed Habib Msahel',
      body: c.intro,
      rows: c.background.map(({ period, title }) => ({ period, title })),
      links: [{ label: c.ctaCv, href: cv, main: true, download: true }, { label: 'LinkedIn', href: LINKEDIN }, { label: 'GitHub', href: GITHUB }],
    },
    {
      id: 'contact',
      name: c.contactTitle,
      body: c.contactBody,
      links: [{ label: c.ctaProject, href: mailto(c), main: true }, { label: c.ctaCv, href: cv, download: true }, { label: 'LinkedIn', href: LINKEDIN }],
    },
  ];
}

/** Pictures for the boards on the roofs. */
export function icons(base: string): Record<string, string> {
  return Object.fromEntries(
    CASE_STUDIES.flatMap((s) => {
      const m = PROJECTS.find((x) => x.id === s.projectId)?.media;
      const file = m?.type === 'image' ? m.url.split('/').pop() : null;
      return file ? [[s.slug, `${base}/assets/${file}`]] : [];
    }),
  );
}
