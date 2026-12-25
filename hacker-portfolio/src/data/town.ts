/** What each building in the 3D town says. Geometry comes from /blender/city.py. */
import { CASE_STUDIES } from './case-studies';
import { GITHUB, HOME, LINKEDIN, mailto, type HomeLang } from './home';
import { PROJECTS } from './portfolio';
import type { HeroId, MapId } from '@/world/cast';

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
    explore: 'Start exploring', loading: 'Building the map', simple: 'Main site', simpleHref: '/',
    failed: 'The 3D town could not load here.', places: 'Places', close: 'Close', sound: 'Sound', mute: 'Mute',
    jump: 'Jump', map: 'Map', mascot: 'Mascot', choose: 'Map and mascot', visited: 'rooftops visited', caseStudy: 'Case study', hide: 'Hide', show: 'Show',
    welcome: 'Each rooftop is a project with a question to answer. Find the bugs, beat the clock, and climb from visitor to legend.',
    deskWelcome: 'You are tiny, and everything works. Run on the keyboard to type: keys 1 to 9 open the projects on the monitor. Climb on the mouse to move the pointer, and jump to click.',
    screen: { hint: 'Jump on 1 to 9, or type a name and press Enter', none: 'Nothing by that name. Try 1 to 9.' },
    run: 'or arrows to run', look: 'look around', drag: 'Drag', orTap: 'or tap a place',
    done: 'You have seen every project. Contact is where we talk.',
    night: 'Night', dusk: 'Sunset', skills: 'Skills', gotSkill: 'Skill collected', allSkills: 'That is the whole toolbox!', tidy: 'Put things back',
    move: 'Move', about: 'About me', home: 'Start',
    game: 'Challenges', score: 'Score', points: 'points', of: 'of', question: 'Question', right: 'Correct!', wrong: 'Not that one. Try again for fewer points.', known: 'Answered',
    quizName: 'Quiz', quizAbout: 'One question on each project’s roof. The answers are in this site.',
    bugsName: 'Bug hunt', bugsAbout: 'Eight bugs hide on every map. They chirp faster when you are close.', hint: 'Show me one', gotBug: 'Bug fixed',
    runName: 'Timed run', runAbout: 'Run through nine hoops, once round the map.', go: 'Start the run', again: 'Run again', stop: 'Stop the run', best: 'Best', hoops: 'hoops',
    skillsAbout: 'Twelve tools I work with, spread over the map.', gold: 'Gold', silver: 'Silver', bronze: 'Bronze', under: 'under', finished: 'Finished in',
    ranks: ['Visitor', 'Intern', 'Junior developer', 'Senior developer', 'Lead developer', 'Legend'], allDone: 'You finished every challenge on this map.',
    share: 'Share my score', shared: 'Copied, paste it anywhere', shareText: (n: number, most: number, rank: string) => `I scored ${n} of ${most} (${rank}) in Mohamed Habib Msahel’s 3D portfolio. Can you beat me?`,
    newMap: 'Each map has its own score.', talk: 'Talk to me',
    won: { quiz: 'You answered every question', bugs: 'You fixed all eight bugs', skills: 'You found all twelve skills' }, onMap: 'on this map', others: 'All challenges', playOn: 'Keep playing',
    invite: 'Want an app like this?', inviteText: 'I design and build apps from the first screen to the server. Tell me your idea and I’ll write back.', write: 'Write to me',
    mailSubject: 'An idea for an app', mailBody: (n: number, rank: string) => `Hello Mohamed,\n\nI played your 3D portfolio (${n} points, ${rank}) and I have an idea for an app.\n\nWhat it should do:\nWho will use it:\nWhen I need it:\n`,
    craft: 'How it’s made', step: 'Step', back: 'Back', next: 'Next', leave: 'Back to the town', hire: 'Let’s talk',
  },
  fr: {
    explore: 'Partir explorer', loading: 'Construction de la carte', simple: 'Site principal', simpleHref: '/fr',
    failed: 'La ville 3D n’a pas pu se charger ici.', places: 'Lieux', close: 'Fermer', sound: 'Son', mute: 'Muet',
    jump: 'Sauter', map: 'Carte', mascot: 'Mascotte', choose: 'Carte et mascotte', visited: 'toits visités', caseStudy: 'Étude de cas (en anglais)', hide: 'Masquer', show: 'Afficher',
    welcome: 'Chaque toit est un projet, avec une question. Trouvez les bugs, battez le chrono, et passez de visiteur à légende.',
    deskWelcome: 'Vous êtes minuscule, et tout fonctionne. Courez sur le clavier pour écrire : les touches 1 à 9 ouvrent les projets sur l’écran. Montez sur la souris pour déplacer le pointeur, et sautez pour cliquer.',
    screen: { hint: 'Sautez sur 1 à 9, ou écrivez un nom puis Entrée', none: 'Rien à ce nom. Essayez de 1 à 9.' },
    run: 'ou flèches pour courir', look: 'regarder autour', drag: 'Glisser', orTap: 'ou touchez un lieu',
    done: 'Vous avez vu tous les projets. Contact, c’est pour discuter.',
    night: 'Nuit', dusk: 'Coucher de soleil', skills: 'Compétences', gotSkill: 'Compétence trouvée', allSkills: 'Vous avez toute la boîte à outils !', tidy: 'Tout remettre en place',
    move: 'Se déplacer', about: 'À propos', home: 'Départ',
    game: 'Défis', score: 'Score', points: 'points', of: 'sur', question: 'Question', right: 'Bonne réponse !', wrong: 'Ce n’est pas ça. Réessayez pour moins de points.', known: 'Répondu',
    quizName: 'Quiz', quizAbout: 'Une question sur le toit de chaque projet. Les réponses sont dans ce site.',
    bugsName: 'Chasse aux bugs', bugsAbout: 'Huit bugs se cachent sur chaque carte. Ils chantent plus vite quand vous approchez.', hint: 'Montrez-m’en un', gotBug: 'Bug corrigé',
    runName: 'Course chronométrée', runAbout: 'Passez dans neuf cerceaux, une fois autour de la carte.', go: 'Lancer la course', again: 'Recommencer', stop: 'Arrêter la course', best: 'Record', hoops: 'cerceaux',
    skillsAbout: 'Douze outils avec lesquels je travaille, répartis sur la carte.', gold: 'Or', silver: 'Argent', bronze: 'Bronze', under: 'en moins de', finished: 'Terminé en',
    ranks: ['Visiteur', 'Stagiaire', 'Développeur junior', 'Développeur senior', 'Lead développeur', 'Légende'], allDone: 'Vous avez terminé tous les défis de cette carte.',
    share: 'Partager mon score', shared: 'Copié, collez-le où vous voulez', shareText: (n: number, most: number, rank: string) => `J’ai marqué ${n} points sur ${most} (${rank}) dans le portfolio 3D de Mohamed Habib Msahel. Vous faites mieux ?`,
    newMap: 'Chaque carte a son propre score.', talk: 'Me contacter',
    won: { quiz: 'Vous avez répondu à toutes les questions', bugs: 'Vous avez corrigé les huit bugs', skills: 'Vous avez trouvé les douze compétences' }, onMap: 'sur cette carte', others: 'Tous les défis', playOn: 'Continuer à jouer',
    invite: 'Envie d’une application comme celle-ci ?', inviteText: 'Je conçois et développe des applications, du premier écran jusqu’au serveur. Parlez-moi de votre idée, je vous répondrai.', write: 'M’écrire',
    mailSubject: 'Une idée d’application', mailBody: (n: number, rank: string) => `Bonjour Mohamed,\n\nJ’ai joué dans votre portfolio 3D (${n} points, ${rank}) et j’ai une idée d’application.\n\nCe qu’elle doit faire :\nQui va l’utiliser :\nPour quand :\n`,
    craft: 'Les coulisses', step: 'Étape', back: 'Retour', next: 'Suivant', leave: 'Revenir en ville', hire: 'Parlons-en',
  },
} as const;

