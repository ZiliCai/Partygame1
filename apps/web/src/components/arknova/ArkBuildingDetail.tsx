import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ARK_BUILDING_NAMES,
  ARK_MAP_BONUS_NAMES,
  ARK_MAP_DEFS,
  ARK_SPECIAL_KINDS,
  arkAdjacentBuildings,
  arkCellsAdjacentSpecial,
  arkBuildingAdjacentTerrain,
  arkCard,
  type ArkBuildingKind,
  type ArkMapCellDef,
  type ArkPlacedBuilding,
  type ArkPublicPlayer,
  type ArkView,
} from '@partygame/shared';
import { ChevronRight, X } from 'lucide-react';
import { useArkZoom } from './arkZoom';
import { ARK_HEX_TERRAIN_ART, ArkArtImg, ArkIco, ArkIconTag, arkBuildingTileArt, arkCardArtChain } from './ArkPieces';
import { ARK_HEX_BONUS_HELP } from './arkText';
import { ARK_SPECIAL_ART, ARK_SPECIAL_NAME, arkCellSpecials, arkCellTitle, arkSpecialRule, type ArkSpecialId } from './arkCellInfo';

/** Round badge per building kind (Astra, reviews/arknova-map-animals); the hex tile art stands in while one is missing. */
const BADGE_FILE: Record<ArkBuildingKind, string> = {
  enclosure: 'bld-enclosure',
  kiosk: 'bld-kiosk',
  pavilion: 'bld-pavilion',
  petting_zoo: 'bld-petting-zoo',
  reptile_house: 'bld-reptile-house',
  aviary: 'bld-aviary',
  unique: 'bld-unique',
};

/** Badge disc colours, also used for the ring around animal tokens on the map. */
export const ARK_BUILDING_TINT: Record<ArkBuildingKind, string> = {
  enclosure: '#7A5A2E',
  kiosk: '#D9741A',
  pavilion: '#3F8A70',
  petting_zoo: '#B5527F',
  reptile_house: '#3E7A3B',
  aviary: '#2E78A8',
  unique: '#6E4AA6',
};

export function arkBuildingBadgeChain(b: Pick<ArkPlacedBuilding, 'kind' | 'occupied'>): string[] {
  return [`/assets/arknova/${BADGE_FILE[b.kind]}.webp`, arkBuildingTileArt(b.kind, b.kind === 'enclosure' ? b.occupied : true)];
}

/** Short name of a placed building, e.g. 「3 格围栏」 or the sponsor's name. */
export function arkPlacedBuildingName(b: ArkPlacedBuilding): string {
  if (b.sponsorCardId) return arkCard(b.sponsorCardId).name;
  if (b.kind === 'enclosure') return `${b.size + b.extraSize} 格围栏`;
  return ARK_BUILDING_NAMES[b.kind];
}

