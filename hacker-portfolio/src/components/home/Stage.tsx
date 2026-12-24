'use client';

import { useEffect, useRef } from 'react';

/** Loads the 3D layer once the page itself is readable. */
export default function Stage() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    let stop = () => {}, gone = false;
    import('./scenes').then(({ mountStage }) => {
      if (!gone) stop = mountStage(canvas.closest<HTMLElement>('.home')!, canvas);
    });
    return () => { gone = true; stop(); };
  }, []);
  return <canvas ref={ref} className="home-stage" aria-hidden="true" />;
}
