'use client';

import { useEffect } from 'react';
import { readPreferences, volume } from '../public/episode-one/preferences';

export default function ButtonSounds() {
  useEffect(() => {
    // Keep UI audio available while a modal suspends the street audio context.
    let audio: AudioContext | undefined;
    function beep(event: MouseEvent) {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const button = event.target.closest('button, a[data-game-button]');
      // Controls with dedicated UI audio (e.g., pause menu, previous slide) play their own tones.
      if (!button || button.matches(':disabled, [aria-disabled="true"], [aria-label="Previous slide"], [data-custom-sound="true"]')) return;
      const level = volume(readPreferences(), 'effects');
      if (!level || typeof AudioContext === 'undefined') return;
      try {
        audio ??= new AudioContext();
        if (audio.state !== 'running') void audio.resume().catch(() => {});
        const now = audio.currentTime;
        const tone = audio.createOscillator();
        const gain = audio.createGain();
        tone.frequency.value = 740;
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(.07 * level, now + .005);
        gain.gain.linearRampToValueAtTime(0, now + .065);
        tone.connect(gain).connect(audio.destination);
        tone.start(now);
        tone.stop(now + .07);
      } catch { /* Audio may be unavailable. Keep the action usable. */ }
    }

    document.addEventListener('click', beep, true);
    return () => {
      document.removeEventListener('click', beep, true);
      void audio?.close().catch(() => {});
    };
  }, []);
  return null;
}
