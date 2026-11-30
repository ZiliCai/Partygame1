import { useEffect } from 'react';
import {
  arkAnimalCost,
  arkCard,
  arkZooIcons,
  type ArkCardDef,
  type ArkPublicPlayer,
  type ArkView,
} from '@partygame/shared';
import { Check, X } from 'lucide-react';
import { ARK_SEAT_COLOR_NAMES, ArkArtImg, ArkEffect, ArkIconTag, arkCardArtChain, arkCardTypeLabel } from './ArkPieces';
import { ArkRichText } from './ArkRichText';
import {
  ARK_PROJECT_CATEGORY_HELP,
  ARK_SPONSOR_TIMING,
  arkGroupIcons,
  arkProjectSlotCondition,
  arkRequirementText,
  arkSlotRewardText,
  arkEffectsText,
} from './arkText';

const ENCLOSURE_NAME = { petting_zoo: '宠物园', reptile_house: '爬行馆', aviary: '大型鸟舍' } as const;

function requirementMet(me: ArkPublicPlayer, card: ArkCardDef, need: string, n: number): boolean {
  if (need === 'animalsII') return me.upgraded.includes('animals');
  if (need === 'sponsorsII') return me.upgraded.includes('sponsors');
  if (need === 'Partner Zoo') {
    const cont = card.type === 'animal' ? card.continents : [];
    return cont.length > 0 ? cont.some((c) => me.partnerZoos.includes(c)) : me.partnerZoos.length >= n;
  }
  if (need === 'reputation') return me.reputation >= (card.type === 'sponsor' ? card.minReputation ?? 0 : 0);
  if (need === 'appeal') return me.appeal <= (card.type === 'sponsor' ? card.maxAppeal ?? 999 : 999);
  return (arkZooIcons(me)[need] ?? 0) >= n;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ark-detail-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

export function ArkCardDetail({ cardId, view, onClose }: { cardId: string; view: ArkView; onClose: () => void }) {
  const c = arkCard(cardId);
  const me = view.players.find((p) => p.seatIndex === view.mySeatIndex) ?? null;


  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const nameOf = (seat: number) => {
    const p = view.players.find((x) => x.seatIndex === seat);
    if (!p) return `座位 ${seat + 1}`;
    return seat === view.mySeatIndex ? `${p.nickname}（你）` : p.nickname;
  };

  const reqs = c.type === 'animal' || c.type === 'sponsor' ? arkGroupIcons(c.requirements) : [];
  const tags = c.type === 'animal' || c.type === 'sponsor' ? arkGroupIcons(c.tags) : [];
  const gains: Array<['appeal' | 'conservation' | 'reputation', number]> =
    c.type === 'animal' || c.type === 'sponsor'
      ? (
          [
            ['appeal', c.appeal],
            ['conservation', c.conservation],
            ['reputation', c.reputation],
          ] as Array<['appeal' | 'conservation' | 'reputation', number]>
        ).filter(([, n]) => n > 0)
      : [];
  const rich = (t: string) => <ArkRichText text={t} />;

  return (
    <div className="ark-modal-backdrop ark-detail-backdrop" onClick={onClose}>
      <div
        className="ark-detail"
        data-tone={c.type}
        role="dialog"
        aria-label={`${c.name} 详情`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ark-detail-art">
          <ArkArtImg srcs={arkCardArtChain(cardId, true)} alt="" lazy={false} />
          <button type="button" className="ark-detail-close" onClick={onClose} aria-label="关闭详情">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="ark-detail-body">
          <div className="ark-detail-kicker">
            <span data-tone={c.type}>{arkCardTypeLabel(c)}</span>
          </div>
          <h3 className="ark-detail-title">{c.name}</h3>
          {c.type === 'animal' && c.latinName && <p className="ark-detail-latin">{c.latinName}</p>}

          {(c.type === 'animal' || c.type === 'sponsor') && (
          <dl className="ark-detail-facts">
            {c.type === 'animal' && (
              <>
                <Row label="价格">
                  {c.cost} 金
                  {me && arkAnimalCost(me, cardId) < c.cost && (
                    <span className="ark-detail-good">　你打出只要 {arkAnimalCost(me, cardId)} 金（友好动物园减免）</span>
                  )}
                </Row>
                <Row label="住哪里">
                  {rich(
                    (c.standardSize !== null ? `标准围栏，至少 ${c.standardSize} 格` : '不能住标准围栏') +
                      (c.specialEnclosures.length > 0
                        ? `${c.standardSize !== null ? '；也可以住' : '，只能住'}${c.specialEnclosures
                            .map((se) => (se.type === 'petting_zoo' ? '宠物园' : `${ENCLOSURE_NAME[se.type]}（占 ${se.size} 个位置）`))
                            .join('或')}`
                        : ''),
                  )}
                </Row>
                {(c.rock > 0 || c.water > 0) && (
                  <Row label="地形">
                    {rich(
                      '围栏要紧挨' +
                        [c.rock > 0 ? ` ${c.rock} 个岩石格` : '', c.water > 0 ? ` ${c.water} 个水域格` : '']
                          .filter(Boolean)
                          .join('和'),
                    )}
                  </Row>
                )}
              </>
            )}
            {c.type === 'sponsor' && (
              <>
                <Row label="等级">
                  {rich(`${c.level}：用「赞助」行动打出时，行动强度至少要 ${c.level}`)}
                </Row>
                {c.building && (
                  <Row label="附带建筑">
                    {rich(
                      `打出后在园区放 1 座占 ${c.building.size} 格的独特建筑` +
                        (c.building.rock > 0 ? `，要紧挨 ${c.building.rock} 个岩石格` : '') +
                        (c.building.water > 0 ? `，要紧挨 ${c.building.water} 个水域格` : '') +
                        (c.building.minBorder > 0 ? `，至少 ${c.building.minBorder} 格在地图边缘` : ''),
                    )}
                  </Row>
                )}
              </>
            )}
            {tags.length > 0 && (
              <Row label="提供图标">
                <span className="ark-detail-chips">
                  {tags.map(([t, n]) => (
                    <ArkIconTag key={t} icon={t} count={n} />
                  ))}
                </span>
              </Row>
            )}
            {gains.length > 0 && (
              <Row label="打出就得">
                <span className="ark-detail-chips">
                  {gains.map(([k, n]) => (
                    <ArkEffect key={k} k={k} n={n} size={18} />
                  ))}
                </span>
              </Row>
            )}
          </dl>
          )}

          {reqs.length > 0 && (
            <section className="ark-detail-sec">
              <h4>打出条件</h4>
              <ul className="ark-detail-checks">
                {reqs.map(([r, n]) => {
                  const ok = me ? requirementMet(me, c, r, n) : null;
                  return (
                    <li key={r} data-ok={ok === null ? undefined : ok ? 'yes' : 'no'}>
                      {ok !== null && (ok ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />)}
                      <span>{rich(arkRequirementText(c, r, n))}</span>
                      {ok === false && <small>你还没满足</small>}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {c.type === 'animal' && c.abilities.length > 0 && (
            <section className="ark-detail-sec">
              <h4>动物能力（打出时触发）</h4>
              {c.abilities.map((ab, i) => (
                <p key={i} className="ark-detail-ability">
                  <b>{ab.name}</b>
                  {rich(ab.text)}
                </p>
              ))}
            </section>
          )}

          {c.type === 'sponsor' && c.effects.some((e) => e.text) && (
            <section className="ark-detail-sec">
              <h4>效果</h4>
              {c.effects
                .filter((e) => e.text)
                .map((e, i) => (
                  <p key={i} className="ark-detail-ability">
                    <b>{ARK_SPONSOR_TIMING[e.timing]}</b>
                    {rich(e.text)}
                  </p>
                ))}
            </section>
          )}

          {c.type === 'project' && (
            <section className="ark-detail-sec">
              <h4>怎么支持</h4>
              <p className="ark-detail-note">{rich(ARK_PROJECT_CATEGORY_HELP[c.category])}</p>
              <ol className="ark-detail-slots">
                {c.slots.map((sl) => {
                  const holder = view.projectTokens[cardId]?.[sl.position];
                  return (
                    <li
                      key={sl.position}
                      data-state={holder === 'blocked' ? 'blocked' : holder !== undefined ? 'taken' : 'open'}
                    >
                      <span className="ark-detail-slot-no">第 {sl.position} 档</span>
                      <span className="ark-detail-slot-cond">{rich(arkProjectSlotCondition(c, sl))}</span>
                      <span className="ark-detail-slot-rw" title={arkSlotRewardText(sl)}>
                        {sl.rewards.map((r, j) => (
                          <ArkEffect key={j} k={r.reward} n={r.amount} size={17} />
                        ))}
                      </span>
                      <small>
                        {holder === 'blocked'
                          ? '本局人数少，这一档封闭'
                          : holder !== undefined
                            ? `已被 ${nameOf(Number(holder))} 占用（${ARK_SEAT_COLOR_NAMES[Number(holder) % 4]}色方块）`
                            : view.projectTokens[cardId] !== undefined || view.baseProjects.includes(cardId) || view.projects.includes(cardId)
                              ? '空着'
                              : ''}
                      </small>
                    </li>
                  );
                })}
              </ol>
              {c.playBonus.length > 0 && (
                <p className="ark-detail-note">{rich(`从手牌打出这张项目牌时还能获得：${arkEffectsText(c.playBonus)}`)}</p>
              )}
            </section>
          )}

          {c.type === 'endgame' && (
            <section className="ark-detail-sec">
              <h4>终局计分</h4>
              <p className="ark-detail-note">{rich(c.text)}</p>
              <ul className="ark-detail-tiers">
                {c.scoring.map((t, i) => (
                  <li key={i}>
                    <span>达到 {t.threshold}</span>
                    <ArkEffect k="conservation" n={t.conservation} size={16} />
                  </li>
                ))}
              </ul>
              {c.rules?.map((r, i) => (
                <p key={i} className="ark-detail-note">
                  {rich(r)}
                </p>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