/** The list of rooms, and the part of the host. */
export const ROOMS = {
  en: {
    title: 'Rooms', play: 'Play with others', none: 'Nobody is playing right now. Start a room and send a friend the link.', loading: 'Looking for rooms…',
    quick: 'Quick play', make: 'New room', create: 'Create the room', back: 'Back', enter: 'Join', withCode: 'Code', full: 'Full', here: 'You are here',
    haveCode: 'Have a code from a friend?', locked: 'This room is private. Ask its host for the code.', noRoom: 'There is no room with this code.', wrongCode: 'This is not the code of this room.',
    of: (who: string) => `${who}’s room`, waiting: 'Waiting to start', playing: 'Game going on', onMap: (map: string) => `It opens on the map you have chosen: ${map}.`,
    game: 'Game', from: (n: number) => (n > 1 ? `${n} to 8 players` : '1 to 8 players'), who: 'Who can join', open: 'Open to all', openAbout: 'Anyone can join from the list', private: 'Private', privateAbout: 'Only with your code',
    host: 'host', visits: 'looking around', hostStarts: (who: string) => `${who} starts the game.`, yours: 'You are the host.', start: 'Start', endAll: 'End the game', another: 'Another game', others: 'Other rooms', room: 'Room', copied: 'Link copied',
    goingOn: (game: string) => `${game} is going on.`, begins: 'is about to start. You play in the next one.', wait: (s: number) => `is going on. You play in the next one, in ${s} s at most.`, hunter: 'hunter', found: 'found', hides: 'hiding',
    together: 'Games with others', togetherAbout: 'Prop hunt, race, tag and star rush, for up to eight players.', yourRoom: 'Join your friend',
  },
  fr: {
    title: 'Salles', play: 'Jouer à plusieurs', none: 'Personne ne joue pour l’instant. Ouvrez une salle et envoyez le lien à un ami.', loading: 'Recherche des salles…',
    quick: 'Partie rapide', make: 'Nouvelle salle', create: 'Créer la salle', back: 'Retour', enter: 'Entrer', withCode: 'Code', full: 'Complet', here: 'Vous y êtes',
    haveCode: 'Un ami vous a donné un code ?', locked: 'Cette salle est privée. Demandez le code à son hôte.', noRoom: 'Aucune salle n’a ce code.', wrongCode: 'Ce n’est pas le code de cette salle.',
    of: (who: string) => `Salle de ${who}`, waiting: 'En attente', playing: 'Partie en cours', onMap: (map: string) => `Elle s’ouvre sur la carte que vous avez choisie : ${map}.`,
    game: 'Jeu', from: (n: number) => (n > 1 ? `de ${n} à 8 joueurs` : 'de 1 à 8 joueurs'), who: 'Qui peut entrer', open: 'Ouverte à tous', openAbout: 'On y entre depuis la liste', private: 'Privée', privateAbout: 'Seulement avec votre code',
    host: 'hôte', visits: 'en visite', hostStarts: (who: string) => `${who} lance la partie.`, yours: 'Vous êtes l’hôte.', start: 'Lancer', endAll: 'Arrêter la partie', another: 'Autre jeu', others: 'Autres salles', room: 'Salle', copied: 'Lien copié',
    goingOn: (game: string) => `Partie en cours : ${game}.`, begins: 'va commencer. Vous jouerez la prochaine.', wait: (s: number) => `est en cours. Vous jouerez la prochaine, dans ${s} s au plus.`, hunter: 'chasseur', found: 'trouvé', hides: 'se cache',
    together: 'Jeux à plusieurs', togetherAbout: 'Cache-objets, course, chat et pluie d’étoiles, jusqu’à huit joueurs.', yourRoom: 'Rejoindre votre ami',
  },
} as const;

