import { GALLERY_FEATURES } from '@partygame/shared';
import { RuleText, type RuleTerm } from '../RuleText';
import './gallery-traits.css';

type Trait = typeof GALLERY_FEATURES[number]['values'][number];

// A single set of 48-unit prints serves both the large cards and the 1.15em text chips.
function Pigment({ blue = false }: { blue?: boolean }) {
  const base = blue ? '#194c79' : '#a82c17';
  const body = blue ? '#256fa1' : '#dc4724';
  const light = blue ? '#82c6df' : '#ff9950';
  return <>
    <ellipse cx="24" cy="34" rx="20" ry="9" fill="#653009" opacity=".13" />
    <path d="M4 24q1.5 15 20 15t20-15Z" fill="#e2cbb1" stroke="#80513a" strokeWidth="1.3" />
    <ellipse cx="24" cy="23" rx="20" ry="12" fill="#fff9e7" stroke="#9a6b45" strokeWidth="1.4" />
    <ellipse cx="24" cy="23" rx="16" ry="9" fill="#e8cfa6" />
    <path d="M8 24q4-7 8-7l5-6 4 1 2-2 6 7 6 4 1 5q-6 6-16 6T8 25" fill={base} />
    <path d="M9 23l6-6.5 3-1 4-5 4 2 2-2 6 8.5 4 2-7 3-8-1-7 3Z" fill={body} />
    <path d="m15 20 5-5.5 2.5 1-3 3M28 14l3 6-3-1Z" fill={light} />
    <g fill={body}><circle cx="12" cy="14" r="1.6" /><circle cx="17" cy="9" r="1.3" />
      <circle cx="35" cy="13" r="1.6" /><circle cx="29" cy="27" r="1.5" /><circle cx="40" cy="17" r="1" /></g>
    <path d="M8 32q6 5 13 5" stroke="#fffbf2" strokeWidth="2" fill="none" strokeLinecap="round" />
  </>;
}
function Blossom() {
  return <>
    <g fill="none" stroke="#68482c" strokeLinecap="round">
      <path d="M8 43C16 39 23 32 25 24S22 14 32 6" strokeWidth="3.5" />
      <path d="M19 36q-6-4-7-14m12 6q13-2 14-13" strokeWidth="2" />
    </g>
    <path fill="#567251" d="M24 30q7 0 12 7-10 0-12-7M9 42q-6-7-4-13 7 4 4 13M22 22q-7-4-5-10 6 3 5 10Z" />
    <path fill="#b4321d" stroke="#922415" strokeWidth=".75"
      d="M22 10q-2-9 5-6 7-3 5 5 6 5-1 7-4 7-7 0-7 0-2-6M7 19q-1-6 5-5 6-1 5 5 4 6-2 6-4 6-6 0-7-1-2-6M34 18q-3-6 3-6 5-2 5 4 5 2 0 5-1 7-6 3-7 2-2-6" />
    <g fill="#ffcd69"><circle cx="26.8" cy="10.5" r="2" /><circle cx="11.9" cy="20.8" r="2" /><circle cx="38" cy="18.5" r="2.3" /></g>
  </>;
}
function Cloud() {
  return <g strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 29Q0 17 13 17C16 4 34 5 35 19Q48 14 44 27C42 35 23 29 13 36Z"
      fill="#a6d4dc" stroke="#22607b" strokeWidth="2.5" />
    <path d="M6 29H24C38 29 31 10 22 16Q15 22 23 23M17 38h17l7-3M5 35h5"
      fill="none" stroke="#22607b" strokeWidth="3" />
    <path d="M9 24q0-4 6-4M26 12q4 0 6 5M37 23h4" stroke="#fffce1" fill="none" strokeWidth="2.5" />
  </g>;
}
function Paper() {
  return <>
    <path fill="#795532" opacity=".14" d="M3 36 13 11l27-1 5 27-35 7Z" />
    <g strokeWidth="1.4" strokeLinejoin="round">
      <path fill="#ddc6a5" stroke="#886847" d="m9 8 31 3 2 29-32-1Z" />
      <path fill="#f3e6cd" stroke="#bd9661" d="M8 8 35 4l4 29-29 7Z" />
      <path fill="#fffdf2" stroke="#97714c" d="M5 12 31 5l6 20-6 8-21 6Z" />
      <path fill="#dfbd85" stroke="#8e683d" d="m30 33-2-7 9-1Z" />
    </g>
    <path fill="none" stroke="#ba965d" strokeLinecap="round" opacity=".68" d="m10 16 15-4m-12 7 16-4M12 24l9-2m2-1 4-.9m-11 7.6 7-1.9m-10 6 11-3" />
  </>;
}
function Silk() {
  return <g transform="rotate(9 24 24)" strokeLinejoin="round">
    <path d="M5 14h32v22H5Z" fill="#e4ac4f" stroke="#874b20" strokeWidth="2" />
    <path d="M6 17h30M6 33h30M15 19l6 6-6 6-6-6ZM27 19l6 6-6 6-6-6Z" fill="none" stroke="#fff1be" strokeWidth="1.7" />
    <rect x="34" y="3" width="4" height="42" rx="2" fill="#864023" />
    <rect x="29" y="7" width="14" height="34" rx="4" fill="#f6d080" stroke="#914e25" strokeWidth="2" />
    <path d="M33 10v28" stroke="#fff7c6" strokeWidth="2.5" />
    <path d="M29 13h14M29 35h14" stroke="#a44925" strokeWidth="2" />
  </g>;
}
function Seal({ star = false }: { star?: boolean }) {
  return <g transform="rotate(-8 24 24)">
    <rect x="6" y="5" width="36" height="38" rx="7" fill="#a33121" />
    <rect x="9" y="8" width="30" height="32" rx="4" fill="#c43d27" stroke="#ffdfb6" strokeWidth="1.5" />
    <path fill="#ffebc9" d={star ? 'm24 11 4 9 10 1-8 6 3 10-9-6-9 6 3-10-8-6 10-1Z'
      : 'M28 12a12.3 12.3 0 1 0 7 17A12.4 12.4 0 0 1 28 12ZM32 12l1.3 3.5 3 1.3-3 1.4L32 22l-1.3-3.8-3.5-1.4 3.5-1.3Z'} />
    <path d="M6 12h3m19 26v4m12-17h3M10 33h2" stroke="#fff4c4" strokeWidth="1.3" />
  </g>;
}
function Frame({ wood = false }: { wood?: boolean }) {
  const edge = wood ? '#582a18' : '#3f535c';
  return <>
    <path fill="#49321d" opacity=".14" d="M8 6h32v39H8Z" />
    <path d="M7 4h34v40H7Z" fill={wood ? '#884724' : '#82919a'} strokeWidth="1.4" stroke={edge} />
    <path fill={wood ? '#e9a962' : '#f5f4eb'} d="M8 5h32l-5 5H13v28l-5 5Z" />
    <path fill={wood ? '#a86030' : '#a5b1b5'} d="M9 6h28l-2 2H11v29l-2 3Z" />
    <path fill={wood ? '#cd8347' : '#cfd6d4'} stroke={edge} d="M12 9h24v30H12Z" />
    <path fill="#fff9eb" stroke="#927142" strokeWidth="1.1" d="M15 12h18v24H15Z" />
    <g fill="#b38c51"><circle cx="10" cy="7" r="1.25" /><circle cx="38" cy="7" r="1.25" />
      <circle cx="10" cy="41" r="1.25" /><circle cx="38" cy="41" r="1.25" /></g>
  </>;
}

