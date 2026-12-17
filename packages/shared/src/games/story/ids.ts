export const STORY_IDS = [
  'skylift', 'gallery', 'pilgrim', 'undertow', 'express', 'starlit', 'duet', 'beacon', 'archive', 'rewind',
] as const;
export type StoryId = (typeof STORY_IDS)[number];
export function isStoryGame(id: unknown): id is StoryId {
  return typeof id === 'string' && (STORY_IDS as readonly string[]).includes(id);
}
export function storyMap<T>(make: (id: StoryId) => T): Record<StoryId, T> {
  return Object.fromEntries(STORY_IDS.map((id) => [id, make(id)])) as Record<StoryId, T>;
}
