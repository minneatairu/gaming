'use client';

import { useEffect, useRef } from 'react';

export default function Starfield({ active = true }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const stars = Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      radius: 0.3 + Math.random() * 1.2,
      opacity: 0.25 + Math.random() * 0.65,
    }));

    // Paint once per resize. The street renderer reveals this layer only in the sky.
    const observer = new ResizeObserver(() => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      canvas.width = width;
      canvas.height = height;
      ctx.fillStyle = '#fff';
      for (const { x, y, radius, opacity } of stars) {
        ctx.globalAlpha = opacity;
        ctx.beginPath();
        ctx.arc(x * width, y * height, radius, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [active]);

  if (!active) return null;
  return (
    <canvas ref={canvasRef} id="episode-starfield" aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full" />
  );
}
