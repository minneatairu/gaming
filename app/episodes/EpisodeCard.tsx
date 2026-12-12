'use client';

import Image from 'next/image';
import Link from 'next/link';

type EpisodeCardProps = {
  href: string;
  imageSrc?: string;
  comingSoon?: boolean;
  index: number;
  title: string;
};

export default function EpisodeCard({
  href,
  imageSrc,
  index,
  title,
  comingSoon = false,
}: EpisodeCardProps) {
  const playStartSound = () => {
    const audio = new Audio('/start.mp3');
    const removeAudio = () => audio.remove();

    audio.addEventListener('ended', removeAudio, { once: true });
    audio.addEventListener('error', removeAudio, { once: true });
    document.body.appendChild(audio);
    audio.play().catch(removeAudio);
  };

  const cardClass = "group episode-card episode-card-enter grid min-h-40 grid-cols-[auto_10rem_1fr_auto] items-center gap-4 overflow-hidden rounded-2xl bg-black/80 backdrop-blur-sm transition duration-300 sm:min-h-52 sm:grid-cols-[auto_18rem_1fr_auto] sm:gap-7";
  const cardStyle = { animationDelay: `${index * 140}ms` };
  const content = (
    <>
      <span
        className="ml-4 block text-2xl font-black italic tracking-tight sm:ml-6 sm:text-4xl lg:text-5xl"
        aria-hidden="true"
      >
        {String(index).padStart(2, '0')}
      </span>
      <span className="episode-thumbnail relative my-4 h-[calc(100%-32px)] w-full sm:my-5 sm:h-[calc(100%-40px)]">
        <span className="absolute inset-0 overflow-hidden rounded-[inherit] border border-[var(--title-primary)]">
          {imageSrc ? <Image
            src={imageSrc}
            alt=""
            fill
            sizes="(min-width: 640px) 248px, 128px"
            className="object-cover"
          /> : null}
        </span>
      </span>
      <span className="flex min-w-0 items-center py-4 sm:py-6">
        <span
          className="block text-2xl font-black italic tracking-tight sm:text-4xl lg:text-5xl"
          style={{ textShadow: 'var(--title-text-shadow)' }}
        >
          {title}
          {comingSoon && <span className="mt-8 block text-xs font-black italic tracking-wide sm:text-sm">Coming Soon</span>}
        </span>
      </span>
      <span className="episode-arrow mr-4 flex h-12 w-12 items-center justify-center text-xl transition sm:mr-6 sm:h-16 sm:w-16 sm:text-2xl" aria-hidden="true">
        {comingSoon ? null : '▶'}
      </span>
    </>
  );
  return comingSoon ? (
    <div className={cardClass} style={cardStyle}>{content}</div>
  ) : (
    <Link href={href} onClick={playStartSound} className={cardClass} style={cardStyle}>{content}</Link>
  );
}
