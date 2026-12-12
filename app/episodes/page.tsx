import Starfield from '@/components/Starfield';
import EpisodeCard from './EpisodeCard';
import EpisodesTheme from './EpisodesTheme';

const episodes = [
  {
    title: 'Prologue',
    href: '/prologue',
    imageSrc: '/pro.png',
  },
  {
    title: 'CUPIDs',
    href: '/one',
    imageSrc: 'https://www.dropbox.com/scl/fi/pcnyhl2yr1plep4wdjy0g/venusone.png?rlkey=6zy6gpedxk489pxd1hb7lflzd&st=9r5ukos6&raw=1',
  },
];

export default function EpisodesPage() {
  return (
    <EpisodesTheme>
      <main
        className="relative min-h-screen overflow-hidden bg-black px-5 pb-24 pt-8 sm:px-10 lg:px-16"
        style={{ color: 'var(--title-primary)', fontFamily: "'MuseoModerno', sans-serif" }}
      >
        <Starfield />

        <div className="relative z-10 mx-auto max-w-5xl">
          <section className="grid gap-5" aria-label="Episode list">
            {episodes.map((episode, index) => (
              <EpisodeCard
                key={episode.href}
                {...episode}
                index={index}
              />
            ))}
          </section>
        </div>

        <footer className="absolute bottom-1 left-1/2 z-10 w-full -translate-x-1/2 px-5 text-center text-[10px] sm:text-xs">
          Supported By Goethe-Institut South Africa.
        </footer>
      </main>
    </EpisodesTheme>
  );
}