/** Meeting other players. */
export const ROOM = {
  en: {
    name: 'Your name in the game', guest: 'Guest', seen: 'Other players on your map can see it.', badName: 'Please choose another name.', save: 'Save',
    title: 'Players here', open: 'Players', you: 'You', hide: 'Hide', show: 'Show', close: 'Close', retry: 'Try again',
    joining: 'Looking for other players…', lost: 'Connection lost. It comes back by itself, and you can keep playing.', off: 'Other players can’t be reached right now. You can still play alone.',
    full: 'Every room on this map is full. You can play alone, or try again in a moment.',
    alone: 'You are the first one here. Send a friend the link and you will meet on this map.', count: (n: number) => `${n} players are on this map, including you.`,
    invite: 'Copy a link for a friend', copied: 'Link copied', inviteText: 'Come and meet me in this 3D town:', missing: 'There is no private room with this code. It may have been replaced by a new one.', fullPrivate: 'This private room is full. Eight players fit in it.',
    private: 'Private room', privateAbout: 'Play only with the people you invite.', make: 'Create a private room', makeAbout: 'Creating one needs a Google account. Your friends join with the link or the code, without an account.',
    code: 'Room code', join: 'Join', badCode: 'A code has six letters or digits.', here: 'You are in a private room. Send the link, or tell your friends this code:', leaveRoom: 'Leave the private room', renew: 'New code', renewAbout: 'A new code closes the old room.', busy: 'One moment…',
    made: 'Private room', roomFailed: 'The room could not be created. Please try again.', blocked: 'Your browser blocked the Google window. Allow pop-ups for this site and try again.', signNote: 'Only Mohamed can see the name and email address of your Google account. You can delete them under Challenges, Top 10.',
    wave: 'Wave', waveKey: 'wave to others', came: 'is here too', yours: 'is you, for the other players',
  },
  fr: {
    name: 'Votre nom dans le jeu', guest: 'Invité', seen: 'Les autres joueurs de votre carte le voient.', badName: 'Choisissez un autre nom, s’il vous plaît.', save: 'Enregistrer',
    title: 'Joueurs présents', open: 'Joueurs', you: 'Vous', hide: 'Masquer', show: 'Afficher', close: 'Fermer', retry: 'Réessayer',
    joining: 'Recherche d’autres joueurs…', lost: 'Connexion perdue. Elle revient toute seule, et vous pouvez continuer à jouer.', off: 'Impossible de joindre les autres joueurs pour le moment. Vous pouvez jouer en solo.',
    full: 'Toutes les salles de cette carte sont pleines. Jouez en solo, ou réessayez dans un instant.',
    alone: 'Il n’y a que vous pour l’instant. Envoyez le lien à un ami et vous vous retrouverez sur cette carte.', count: (n: number) => `${n} joueurs sont sur cette carte, vous compris.`,
    invite: 'Copier un lien pour un ami', copied: 'Lien copié', inviteText: 'Viens me retrouver dans cette ville 3D :', missing: 'Aucune salle privée n’a ce code. Il a peut-être été remplacé par un nouveau.', fullPrivate: 'Cette salle privée est pleine. Elle accueille huit joueurs.',
    private: 'Salle privée', privateAbout: 'Jouez seulement avec les personnes que vous invitez.', make: 'Créer une salle privée', makeAbout: 'Il faut un compte Google pour le créer. Vos amis entrent avec le lien ou le code, sans compte.',
    code: 'Code de la salle', join: 'Entrer', badCode: 'Un code a six lettres ou chiffres.', here: 'Vous êtes dans une salle privée. Envoyez le lien, ou donnez ce code à vos amis :', leaveRoom: 'Quitter la salle privée', renew: 'Nouveau code', renewAbout: 'Un nouveau code ferme l’ancienne salle.', busy: 'Un instant…',
    made: 'Salle privée', roomFailed: 'La salle n’a pas pu être créée. Réessayez, s’il vous plaît.', blocked: 'Votre navigateur a bloqué la fenêtre Google. Autorisez les pop-ups pour ce site et réessayez.', signNote: 'Seul Mohamed peut voir le nom et l’adresse e-mail de votre compte Google. Vous pouvez les supprimer dans Défis, Top 10.',
    wave: 'Saluer', waveKey: 'saluer les autres', came: 'est là aussi', yours: 'c’est vous, pour les autres joueurs',
  },
} as const;