/** Animals living in a building, in the order they moved in. */
export function arkAnimalsIn(player: ArkPublicPlayer, buildingId: number): string[] {
  return Object.entries(player.housing)
    .filter(([, h]) => h.buildingId === buildingId)
    .map(([cid]) => cid);
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="ark-detail-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function useEscape(onClose: () => void) {
  useEffect(() => {
    // Leave Escape to the enlarged card when one is open on top of this sheet.
    const onKey = (e: KeyboardEvent) =>
      e.key === 'Escape' && !document.querySelector('.ark-detail-backdrop:not(.ark-bld-backdrop)') && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
}

/** Bottom sheet (phone) / dialog (desktop) shared by the building and bare-hex details. */
function MapSheet({
  title,
  kicker,
  badge,
  tint,
  onClose,
  children,
}: {
  title: string;
  kicker: string;
  badge: string[];
  tint: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useEscape(onClose);
  // Rendered at the game root like the enlarged card, so no panel's stacking order can cover it.
  return createPortal(
    <div className="ark-modal-backdrop ark-detail-backdrop ark-bld-backdrop" onClick={onClose}>
      <div className="ark-detail ark-bld-detail" role="dialog" aria-label={`${title} 详情`} onClick={(e) => e.stopPropagation()}>
        <div className="ark-bld-head">
          <span className="ark-bld-badge" style={{ background: tint }}>
            <ArkArtImg srcs={badge} alt="" lazy={false} />
          </span>
          <div className="ark-bld-head-text">
            <span className="ark-bld-kicker">{kicker}</span>
            <h3 className="ark-detail-title">{title}</h3>
          </div>
          <button type="button" className="ark-bld-close" onClick={onClose} aria-label="关闭详情">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="ark-detail-body">{children}</div>
      </div>
    </div>,
    document.querySelector('.ark-game') ?? document.body,
  );
}

function ownerLine(view: ArkView, player: ArkPublicPlayer): string {
  return player.seatIndex === view.mySeatIndex ? `${player.nickname}（你）的园区` : `${player.nickname} 的园区`;
}

/** Specials a building covers, or sits next to where being next to one counts. */
function buildingSpecialRows(player: ArkPublicPlayer, b: ArkPlacedBuilding): Array<[string, string]> {
  const seen = new Set<ArkSpecialId>();
  for (const ck of b.cells) for (const id of arkCellSpecials(player.mapId, ck)) seen.add(id);
  const rows: Array<[string, string]> = [];
  for (const id of seen) {
    if (id === 'lake' || id === 'tower' || id === 'outdoor' || id === 'restaurant') continue;
    rows.push([ARK_SPECIAL_NAME[id], arkSpecialRule(id, player.mapId, player.buildings)]);
  }
  if (b.kind === 'enclosure' && arkCellsAdjacentSpecial(player.mapId, b.cells, 'observation_tower')) {
    rows.push(['紧挨瞭望塔', arkSpecialRule('tower', player.mapId, player.buildings)]);
  }
  if (arkCellsAdjacentSpecial(player.mapId, b.cells, 'outdoor_area')) {
    rows.push(['紧挨户外区', arkSpecialRule('outdoor', player.mapId, player.buildings)]);
  }
  return rows;
}

const TERRAIN_TINT = { plain: '#8D9B78', water: '#2C8AB5', rock: '#736C63' } as const;

/** Tapping a bare hex opens this: terrain, what covering it gives, and any special rule on it. */
export function ArkCellDetail({
  view,
  player,
  cell: c,
  onClose,
}: {
  view: ArkView;
  player: ArkPublicPlayer;
  cell: ArkMapCellDef;
  onClose: () => void;
}) {
  const ck = `${c.q},${c.r}`;
  const specials = arkCellSpecials(player.mapId, ck);
  const main = specials.find((s) => ARK_SPECIAL_ART[s]);
  const title = arkCellTitle(c, specials);
  const tileArt =
    c.terrain === 'water'
      ? ARK_HEX_TERRAIN_ART.water
      : c.terrain === 'rock'
        ? ARK_HEX_TERRAIN_ART.rock
        : c.build2Only
          ? ARK_HEX_TERRAIN_ART.build2
          : ARK_HEX_TERRAIN_ART.plain;
  const badge = main ? [...ARK_SPECIAL_ART[main]!.srcs, tileArt] : [tileArt];
  const terrainText =
    c.terrain === 'water'
      ? '水域：不能建造。紧挨它的建筑算「紧挨水域」，需要水域的动物要住在这样的围栏里。'
      : c.terrain === 'rock'
        ? '岩石：不能建造。紧挨它的建筑算「紧挨岩石」，需要岩石的动物要住在这样的围栏里。'
        : '平地：可以建造，还没有建筑。';
  return (
    <MapSheet
      title={title}
      kicker={ownerLine(view, player)}
      badge={badge}
      tint={main ? ARK_SPECIAL_ART[main]!.tint : TERRAIN_TINT[c.terrain]}
      onClose={onClose}
    >
      <dl className="ark-detail-facts">
        <Row label="地形">{terrainText}</Row>
        {c.build2Only && <Row label="建造要求">只有「建造」行动牌升级到 II 面后，建筑才能盖住这格。</Row>}
        {c.bonus && (
          <Row label="盖住奖励">
            {ARK_HEX_BONUS_HELP[c.bonus] ?? ARK_MAP_BONUS_NAMES[c.bonus] ?? c.bonus}
            <small className="ark-bld-note">用建筑盖住这格时立刻获得</small>
          </Row>
        )}
        {specials.map((id) => (
          <Row key={id} label={ARK_SPECIAL_NAME[id] === title ? '规则' : ARK_SPECIAL_NAME[id]}>
            {arkSpecialRule(id, player.mapId, player.buildings)}
          </Row>
        ))}
        {specials.some((s) => s !== 'lake' && s !== 'restaurantSide') && (
          <Row label="地图">
            {ARK_MAP_DEFS[player.mapId].name}
            <small className="ark-bld-note">{ARK_MAP_DEFS[player.mapId].ruleDesc}</small>
          </Row>
        )}
      </dl>
    </MapSheet>
  );
}

/** Tapping a building on the zoo map opens this: what it is, who lives there and what it is worth. */
export function ArkBuildingDetail({
  view,
  player,
  building: b,
  onClose,
}: {
  view: ArkView;
  player: ArkPublicPlayer;
  building: ArkPlacedBuilding;
  onClose: () => void;
}) {
  const zoom = useArkZoom();

  const owner = ownerLine(view, player);
  const specialRows = buildingSpecialRows(player, b);
  const animals = arkAnimalsIn(player, b.id);
  const special = ARK_SPECIAL_KINDS.has(b.kind);
  const cap = b.size + b.extraSize;
  const rock = arkBuildingAdjacentTerrain(player.mapId, b.cells, 'rock');
  const water = arkBuildingAdjacentTerrain(player.mapId, b.cells, 'water');
  const cellSet = new Set(b.cells);
  const covered = ARK_MAP_DEFS[player.mapId].cells
    .filter((c) => c.bonus && cellSet.has(`${c.q},${c.r}`))
    .map((c) => ARK_MAP_BONUS_NAMES[c.bonus!] ?? c.bonus!);
  const kioskPayers =
    b.kind === 'kiosk'
      ? arkAdjacentBuildings(player.buildings, b).filter(
          (n) => n.kind === 'pavilion' || n.kind === 'unique' || ARK_SPECIAL_KINDS.has(n.kind) || (n.kind === 'enclosure' && n.occupied),
        ).length
      : 0;
  const kindName =
    b.kind === 'enclosure' ? '标准围栏' : b.kind === 'unique' ? '独特建筑' : ARK_BUILDING_NAMES[b.kind];
  const title = arkPlacedBuildingName(b);

  return (
    <MapSheet
      title={title}
      kicker={kindName !== title ? `${kindName} · ${owner}` : owner}
      badge={arkBuildingBadgeChain(b)}
      tint={ARK_BUILDING_TINT[b.kind]}
      onClose={onClose}
    >
      {(animals.length > 0 || b.sponsorCardId) && (
        <ul className="ark-bld-animals">
          {(b.sponsorCardId ? [b.sponsorCardId, ...animals] : animals).map((cid) => {
            const c = arkCard(cid);
            const isAnimal = c.type === 'animal';
            const spaces = player.housing[cid]?.spaces ?? 0;
            return (
              <li key={cid}>
                <button type="button" className="ark-bld-animal" onClick={() => zoom?.(cid)}>
                  <span className="ark-bld-animal-art">
                    <ArkArtImg srcs={arkCardArtChain(cid)} alt="" lazy={false} />
                  </span>
                  <span className="ark-bld-animal-main">
                    <b>{c.name}</b>
                    <span className="ark-bld-animal-tags">
                      {(c.type === 'animal' || c.type === 'sponsor') &&
                        c.tags.map((t, i) => <ArkIconTag key={`${t}-${i}`} icon={t} />)}
                    </span>
                    {isAnimal && (
                      <span className="ark-bld-animal-gain">
                        {c.appeal > 0 && (
                          <span>
                            <ArkIco name="appeal" size={16} />+{c.appeal}
                          </span>
                        )}
                        {c.conservation > 0 && (
                          <span>
                            <ArkIco name="conservation" size={16} />+{c.conservation}
                          </span>
                        )}
                        {c.reputation > 0 && (
                          <span>
                            <ArkIco name="reputation" size={16} />+{c.reputation}
                          </span>
                        )}
                        {special && spaces > 0 && <small>占 {spaces} 个位置</small>}
                      </span>
                    )}
                    {!isAnimal && <small className="ark-bld-animal-note">赞助商卡 · 点开看能力</small>}
                  </span>
                  <ChevronRight className="ark-bld-animal-go" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <dl className="ark-detail-facts">
        <Row label="大小">
          {b.size} 格
          {b.extraSize > 0 && `，户外区加成后算 ${cap} 格`}
        </Row>
        {b.kind === 'enclosure' && (
          <Row label="住着">
            {animals.length === 0
              ? `空着，能放需要 ${cap} 格以内围栏的动物`
              : animals.length === 1
                ? '1 只动物，已住满'
                : `${animals.length} 只动物（群栖同住）`}
          </Row>
        )}
        {special && (
          <Row label="位置">
            已用 {b.used} / {b.size}
            {b.size - b.used > 0 ? `，还能再住 ${b.size - b.used} 个位置` : '，已住满'}
          </Row>
        )}
        {b.kind === 'kiosk' && (
          <Row label="休息收入">
            紧挨 {kioskPayers} 座计费建筑，中场休息时 +{kioskPayers} 金
          </Row>
        )}
        {b.kind === 'pavilion' && <Row label="作用">建成时魅力 +1，也给紧挨的售货亭计 1 金</Row>}
        {(b.kind === 'enclosure' || special || b.kind === 'unique') && (
          <Row label="紧挨地形">
            {rock === 0 && water === 0 ? (
              '没有紧挨岩石或水域'
            ) : (
              <span className="ark-bld-terrain">
                {rock > 0 && (
                  <span>
                    <ArkIco name="rock" size={18} />岩石 {rock} 格
                  </span>
                )}
                {water > 0 && (
                  <span>
                    <ArkIco name="water" size={18} />水域 {water} 格
                  </span>
                )}
              </span>
            )}
          </Row>
        )}
        {covered.length > 0 && (
          <Row label="盖住奖励">
            {covered.join('、')}
            <small className="ark-bld-note">建造时已领取</small>
          </Row>
        )}
        {specialRows.map(([label, text]) => (
          <Row key={label} label={label}>
            {text}
          </Row>
        ))}
      </dl>
    </MapSheet>
  );
}
