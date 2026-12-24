/** The maps and mascots a visitor can choose from. Models come from /blender. */
import type { DeskLayout } from './desk';

export type MapId = 'town' | 'moon' | 'desk' | 'reef';
export type HeroId = 'astronaut' | 'flamingo' | 'chameleon' | 'octopus' | 'hare';

/** What a map's script writes for the game: places, collision boxes and so on. */
export type Layout = typeof import('./layout.json') & {
  /** Half the width and depth of a map that is not round. */
  half?: number[];
  /** Springs of bubbles that carry a swimmer up. */
  vents?: number[][];
} & Partial<DeskLayout>;

export type Scene = 'sea' | 'space' | 'room' | 'deep';

export interface MapSpec {
  model: string;
  day: string;
  lamps: string;
  /** Vehicles that only this map has. */
  extra?: string;
  /** Where it lies: by the sea, in space, in a room, or under the sea. */
  scene: Scene;
  /** How much further than usual the mascots reach. */
  far: number;
  /** Which way he looks at the start; 0 is north. */
  yaw: number;
  gravity: number;
  jump: number;
  layout(): Promise<Layout>;
}

export const MAPS: Record<MapId, MapSpec> = {
  town: {
    model: 'city.glb', day: 'dusk.webp', lamps: 'lamps.webp', scene: 'sea', far: 1, yaw: 0, gravity: 30, jump: 12.5,
    layout: () => import('./layout.json').then((m) => m.default as Layout),
  },
  moon: {
    model: 'moon.glb', day: 'moon-day.webp', lamps: 'moon-lamps.webp', extra: 'moon-props.glb', scene: 'space', far: 1, yaw: 0, gravity: 13, jump: 10.5,
    layout: () => import('./moon.json').then((m) => m.default as unknown as Layout),
  },
  desk: {
    model: 'desk.glb', day: 'desk-day.webp', lamps: 'desk-lamps.webp', extra: 'desk-props.glb', scene: 'room', far: 2.1, yaw: 0.44, gravity: 30, jump: 12.5,
    layout: () => import('./desk.json').then((m) => m.default as unknown as Layout),
  },
  reef: {
    model: 'reef.glb', day: 'reef-day.webp', lamps: 'reef-lamps.webp', extra: 'reef-props.glb', scene: 'deep', far: 1, yaw: 0, gravity: 14, jump: 7.5,
    layout: () => import('./reef.json').then((m) => m.default as unknown as Layout),
  },
};

type Turn = [x: number, y: number, z: number];

export interface HeroSpec {
  model: string;
  /** Throws his ring at a mast, flies with his wings, is suddenly somewhere else, climbs walls, or leaps. */
  power: 'ring' | 'wings' | 'warp' | 'climb' | 'leap';
  /** How far away a roof may be, in metres. */
  reach: number;
  /** How far his head reaches, with room to spare: walls stop him there. */
  girth?: number;
  /** His left arm at the two ends of a wave, clear of his own head: turns about x, y and z. */
  wave: [from: Turn, to: Turn];
  /** Pale colours need less light than the black astronaut. */
  shade: number;
}

export const HEROES: Record<HeroId, HeroSpec> = {
  astronaut: { model: 'mascot.glb', power: 'ring', reach: 34, shade: 1, wave: [[0, -0.3, 1.36], [0, -0.3, 1.72]] },
  flamingo: { model: 'flamingo.glb', power: 'wings', reach: 48, shade: 0.55, wave: [[-1.34, -0.34, 1.65], [-1.24, -0.82, 1.82]] },
  chameleon: { model: 'chameleon.glb', power: 'warp', reach: 75, shade: 0.55, wave: [[0, -0.3, 1.6], [0, -0.3, 2]] },
  octopus: { model: 'octopus.glb', power: 'climb', reach: 34, shade: 0.6, girth: 0.77, wave: [[0, -0.3, 0.95], [0, -0.3, 1.35]] },
  hare: { model: 'hare.glb', power: 'leap', reach: 48, shade: 0.5, wave: [[0, -0.3, 1.55], [0, -0.3, 1.95]] },
};

/** Skin, darker skin and glow: the chameleon takes the next one every time he teleports. */
export const SKINS = [
  ['#2eb286', '#16766f', '#78f0ff'], ['#f0793a', '#a8402a', '#ffe06a'], ['#8a5cf0', '#4c2f9e', '#ff9df0'],
  ['#2f8fe8', '#1c4fa0', '#9dffe0'], ['#e8487c', '#8f2456', '#ffd0f0'], ['#e3b52c', '#94691a', '#ffffff'],
];
