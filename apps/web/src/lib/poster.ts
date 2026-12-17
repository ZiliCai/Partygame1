import { matchStatLine } from './matchStats';
import { AVATARS, getAvatarById, GAME_CATALOG, isStoryGame, type MatchResult } from '@partygame/shared';

/** Portraits are drawn onto the canvas, so load them ahead of time. */
const avatarImages = new Map<string, HTMLImageElement>();
if (typeof Image !== 'undefined') {
  for (const av of AVATARS) {
    const img = new Image();
    img.src = av.img;
    avatarImages.set(av.id, img);
  }
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function generateSettlementPoster(roomCode: string, result: MatchResult, ending?: string): string {
  const width = 750;
  const story = isStoryGame(result.gameType);
  const team = story && !['starlit', 'express'].includes(result.gameType);
  const height = 472 + 142 * Math.max(story ? 1 : 4, result.participants.length);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Warm tabletop background
  ctx.fillStyle = '#F7F3EC';
  ctx.fillRect(0, 0, width, height);

  // Top decorative header
  const grad = ctx.createLinearGradient(0, 0, width, 240);
  grad.addColorStop(0, '#EA580C');
  grad.addColorStop(1, '#D97706');
  ctx.fillStyle = grad;
  drawRoundRect(ctx, 32, 32, width - 64, 210, 28);
  ctx.fill();

  const gameMeta = GAME_CATALOG.find((g) => g.id === result.gameType);
  const gameTitle = gameMeta?.name ?? '桌游对局';

  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '600 24px "PingFang SC", sans-serif';
  ctx.fillText(`partygame · 房间 ${roomCode}`, 68, 92);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '700 48px "PingFang SC", sans-serif';
  ctx.fillText(gameTitle + ' · ' + (ending ?? '战局结算'), 68, 156, width - 136);

  const mins = Math.floor(result.durationSec / 60);
  const secs = result.durationSec % 60;
  const durationLabel = mins > 0 ? `${mins}分${secs}秒` : `${secs}秒`;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.font = '500 22px "PingFang SC", sans-serif';
  ctx.fillText(
    `对局用时 ${durationLabel} · ${new Date(result.finishedAt).toLocaleString('zh-CN', {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })}`,
    68,
    206,
  );

  // Rankings container
  ctx.fillStyle = '#FFFDF9';
  drawRoundRect(ctx, 32, 272, width - 64, height - 420, 28);
  ctx.fill();
  ctx.strokeStyle = '#E7DFD1';
  ctx.lineWidth = 2;
  ctx.stroke();

  const medals = ['🥇', '🥈', '🥉', '4️⃣'];

  result.participants.forEach((p, idx) => {
    const rowY = 306 + idx * 142;
    const isWinner = p.rank === 1;

    ctx.fillStyle = isWinner ? '#FEF3C7' : '#F9F6F0';
    drawRoundRect(ctx, 60, rowY, width - 120, 120, 20);
    ctx.fill();

    const avatar = getAvatarById(p.avatarId);
    ctx.font = '44px sans-serif';
    ctx.fillStyle = isWinner ? '#B45309' : '#77624E';
    ctx.fillText(team ? (isWinner ? '✦' : '◇') : medals[p.rank - 1] ?? '#' + p.rank, 82, rowY + 74, 56);

    ctx.fillStyle = avatar.bg;
    ctx.beginPath();
    ctx.arc(185, rowY + 60, 34, 0, Math.PI * 2);
    ctx.fill();

    const img = avatarImages.get(avatar.id);
    if (img && img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(185, rowY + 60, 34, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, 151, rowY + 26, 68, 68);
      ctx.restore();
    } else {
      ctx.fillStyle = '#2C241D';
      ctx.font = '700 30px "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(avatar.label.slice(0, 1), 185, rowY + 71);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = '#2C241D';
    ctx.font = '700 28px "PingFang SC", sans-serif';
    const nameStr = p.isBot ? `${p.nickname} (AI)` : p.nickname;
    ctx.fillText(nameStr, 240, rowY + 52, width - 450);

    ctx.fillStyle = '#786B5D';
    ctx.font = '500 21px "PingFang SC", sans-serif';
    ctx.fillText(matchStatLine(result.gameType, p.stats), 240, rowY + 90, width - 448);

    ctx.fillStyle = isWinner ? '#B45309' : '#574C41';
    ctx.font = '700 26px "PingFang SC", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(team ? (isWinner ? '获胜' : '未胜') : '第 ' + p.rank + ' 名', width - 84, rowY + 68);
    ctx.textAlign = 'left';
  });

  // Footer
  ctx.fillStyle = '#786B5D';
  ctx.font = '500 22px "PingFang SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('长按保存战绩海报，发到好友群一起开黑！', width / 2, height - 88);
  ctx.fillStyle = '#A89B8C';
  ctx.font = '500 18px "PingFang SC", sans-serif';
  ctx.fillText('partygame · 手机点开即玩的好友桌游空间', width / 2, height - 50);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}
