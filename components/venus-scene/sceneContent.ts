export const sceneContent = {
  sources: [
    { code: 'CUPID-I', originalName: 'UK', symbol: 'UK', isMother: true, category: 'benin', goal: 'UK', initialStatus: 'Archive loading…' },
    { code: 'CUPID-II', originalName: 'US', symbol: 'US', isMother: false, category: 'benin', goal: 'US', initialStatus: 'Archive loading…' },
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
