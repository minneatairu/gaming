import { useState } from 'react';
import s from './SceneInfoModal.module.css';

const coordinates = '6.3366,5.6293';
const street = 'Igùn Street, Benin City, Nigeria';

export default function IgunStreetIRL() {
  const [view, setView] = useState<'m' | 'k'>('m');
  const mapQuery = new URLSearchParams({
    q: street,
    ll: coordinates,
    z: '17',
    t: view,
    output: 'embed',
  });

  return <article className={s.streetIRL}>
    <div className={s.streetSection}>
      <h3>Locate Igùn Street</h3>
      <p><b>Benin City, Edo State, Nigeria</b><br />6.3366° N, 5.6293° E</p>
      <div className={s.mapViews} role="group" aria-label="Google Maps view">
        <button type="button" data-reading-action aria-pressed={view === 'm'} onClick={() => setView('m')}>Map</button>
        <button type="button" data-reading-action aria-pressed={view === 'k'} onClick={() => setView('k')}>Satellite</button>
      </div>
      <iframe className={s.streetMap} title={street} loading="lazy"
        src={'https://maps.google.com/maps?' + mapQuery.toString()} />
    </div>
  </article>;
}
