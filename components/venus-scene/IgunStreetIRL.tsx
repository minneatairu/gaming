import { useState } from 'react';
import s from './SceneInfoModal.module.css';

const coordinates = '6.3366,5.6293';
const street = 'Igùn Street, Benin City, Nigeria';
const mapsLink = 'https://www.google.com/maps/search/?api=1&query=Igun+Street+Benin+City+Nigeria';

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
    <h2>Before 2666.</h2>
    <p>Igùn Street is a historic street in Benin City, Edo State, Nigeria, and home to the hereditary guild of Benin bronze casters, known as the Igun Eronmwon.</p>
    <p>For centuries, members of the guild produced intricate works in brass and bronze for the royal court of Benin, employing the lost-wax casting technique. These works documented royal histories, commemorated significant figures, and served ceremonial and spiritual functions.</p>
    <p>During the British invasion of Benin in 1897, thousands of cultural objects were looted from the royal palace and subsequently dispersed through museums, private collections and art markets across the world. Despite this displacement, bronze casting remains a living artistic tradition on Igùn Street, where generations of artists continue to practice and transmit their knowledge.</p>

    <div className={s.streetSection}>
      <h3>Locate Igùn Street</h3>
      <p><b>Benin City, Edo State, Nigeria</b><br />6.3366° N, 5.6293° E</p>
      <div className={s.mapViews} role="group" aria-label="Google Maps view">
        <button type="button" aria-pressed={view === 'm'} onClick={() => setView('m')}>Map</button>
        <button type="button" aria-pressed={view === 'k'} onClick={() => setView('k')}>Satellite</button>
      </div>
      <iframe className={s.streetMap} title={street} loading="lazy"
        src={'https://maps.google.com/maps?' + mapQuery.toString()} />
      <a className={s.mapsLink} href={mapsLink} target="_blank" rel="noopener noreferrer">Explore on Google Maps</a>
    </div>

    <div className={s.streetSection}>
      <h3>From Reality to Speculation</h3>
      <p>The Igùn Street depicted in this game is a speculative reimagining of the historic street in the year 2666, in a future where the Benin Bronzes have been repatriated.</p>
      <p>Rather than reconstructing the street as it exists today, the game draws upon its geographical, cultural and artistic significance to imagine the economic and social lives of the Bronzes after their return.</p>
      <p>Through Venus and her pursuit of bodily transformation, the game explores the tensions between cultural heritage, ownership, commodification, personal desire and custodial responsibility.</p>
    </div>
  </article>;
}
