/**
 * Voice packs: bought once with coins, then the owner's quick phrases are spoken aloud for the whole
 * room in that voice. The clips are AI voiced locally (Qwen3-TTS, scripts/voice) and live in public/assets/voice/<pack>/.
 */
export type VoicePackId = 'yinyang' | 'ceo' | 'caster' | 'sweet' | 'host';

export interface VoicePackDefinition {
  id: VoicePackId;
  name: string;
  /** One line on how it sounds. */
  blurb: string;
  price: number;
  member?: boolean;
  /** Badge colour in the shop. */
  accent: string;
  /** Quick phrase played when previewing in the shop. */
  preview: string;
}

export const VOICE_PACKS: VoicePackDefinition[] = [
  { id:'host',name:'深夜电台',blurb:'温柔低音，给整桌人送上晚安电波',price:0,accent:'#314779',preview:'nice',member:true },
  { id: 'yinyang', name: '阴阳怪气', blurb: '拖长音、假笑，夸你都像在损你', price: 150, accent: '#BE185D', preview: 'smirk' },
  { id: 'ceo', name: '霸道总裁', blurb: '低沉、冷淡、惜字如金', price: 150, accent: '#1F2937', preview: 'fire' },
  { id: 'caster', name: '热血解说', blurb: '什么都像决赛最后一秒', price: 150, accent: '#B45309', preview: 'nice' },
  { id: 'sweet', name: '软萌', blurb: '又甜又软，催人都像撒娇', price: 150, accent: '#DB2777', preview: 'hurry' },
];

export function isVoicePackId(id: unknown): id is VoicePackId {
  return typeof id === 'string' && VOICE_PACKS.some((p) => p.id === id);
}

export function getVoicePack(id: unknown): VoicePackDefinition | undefined {
  return VOICE_PACKS.find((p) => p.id === id);
}

/** Where a quick phrase's clip lives for a pack. */
export function voiceClipUrl(pack: VoicePackId, emoteId: string): string {
  return `/assets/voice/${pack}/${emoteId}.mp3`;
}
