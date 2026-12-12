import type { Metadata } from 'next';
import EpisodeEntry from './EpisodeEntry';
import EpisodeExperience from './EpisodeExperience';

export const metadata: Metadata = {
  title: 'Episode I — CUPID',
  description: 'Cyber Unit for Pinpointing my Items of Desire',
};

export default function EpisodeOnePage() {
  return (
    <EpisodeEntry>
      <EpisodeExperience />
    </EpisodeEntry>
  );
}
