'use client';

import type { SocietyMember, SocietyMemberId } from '@/lib/society';

/**
 * Existing character likeness for Venus used in oval portraits across the game
 * (e.g. VenusMenu medallion). Future phases can populate `member.portrait` on
 * `SOCIETY_MEMBERS` and `resolveMemberPortraitSrc` will use it automatically.
 */
export const VENUS_LIKENESS_PORTRAIT_SRC = '/idiab.png';

export function resolveMemberPortraitSrc(member: SocietyMember): string | null {
  if (member.portrait) return member.portrait;
  if (member.id === 'society-venus') return VENUS_LIKENESS_PORTRAIT_SRC;
  return null;
}

type TemporaryPlaceholderProfile = Readonly<{
  indexMark: string;
  bgTop: string;
  bgBottom: string;
  silhouetteFill: string;
  accentStroke: string;
  crestPath: string;
  shoulderPath: string;
}>;

/**
 * Temporary, individually distinguishable archival oval portrait placeholders
 * for the other members until permanent character portraits are produced.
 */
export const TEMPORARY_PLACEHOLDER_PROFILES: Readonly<
  Record<Exclude<SocietyMemberId, 'society-venus'>, TemporaryPlaceholderProfile>
> = Object.freeze({
  'society-spenda': Object.freeze({
    indexMark: '02',
    bgTop: '#241b1e',
    bgBottom: '#110d0f',
    silhouetteFill: '#3b2c32',
    accentStroke: '#c9a6b4',
    // Tall angled crown placeholder silhouette
    crestPath: 'M46 49 L59 19 L72 49 Q60 54 46 49 Z',
    shoulderPath: 'M18 156 C22 119 38 108 60 108 C82 108 98 119 102 156 Z',
  }),
  'society-cash': Object.freeze({
    indexMark: '03',
    bgTop: '#1f1d18',
    bgBottom: '#100f0c',
    silhouetteFill: '#363126',
    accentStroke: '#c4b393',
    // Halo arc placeholder silhouette
    crestPath: 'M36 56 A24 22 0 0 1 84 56 Q60 44 36 56 Z',
    shoulderPath: 'M16 156 C23 121 40 110 60 110 C80 110 97 121 104 156 Z',
  }),
  'society-xcessive': Object.freeze({
    indexMark: '04',
    bgTop: '#1b2024',
    bgBottom: '#0d1012',
    silhouetteFill: '#2c353c',
    accentStroke: '#9fb6c7',
    // Twin-peak architectural placeholder silhouette
    crestPath: 'M40 53 L49 26 L60 43 L71 26 L80 53 Q60 56 40 53 Z',
    shoulderPath: 'M20 156 C24 117 41 106 60 106 C79 106 96 117 100 156 Z',
  }),
  'society-bliss': Object.freeze({
    indexMark: '05',
    bgTop: '#241c18',
    bgBottom: '#120e0b',
    silhouetteFill: '#3f2e25',
    accentStroke: '#cfa792',
    // Sculpted crescent crest placeholder silhouette
    crestPath: 'M37 46 C44 24 76 24 83 46 C72 37 48 37 37 46 Z',
    shoulderPath: 'M17 156 C21 120 39 109 60 109 C81 109 99 120 103 156 Z',
  }),
  'society-desire': Object.freeze({
    indexMark: '06',
    bgTop: '#1d1b25',
    bgBottom: '#0e0d14',
    silhouetteFill: '#322e42',
    accentStroke: '#b7aecf',
    // Stepped tiered crown placeholder silhouette
    crestPath: 'M43 52 L43 37 L52 37 L52 24 L68 24 L68 37 L77 37 L77 52 Z',
    shoulderPath: 'M19 156 C24 118 40 107 60 107 C80 107 96 118 101 156 Z',
  }),
  'society-envy': Object.freeze({
    indexMark: '07',
    bgTop: '#19211d',
    bgBottom: '#0c110e',
    silhouetteFill: '#2a3831',
    accentStroke: '#9ec2ae',
    // Radial fan crest placeholder silhouette
    crestPath: 'M35 52 Q60 18 85 52 Q72 47 60 49 Q48 47 35 52 Z',
    shoulderPath: 'M16 156 C22 120 38 108 60 108 C82 108 98 120 104 156 Z',
  }),
});

