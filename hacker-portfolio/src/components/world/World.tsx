'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EMAIL, HOME, type HomeLang } from '@/data/home';
import { LIVE } from '@/data/live';
import { CHOICES, CRAFT, icons, PLAY, ROOM, ROOMS, SKILLS, stops, UI } from '@/data/town';
import { HEROES, MAPS, type HeroId, type MapId } from '@/world/cast';
import { BUGS, medals } from '@/world/hunt';
import type { Screen } from '@/world/desk';
import type { World as Town } from '@/world/engine';
import type { Kind } from '@/world/games';
import { cleanName, NAME_MAX, readCode } from '@/world/names';
import { KINDS } from '@/world/rooms';
import { sfx } from '@/world/sfx';
import { track } from '@/lib/visits';
import { clock, complete, EMPTY, keep, keepStar, load, medal, MOST, POINTS, rank, score, star, starMap, STOPS, today, type Save } from './game';
import Board from './Board';
import Party from './Party';
import { Moves, PlayHud, PlayList } from './Play';
import Quiz from './Quiz';
import Rooms, { useLobby } from './Rooms';
import { usePlay } from './usePlay';
import { useRoom } from './useRoom';
import '@fontsource-variable/fredoka/index.css';
import './world.css';

type Won = 'quiz' | 'bugs' | 'skills' | 'run';

const SITE = 'https://mohamedhabibmsahel.github.io/portfolio-mohamed-habib-msahel';

/**
 * The 3D home page: the canvas, and everything written on top of it.
 * `files` is where models and pictures are, when that differs from the site.
 */