/** Short games, alone or together. */
export const PLAY = {
  en: {
    all: 'Games and challenges', busy: 'A game is still going on', wait: 'try again in a moment', title: 'Games', challenges: 'Challenges', names: { rush: 'Star rush', race: 'Race', tag: 'Tag', hide: 'Prop hunt' }, best: 'Best', play: 'Play', no: 'Not now', stop: 'Stop', close: 'Close', again: 'Play again',
    about: { rush: 'Catch as many stars as you can in one minute. Red ones on the roofs count three.', race: 'Everyone runs through the nine hoops at the same time.', tag: 'One player chases. Whoever is caught chases next. Stay free the longest.', hide: 'Everyone turns into a random object of the map, except one hunter who has to find them in 90 seconds.' },
    rules: { rush: 'Yellow stars count one, red ones on the roofs three.', race: 'Go through all nine hoops first.', tag: 'Run! The one with the red arrow chases.', hide: 'One of you will be the hunter. The others become objects.' },
    needs: 'You need at least one other player.', invite: 'Invite someone', offer: 'is about to start. Are you in?',
    stars: (n: number) => `${n} ${n === 1 ? 'star' : 'stars'}`, free: (n: number) => `free for ${n} s`, notDone: 'not finished', running: 'still playing', blind: 'You are the hunter. The others are hiding.', soon: 'Then zap the objects that are really players. A wrong guess costs you two seconds.', goHide: 'Find a good place!', still: 'Stand still, the hunter is coming.', change: 'Change', zap: 'Zap', heat: { cold: 'Cold', warm: 'Warm', hot: 'Hot!' }, found: (n: number) => `hunter, found ${n}`, hidden: (n: number) => `found after ${n} s`, never: 'never found', gotAway: 'They got away', alone: 'There were not enough players.',
    youWin: 'You win!', youChase: 'You chase. Catch someone!', chases: (who: string) => `${who} chases`,
    star: 'Star of the day', starFound: 'You found today’s star. A new one hides somewhere else tomorrow.', starHere: 'It hides somewhere on this map today.', starOn: (map: string) => `Today it hides on this map: ${map}.`, gotStar: 'Star of the day', streak: (n: number) => `${n} days in a row`, back: 'come back tomorrow for the next one',
    moves: 'Dance and react', dance: 'Dance', wave: 'Wave',
  },
  fr: {
    all: 'Jeux et défis', busy: 'Une partie est en cours', wait: 'réessayez dans un instant', title: 'Jeux', challenges: 'Défis', names: { rush: 'Pluie d’étoiles', race: 'Course', tag: 'Chat', hide: 'Cache-objets' }, best: 'Record', play: 'Jouer', no: 'Pas maintenant', stop: 'Arrêter', close: 'Fermer', again: 'Rejouer',
    about: { rush: 'Attrapez un maximum d’étoiles en une minute. Les rouges, sur les toits, comptent triple.', race: 'Tout le monde passe dans les neuf cerceaux en même temps.', tag: 'Un joueur poursuit les autres. Celui qui est touché devient le chat. Restez libre le plus longtemps.', hide: 'Chacun devient un objet de la carte au hasard, sauf un chasseur qui a 90 secondes pour les trouver.' },
    rules: { rush: 'Les étoiles jaunes comptent un, les rouges sur les toits trois.', race: 'Passez les neuf cerceaux en premier.', tag: 'Courez ! Le chat porte la flèche rouge.', hide: 'L’un de vous sera le chasseur. Les autres deviennent des objets.' },
    needs: 'Il faut au moins un autre joueur.', invite: 'Inviter quelqu’un', offer: 'va commencer. Vous jouez ?',
    stars: (n: number) => `${n} ${n < 2 ? 'étoile' : 'étoiles'}`, free: (n: number) => `libre ${n} s`, notDone: 'pas terminé', running: 'joue encore', blind: 'Vous êtes le chasseur. Les autres se cachent.', soon: 'Ensuite, visez les objets qui sont en fait des joueurs. Une erreur vous coûte deux secondes.', goHide: 'Trouvez une bonne place !', still: 'Ne bougez plus, le chasseur arrive.', change: 'Changer', zap: 'Tirer', heat: { cold: 'Froid', warm: 'Tiède', hot: 'Chaud !' }, found: (n: number) => `chasseur, ${n} ${n < 2 ? 'trouvé' : 'trouvés'}`, hidden: (n: number) => `trouvé après ${n} s`, never: 'jamais trouvé', gotAway: 'Ils vous ont échappé', alone: 'Il n’y avait pas assez de joueurs.',
    youWin: 'Vous avez gagné !', youChase: 'Vous êtes le chat. Attrapez quelqu’un !', chases: (who: string) => `${who} est le chat`,
    star: 'L’étoile du jour', starFound: 'Vous avez trouvé l’étoile du jour. Une autre se cachera ailleurs demain.', starHere: 'Elle se cache aujourd’hui sur cette carte.', starOn: (map: string) => `Aujourd’hui, elle se cache sur cette carte : ${map}.`, gotStar: 'L’étoile du jour', streak: (n: number) => `${n} jours de suite`, back: 'revenez demain pour la prochaine',
    moves: 'Danser et réagir', dance: 'Danser', wave: 'Saluer',
  },
} as const;

