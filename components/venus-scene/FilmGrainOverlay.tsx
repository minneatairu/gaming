'use client';

import { useEffect, useRef } from 'react';

export default function FilmGrainOverlay({
  visibleWhen = '.videos-visible > #museum-grwm-clips',
}: { visibleWhen?: string }) {
  const grainRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = grainRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const host = canvas.parentElement;
    let image: ImageData | undefined;

    const drawGrain = (force = false) => {
      if (document.hidden || (!force && !host?.matches(visibleWhen))) return;

      const width = Math.max(1, Math.ceil(window.innerWidth / 2));
      const height = Math.max(1, Math.ceil(window.innerHeight / 2));
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;

      if (!image || image.width !== width || image.height !== height) {
        image = context.createImageData(width, height);
      }
      for (let i = 0; i < image.data.length; i += 4) {
        const shade = Math.floor(Math.random() * 256);
        image.data[i] = shade;
        image.data[i + 1] = shade;
        image.data[i + 2] = shade;
        image.data[i + 3] = 110;
      }
      context.putImageData(image, 0, 0);
    };

    drawGrain(true);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = reducedMotion ? null : window.setInterval(() => drawGrain(), 80);
    return () => {
      if (timer !== null) window.clearInterval(timer);
    };
  }, [visibleWhen]);

  return <canvas ref={grainRef} className="scene-film-grain" aria-hidden="true" />;
}