function TemporaryPlaceholderArtwork({ memberId }: { memberId: Exclude<SocietyMemberId, 'society-venus'> }) {
  const profile = TEMPORARY_PLACEHOLDER_PROFILES[memberId];
  const gradientId = `society-ph-grad-${memberId}`;
  return (
    <svg
      className="society-portrait-placeholder"
      viewBox="0 0 120 160"
      role="img"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={profile.bgTop} />
          <stop offset="100%" stopColor={profile.bgBottom} />
        </linearGradient>
      </defs>
      <rect width="120" height="160" fill={`url(#${gradientId})`} />
      {/* Subtle archival framing ellipse */}
      <ellipse
        cx="60"
        cy="80"
        rx="50"
        ry="69"
        fill="none"
        stroke={profile.accentStroke}
        strokeOpacity="0.16"
        strokeWidth="1"
      />
      {/* Temporary distinguishable silhouette motif */}
      <path d={profile.crestPath} fill={profile.silhouetteFill} stroke={profile.accentStroke} strokeOpacity="0.32" strokeWidth="1" />
      <ellipse cx="60" cy="74" rx="19" ry="23" fill={profile.silhouetteFill} stroke={profile.accentStroke} strokeOpacity="0.28" strokeWidth="1" />
      <rect x="52" y="93" width="16" height="19" rx="7" fill={profile.silhouetteFill} />
      <path d={profile.shoulderPath} fill={profile.silhouetteFill} stroke={profile.accentStroke} strokeOpacity="0.24" strokeWidth="1" />
      <text
        x="60"
        y="141"
        textAnchor="middle"
        fill={profile.accentStroke}
        fillOpacity="0.58"
        fontSize="11"
        fontWeight="700"
        letterSpacing="2.4"
      >
        {profile.indexMark}
      </text>
    </svg>
  );
}

type PortraitMemberLike = Readonly<{
  id: string;
  displayName: string;
  portrait: string | null;
}>;

export const PROFILE_FRAME_SRC = '/venus/frame.webp';

function ProfileLeopardFrame({ memberId, title }: { memberId: string; title?: string }) {
  const prefix = `society-frame-${memberId}`;
  return (
    <svg
      className="society-portrait-frame"
      viewBox="16 16 328 408"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={`${prefix}-outer`}>
          <ellipse cx="180" cy="220" rx="164" ry="204" />
        </clipPath>
        <linearGradient id={`${prefix}-shade`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#100a05" stopOpacity=".49" />
          <stop offset=".24" stopColor="#100a05" stopOpacity="0" />
          <stop offset=".73" stopColor="#100a05" stopOpacity="0" />
          <stop offset="1" stopColor="#100a05" stopOpacity=".78" />
        </linearGradient>
        <path id={`${prefix}-top`} d="M61 113 A145 185 0 0 1 299 113" />
      </defs>
      <image
        href={PROFILE_FRAME_SRC}
        x="-60"
        width="480"
        height="440"
        preserveAspectRatio="xMidYMid slice"
        clipPath={`url(#${prefix}-outer)`}
      />
      <ellipse cx="180" cy="220" rx="164" ry="204" fill={`url(#${prefix}-shade)`} />
      {title && (
        <text className="profile-frame-title" data-frame-title="" transform="translate(0 10)">
          <textPath href={`#${prefix}-top`} startOffset="50%" textAnchor="middle">
            {title}
          </textPath>
        </text>
      )}
    </svg>
  );
}

export function SocietyPortraitOval({
  member,
  className = 'society-portrait-oval',
  portraitOverride = null,
  framed = false,
  frameTitle,
}: {
  member: PortraitMemberLike;
  className?: string;
  portraitOverride?: string | null;
  framed?: boolean;
  frameTitle?: string;
}) {
  const explicitPortrait = portraitOverride || member.portrait;
  const portraitSrc = explicitPortrait || (member.id === 'society-venus' ? VENUS_LIKENESS_PORTRAIT_SRC : null);
  const isVenus = member.id === 'society-venus';
  const placeholderKey = (member.id in TEMPORARY_PLACEHOLDER_PROFILES
    ? member.id
    : 'society-spenda') as Exclude<SocietyMemberId, 'society-venus'>;

  const artwork = portraitSrc ? (
    <img
      src={portraitSrc}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={isVenus && !explicitPortrait ? 'society-portrait-img society-portrait-img--venus' : 'society-portrait-img'}
    />
  ) : (
    <TemporaryPlaceholderArtwork memberId={placeholderKey} />
  );

  if (framed) {
    return (
      <div className={`${className} society-portrait-oval--framed`}>
        <ProfileLeopardFrame memberId={member.id} title={frameTitle} />
        <span className="society-portrait-opening">
          {artwork}
        </span>
      </div>
    );
  }

  return (
    <div className={className}>
      {artwork}
    </div>
  );
}

export const FUNDING_REVEAL_MEMBER_NAMES: Readonly<Record<SocietyMemberId, string>> = Object.freeze({
  'society-venus': 'VENU$',
  'society-spenda': '$PENDA',
  'society-cash': 'CA$H',
  'society-xcessive': 'XCE$$IVE',
  'society-bliss': 'BLI$$',
  'society-desire': 'DE$IRE',
  'society-envy': 'ENV££',
});

type SocietyPortraitProps = {
  member: SocietyMember;
  selected: boolean;
  illuminated: boolean;
  portraitOverride?: string | null;
};

export default function SocietyPortrait({
  member,
  selected,
  illuminated,
  portraitOverride = null,
}: SocietyPortraitProps) {
  const displayName = FUNDING_REVEAL_MEMBER_NAMES[member.id] ?? member.displayName;
  return (
    <figure
      className="society-portrait"
      data-member-id={member.id}
      data-selected={selected ? 'true' : 'false'}
      data-illuminated={illuminated ? 'true' : 'false'}
    >
      <SocietyPortraitOval member={member} portraitOverride={portraitOverride} framed frameTitle={displayName} />
      <figcaption className="society-portrait-label">
        {displayName}
      </figcaption>
    </figure>
  );
}
