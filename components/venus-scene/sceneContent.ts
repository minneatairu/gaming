export const sceneContent = {
  sources: [
    { code: 'CUPID-II', originalName: 'US', symbol: 'US', category: 'benin', goal: 'US', initialStatus: 'Archive loading…' },
    { code: 'CUPID-III', originalName: 'Hermes', symbol: 'DE', category: 'hermes', goal: 'DE', initialStatus: 'Archive loading…' },
    { code: 'CUPID-IV', originalName: 'Prada', symbol: 'WORLDWIDE', category: 'prada', goal: 'Worldwide', initialStatus: 'Archive loading…' },
  ],


  guards: [
    { name: 'CUPID-II', type: 'child' },
    { name: 'CUPID-III', type: 'child' },
    { name: 'CUPID-IV', type: 'child' },
  ],
} as const;
