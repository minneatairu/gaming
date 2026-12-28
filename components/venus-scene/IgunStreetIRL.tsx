import s from './SceneInfoModal.module.css';

const coordinates = '6.3366,5.6293';
const street = 'Igùn Street, Benin City, Nigeria';

export default function IgunStreetIRL() {
  const mapQuery = new URLSearchParams({
    q: street,
    ll: coordinates,
    z: '17',
    t: 'k',
    output: 'embed',
  });

  return (
    <iframe className={s.streetMap} title={`Satellite view of ${street}`} loading="lazy"
      src={'https://maps.google.com/maps?' + mapQuery.toString()} />
  );
}
