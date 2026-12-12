export const sceneContent = {
  museumObjectImages: {
    pendantMask: {
      src: 'https://media.britishmuseum.org/media/Repository/Documents/2019_3/25_13/dcc3a33e_ee44_4733_9f51_aa1b00da7a3d/mid_EAF130325_F.jpg',
      alt: 'British Museum photograph of the 16th century pendant mask',
    },
    queenMotherHead: {
      src: 'https://media.britishmuseum.org/media/Repository/Documents/2014_10/14_18/2ef1c9d4_05a6_49da_9db3_a3c4012b89de/mid_00884918_001.jpg',
      alt: 'British Museum photograph of the Head of Queen Mother',
    },
  },
  // Separate GRWM-to-a-museum clips; add at least two video URLs here.
  grwmIntroVideos: [
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeupintro.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeupsix.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/myname.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/grwmname.mp4',
  ],
  grwmCaptions: {
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeupintro.mp4': '/captions/makeupintro.vtt',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeupsix.mp4': '/captions/makeupsix.vtt',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/myname.mp4': '/captions/myname.vtt',
  },
  grwmVideos: [
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeup.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeupthree.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeuptwo.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeupfour.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/eyelinerone.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/makeupseven.mov',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/beadedone.mov',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/grwmprocess.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/lips.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/mascaratwo.mp4',
    'https://pub-36e8ee32ae6c4abcbbbdc04c56be492c.r2.dev/mascarathree.mp4',
  ],
  marketStocks: [
    { cupidId: 'CUPID-I', label: 'CUPID-I', symbol: 'LVMUY' },
    { cupidId: 'CUPID-II', label: 'CUPID-II', symbol: 'PPRUY' },
    { cupidId: 'CUPID-III', label: 'CUPID-III', symbol: 'HESAY' },
    { cupidId: 'CUPID-IV', label: 'CUPID-IV', symbol: 'PRDSY' },
  ],
  sources: [
    { code: 'CUPID-I', originalName: 'LVMH', symbol: 'UK', isMother: true, category: 'lvmh', goal: 'UK', initialStatus: 'Archive loading…' },
    { code: 'CUPID-II', originalName: 'Gucci', symbol: 'US', isMother: false, category: 'gucci', goal: 'US', initialStatus: 'Archive loading…' },
    { code: 'CUPID-III', originalName: 'Hermes', symbol: 'DE', isMother: false, category: 'hermes', goal: 'DE', initialStatus: 'Archive loading…' },
    { code: 'CUPID-IV', originalName: 'Prada', symbol: 'WORLDWIDE', isMother: false, category: 'prada', goal: 'Worldwide', initialStatus: 'Archive loading…' },
  ],


  guards: [
    { name: 'CUPID-I', type: 'mother' },
    { name: 'CUPID-II', type: 'child' },
    { name: 'CUPID-III', type: 'child' },
    { name: 'CUPID-IV', type: 'child' },
  ],
} as const;
