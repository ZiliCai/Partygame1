import { useId, useLayoutEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { MONO_MAPS, MONO_STARTING_CASH, monoGetMap, monoMapSelectable, type MonoConfig, type MonoMapDef } from '@partygame/shared';
import { MapRoads } from './MapRoads';
import { monoFeatureRules } from './MonoFeatures';
import { MonoText } from './MonoPieces';

interface Props {
  config: MonoConfig;
  disabled: boolean;
  update: (config: MonoConfig) => void;
}

const ROUND_MIN = 10;
const ROUND_MAX = 120;
const ROUND_STEP = 5;
const cityFont = "'Songti SC', STSong, 'Noto Serif SC', serif";

export function MonoSettings({ config, disabled, update }: Props) {
  // A room saved on a retired map (the classic loop) shows the default map until the host picks one.
  const map = monoMapSelectable(config.mapId) ? monoGetMap(config.mapId) : MONO_MAPS[0];
  const painted = Boolean(map.art?.painted);
  const rounds = config.fastRounds ?? map.defaultFastRounds;
  const park = map.nodes.find(n => n.kind === 'free')!.name;
  const fast = config.mode === 'fast30';
  const setRounds = (n: number) => {
    const next = Math.min(ROUND_MAX, Math.max(ROUND_MIN, n));
    if (next !== rounds) update({ ...config, fastRounds: next });
  };

  return (
    <div className="space-y-3.5 text-xs text-[#2C241D]">
      <div className="space-y-1.5" data-map-settings>
        <p className="font-semibold">地图</p>
        <div className="flex gap-1.5" role="group" aria-label="选择地图">
          {MONO_MAPS.map(option => (
            <button key={option.id} type="button" disabled={disabled} aria-pressed={map.id === option.id}
              aria-label={option.name}
              onClick={() => option.id !== map.id && update({ ...config, mapId: option.id, fastRounds: option.defaultFastRounds })}
              className="min-h-8 flex-1 rounded-lg border border-[#DCD2BF] bg-[#FFFDF8] px-1 font-semibold text-[#685846] aria-pressed:border-[#46665A] aria-pressed:bg-[#39594E] aria-pressed:text-white">
              {option.id === 'classic40' ? '经典环线' : option.name}
            </button>
          ))}
        </div>
        <div className="overflow-hidden rounded-xl border border-[#DCD2BF] bg-[#FBF6E9]">
          <div className="relative isolate grid h-[80px] sm:h-[92px] grid-cols-[2fr_3fr] items-center overflow-hidden bg-[#ECE4D2] px-3">
            {painted && <img src={`/assets/monopoly/${map.id}/map-base.webp`} alt=""
              className="absolute inset-0 -z-10 h-full w-full object-cover object-center opacity-25" />}
            {painted
              ? <img src={`/assets/monopoly/${map.id}/title-${map.id}.webp`} alt={map.name} className="mx-auto h-[72px] sm:h-[84px] max-w-full object-contain" />
              : <strong style={{ fontFamily: cityFont }} className="text-center text-[clamp(20px,6vw,34px)] leading-tight text-[#374F45]">{map.name.split(' · ')[0]}</strong>}
            <MapThumb map={map} />
          </div>
          <CityIntro key={map.id} text={map.intro ?? map.summary} />
          <MapFeatureLine key={'f' + map.id} map={map} />
        </div>
        <p className="text-[11px] text-[#786B5D]">切换地图后，速战回合数会恢复为该地图的推荐值。</p>
      </div>

      {/* Mode */}
      <SettingRow title="对局模式" hint={fast ? '回合数到了按净资产排名' : '一直打到只剩一位没破产'}>
        <Segmented
          disabled={disabled}
          value={config.mode}
          options={[
            { id: 'fast30', label: '速战' },
            { id: 'classic', label: '经典淘汰' },
          ]}
          onChange={(mode) => update({ ...config, mode })}
        />
      </SettingRow>

      {fast && (
        <SettingRow title="速战回合数" hint={`这张图推荐 ${map.defaultFastRounds} 回合`}>
          <div className="flex items-center gap-1 rounded-xl bg-[#F3EDE2] p-1">
            <button
              type="button"
              disabled={disabled || rounds <= ROUND_MIN}
              onClick={() => setRounds(rounds - ROUND_STEP)}
              className="grid h-8 w-8 place-items-center rounded-lg bg-white text-[#5C4F42] shadow-xs disabled:opacity-40"
              aria-label="少 5 回合"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[52px] text-center font-bold tabular-nums">{rounds} 回合</span>
            <button
              type="button"
              disabled={disabled || rounds >= ROUND_MAX}
              onClick={() => setRounds(rounds + ROUND_STEP)}
              className="grid h-8 w-8 place-items-center rounded-lg bg-white text-[#5C4F42] shadow-xs disabled:opacity-40"
              aria-label="多 5 回合"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </SettingRow>
      )}

      {/* Five tiers do not fit beside the label on phones, so they get a full-width row. */}
      <div className="space-y-1.5">
        <div>
          <p className="font-semibold">起始资金</p>
          <p className="text-[11px] leading-snug text-[#786B5D]">钱多一些，前期买地更从容；钱少一些，每一笔都要算</p>
        </div>
        <div className="grid grid-cols-5 gap-1 rounded-xl bg-[#F3EDE2] p-1">
          {MONO_STARTING_CASH.map((cash) => (
            <button
              key={cash}
              type="button"
              aria-pressed={config.startingCash === cash}
              disabled={disabled}
              onClick={() => cash !== config.startingCash && update({ ...config, startingCash: cash })}
              className={`rounded-lg px-0.5 py-1.5 text-[11.5px] font-semibold tabular-nums transition ${
                config.startingCash === cash ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
              }`}
            >
              {map.currency}
              {cash}
            </button>
          ))}
        </div>
      </div>

      <SettingRow title={park + '奖池'} hint={`税款和卡牌罚款攒进奖池，停在${park}的人全部拿走`}>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(config.freeParkingPot)}
          disabled={disabled}
          onClick={() => update({ ...config, freeParkingPot: !config.freeParkingPot })}
          className={`relative h-7 w-12 shrink-0 rounded-full transition disabled:opacity-60 ${
            config.freeParkingPot ? 'bg-[#B45309]' : 'bg-[#D9CFC0]'
          }`}
        >
          <span
            className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
              config.freeParkingPot ? 'left-[22px]' : 'left-0.5'
            }`}
          />
        </button>
      </SettingRow>

      <details className="text-[11px] leading-relaxed text-[#685846]">
        <summary className="cursor-pointer">
          2–4 人 · {fast ? `速战 ${rounds} 回合` : '经典淘汰'} · 每人 {map.currency}{config.startingCash} · 经过{map.banks.length > 1 ? '银行' : '起点'}领 {map.currency}{map.salary} · 空地不买就拍卖
        </summary>
        <p className="mt-1">掷双骰前进，每次移动最多领一次工薪。{map.shape === 'network' && `有多个落点时可以选路，停在游览格领 ${map.currency}${map.sightBonus}。`}集齐同色街区后可均匀盖房。
          {fast ? `第 ${rounds} 回合结束按净资产排名。` : '只剩一位玩家未破产时获胜，满 120 回合按净资产排名。'}
          {config.freeParkingPot && `停在${park}可领走奖池。`}</p>
      </details>
    </div>
  );
}

/** What sets this map apart, one tap away; the classic loop says it plays the original rules. */
function MapFeatureLine({ map }: { map: MonoMapDef }) {
  const rules = monoFeatureRules(map);
  if (!rules.length) return <p className="border-t border-[#E7DCC7] px-3 py-1.5 text-[11.5px] text-[#786B5D]">原版规则，没有地图特色机制</p>;
  return <details className="border-t border-[#E7DCC7] px-3 py-1.5 text-[11.5px] text-[#5C4A38]">
    <summary className="cursor-pointer font-semibold text-[#8A3B1E]">特色：{rules.map(r => r.title).join(' · ')}</summary>
    <ul className="mt-1 space-y-1 leading-relaxed">{rules.map(r => <li key={r.title}><b>{r.title}</b>　<MonoText text={r.text} /></li>)}</ul>
  </details>;
}

function CityIntro({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const paragraph = useRef<HTMLParagraphElement>(null);
  const id = useId();
  useLayoutEffect(() => {
    const el = paragraph.current!;
    const measure = () => setOverflows(el.scrollHeight > 60);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div className="relative px-3 py-2 text-[14px] leading-5 text-[#493E32]" style={{ fontFamily: cityFont }}>
    <p id={id} ref={paragraph} className={expanded ? '' : 'max-h-[60px] overflow-hidden'}>{text}</p>
    {overflows && <button type="button" aria-controls={id} aria-expanded={expanded} onClick={() => setExpanded(!expanded)}
      className={`text-[13.5px] font-semibold text-[#355b4e] ${expanded ? 'block ml-auto' : 'absolute right-3 bottom-2 pl-4 bg-linear-to-r from-transparent from-0% via-[#fbf6e9] via-25% to-[#fbf6e9]'}`}>
      {expanded ? '收起' : '… 展开'}
    </button>}
  </div>;
}

