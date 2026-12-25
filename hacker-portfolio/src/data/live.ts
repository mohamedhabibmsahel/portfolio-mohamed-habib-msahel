import type { FirebaseOptions } from 'firebase/app';

/**
 * The Firebase project that lets players see each other in the town. These values
 * are public by design: live/database.rules.json decides what anyone may write.
 * Null switches the feature off, and the game is played alone.
 */
const PROJECT: FirebaseOptions | null = {
  apiKey: 'AIzaSyAmBKBpULPCcaLl_nQ7MGL3PiAHLFWHUwg',
  authDomain: 'habib-town.firebaseapp.com',
  databaseURL: 'https://habib-town-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'habib-town',
  appId: '1:314377862170:web:f7f0032323b829093865a3',
};

/** Set while testing against the local Firebase emulators, never in a published build. */
export const EMULATED = process.env.NEXT_PUBLIC_LIVE === 'emulator';

export const LIVE: FirebaseOptions | null = EMULATED
  ? { apiKey: 'demo', projectId: 'demo-town', databaseURL: 'http://127.0.0.1:9000/?ns=demo-town-default-rtdb' }
  : PROJECT;
