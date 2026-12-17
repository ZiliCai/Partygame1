import { getAvatarById, type PartyPlayer, type awardsFor, type GameType } from '@partygame/shared';
import { coverOf } from '../GameCoverArt';

type Layout = {
  players: PartyPlayer[];
  prizes: ReturnType<typeof awardsFor>;
  games: { id: GameType; name: string; count: number }[];
  style: 'pine' | 'dusk';
  deluxe: boolean;
  day: string;
  total: string;
  summary: string[];
};

const face = '"PingFang SC","Microsoft YaHei",sans-serif';
const display = '"Songti SC","STSong","Noto Serif CJK SC",serif';

function illustration(src: string) {
  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => resolve(null), 4500);
    img.onload = () => {
      clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/** Compose the exported image entirely on the device. No room code, account id or invitation is painted. */
export async function partyPoster({ players, prizes, games, day, total, summary, style, deluxe }: Layout) {
  const [hero, logo, avatars, art] = await Promise.all([
    illustration('/assets/club/friends-small.webp'),
    illustration('/brand.svg'),
    Promise.all(players.map((p) => illustration(getAvatarById(p.avatarId).img))),
    Promise.all(games.map((g) => illustration(coverOf(g.id).src))),
  ]);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('此浏览器不支持生成战报。');
  const pine = style === 'pine';
  const ink = pine ? '#183c32' : '#47273f',
    dark = pine ? '#164639' : '#602e4e';
  const accent = pine ? '#b74623' : '#973251';
  const pale = pine ? '#f9ebc9' : '#f8e5df';
  const paper = '#fffaf0';
  const label = (
    s: string,
    x: number,
    y: number,
    size = 30,
    color = ink,
    weight = 600,
    align: CanvasTextAlign = 'left',
    family = face,
    width?: number,
  ) => {
    ctx.font = weight + ' ' + size + 'px ' + family;
    ctx.fillStyle = color;
    ctx.textAlign = align;
    if (width) ctx.fillText(s, x, y, width);
    else ctx.fillText(s, x, y);
  };
  const box = (x: number, y: number, w: number, h: number, r: number, fill: string) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fillStyle = fill;
    ctx.fill();
  };
  const cover = (img: HTMLImageElement | null, x: number, y: number, w: number, h: number, r: number) => {
    if (!img) return;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.clip();
    const k = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    const iw = img.naturalWidth * k,
      ih = img.naturalHeight * k;
    ctx.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
    ctx.restore();
  };
  const wrap = (s: string, w: number, size: number) => {
    ctx.font = '700 ' + size + 'px ' + face;
    const lines: string[] = [];
    let line = '';
    for (const c of s) {
      if (line && ctx.measureText(line + c).width > w) {
        lines.push(line);
        line = '';
      }
      line += c;
    }
    return lines.concat(line);
  };
  const names = players.map((p) => wrap(p.nickname, 397, 32));
  const awards = prizes.map((p) => wrap(p.player.nickname, deluxe ? 305 : 545, 28));
  const playerH = (lines: string[]) => Math.max(94, lines.length * 43 + 22);
  const prizeH = (lines: string[]) => Math.max(65, lines.length * 37 + 21);
  const prizeBox = prizes.length ? awards.reduce((h, l) => h + prizeH(l), 125) : 0;
  const height =
    535 +
    names.reduce((h, l) => h + playerH(l), 0) +
    prizeBox +
    (deluxe ? 95 + Math.ceil(games.length / 2) * 94 : 0) +
    summary.length * 48 +
    168;
  const scale = Math.min(1, 14400 / height);
  canvas.width = Math.ceil(900 * scale);
  canvas.height = Math.ceil(height * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, 900, height);
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, 900, 421);
  if (hero) {
    ctx.drawImage(hero, 0, 0, 900, 300);
    const wash = ctx.createLinearGradient(0, 178, 0, 300);
    wash.addColorStop(0, dark + '00');
    wash.addColorStop(1, dark);
    ctx.fillStyle = wash;
    ctx.fillRect(0, 178, 900, 122);
  }
  if (logo) ctx.drawImage(logo, 42, 43, 58, 58);
  label('凑一桌', 112, 86, 36, hero ? ink : paper, 900, 'left', display);
  label('P A R T Y G A M E', 51, 130, 19, hero ? accent : paper, 800);
  label('我们的聚会战报', 45, 320, 57, '#ffe3a0', 900, 'left', display);
  label(day, 853, 318, 26, paper, 600, 'right');
  label(total, 46, 382, 31, paper, 600);
  const heading = (t: string, x: number, y: number) => {
    box(x, y - 28, 8, 32, 4, accent);
    label(t, x + 21, y, 35, ink, 850, 'left', display);
  };
  heading('本桌战绩', 46, 494);
  label('同桌局数', 625, 491, 24, '#766855', 500, 'center');
  label('获胜次数', 787, 491, 24, '#766855', 500, 'center');
  let y = 522;
  for (const [i, p] of players.entries()) {
    const lines = names[i],
      h = playerH(lines),
      cy = y + h / 2;
    box(47, y, 806, 1.5, 0, '#e3d7c4');
    box(49, cy - 34, 68, 68, 34, pale);
    cover(avatars[i], 49, cy - 34, 68, 68, 34);
    lines.forEach((line, j) => label(line, 139, cy + 11 + (j - (lines.length - 1) / 2) * 43, 32, ink, 700));
    label(String(p.games), 625, cy + 13, 34, ink, 600, 'center');
    const leader = p.wins > 0 && p.wins === players[0]?.wins;
    if (leader) box(738, cy - 29, 98, 58, 28, pale);
    label(String(p.wins), 787, cy + 13, 36, leader ? accent : ink, 800, 'center');
    y += h;
  }
  y += 13;
  if (prizes.length) {
    box(40, y, 820, prizeBox - 13, 28, pale);
    heading('趣味颁奖', 69, y + 55);
    y += 78;
    for (const [i, prize] of prizes.entries()) {
      const lines = awards[i],
        h = prizeH(lines),
        cy = y + h / 2;
      label(prize.title, 70, cy + 10, 28, accent, 800);
      lines.forEach((line, j) => label(line, 223, cy + 10 + (j - (lines.length - 1) / 2) * 37, 28, ink, 700));
      if (deluxe) label(prize.why, 830, cy + 9, 24, '#705440', 500, 'right', face, 292);
      y += h;
    }
    y += 47;
  }
  if (deluxe) {
    heading('玩过的游戏', 47, y + 55);
    y += 83;
    games.forEach((g, i) => {
      const x = 48 + (i % 2) * 405,
        cy = y + Math.floor(i / 2) * 94;
      cover(art[i], x, cy, 105, 70, 14);
      label(g.name + ' × ' + g.count, x + 123, cy + 45, 27, ink, 650, 'left', face, 262);
    });
    y += Math.ceil(games.length / 2) * 94 + 12;
  }
  summary.forEach((s) => {
    label(s, 450, y + 39, 27, ink, 550, 'center', face, 798);
    y += 48;
  });
  ctx.fillStyle = dark;
  ctx.fillRect(0, height - 108, 900, 108);
  label('下次聚会，再凑一桌！', 450, height - 41, 37, '#ffe6a6', 900, 'center', display);
  const data = canvas.toDataURL('image/png');
  if (data.length < 40) throw new Error('战报太长，请收起趣味称号后重试');
  return data;
}
