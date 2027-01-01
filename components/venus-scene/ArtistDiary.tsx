'use client';

import { useEffect, useRef } from 'react';
import s from './SceneInfoModal.module.css';

export default function ArtistDiary() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let unmount: (() => void) | undefined, gone = false;
    // Loaded only when the diary is opened.
    import('../../public/episode-one/artist-diary').then(({ mountArtistDiary }) => {
      if (!gone && host.current) unmount = mountArtistDiary(host.current);
    });
    return () => { gone = true; unmount?.(); };
  }, []);
  return <div ref={host} className={s.diary} />;
}
