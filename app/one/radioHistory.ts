export type RadioAnnouncement = { id: string; text: string };
export type RadioSentence = { key: string; broadcastId: string; text: string };

export function broadcastSentences(history: readonly RadioAnnouncement[]): RadioSentence[] {
  return history.flatMap(({ id, text }) => {
    const clean = text.replace(/\s+/g, ' ').trim();
    if (!clean) return [];
    const sentences = typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter('en', { granularity: 'sentence' }).segment(clean), part => part.segment.trim())
      : (clean.match(/[^.!?]+(?:[.!?]+|$)/g) ?? []).map(sentence => sentence.trim());
    return sentences.filter(sentence => sentence && !/[$£€¥]|\b(?:USD|GBP|EUR|dollars?|pounds?|euros?)\b/i.test(sentence))
      .map((sentence, index) => ({ key: `${id}:${index}`, broadcastId: id,
        text: /[.!?]["'”’)]*$/.test(sentence) ? sentence : `${sentence}.` }));
  });
}

export function rememberBroadcast(history: readonly RadioAnnouncement[], announcement: RadioAnnouncement): RadioAnnouncement[] {
  return [announcement, ...history.filter(entry => entry.id !== announcement.id)].slice(0, 12);
}