export default function World({ base, files = base }: { base: string; files?: string }) {
  const [lang, setLang] = useState<HomeLang>('en');
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [place, setPlace] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [open, setOpen] = useState(true);
  const [menu, setMenu] = useState(false);
  const [sound, setSound] = useState(true);
  const [night, setNight] = useState(false);
  const [saves, setSaves] = useState<Partial<Record<MapId, Save>>>({});
  const [toast, setToast] = useState<{ title: string; text: string; n: number } | null>(null);
  const [game, setGame] = useState(false); // the list of challenges is open
  const [hoops, setHoops] = useState<[number, number] | null>(null); // passed and total, during a run
  const [ran, setRan] = useState<number | null>(null); // the time of the run that just ended
  const [won, setWon] = useState<Won | null>(null); // the challenge that was just finished
  const [copied, setCopied] = useState(false);
  const [messy, setMessy] = useState(false);
  const [touch, setTouch] = useState(false);
  const [map, setMap] = useState<MapId>('town');
  const [hero, setHero] = useState<HeroId>('astronaut');
  const [choosing, setChoosing] = useState(false);
  const [step, setStep] = useState<number | null>(null); // of the "How it's made" tour

  const [player, setPlayer] = useState(''); // the name typed at the start
  const [wrongName, setWrongName] = useState(false);
  const [friend, setFriend] = useState<string | null>(null); // the room of a friend's link, or one chosen in the list
  const [plays, setPlays] = useState(false); // came for the games, not only to look around
  const [first, setFirst] = useState<Kind | null>(null); // the game of a room this visitor makes
  const [lobby, setLobby] = useState(false); // the list of rooms is open
  const [wide, setWide] = useState(false); // the list has a place of its own on the first screen
  const fresh = useRef(0);
  const [party, setParty] = useState(false); // the list of players is open
  const [invited, setInvited] = useState(false);

  const [take, setTake] = useState(0); // counts canvases; a new one after the graphics card drops the last

  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLButtonElement>(null);
  const town = useRef<Town | null>(null);
  const labels = useRef<HTMLDivElement>(null); // the other players' names, moved by the game
  const watch = useRef<HTMLElement>(null); // the clock of a run, written to directly
  const gameBox = useRef<HTMLDialogElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const after = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(saves);
  const said = useRef(new Set<string>()); // what was counted since the page opened
  const menuBox = useRef<HTMLDialogElement>(null);
  const roomsBox = useRef<HTMLDialogElement>(null);
  const chooseBox = useRef<HTMLDialogElement>(null);
  const wanted = useRef<HeroId>('astronaut'); // for the next canvas
  const words = useRef<Screen>({ apps: [], hint: '', none: '' }); // what the monitor on the desk says
  const resume = useRef(false); // the map was changed in the middle of a game

  const t = UI[lang];
  const list = useMemo(() => stops(lang, base), [lang, base]);
  const name = (id: string | null) => list.find((s) => s.id === id)?.name;
  const card = list.find((s) => s.id === place);
  const save = saves[map] ?? EMPTY;
  const skills = save.skills;
  const points = score(map, save);
  const title = t.ranks[rank(points)];
  const total = (Object.keys(MAPS) as MapId[]).reduce((n, id) => n + score(id, saves[id] ?? EMPTY), 0);

  /** Counts something once, by a fixed name. */
  const once = useCallback((what: string) => { if (!said.current.has(what)) { said.current.add(what); track(what); } }, []);
  const say = useCallback((title: string, text: string) => {
    setToast((s) => ({ title, text, n: (s?.n ?? 0) + 1 }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 2800);
  }, []);
  const change = useCallback((on: MapId, f: (s: Save) => Save) => {
    const all = { ...latest.current, [on]: f(latest.current[on] ?? EMPTY) };
    latest.current = all;
    keep(all);
    setSaves(all);
    return all[on]!;
  }, []);
  /** Shows how a challenge ended, once the last find has been celebrated. */
  const celebrate = useCallback((what: Won, wait = 1700) => {
    clearTimeout(after.current);
    after.current = setTimeout(() => { setWon(what); setMenu(false); setChoosing(false); setGame(true); if (what !== 'run') sfx.finale(); }, wait);
  }, []);
  const playNow = useRef<ReturnType<typeof usePlay> | null>(null); // for what the game calls
  const racing = useRef(false);
  const [daily, setDaily] = useState({ day: 0, streak: 0 });
  const langNow = useRef<HomeLang>('en');
  useEffect(() => { langNow.current = lang; }, [lang]);
  const wordsNow = useRef<(typeof UI)[HomeLang]>(t); // for what the game calls long after it was made
  useEffect(() => { wordsNow.current = t; }, [t]);

  // Browser-only facts, read after mount because the page is prerendered.
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('habibLang'); } catch { /* storage blocked */ }
     
    setTouch(matchMedia('(pointer: coarse)').matches);
    latest.current = load();
    setSaves(latest.current);
    setDaily(star());
    try { setPlayer(cleanName(localStorage.getItem('habibName') ?? '')); } catch { /* storage blocked */ }
    const asked = new URLSearchParams(location.search);
    const code = asked.get('room') ?? '', open = code.match(/^(town|moon|desk|reef)-[1-9]$/), on = open?.[1] ?? asked.get('map') ?? '';
    if (LIVE && (open || readCode(code))) { setFriend(open ? code : readCode(code)); setPlays(true); if (on in MAPS) setMap(on as MapId); }
    if (saved === 'fr' || (!saved && navigator.language.startsWith('fr'))) setLang('fr');
     
  }, []);
  useEffect(() => {
    const m = matchMedia('(min-width: 1200px) and (min-height: 640px)'), on = () => setWide(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => {
    Object.assign(words.current, UI[lang].screen, {
      apps: list.map((s) => ({ id: s.id, name: s.id === 'contact' ? 'Contact' : s.id === 'about' ? UI[lang].about : s.name, body: s.body })),
    });
    town.current?.reword();
  }, [lang, list]);

  useEffect(() => {
    let gone = false;
    let current: string | null = null;
    Promise.all([import('@/world/engine'), MAPS[map].layout()])
      .then(([{ createWorld }, layout]) => {
        if (gone || !canvas.current) return;
        town.current = createWorld(canvas.current, `${files}/world`, icons(files), SKILLS, {
          onProgress: setProgress,
          onReady: () => {
            setReady(true);
            const had = latest.current[map] ?? EMPTY;
            town.current?.restore(had.skills, had.bugs);
            if (starMap(today()) === map && star().day !== today()) town.current?.daily(today() * 7919);
            if (!resume.current) return;
            resume.current = false;
            sfx.unlock();
            setPlaying(true);
            town.current?.start();
            canvas.current?.focus();
          },
          onLost: () => {
            if (gone) return;
            setReady(false); setProgress(0); setPlaying(false); setStep(null); setPlace(null); setHoops(null); setNight(false);
            setTake((n) => n + 1);
          },
          onPlace: (id) => {
            setPlace(id);
            if (id && id !== 'home') setSeen((s) => (s.includes(id) ? s : [...s, id]));
          },
          onSkill: (i) => {
            const w = wordsNow.current;
            const n = change(map, (s) => (s.skills.includes(i) ? s : { ...s, skills: [...s.skills, i] })).skills.length;
            say(SKILLS[i], n === SKILLS.length ? w.allSkills : `${w.gotSkill}, ${n}/${SKILLS.length}`);
            if (n === SKILLS.length) celebrate('skills', 2600);
          },
          onBug: (i) => {
            const w = wordsNow.current;
            const n = change(map, (s) => (s.bugs.includes(i) ? s : { ...s, bugs: [...s.bugs, i] })).bugs.length;
            say(`+${POINTS.bug}`, `${w.gotBug}, ${n}/${BUGS}`);
            once('challenge-start-bugs');
            if (n === BUGS) { once('challenge-done-bugs'); celebrate('bugs'); }
          },
          onHoop: (n, of) => setHoops([n, of]),
          onClock: (s) => { if (watch.current) watch.current.textContent = clock(s); },
          onFinish: (s) => {
            change(map, (o) => ({ ...o, run: o.run === null ? s : Math.min(o.run, s) }));
            setHoops(null);
            setRan(s);
            if (!racing.current) celebrate('run', 500); // a race shows its own result
            once('challenge-done-run');
          },
          onMess: setMessy,
          onGame: (phase, seconds, n, heat) => playNow.current?.onGame(phase, seconds, n, heat),
          onGameOver: (kind, n) => { racing.current = kind === 'race'; playNow.current?.onGameOver(kind, n); },
          onTagged: (key) => playNow.current?.onTagged(key),
          onDaily: () => {
            const day = today(), had = star();
            const s = { day, streak: had.day === day - 1 ? had.streak + 1 : 1 };
            keepStar(s);
            setDaily(s);
            once('daily-star');
            say(PLAY[langNow.current].gotStar, PLAY[langNow.current].back);
          },
          onTarget: (at) => {
            // Runs every frame, so the label is moved directly.
            if ((at?.id ?? null) !== current) { current = at?.id ?? null; setTarget(current); }
            if (at && tag.current) {
              const half = tag.current.offsetWidth / 2 + 12;
              const x = Math.min(innerWidth - half, Math.max(half, at.x));
              const y = Math.min(innerHeight - 150, Math.max(122, at.y));
              tag.current.style.transform = `translate(-50%,-100%) translate(${x}px,${y}px)`;
            }
          },
        }, { map, layout, hero: wanted.current, screen: words.current, labels: labels.current }, take > 0);
      })
      .catch((e) => { console.error(e); if (!gone) setProgress(-1); }); // no WebGL
    return () => { gone = true; clearTimeout(after.current); town.current?.dispose(); town.current = null; };
  }, [files, take, map, change, once, say, celebrate]);

  useEffect(() => {
    const d = menuBox.current;
    if (!d) return;
    if (menu && !d.open) d.showModal();
    if (!menu && d.open) d.close();
    if (!menu && playing) canvas.current?.focus(); // so that Space jumps again
  }, [menu, playing]);

  useEffect(() => {
    const d = chooseBox.current;
    if (!d) return;
    if (choosing && !d.open) d.showModal();
    if (!choosing && d.open) d.close();
    if (!choosing && playing) canvas.current?.focus();
  }, [choosing, playing]);

  useEffect(() => {
    const d = gameBox.current;
    if (!d) return;
    if (game && !d.open) { d.showModal(); d.scrollTop = 0; }
    if (!game && d.open) d.close();
    if (!game && playing) canvas.current?.focus();
  }, [game, playing]);

  useEffect(() => {
    const d = roomsBox.current;
    if (!d) return;
    if (lobby && !d.open) { d.showModal(); d.scrollTop = 0; }
    if (!lobby && d.open) d.close();
    if (!lobby && playing) canvas.current?.focus();
  }, [lobby, playing]);

  const r = ROOM[lang];
  const { now: roomNow, host, asked, results, caught, link, room, players, hidden, hide, retry } = useRoom({
    active: playing && ready, map, hero, name: cleanName(player) || r.guest, plays, wanted: friend, first, town,
    onMeet: (p) => { if (p.name) say(p.name, r.came); },
    onEnter: (tag) => say(`${cleanName(player) || r.guest} #${tag}`, r.yours),
  });
  const code = friend && readCode(friend); // of the private room, when that is where we are
  const met = players.length > 1;
  const play = usePlay({
    town, room: roomNow, plays, host, asked, results, caught, players,
    onAlone: useCallback((kind, n) => { if (kind === 'rush') change(map, (s) => ({ ...s, rush: Math.max(s.rush ?? 0, n) })); }, [change, map]),
  });
  useEffect(() => { playNow.current = play; }, [play]);
  const ruler = players.find((p) => p.key === host?.key) ?? null;
  const kind = host?.kind ?? KINDS[0];
  /** Starts a game: the room's, or the stars alone. */
  const begin = (kind: Kind | null) => {
    clearTimeout(after.current);
    setGame(false); setParty(false); setMenu(false); setRan(null); setHoops(null);
    racing.current = kind === 'race';
    start();
    if (!kind) { play.alone(); return; }
    setPlays(true);
    play.start(kind).then((ok) => { if (!ok) say(PLAY[lang].busy, PLAY[lang].wait); });
  };
  const listing = LIVE !== null && (playing ? lobby : wide || lobby);
  const listed = useLobby(listing);
  useEffect(() => { if (met) once('met-player'); }, [met, once]);
  /** Keeps a name, or says that it can't be used. */
  const rename = (raw: string) => {
    const n = cleanName(raw);
    if (raw.trim() && !n) return false;
    setPlayer(n);
    try { localStorage.setItem('habibName', n); } catch { /* storage blocked */ }
    return true;
  };
  const invite = async () => {
    if (!room) return;
    once('friend-invited');
    const url = code ? `${SITE}/town?room=${code}&map=${map}` : `${SITE}/town?room=${room.id}`;
    try {
      if (touch && navigator.share) await navigator.share({ text: r.inviteText, url });
      else { await navigator.clipboard.writeText(url); setInvited(true); setTimeout(() => setInvited(false), 2600); }
    } catch { /* closed without sharing */ }
  };
  useEffect(() => { if (!party && playing) canvas.current?.focus(); }, [party, playing]);

  // Anonymous counts of who plays: once at the start, once after a minute on screen.
  const played = useRef(-1); // seconds, -1 before the first start
  useEffect(() => {
    if (!playing) return;
    if (played.current < 0) { played.current = 0; once('play-start'); }
    const t = setInterval(() => {
      if (document.hidden || played.current >= 60) return;
      if (++played.current === 60) once('play-1-minute');
    }, 1000);
    return () => clearInterval(t);
  }, [playing, once]);

  const start = useCallback(() => {
    sfx.unlock();
    setPlaying(true);
    town.current?.start();
    canvas.current?.focus();
  }, []);
  const enter = () => {
    const ok = rename(player);
    setWrongName(!ok);
    if (ok) start();
  };
  /** Goes to a room, on its own map, to play. */
  const goRoom = (wanted: string | null, on: MapId, kind?: Kind) => {
    const ok = rename(player);
    setWrongName(!ok);
    if (!ok) { setLobby(false); return false; }
    once(kind ? 'room-made' : wanted ? 'room-joined' : 'quick-play');
    if (wanted && readCode(wanted)) once('private-room');
    setFriend(wanted === '+' ? `+${++fresh.current}` : wanted);
    setFirst(kind ?? null);
    setPlays(true);
    setLobby(false); setParty(false); setGame(false);
    if (on !== map) { pickMap(on); resume.current = true; } else if (ready) start(); else resume.current = true;
    return true;
  };
  const run = (on: boolean) => {
    clearTimeout(after.current);
    setGame(false); setRan(null); setHoops(null);
    racing.current = false;
    if (play.game) play.stop();
    if (on) { start(); once('challenge-start-run'); }
    town.current?.run(on);
  };
  const answer = (id: string, right: boolean, first: boolean) => {
    once('challenge-start-quiz');
    if (right) sfx.right(); else sfx.wrong();
    const s = change(map, (o) => ({ ...o, quiz: { ...o.quiz, [id]: right ? (first ? POINTS.quiz : POINTS.second) : 0 } }));
    if (right) say(`+${first ? POINTS.quiz : POINTS.second}`, t.right);
    if (right && STOPS.every((q) => s.quiz[q])) { once('challenge-done-quiz'); celebrate('quiz'); }
  };
  const share = async () => {
    once('score-shared');
    const text = t.shareText(points, MOST, title), url = `${SITE}/town`;
    try {
      if (touch && navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); setCopied(true); setTimeout(() => setCopied(false), 2600); }
    } catch { /* closed without sharing */ }
  };
  const letter = `mailto:${EMAIL}?subject=${encodeURIComponent(t.mailSubject)}&body=${encodeURIComponent(t.mailBody(points, title))}`;
  const openGame = () => {
    clearTimeout(after.current);
    setWon(null);
    setGame(true);
    const k = (points / MOST) * 100;
    if (points) once(k > 75 ? 'score-76-100' : k > 50 ? 'score-51-75' : k > 25 ? 'score-26-50' : 'score-0-25');
  };

  const pickHero = (id: HeroId) => {
    once(`mascot-${id}`);
    setHero(id);
    wanted.current = id;
    town.current?.hero(id).catch(console.error);
  };
  const pickMap = (id: MapId) => {
    if (id === map) return;
    once(`map-${id}`);
    resume.current = playing;
    setChoosing(false);
    setReady(false); setProgress(0); setPlaying(false); setPlace(null); setTarget(null); setHoops(null); setNight(false); setMessy(false);
    sfx.scene(MAPS[id].scene);
    setMap(id);
  };

  const go = (id: string) => { setMenu(false); setOpen(true); start(); town.current?.travel(id); };
  const swap = () => {
    const l = lang === 'en' ? 'fr' : 'en';
    setLang(l);
    try { localStorage.setItem('habibLang', l); } catch { /* storage blocked */ }
  };

  const craft = (n: number | null) => {
    setMenu(false);
    setPlaying(true);
    setStep(n);
    if (n !== null && night) { setNight(false); town.current?.night(false); } // the steps are told at sunset
    town.current?.craft(n);
    if (n === null) canvas.current?.focus();
  };
  const last = CRAFT[lang].length - 1;
  const failed = progress < 0;
  const fr = lang === 'fr';
  const own = CHOICES[lang].heroes[hero];
  // under the sea everyone swims, and only the chameleon's second press does something else
  const me = MAPS[map].scene === 'deep' ? { ...own, jump: `${fr ? 'maintenir pour nager vers le haut' : 'hold to swim up'}${hero === 'chameleon' ? (fr ? ', encore pour se téléporter' : ', press again to teleport') : ''}` } : own;
  const hints = touch
    ? [['Stick', fr ? 'courir' : 'run'], [t.jump, me.jump], [me.go, t.orTap], [t.drag, t.look]]
    : [[fr ? 'ZQSD' : 'WASD', t.run], [fr ? 'Espace' : 'Space', me.jump], ['E', me.goHint], [t.drag, t.look]];
  const board = game && LIVE && <Board lang={lang} files={files} name={cleanName(player) || r.guest} hero={hero} points={total} onCount={once} />;
  const roomList = <Rooms lang={lang} files={files} map={map} lobby={listed} here={room?.line ?? null} onRoom={goRoom} />;
  const picker = (where: string) => (
    <div className="town-picks">
      <fieldset>
        <legend>{t.map}<span>{CHOICES[lang].maps[map].about}</span></legend>
        {(Object.keys(MAPS) as MapId[]).map((id) => (
          <label key={id}>
            <input type="radio" name={`map-${where}`} checked={map === id} onChange={() => pickMap(id)} />
            <img src={`${files}/world/pick-${id}.webp`} alt="" width={72} height={72} />
            <span><b>{CHOICES[lang].maps[id].name}</b>{CHOICES[lang].maps[id].about}</span>
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>{t.mascot}<span>{CHOICES[lang].heroes[hero].power}</span></legend>
        {(Object.keys(HEROES) as HeroId[]).map((id) => (
          <label key={id}>
            <input type="radio" name={`hero-${where}`} checked={hero === id} onChange={() => pickHero(id)} />
            <img src={`${files}/world/pick-${id}.webp`} alt="" width={72} height={72} />
            <span><b>{CHOICES[lang].heroes[id].name}</b>{CHOICES[lang].heroes[id].power}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );

  return (
    <div className={`town on-${map}${playing ? ' is-playing' : ''}`}
      // After a mouse click the keys go back to the game; keyboard users keep their place.
      onClick={(e) => { if (e.detail && playing && step === null && !menuBox.current?.open && !chooseBox.current?.open && !gameBox.current?.open && !party && !lobby) canvas.current?.focus(); }}>
      {/* The first frame of the opening shot, as a picture, until the real one is running. */}
      <picture className="town-poster">
        <source media="(max-aspect-ratio: 4/5)" srcSet={`${files}/world/${map === 'town' ? '' : `${map}-`}opening-tall.webp`} />
        <img src={`${files}/world/${map === 'town' ? '' : `${map}-`}opening.webp`} alt="" fetchPriority="high" />
      </picture>
      <canvas key={`${map}${take}`} ref={canvas} className={ready ? 'is-ready' : ''} tabIndex={-1} aria-label="3D town" />

      <div ref={labels} className="town-names" aria-hidden="true" hidden={!playing || step !== null} />

      <header className="town-bar">
        <span className="town-name">Mohamed Habib Msahel</span>
        <nav>
          {playing && step === null && (
            <button className="town-who" onClick={() => setChoosing(true)} aria-label={t.choose} title={t.choose}>
              <img src={`${files}/world/pick-${hero}.webp`} alt="" width={36} height={36} /><span>{t.choose}</span>
            </button>
          )}
          {playing && step === null && LIVE && (
            <button className="town-icon town-crowd" onClick={() => setParty(true)} aria-label={`${r.open}${players.length ? `, ${players.length}` : ''}`} title={r.open}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M3 19.5c0-3.6 2.6-6 6-6s6 2.4 6 6M15.5 4.9a3.5 3.5 0 0 1 0 6.2M17.5 14c2.2.8 3.5 2.8 3.5 5.5" /></svg>
              {players.length > 0 && <b>{players.length}</b>}
            </button>
          )}
          {playing && step === null && (
            <button className="town-score" onClick={openGame} aria-label={`${t.game}, ${points} ${t.points}`} title={t.game}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.5a4 4 0 0 0 4 5M17 6h3.5a4 4 0 0 1-4 5M12 14v4M8 20h8" /></svg><b>{points}</b>
            </button>
          )}
          {playing && step === null && <button className="town-places" onClick={() => setMenu(true)} aria-label={`${t.places}, ${seen.length}/${list.length}`}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c4-4.6 6.5-8 6.5-11a6.5 6.5 0 0 0-13 0c0 3 2.5 6.4 6.5 11z" /><circle cx="12" cy="10" r="2.2" /></svg>
              <span>{t.places}</span> <b>{seen.length}/{list.length}</b></button>}
          {playing && (
            <button className="town-icon" aria-label={sound ? t.mute : t.sound} title={sound ? t.mute : t.sound} onClick={() => { setSound(!sound); sfx.enable(!sound); }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
                {sound ? <path d="M15 9a4.2 4.2 0 0 1 0 6M17.5 6.5a7.8 7.8 0 0 1 0 11" /> : <path d="m15.5 9.5 5 5m0-5-5 5" />}</svg>
            </button>
          )}
          <button className="town-icon town-moon" aria-label={night ? t.dusk : t.night} title={night ? t.dusk : t.night} onClick={() => { setNight(!night); town.current?.night(!night); }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              {night ? <><circle cx="12" cy="12" r="4" fill="currentColor" /><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8" /></>
                : <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" fill="currentColor" />}
            </svg>
          </button>
          <button lang={lang === 'en' ? 'fr' : 'en'} onClick={swap}>{lang === 'en' ? 'FR' : 'EN'}</button>
          {playing && step === null && map === 'town' && <button className="town-wide" onClick={() => craft(0)}>{t.craft}</button>}
          {playing && <a className="town-wide" href={`${base}${t.simpleHref}`}>{t.simple}</a>}
        </nav>
      </header>

      {!playing && (
        <main className="town-intro">
          <div className={`town-top${wide && !failed && LIVE ? ' has-rooms' : ''}`}>
          <div className="town-pitch">
            <p className="town-status">{HOME[lang].status}</p>
            <h1>{HOME[lang].headline}</h1>
            {failed && <p>{t.failed}</p>}
            {!failed && LIVE && (
              <div className="town-named">
                <label htmlFor="town-name">{r.name}</label>
                <input id="town-name" value={player} maxLength={NAME_MAX} placeholder={r.guest} autoComplete="nickname" enterKeyHint="go" spellCheck={false}
                  aria-describedby="town-name-note" aria-invalid={wrongName}
                  onChange={(e) => { setPlayer(e.target.value); setWrongName(false); }}
                  onKeyDown={(e) => { if (e.key === 'Enter' && ready && !e.nativeEvent.isComposing) enter(); }} />
                <span id="town-name-note" role={wrongName ? 'alert' : undefined}>{wrongName ? r.badName : r.seen}</span>
              </div>
            )}
            <div className="town-go">
              {!failed && (
                <button className="town-start" disabled={!ready} onClick={enter}
                  style={{ '--p': `${Math.round(progress * 100)}%` } as React.CSSProperties}>
                  {ready ? (friend && plays ? ROOMS[lang].yourRoom : t.explore) : `${t.loading} ${Math.round(progress * 100)}%`}
                </button>
              )}
              {!failed && LIVE && !wide && <button className="town-more" onClick={() => setLobby(true)}>{ROOMS[lang].play}</button>}
              <a href={`${base}${t.simpleHref}`}>{t.simple}</a>
            </div>
          </div>
          {wide && !failed && LIVE && <aside className="town-aside">{roomList}</aside>}
          </div>
          {!failed && picker('intro')}
        </main>
      )}

      {step !== null && (
        <section className="town-craft" aria-live="polite">
          <p>{t.step} {step}/{last}</p>
          <div className="town-dashes" aria-hidden="true">{CRAFT[lang].slice(1).map(([title], i) => <i key={title} className={i < step ? 'on' : ''} />)}</div>
          <h2>{CRAFT[lang][step][0]}</h2>
          <p>{CRAFT[lang][step][1]}</p>
          <div className="town-links">
            <button disabled={!step} onClick={() => craft(step - 1)}>{t.back}</button>
            {step < last ? <button className="main" onClick={() => craft(step + 1)}>{t.next}</button>
              : <button className="main" onClick={() => { craft(null); go('contact'); }}>{t.hire}</button>}
            <button className="plain" onClick={() => craft(null)}>{t.leave}</button>
          </div>
        </section>
      )}

      {playing && step === null && (
        <>
          <button ref={tag} className="town-tag" hidden={!target} onClick={() => town.current?.hook()} tabIndex={-1}>
            {target === 'contact' ? 'Contact' : target === 'about' ? t.about : name(target) ?? t.home} {!touch && <kbd>E</kbd>}
          </button>

          <canvas ref={(c) => town.current?.map(c)} className="town-map" aria-hidden="true" />
          <p className="town-toast" hidden={play.hud?.phase === 'wait'} role="status" key={toast?.n}>
            {toast && <><b>{toast.title}</b> {toast.text}</>}
          </p>

          {hoops && (
            <div className="town-run">
              <b ref={watch}>0:00.0</b><span>{hoops[0]}/{hoops[1]} {t.hoops}</span>
              <button onClick={() => run(false)}>{t.stop}</button>
            </div>
          )}
          <PlayHud g={play} lang={lang} touch={touch} racing={!!hoops} host={ruler && link === 'on' ? ruler.name || r.guest : null} kind={kind} plays={plays} invited={invited}
            onHow={begin} onAlone={() => begin(null)} onJoin={() => setPlays(true)} onRoom={() => setParty(true)} onInvite={invite} />
          <Moves lang={lang} onWave={() => town.current?.wave()} onDance={() => town.current?.dance()} onReact={(i) => town.current?.react(i)} />

          <section className="town-card" aria-live="polite" hidden={!place || !!hoops || !!play.game}>
            {place === 'home' && (
              <>
                <p>{seen.length >= list.length ? t.done : map === 'desk' ? t.deskWelcome : t.welcome}</p>
                <ul className="town-keys">{[...hints, ...(met && !touch ? [['H', r.waveKey]] : [])].map(([k, v]) => <li key={k}><kbd>{k}</kbd> {v}</li>)}</ul>
                <div className="town-links"><button className="main" onClick={openGame}>{t.game}</button></div>
              </>
            )}
            {card && (
              <>
                <h2>{card.name}</h2>
                {touch && <button className="town-fold" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? t.hide : t.show}</button>}
                {(!touch || open) && (
                  <>
                    <p>{card.body}</p>
                    <Quiz key={`${map}-${card.id}`} id={card.id} map={map} lang={lang} got={save.quiz[card.id]} onAnswer={answer} />
                    {card.rows && <ul className="town-rows">{card.rows.map((r) => <li key={r.title}><span>{r.period}</span>{r.title}</li>)}</ul>}
                    {card.tags && <p className="town-tags">{card.tags.join(', ')}</p>}
                    {card.id === 'contact' && <p className="town-mail">{EMAIL}</p>}
                    <div className="town-links">
                      {card.links.map((l) => (
                        <a key={l.label} className={l.main ? 'main' : ''} href={l.href} download={l.download}
                          {...(l.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}>{l.label}</a>
                      ))}
                    </div>
                  </>
                )}
              </>
            )}
          </section>

          {touch && (
            <div className="town-pads">
              <Stick label={t.move} onMove={(x, y) => town.current?.steer(x, y)} />
              <div>
                <button className="town-hook" disabled={!target && !play.role} onPointerDown={() => town.current?.hook()}>{play.role === 'hider' ? PLAY[lang].change : play.role && !target ? PLAY[lang].zap : me.go}</button>
                <button onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); town.current?.jump(true); }}
                  onPointerUp={() => town.current?.jump(false)} onPointerCancel={() => town.current?.jump(false)}>{t.jump}</button>
              </div>
            </div>
          )}
        </>
      )}

      <dialog ref={menuBox} className="town-menu" onClose={() => setMenu(false)} onClick={(e) => { if (e.target === e.currentTarget) setMenu(false); }}>
        <div>
          <h2>{t.places}</h2>
          <p>{seen.length}/{list.length} {t.visited}</p>
          <ul className="town-list">
            {list.map((s) => (
              <li key={s.id}>
                <button onClick={() => go(s.id)}>{s.id === 'about' ? t.about : s.id === 'contact' ? 'Contact' : s.name}
                  {seen.includes(s.id) && <span aria-label={t.visited}>✓</span>}</button>
              </li>
            ))}
          </ul>
          <h3>{t.skills} {skills.length}/{SKILLS.length}</h3>
          <ul className="town-skills">{SKILLS.map((s, i) => <li key={s} className={skills.includes(i) ? 'got' : ''}>{s}</li>)}</ul>
          <div className="town-links">
            <a href={`${base}${t.simpleHref}`}>{t.simple}</a>
            {map === 'town' && <button onClick={() => craft(0)}>{t.craft}</button>}
            {messy && <button onClick={() => { town.current?.tidy(); setMenu(false); }}>{t.tidy}</button>}
            <button onClick={() => setMenu(false)}>{t.close}</button>
          </div>
        </div>
      </dialog>

      <Party open={party} onClose={() => setParty(false)} lang={lang} files={files} map={map} link={link} play={play} host={ruler} kind={kind} players={players} hidden={hidden} onHide={hide} onRetry={retry}
        name={cleanName(player) || r.guest} onName={rename} code={code} onCode={setFriend} onLeave={() => setFriend(null)} onOthers={() => { setParty(false); setLobby(true); }}
        onInvite={invite} invited={invited} onWave={() => town.current?.wave()} onStart={begin} />

      <dialog ref={gameBox} className="town-menu town-game" onClose={() => setGame(false)} onClick={(e) => { if (e.target === e.currentTarget) setGame(false); }}>
        <div>
          <h2>{!won ? PLAY[lang].all : won !== 'run' ? t.won[won] : ran !== null && `${t.finished} ${clock(ran)}, ${t[medal(map, ran)!].toLowerCase()}`}</h2>
          <div className="town-total">
            <p><b>{points}</b> {t.of} {MOST} {t.points}{won && ` ${t.onMap}`}</p>
            <p>{title}</p>
            <progress value={points} max={MOST} aria-label={t.score} />
          </div>
          {complete(save) && <p>{t.allDone}</p>}
          {won ? (
            <>
              <div className="town-links">
                <button onClick={share}>{copied ? t.shared : t.share}</button>
                {won === 'run' && <button onClick={() => run(true)}>{t.again}</button>}
                <button onClick={() => { setWon(null); gameBox.current?.scrollTo(0, 0); }}>{t.others}</button>
              </div>
              <section className="town-invite">
                <h3>{t.invite}</h3>
                <p>{t.inviteText}</p>
                <div className="town-links"><a className="main" href={letter} onClick={() => once('contact-from-game')}>{t.write}</a></div>
                <span>{EMAIL}</span>
              </section>
              {board}
              <div className="town-links"><button className="plain" onClick={() => setGame(false)}>{t.playOn}</button></div>
            </>
          ) : <>
          <PlayList lang={lang} best={save.rush ?? 0} onAlone={() => begin(null)} onPlayers={LIVE ? () => { setGame(false); setLobby(true); } : null}
            daily={{ where: CHOICES[lang].maps[starMap(today())].name, found: daily.day === today(), here: starMap(today()) === map, streak: daily.day >= today() - 1 ? daily.streak : 0 }} />
          <ul className="town-tasks">
            <li>
              <h3>{t.quizName}</h3><b>{Object.values(save.quiz).filter(Boolean).length}/{STOPS.length}</b>
              <p>{t.quizAbout}</p>
              <div className="town-links"><button onClick={() => { setGame(false); setMenu(true); }}>{t.places}</button></div>
            </li>
            <li>
              <h3>{t.bugsName}</h3><b>{save.bugs.length}/{BUGS}</b>
              <p>{t.bugsAbout}</p>
              {save.bugs.length < BUGS && <div className="town-links"><button onClick={() => { setGame(false); start(); town.current?.hint(); once('challenge-start-bugs'); }}>{t.hint}</button></div>}
            </li>
            <li>
              <h3>{t.runName}</h3><b>{save.run === null ? '' : `${t.best} ${clock(save.run)}`}</b>
              <p>{t.runAbout} {t.gold} {t.under} {clock(medals(map)[0])}, {t.silver.toLowerCase()} {t.under} {clock(medals(map)[1])}.</p>
              <div className="town-links"><button className="main" onClick={() => run(true)}>{save.run === null ? t.go : t.again}</button></div>
            </li>
            <li>
              <h3>{t.skills}</h3><b>{skills.length}/{SKILLS.length}</b>
              <p>{t.skillsAbout}</p>
            </li>
          </ul>
          <p>{t.newMap}</p>
          {board}
          <div className="town-links">
            {points > 0 && <button onClick={share}>{copied ? t.shared : t.share}</button>}
            <button onClick={() => { setGame(false); go('contact'); }}>{t.talk}</button>
            <button className="plain" onClick={() => setGame(false)}>{t.close}</button>
          </div>
          </>}
        </div>
      </dialog>

      {(!wide || playing) && (
        <dialog ref={roomsBox} className="town-menu town-lobby" onClose={() => setLobby(false)} onClick={(e) => { if (e.target === e.currentTarget) setLobby(false); }}>
          <div>
            {lobby && roomList}
            <div className="town-links"><button className="plain" onClick={() => setLobby(false)}>{t.close}</button></div>
          </div>
        </dialog>
      )}

      <dialog ref={chooseBox} className="town-menu town-choose" onClose={() => setChoosing(false)} onClick={(e) => { if (e.target === e.currentTarget) setChoosing(false); }}>
        <div>
          <h2>{t.choose}</h2>
          {picker('game')}
          <div className="town-links"><button className="main" onClick={() => setChoosing(false)}>{t.close}</button></div>
        </div>
      </dialog>
    </div>
  );
}

function Stick({ label, onMove }: { label: string; onMove: (x: number, y: number) => void }) {
  const knob = useRef<HTMLSpanElement>(null);
  const move = (e: React.PointerEvent<HTMLDivElement>, on: boolean) => {
    const r = e.currentTarget.getBoundingClientRect();
    const R = r.width / 2;
    let x = on ? (e.clientX - r.left - R) / R : 0;
    let y = on ? (e.clientY - r.top - R) / R : 0;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    if (knob.current) knob.current.style.transform = `translate(${x * R * 0.6}px,${y * R * 0.6}px)`;
    onMove(x, -y);
  };
  return (
    <div className="town-stick" role="application" aria-label={label}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e, true); }}
      onPointerMove={(e) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) move(e, true); }}
      onPointerUp={(e) => move(e, false)} onPointerCancel={(e) => move(e, false)}>
      <span ref={knob} />
    </div>
  );
}
