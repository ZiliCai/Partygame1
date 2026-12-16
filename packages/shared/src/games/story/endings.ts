import type { StoryId } from './ids.js';

/** Stable identifiers are stored locally. Unseen entries show only a nudge on request. */
export const EPILOGUES = {
  pilgrim: {
    voices: ['两端的合唱', '试着带阿锦一同出发，或者让山下的人听见旧录音。'],
    spring: ['雪线以上的麦田', '冻河对岸有一只幼鹿。它会带你找到耐寒的粮食。'],
    road: ['第十八年邮路', '替村里的人带上家书，或先抄下他们的地址。'],
    dawn: ['白鹿呼叫山下', '留一点口粮，赶在天亮前进电台。'],
    home: ['慢了十七年的回程', '总得有人带他们走出山谷。'],
    watch: ['守夜人', '在分拣室放下信，给老人留一点安静的时间。'],
    lost: ['未寄出的明天', '如果总在赶路，邮差的干粮能撑到哪儿？'],
  },
  duet: {
    reunion: ['老地方见', '茶馆还有余款时，约对方明天早上再见。'],
    map: ['地图的空白处', '你们都想去看看远方吗？'],
    keys: ['两把钥匙', '两边都要留一盏灯，就得给下一次重逢攒点路费。'],
    ticket: ['寄往老地址的车票', '亲密达到 9 后，再试试两个相反的选择。记得留些店资。'],
    table: ['茶馆搬回了家', '如果账本正好用完了，能不能换个地方把日子过下去？'],
    apart: ['雨停以后', '有时，连一起走过七幕也留不住两个人。'],
  },
  starlit: {
    sun: ['不落的日轮', '让太阳印在领先者的行纪里占据首位。'],
    moon: ['月亮的另一面', '试着专攻带月牙印记的试炼。'],
    wing: ['沿星河归航', '让飞羽印比其他两种印记都多。'],
    ember: ['未完的星图', '单人启程，看看声望没达到 27 时的星空。'],
  },
} as const;

export function endingPaths(id: StoryId) {
  if (id !== 'pilgrim' && id !== 'duet' && id !== 'starlit') return [];
  return Object.entries(EPILOGUES[id]).map(([key, [title, hint]]) => ({ key, title, hint }));
}
