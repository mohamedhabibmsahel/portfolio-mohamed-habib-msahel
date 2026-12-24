/**
 * Anonymous visit counting with GoatCounter: no cookies, no personal data.
 * Numbers are at https://<CODE>.goatcounter.com. Only the published site is counted.
 */
const CODE = 'habib-msahel';
const HOST = 'mohamedhabibmsahel.github.io';

type Hit = { path: string; title?: string; event?: boolean };
type Counter = { no_onload?: boolean; endpoint?: string; count?: (hit: Hit) => void };
declare global { interface Window { goatcounter?: Counter } }

let waiting: Hit[] = []; // hits made before the script has arrived
let asked = false;

/** Hands a hit to the script, which throws when the visitor blocks site storage. */
function count(hit: Hit) {
  try { window.goatcounter?.count?.(hit); } catch { /* not counted */ }
}

function send(hit: Hit) {
  if (typeof window === 'undefined' || location.hostname !== HOST) return;
  if (window.goatcounter?.count) return count(hit);
  waiting.push(hit);
  if (asked) return;
  asked = true;
  window.goatcounter = { no_onload: true, endpoint: `https://${CODE}.goatcounter.com/count` };
  const s = document.createElement('script');
  s.async = true;
  s.crossOrigin = 'anonymous';
  s.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
  s.src = 'https://gc.zgo.at/count.v5.js';
  s.onload = () => { waiting.forEach(count); waiting = []; };
  s.onerror = () => { waiting = []; }; // blocked by the visitor: the site works the same
  document.head.append(s);
}

export const visit = (path: string) => send({ path, title: document.title });

/** Something a visitor did, such as `track('play-start')`. Use a few fixed names, never text they typed. */
export const track = (name: string) => send({ path: name, title: name.replaceAll('-', ' '), event: true });
