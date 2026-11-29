// Each coefficient is in coins per owner turn, except bridge (per other player's turn).
// Early screening used 0.8 for the normal granary. The adjusted confirmation supplies 0.65.
export function reviewWeights(n: number, calibrated: boolean, normalGranary = .8) {
  const shipped = { post: .45, granary: .5, bridge: .12, shrine: .7 };
  if (!calibrated)
    return { normal: shipped, hard: shipped, route: shipped };
  return {
    normal: { ...shipped, post: .4, granary: normalGranary },
    hard: { ...shipped, post: n === 4 ? .2 : .4, granary: .75 },
    route: { ...shipped, post: n === 4 ? .25 : .1, granary: 1.1 },
  };
}