/** The ten best scores. */
export const BOARD = {
  en: {
    title: 'Top 10', loading: 'Loading the scores…', empty: 'Nobody has saved a score yet. The first place is free.', player: 'Player', first: 'Play a challenge, then save your score here.',
    total: (n: number) => `You have ${n} points on all maps together.`, contact: 'I have a project in mind. Mohamed can contact me by email.',
    save: 'Save my score with Google', update: 'Update my score', busy: 'One moment…', remove: 'Delete my data',
    saved: (name: string) => `Saved as ${name}.`, savedContact: 'Saved. Mohamed will see your email address and can write to you.', removed: 'Your score, your contact request and your account here are deleted.',
    better: 'You have a better score to save.', failed: 'That didn’t work. Please try again.', blocked: 'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
    privacy: 'Signing in is optional. Everyone sees your game name and score. Only Mohamed can see the name and email address of your Google account, and won’t write to you unless you tick the box. You can delete everything here at any time.',
  },
  fr: {
    title: 'Top 10', loading: 'Chargement des scores…', empty: 'Aucun score enregistré pour l’instant. La première place est libre.', player: 'Joueur', first: 'Jouez un défi, puis enregistrez votre score ici.',
    total: (n: number) => `Vous avez ${n} points, toutes cartes confondues.`, contact: 'J’ai un projet en tête. Mohamed peut me contacter par e-mail.',
    save: 'Enregistrer mon score avec Google', update: 'Mettre à jour mon score', busy: 'Un instant…', remove: 'Supprimer mes données',
    saved: (name: string) => `Enregistré sous le nom ${name}.`, savedContact: 'Enregistré. Mohamed verra votre adresse e-mail et pourra vous écrire.', removed: 'Votre score, votre demande de contact et votre compte ici sont supprimés.',
    better: 'Vous avez un meilleur score à enregistrer.', failed: 'Cela n’a pas fonctionné. Réessayez, s’il vous plaît.', blocked: 'Votre navigateur a bloqué la fenêtre Google. Autorisez les pop-ups pour ce site et réessayez.',
    privacy: 'La connexion est facultative. Tout le monde voit votre nom de jeu et votre score. Seul Mohamed peut voir le nom et l’adresse e-mail de votre compte Google, et ne vous écrira que si vous cochez la case. Vous pouvez tout supprimer ici à tout moment.',
  },
} as const;

