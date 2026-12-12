'use client';

import { useEffect, useState } from 'react';

export default function Starfield({ active = true }) {
  const [stars, setStars] = useState([]);

  useEffect(() => {
    if (!active) return;

    // Generate a field of random twinkling stars.
    const generatedStars = Array.from({ length: 150 }).map((_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      top: `${Math.random() * 100}%`,
      size: Math.random() * 2.5 + 0.5,
      animationDuration: `${Math.random() * 3 + 2}s`,
      animationDelay: `${Math.random() * 2}s`,
    }));

    setStars(generatedStars);
  }, [active]);

  if (!active) return null;

  return (
    <div
      id="episode-starfield"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {stars.map((star) => (
        <div
          key={star.id}
          className="absolute rounded-full bg-white"
          style={{
            left: star.left,
            top: star.top,
            width: `${star.size}px`,
            height: `${star.size}px`,
            animation: `spaceTwinkle ${star.animationDuration} ease-in-out infinite alternate`,
            animationDelay: star.animationDelay,
          }}
        />
      ))}

      <style>{`
        @keyframes spaceTwinkle {
          0% { opacity: 0.1; transform: scale(0.5); }
          100% { opacity: 1; transform: scale(1.2); }
        }
      `}</style>
    </div>
  );
}