const prints = {
  朱砂: [<Pigment />, '#fbe3d9', '#972f1e'], 青金: [<Pigment blue />, '#dfedf9', '#164e7d'],
  流云: [<Cloud />, '#deeff4', '#1a566a'], 花枝: [<Blossom />, '#fae5e8', '#913649'],
  绢本: [<Silk />, '#fbecc2', '#73440d'], 纸本: [<Paper />, '#f2ebdc', '#594329'],
  月印: [<Seal />, '#f8e4dd', '#8b321f'], 星印: [<Seal star />, '#f8e4dd', '#8b321f'],
  银框: [<Frame />, '#e5ebef', '#344e5c'], 木框: [<Frame wood />, '#f4e4d4', '#69391d'],
} as const satisfies Record<Trait, readonly [React.ReactNode, string, string]>;

export const galleryTerms: RuleTerm[] = GALLERY_FEATURES.flatMap(({ values }) =>
  values.map((word) => {
    const [art, bg, fg] = prints[word];
    return { match: word, bg, fg, icon: <svg aria-hidden="true" viewBox="0 0 48 48">{art}</svg> };
  }),
);

// The larger card keeps the printed ink. Its paper and checkmark show selection.
const cardTerms = galleryTerms.map((term) => ({ ...term, bg: 'transparent' }));
const iconTerms = galleryTerms.map((term) => ({ ...term, iconOnly: true }));
export function TraitFace({ field, word }: { field: number; word: string }) {
  return <>
    <small>{GALLERY_FEATURES[field].name}</small>
    <RuleText text={word} terms={cardTerms} />
  </>;
}

/** The print alone, for the wall. Its word is the accessible name. */
export function TraitIcon({ word }: { word: string }) {
  return <RuleText text={word} terms={iconTerms} />;
}

export function GalleryLegend() {
  return <dl className="tale-trait-legend">
    {GALLERY_FEATURES.map(({ name, values }) => (
      <div key={name}>
        <dt>{name}</dt>
        {values.map((word) => <dd key={word}><RuleText text={word} terms={galleryTerms} /></dd>)}
      </div>
    ))}
  </dl>;
}
