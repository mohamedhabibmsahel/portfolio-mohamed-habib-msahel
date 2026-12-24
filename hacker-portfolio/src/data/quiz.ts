/**
 * The questions on the roofs. Same rule as case-studies.ts: only what can be
 * checked there. Each stop has one question per map, and the right answer is
 * written first; the page shuffles them.
 */
import type { HomeLang } from './home';

type Question = [question: string, right: string, wrong: string, wrong2: string];

export const QUIZ: Record<string, Record<HomeLang, Question[]>> = {
  'librairie-le-bosphore': {
    en: [
      ['A customer opens the shop app after a month away. What happens?', 'They are still signed in', 'They create a new account', 'The app asks for a reinstall'],
      ['How does a customer learn that their order has moved?', 'A push notification', 'A phone call', 'A letter'],
      ['Where does the app keep its sign-in token on an iPhone?', 'In the Keychain', 'In a text file', 'In the photo library'],
    ],
    fr: [
      ['Un client rouvre l’application après un mois. Que se passe-t-il ?', 'Il est toujours connecté', 'Il recrée un compte', 'L’application demande une réinstallation'],
      ['Comment un client apprend-il que sa commande a avancé ?', 'Par une notification push', 'Par un appel', 'Par courrier'],
      ['Où l’application garde-t-elle le jeton de connexion sur iPhone ?', 'Dans le trousseau (Keychain)', 'Dans un fichier texte', 'Dans la photothèque'],
    ],
  },
  'bosphore-statistics': {
    en: [
      ['Where is the Excel file made when a manager exports a report?', 'On the phone itself', 'On a rented server', 'By hand, the next day'],
      ['Which package draws the charts?', 'fl_chart', 'Paint', 'Photoshop'],
      ['Why does the Excel export work without a network?', 'The phone writes the file', 'It is sent by SMS', 'It is printed first'],
    ],
    fr: [
      ['Où le fichier Excel est-il créé quand un responsable exporte un rapport ?', 'Sur le téléphone', 'Sur un serveur loué', 'À la main, le lendemain'],
      ['Quel package dessine les graphiques ?', 'fl_chart', 'Paint', 'Photoshop'],
      ['Pourquoi l’export Excel marche-t-il sans réseau ?', 'Le téléphone écrit le fichier', 'Il part par SMS', 'Il est d’abord imprimé'],
    ],
  },
  'bosphore-dispatching': {
    en: [
      ['The signal drops in the middle of a scan. What happens?', 'Work goes on and syncs later', 'The scan is lost', 'The app closes'],
      ['What reads the barcodes in this app?', 'The phone’s camera', 'A laser pen', 'The driver, out loud'],
      ['How does the dispatcher see a delivery change at once?', 'Socket.io pushes it live', 'By refreshing all day', 'By email'],
    ],
    fr: [
      ['Le réseau coupe au milieu d’un scan. Que se passe-t-il ?', 'Le travail continue, puis se synchronise', 'Le scan est perdu', 'L’application se ferme'],
      ['Qu’est-ce qui lit les codes-barres ici ?', 'L’appareil photo du téléphone', 'Un stylo laser', 'Le livreur, à voix haute'],
      ['Comment le dispatcheur voit-il un changement tout de suite ?', 'Socket.io l’envoie en direct', 'En actualisant toute la journée', 'Par e-mail'],
    ],
  },
  'le-bosphore-rh': {
    en: [
      ['What does the app check when someone clocks in?', 'Where they are', 'Their shoe size', 'The weather'],
      ['This is the biggest of the apps. How many screens?', '44', '9', '4'],
      ['Which database keeps the staff records?', 'MariaDB', 'A spreadsheet', 'A paper binder'],
    ],
    fr: [
      ['Que vérifie l’application au moment du pointage ?', 'L’endroit où l’on se trouve', 'La pointure', 'La météo'],
      ['C’est la plus grande des applications. Combien d’écrans ?', '44', '9', '4'],
      ['Quelle base de données garde les dossiers du personnel ?', 'MariaDB', 'Un tableur', 'Un classeur papier'],
    ],
  },
  'visites-equipe': {
    en: [
      ['How does a product get its score?', 'From weighted criteria', 'By flipping a coin', 'From its price alone'],
      ['What carries the voice calls between colleagues?', 'WebRTC', 'Morse code', 'Fax'],
      ['Someone interrupts you while you write a note. What happens to the text?', 'It is kept', 'It is deleted', 'It is sent to everyone'],
    ],
    fr: [
      ['Comment un produit obtient-il sa note ?', 'Par des critères pondérés', 'À pile ou face', 'Par son prix seulement'],
      ['Qu’est-ce qui transporte les appels vocaux entre collègues ?', 'WebRTC', 'Le morse', 'Le fax'],
      ['On vous interrompt pendant une note. Que devient le texte ?', 'Il est conservé', 'Il est effacé', 'Il est envoyé à tous'],
    ],
  },
  'zebra-inventory-scanner': {
    en: [
      ['Why does this app have only nine screens?', 'So it works one-handed, in gloves', 'The phone was full', 'The other ones got lost'],
      ['The battery dies in the middle of a count. What is lost?', 'Nothing', 'The whole count', 'The whole warehouse'],
      ['How can several people count at the same time?', 'Each counts a zone', 'They take turns shouting', 'They cannot'],
    ],
    fr: [
      ['Pourquoi seulement neuf écrans ?', 'Pour l’utiliser d’une main, avec des gants', 'Le téléphone était plein', 'Les autres se sont perdus'],
      ['La batterie lâche en plein comptage. Qu’est-ce qui est perdu ?', 'Rien', 'Tout le comptage', 'Tout l’entrepôt'],
      ['Comment compter à plusieurs en même temps ?', 'Chacun sa zone', 'En criant à tour de rôle', 'C’est impossible'],
    ],
  },
  'pos-finance-backend': {
    en: [
      ['What keeps the tills fast?', 'Redis remembers what is read often', 'A bigger screen', 'Fewer customers'],
      ['This is the largest codebase here. About how many endpoints?', '1,500', '15', '150'],
      ['How do you find your way among all those endpoints?', 'Swagger documentation', 'A treasure map', 'By guessing'],
    ],
    fr: [
      ['Qu’est-ce qui garde les caisses rapides ?', 'Redis retient ce qui est lu souvent', 'Un plus grand écran', 'Moins de clients'],
      ['C’est la plus grande base de code ici. Environ combien de routes d’API ?', '1 500', '15', '150'],
      ['Comment s’y retrouver parmi toutes ces routes ?', 'La documentation Swagger', 'Une carte au trésor', 'Au hasard'],
    ],
  },
  about: {
    en: [
      ['What does Mohamed Habib build?', 'Flutter apps and their backends', 'Wooden boats', 'Coffee machines'],
      ['Which city does he work from?', 'Tunis', 'Toronto', 'Tokyo'],
      ['Which languages can you write to him in?', 'English, French or Arabic', 'Latin only', 'Dart only'],
    ],
    fr: [
      ['Que construit Mohamed Habib ?', 'Des apps Flutter et leurs backends', 'Des bateaux en bois', 'Des machines à café'],
      ['Dans quelle ville travaille-t-il ?', 'Tunis', 'Toronto', 'Tokyo'],
      ['Dans quelles langues lui écrire ?', 'Français, anglais ou arabe', 'En latin seulement', 'En Dart seulement'],
    ],
  },
};