function SettingRow({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className="text-[11px] leading-snug text-[#786B5D]">{hint}</p>
      </div>
      <div className="min-w-0 max-w-full">{children}</div>
    </div>
  );
}

function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  disabled,
}: {
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (v: T) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1 rounded-xl bg-[#F3EDE2] p-1">
      {options.map((opt) => (
        <button
          key={opt.id}
          aria-pressed={opt.id === value}
          type="button"
          disabled={disabled}
          onClick={() => opt.id !== value && onChange(opt.id)}
          className={`rounded-lg px-3 py-1.5 font-semibold transition ${
            value === opt.id ? 'bg-white text-[#2C241D] shadow-xs' : 'text-[#8C7E6F]'
          }`}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

const KIND_FILL: Record<string, string> = {
  go: '#0F766E',
  station: '#475569',
  utility: '#0891B2',
  chance: '#F59E0B',
  fate: '#6366F1',
  tax: '#B91C1C',
  jail: '#334155',
  gotojail: '#334155',
  free: '#16A34A',
};

/** Miniature of the map's real layout, so the two options read differently at a glance. */
function MapThumb({ map }: { map: MonoMapDef }) {
  return (
    <svg
      viewBox={`-0.4 -0.4 ${map.cols + 0.8} ${map.rows + 0.8}`}
      className="ml-auto block h-[88%] w-full max-w-[200px] drop-shadow-sm"
      aria-hidden="true"
    >
      <rect x={0.9} y={0.9} width={map.cols - 1.8} height={map.rows - 1.8} rx={0.6} fill="#FBF4E2" fillOpacity=".7" />
      <MapRoads map={map} />
      {map.nodes.map((n) => {
        const fill = n.group ? map.groups[n.group]?.color ?? '#E7DCC8' : KIND_FILL[n.kind] ?? '#E7DCC8';
        return (
          <rect
            key={n.index}
            x={n.x + 0.25}
            y={n.y + 0.25}
            width={0.5}
            height={0.5}
            rx={0.18}
            fill={fill}
            opacity={n.group ? 1 : 0.75}
          />
        );
      })}
    </svg>
  );
}
