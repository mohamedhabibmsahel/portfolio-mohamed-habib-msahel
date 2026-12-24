import { useMemo, useState } from 'react';
import type { HomeLang } from '@/data/home';
import { QUIZ } from '@/data/quiz';
import { UI } from '@/data/town';
import { MAPS, type MapId } from '@/world/cast';
import { POINTS } from './game';

/** The question on a roof. `got` is what it already earned: nothing yet, or 0 after a wrong answer. */
export default function Quiz({ id, map, lang, got, onAnswer }: {
  id: string; map: MapId; lang: HomeLang; got?: number; onAnswer(id: string, right: boolean, first: boolean): void;
}) {
  const [tried, setTried] = useState<string[]>([]);
  const all = QUIZ[id]?.[lang];
  const at = Object.keys(MAPS).indexOf(map);
  const ask = all?.[(at + Object.keys(QUIZ).indexOf(id)) % all.length];
  const answers = useMemo(() => {
    if (!ask) return [];
    const turn = (id.length + at) % 3; // the right one is not always first
    const list = ask.slice(1);
    return [...list.slice(turn), ...list.slice(0, turn)];
  }, [ask, id, at]);
  if (!ask) return null;
  const t = UI[lang];
  const [question, right] = ask;
  return (
    <div className="town-quiz">
      <p><b>{question}</b> <span>{got ? `+${got}` : `${got === 0 ? POINTS.second : POINTS.quiz} ${t.points}`}</span></p>
      {answers.map((a) => (
        <button key={a} disabled={!!got || tried.includes(a)} className={got && a === right ? 'right' : tried.includes(a) ? 'wrong' : ''}
          onClick={() => { if (a !== right) setTried([...tried, a]); onAnswer(id, a === right, got === undefined); }}>{a}</button>
      ))}
      {tried.length > 0 && !got && <p role="status">{t.wrong}</p>}
    </div>
  );
}