/** The maps and mascots on offer. `go` is the button that crosses to a roof, `jump` what Space does. */
export const CHOICES: Record<HomeLang, { maps: Record<MapId, { name: string; about: string }>; heroes: Record<HeroId, { name: string; power: string; go: string; goHint: string; jump: string }> }> = {
  en: {
    maps: { town: { name: 'Harbour town', about: 'Sunset by the sea' }, moon: { name: 'Moon colony', about: 'High, slow jumps' }, desk: { name: 'Giant desk', about: 'Jump on the keys to type' }, reef: { name: 'Sunken Carthage', about: 'Swim, and ride the bubbles' } },
    heroes: {
      astronaut: { name: 'Astronaut', power: 'Throws his ring', go: 'Ring', goHint: 'throw your ring', jump: 'jump twice, hold to glide' },
      flamingo: { name: 'Flamingo', power: 'Flies', go: 'Fly', goHint: 'fly to a ring', jump: 'hold to fly up' },
      chameleon: { name: 'Chameleon', power: 'Teleports', go: 'Teleport', goHint: 'teleport to a ring', jump: 'press again in the air to teleport ahead' },
      octopus: { name: 'Octopus', power: 'Climbs walls', go: 'Jet', goHint: 'jet to a ring', jump: 'run at a wall to climb it, jump to push off' },
      hare: { name: 'Hare', power: 'Leaps over houses', go: 'Leap', goHint: 'leap to a ring', jump: 'giant leap, press twice for more' },
    },
  },
  fr: {
    maps: { town: { name: 'Ville portuaire', about: 'Le soir, au bord de la mer' }, moon: { name: 'Colonie lunaire', about: 'Des sauts hauts et lents' }, desk: { name: 'Bureau géant', about: 'Sautez sur les touches' }, reef: { name: 'Carthage engloutie', about: 'Nagez et suivez les bulles' } },
    heroes: {
      astronaut: { name: 'Astronaute', power: 'Lance son anneau', go: 'Anneau', goHint: 'lancer l’anneau', jump: 'double saut, maintenir pour planer' },
      flamingo: { name: 'Flamant rose', power: 'Vole', go: 'Voler', goHint: 'voler vers un cercle', jump: 'maintenir pour monter' },
      chameleon: { name: 'Caméléon', power: 'Se téléporte', go: 'Téléport', goHint: 'se téléporter vers un cercle', jump: 'encore en l’air pour se téléporter devant' },
      octopus: { name: 'Pieuvre', power: 'Grimpe aux murs', go: 'Jet', goHint: 'se propulser vers un cercle', jump: 'courir contre un mur pour grimper, sauter pour s’élancer' },
      hare: { name: 'Lièvre', power: 'Saute par-dessus les maisons', go: 'Bond', goHint: 'bondir vers un cercle', jump: 'bond géant, deux fois pour aller plus haut' },
    },
  },
};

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
