import type { BotLevel } from '../../types/common.js';
import { AV_FACTION_COUNTS } from './data.js';
import {
  avAssassinateTargets,
  avCurrentMission,
  avLadyTargets,
} from './rules.js';
import type {
  AvAction,
  AvFaction,
  AvMissionRecord,
  AvSayInput,
  AvView,
} from './types.js';

interface World {
  /** Bitmask over index in `view.order` where bit i === 1 means `order[i]` is Evil. */
  mask: number;
  weight: number;
}

function popcount(x: number): number {
  let c = 0;
  let v = x;
  while (v) {
    v &= v - 1;
    c += 1;
  }
  return c;
}

function enumerateMasks(n: number, k: number): number[] {
  const out: number[] = [];
  const dfs = (idx: number, left: number, mask: number) => {
    if (left === 0) {
      out.push(mask);
      return;
    }
    if (idx > n - left) return;
    dfs(idx + 1, left - 1, mask | (1 << idx));
    dfs(idx + 1, left, mask);
  };
  dfs(0, k, 0);
  return out;
}

interface BeliefResult {
  worlds: World[];
  /** seatIndex -> posterior probability of being Evil */
  pEvil: Map<number, number>;
  /** seatIndex -> bit position in `view.order` */
  posOf: Map<number, number>;
}

/**
 * Exact Bayesian inference over all C(N, E) <= 210 Evil-team assignments.
 * When `publicOnly` is true, ignores the viewer's private vision & private Lady checks
 * (used by Evil bots to estimate how suspicious each player looks to Good players).
 */
export function avComputeBeliefs(view: AvView, publicOnly = false): BeliefResult {
  const n = view.order.length;
  const evilCount = AV_FACTION_COUNTS[n][1];
  const posOf = new Map<number, number>();
  view.order.forEach((seat, idx) => posOf.set(seat, idx));

  const bit = (seat: number): number => 1 << (posOf.get(seat) ?? 0);
  const teamMask = (team: number[]): number => {
    let m = 0;
    for (const s of team) m |= bit(s);
    return m;
  };

  const mySeat = publicOnly ? null : view.viewer;
  const vision = publicOnly ? null : view.myVision;
  const hasMordred = view.rolesInPlay.includes('mordred');
  const hasMorgana = view.rolesInPlay.includes('morgana');
  const hasOberon = view.rolesInPlay.includes('oberon');

  // Precompute hard constraint masks
  let mustEvil = 0;
  let mustGood = 0;
  let merlinCandMask = 0;
  let merlinCandCount = 0;

  if (mySeat !== null && vision) {
    const myBit = bit(mySeat);
    if (vision.faction === 'good') {
      mustGood |= myBit;
      if (vision.role === 'merlin') {
        for (const [s, tag] of Object.entries(vision.known)) {
          if (tag === 'evil') mustEvil |= bit(Number(s));
        }
        if (!hasMordred) {
          // Merlin sees every single Evil player; everyone else is Good.
          for (const seat of view.order) {
            if (!(mustEvil & bit(seat))) mustGood |= bit(seat);
          }
        }
      } else if (vision.role === 'percival') {
        for (const [s, tag] of Object.entries(vision.known)) {
          if (tag === 'merlin_candidate') {
            merlinCandMask |= bit(Number(s));
            merlinCandCount += 1;
          }
        }
        if (!hasMorgana && merlinCandCount > 0) {
          mustGood |= merlinCandMask;
        }
      }
    } else {
      mustEvil |= myBit;
      if (vision.role !== 'oberon') {
        for (const [s, tag] of Object.entries(vision.known)) {
          if (tag === 'evil') mustEvil |= bit(Number(s));
        }
        if (!hasOberon) {
          for (const seat of view.order) {
            if (!(mustEvil & bit(seat))) mustGood |= bit(seat);
          }
        }
      }
    }
  }

  // Private Lady of the Lake checks visible to this viewer
  if (!publicOnly) {
    for (const c of view.ladyChecks) {
      if (c.faction === 'evil') mustEvil |= bit(c.target);
      else if (c.faction === 'good') mustGood |= bit(c.target);
    }
  }

  // Completed missions
  const doneMissions: Array<{ mask: number; failCount: number; failsRequired: number; index: number }> = [];
  for (const m of view.missions) {
    if (m.status === 'pending') continue;
    doneMissions.push({
      mask: teamMask(m.team),
      failCount: m.failCount,
      failsRequired: m.failsRequired,
      index: m.index,
    });
  }

  // Validated public Lady claims from speeches
  const ladyClaims: Array<{ byBit: number; targetBit: number; claimedEvil: boolean }> = [];
  for (const sp of view.speeches) {
    if (sp.kind !== 'claim_lady' || sp.target === null || sp.faction === null) continue;
    const real = view.ladyChecks.some((c) => c.by === sp.seat && c.target === sp.target);
    if (!real) continue;
    ladyClaims.push({
      byBit: bit(sp.seat),
      targetBit: bit(sp.target),
      claimedEvil: sp.faction === 'evil',
    });
  }

  // Precompute proposal masks
  const proposalInfo = view.proposals.map((pr) => ({
    pr,
    leaderBit: bit(pr.leader),
    tMask: teamMask(pr.team),
    failsRequired: view.missions[pr.mission].failsRequired,
    missionFailed: view.missions[pr.mission].status === 'fail',
  }));

  const allMasks = enumerateMasks(n, evilCount);
  const worlds: World[] = [];

  for (const mask of allMasks) {
    if ((mask & mustEvil) !== mustEvil) continue;
    if ((mask & mustGood) !== 0) continue;
    if (merlinCandCount === 2 && hasMorgana && popcount(mask & merlinCandMask) !== 1) continue;

    // Hard mission fail-count constraint: Good can never play Fail.
    let impossible = false;
    let logW = 0;

    let evilWinsSoFar = 0;
    for (const dm of doneMissions) {
      const k = popcount(mask & dm.mask);
      if (k < dm.failCount) {
        impossible = true;
        break;
      }
      if (dm.failCount === 0) {
        if (k === 0) {
          logW += 0;
        } else if (k >= dm.failsRequired) {
          // Evil had enough players on the team to fail it, yet passed.
          if (evilWinsSoFar >= 2) logW += Math.log(0.015);
          else if (dm.index === 0) logW += Math.log(0.32);
          else logW += Math.log(0.08);
        } else {
          // e.g. 1 Evil on a 2-fail Mission 4
          logW += Math.log(0.85);
        }
      } else {
        // Fails occurred
        evilWinsSoFar += dm.failCount >= dm.failsRequired ? 1 : 0;
        if (k === dm.failCount) logW += Math.log(1.0);
        else logW += Math.log(0.72);
      }
    }
    if (impossible) continue;

    // Lady claims
    for (const cl of ladyClaims) {
      const inspectorEvil = (mask & cl.byBit) !== 0;
      const targetEvil = (mask & cl.targetBit) !== 0;
      if (!inspectorEvil) {
        // Good inspector tells the truth
        logW += targetEvil === cl.claimedEvil ? Math.log(1.25) : Math.log(0.025);
      } else {
        // Evil inspector often lies about Good or vouches for Evil
        logW += targetEvil === cl.claimedEvil ? Math.log(0.75) : Math.log(1.15);
      }
    }

    // Proposal & voting likelihoods
    for (const info of proposalInfo) {
      const { pr, leaderBit, tMask, failsRequired } = info;
      const teamEvil = popcount(mask & tMask);
      const leaderEvil = (mask & leaderBit) !== 0;

      // Leader choice
      if (leaderEvil) {
        if (teamEvil >= failsRequired) logW += Math.log(1.32);
        else if (teamEvil >= 1) logW += Math.log(1.1);
        else logW += Math.log(pr.mission === 0 ? 0.72 : 0.42);
      } else {
        if (teamEvil === 0) logW += Math.log(1.08);
      }

      // Votes
      for (const seat of view.order) {
        const approved = pr.votes[seat];
        if (approved === undefined) continue;
        const voterBit = bit(seat);
        const voterEvil = (mask & voterBit) !== 0;
        if (pr.attempt === 5) {
          if (!voterEvil) {
            logW += approved ? Math.log(1.05) : Math.log(0.04);
          } else {
            if (teamEvil < failsRequired) logW += approved ? Math.log(0.6) : Math.log(1.4);
            else logW += approved ? Math.log(1.3) : Math.log(0.7);
          }
        } else if (voterEvil) {
          if (teamEvil >= failsRequired) {
            logW += approved ? Math.log(1.28) : Math.log(0.76);
          } else if (teamEvil === 0) {
            logW += approved
              ? Math.log(pr.mission === 0 ? 0.88 : 0.62)
              : Math.log(pr.mission === 0 ? 1.12 : 1.32);
          }
        } else {
          // Good voter
          const onTeam = (tMask & voterBit) !== 0;
          if (info.missionFailed && pr.approved && approved && !onTeam && teamEvil > 0) {
            logW += Math.log(0.84);
          }
          if (pr.mission >= 2 && !onTeam && approved && teamEvil >= failsRequired) {
            logW += Math.log(0.86);
          }
        }
      }
    }

    worlds.push({ mask, weight: logW });
  }

  // Fallback if inconsistent human claims ever zeroed everything
  if (worlds.length === 0) {
    for (const mask of allMasks) {
      if ((mask & mustEvil) === mustEvil && (mask & mustGood) === 0) {
        worlds.push({ mask, weight: 0 });
      }
    }
  }
  if (worlds.length === 0) {
    for (const mask of allMasks) worlds.push({ mask, weight: 0 });
  }

  let maxLog = -Infinity;
  for (const w of worlds) if (w.weight > maxLog) maxLog = w.weight;
  let sum = 0;
  for (const w of worlds) {
    w.weight = Math.exp(Math.max(-40, w.weight - maxLog));
    sum += w.weight;
  }
  for (const w of worlds) w.weight /= sum || 1;

  const pEvil = new Map<number, number>();
  for (const seat of view.order) {
    const b = bit(seat);
    let p = 0;
    for (const w of worlds) if ((w.mask & b) !== 0) p += w.weight;
    pEvil.set(seat, p);
  }

  return { worlds, pEvil, posOf };
}

function probTeamSafe(
  beliefs: BeliefResult,
  team: number[],
  failsRequired: number,
): { pClean: number; pSafe: number; expectedEvil: number } {
  let tMask = 0;
  for (const s of team) tMask |= 1 << (beliefs.posOf.get(s) ?? 0);
  let pClean = 0;
  let pSafe = 0;
  let expectedEvil = 0;
  for (const w of beliefs.worlds) {
    const k = popcount(w.mask & tMask);
    if (k === 0) pClean += w.weight;
    if (k < failsRequired) pSafe += w.weight;
    expectedEvil += k * w.weight;
  }
  return { pClean, pSafe, expectedEvil };
}

function combinations(arr: number[], k: number): number[][] {
  const out: number[][] = [];
  const cur: number[] = [];
  const dfs = (start: number) => {
    if (cur.length === k) {
      out.push([...cur]);
      return;
    }
    for (let i = start; i <= arr.length - (k - cur.length); i += 1) {
      cur.push(arr[i]);
      dfs(i + 1);
      cur.pop();
    }
  };
  dfs(0);
  return out;
}

/** Simple additive suspicion map for 'normal' bots (no world enumeration). */
function simpleSuspicion(view: AvView): Map<number, number> {
  const susp = new Map<number, number>();
  for (const s of view.order) susp.set(s, 0.4);

  const mySeat = view.viewer;
  const vision = view.myVision;
  if (mySeat !== null && vision) {
    susp.set(mySeat, vision.faction === 'evil' ? 1 : 0);
    for (const [k, tag] of Object.entries(vision.known)) {
      const seat = Number(k);
      if (tag === 'evil') susp.set(seat, 1);
      else if (tag === 'merlin_candidate') {
        susp.set(seat, view.rolesInPlay.includes('morgana') ? 0.5 : 0);
      }
    }
  }
  for (const c of view.ladyChecks) {
    if (c.faction === 'evil') susp.set(c.target, 1);
    else if (c.faction === 'good') susp.set(c.target, 0);
  }

  for (const m of view.missions) {
    if (m.status === 'pending') continue;
    for (const seat of m.team) {
      const cur = susp.get(seat) ?? 0.4;
      if (cur === 0 || cur === 1) continue;
      if (m.failCount > 0) {
        susp.set(seat, Math.min(0.95, cur + 0.30 + (0.45 * m.failCount) / m.team.length));
      } else {
        susp.set(seat, Math.max(0.06, cur - 0.16));
      }
    }
  }
  // Light vote-history signal for normal Good: approving a failed mission adds slight suspicion
  for (const pr of view.proposals) {
    if (!pr.approved) continue;
    const m = view.missions[pr.mission];
    if (m.status !== 'fail') continue;
    for (const seat of view.order) {
      const cur = susp.get(seat) ?? 0.4;
      if (cur === 0 || cur === 1) continue;
      if (pr.votes[seat] && !pr.team.includes(seat)) {
        susp.set(seat, Math.min(0.92, cur + 0.12));
      }
    }
  }
  return susp;
}

/** Find an unannounced Lady of the Lake check made by this bot so it can report to the table. */
function pendingLadyAnnouncement(view: AvView, level: BotLevel, rng: () => number): AvSayInput | undefined {
  const mySeat = view.viewer;
  const vision = view.myVision;
  if (mySeat === null || !vision) return undefined;
  for (const c of view.ladyChecks) {
    if (c.by !== mySeat || c.faction === null) continue;
    const alreadySpoken = view.speeches.some(
      (sp) => sp.seat === mySeat && sp.kind === 'claim_lady' && sp.target === c.target,
    );
    if (alreadySpoken) continue;
    let claimed: AvFaction = c.faction;
    if (vision.faction === 'evil') {
      // Evil lies strategically: vouch for Evil teammates, frame threatening Good players
      if (c.faction === 'evil') claimed = 'good';
      else claimed = level === 'easy' ? (rng() < 0.5 ? 'evil' : 'good') : rng() < 0.72 ? 'evil' : 'good';
    }
    return { kind: 'claim_lady', target: c.target, faction: claimed };
  }
  return undefined;
}

/** Merlin-likelihood score for each candidate target, used by Assassin. */
function scoreMerlinCandidates(view: AvView, targets: number[], level: BotLevel, rng: () => number): number {
  if (targets.length === 1) return targets[0];
  if (level === 'easy') return targets[Math.floor(rng() * targets.length)];

  const vision = view.myVision;
  const mySeat = view.viewer!;
  const knownEvil = new Set<number>([mySeat]);
  if (vision) {
    for (const [k, tag] of Object.entries(vision.known)) {
      if (tag === 'evil') knownEvil.add(Number(k));
    }
  }
  const hasMordred = view.rolesInPlay.includes('mordred');
  // Evil seats that Merlin sees (if Mordred is in play, Mordred isn't seen by Merlin,
  // but Assassin knows who teammates are; we can exclude knownEvil only if we knew who Mordred is—
  // Assassin doesn't know which teammate is Mordred, so all knownEvil is a great proxy.)
  const evilWeights = new Map<number, number>();
  for (const s of knownEvil) evilWeights.set(s, hasMordred ? 0.75 : 1.0);

  // Track which Evil seats were already publicly exposed by earlier failed missions
  const exposedByMission = new Map<number, Set<number>>();
  const runningExposed = new Set<number>();
  for (const m of view.missions) {
    exposedByMission.set(m.index, new Set(runningExposed));
    if (m.status === 'fail') {
      for (const s of m.team) if (knownEvil.has(s)) runningExposed.add(s);
    }
  }

  let bestSeat = targets[0];
  let bestScore = -Infinity;

  for (const cand of targets) {
    let score = level === 'normal' ? (rng() - 0.5) * 9.0 : (rng() - 0.5) * 0.45;

    for (const pr of view.proposals) {
      const exposed = exposedByMission.get(pr.mission) ?? new Set<number>();
      let hiddenEvilOnTeam = 0;
      let totalEvilOnTeam = 0;
      for (const s of pr.team) {
        const w = evilWeights.get(s) ?? 0;
        if (w > 0) {
          totalEvilOnTeam += w;
          if (!exposed.has(s)) hiddenEvilOnTeam += w;
        }
      }

      const vote = pr.votes[cand];
      const earlyMult = pr.mission === 0 ? 1.45 : pr.mission === 1 ? 1.25 : 0.9;

      if (vote !== undefined && pr.attempt < 5) {
        if (hiddenEvilOnTeam > 0) {
          // Rejecting a team with UNEXPOSED Evil is a huge Merlin tell
          if (!vote) score += 2.3 * earlyMult * (level === 'hard' ? 1 : 0.55);
          else if (pr.mission >= 2) score -= 1.6;
        } else if (totalEvilOnTeam === 0) {
          // Approving an all-Good team that excludes oneself is a huge Merlin tell
          const onTeam = pr.team.includes(cand);
          if (vote) score += (onTeam ? 0.6 : 2.1) * earlyMult;
          else score -= 1.3;
        } else if (totalEvilOnTeam > 0 && !vote) {
          score += 0.7;
        }
      }

      if (pr.leader === cand) {
        if (totalEvilOnTeam === 0) score += pr.mission >= 1 ? 2.4 : 1.1;
        else score -= 2.3 * (level === 'hard' ? 1 : 0.6);
      }
    }

    if (level === 'hard') {
      for (const sp of view.speeches) {
        if (sp.seat !== cand || sp.target === null) continue;
        if (sp.kind === 'suspect' && knownEvil.has(sp.target)) score += 1.9;
        if (sp.kind === 'trust' && knownEvil.has(sp.target)) score -= 1.6;
      }
      // If cand got checked by Lady and someone claimed cand is Good, slightly more likely to be trusted Good, not specifically Merlin
    }

    if (score > bestScore) {
      bestScore = score;
      bestSeat = cand;
    }
  }

  return bestSeat;
}

function choosePropose(view: AvView, level: BotLevel, rng: () => number): AvAction {
  const mySeat = view.viewer!;
  const vision = view.myVision!;
  const mission: AvMissionRecord = avCurrentMission(view);
  const size = mission.size;
  const allTeams = combinations(view.order, size);
  const ladySay = pendingLadyAnnouncement(view, level, rng);

  if (level === 'easy') {
    // Easy: include self, fill the rest almost randomly (Merlin avoids known Evil only half the time)
    const others = view.order.filter((s) => s !== mySeat);
    const pool =
      vision.role === 'merlin' && rng() < 0.5
        ? others.filter((s) => vision.known[s] !== 'evil')
        : others;
    const src = pool.length >= size - 1 ? [...pool] : [...others];
    const team = [mySeat];
    while (team.length < size && src.length > 0) {
      const idx = Math.floor(rng() * src.length);
      team.push(src.splice(idx, 1)[0]);
    }
    return { type: 'propose', team, ...(ladySay ? { say: ladySay } : {}) };
  }

  if (level === 'normal') {
    const susp = simpleSuspicion(view);
    const others = view.order.filter((s) => s !== mySeat);
    let team: number[];
    if (vision.faction === 'good') {
      others.sort((a, b) => (susp.get(a)! - susp.get(b)!) + (rng() - 0.5) * 0.25);
      team = [mySeat, ...others.slice(0, size - 1)];
    } else {
      // Evil normal: include self + lowest-suspicion non-evil players (or 1 teammate if failsRequired === 2)
      const mates = others.filter((s) => vision.known[s] === 'evil');
      const nonMates = others.filter((s) => vision.known[s] !== 'evil');
      nonMates.sort((a, b) => (susp.get(a)! - susp.get(b)!) + (rng() - 0.5) * 0.3);
      team = [mySeat];
      if (mission.failsRequired >= 2 && mates.length > 0 && team.length < size) {
        team.push(mates[Math.floor(rng() * mates.length)]);
      }
      for (const s of nonMates) if (team.length < size) team.push(s);
      for (const s of mates) if (team.length < size && !team.includes(s)) team.push(s);
    }
    return { type: 'propose', team, ...(ladySay ? { say: ladySay } : {}) };
  }

  // HARD: exact Bayesian world optimization
  const beliefs = avComputeBeliefs(view, false);

  if (vision.faction === 'good') {
    let bestTeam = allTeams[0];
    let bestVal = -Infinity;
    for (const team of allTeams) {
      const { pClean, pSafe, expectedEvil } = probTeamSafe(beliefs, team, mission.failsRequired);
      const hasMe = team.includes(mySeat) ? 1 : 0;
      let val = pSafe * 5.0 + pClean * 2.2 - expectedEvil * 1.4 + hasMe * 0.55;
      // Slight preference to include players who succeeded on clean missions
      val += (rng() - 0.5) * 0.06;
      if (val > bestVal) {
        bestVal = val;
        bestTeam = team;
      }
    }
    let say = ladySay;
    if (!say && view.missionIndex >= 1 && rng() < 0.45) {
      // Pick the most suspicious player outside the team or most trusted inside
      const outsiders = view.order.filter((s) => !bestTeam.includes(s));
      outsiders.sort((a, b) => (beliefs.pEvil.get(b) ?? 0) - (beliefs.pEvil.get(a) ?? 0));
      if (outsiders.length > 0 && (beliefs.pEvil.get(outsiders[0]) ?? 0) > 0.62) {
        // Merlin stays completely quiet about unexposed Evil until late game to avoid tipping off the Assassin
        if (vision.role !== 'merlin' || view.missionIndex >= 3) {
          say = { kind: 'suspect', target: outsiders[0] };
        }
      }
    }
    return { type: 'propose', team: bestTeam, ...(say ? { say } : {}) };
  }

  // HARD EVIL: pick a team with >= failsRequired Evil that looks cleanest to Good players!
  const pubBeliefs = avComputeBeliefs(view, true);
  let bestTeam = allTeams[0];
  let bestVal = -Infinity;

  for (const team of allTeams) {
    const { expectedEvil: trueEvil } = probTeamSafe(beliefs, team, mission.failsRequired);
    const { pSafe: pubSafe, pClean: pubClean } = probTeamSafe(pubBeliefs, team, mission.failsRequired);
    const hasMe = team.includes(mySeat) ? 1 : 0;

    // Want trueEvil close to failsRequired (enough to fail, without exposing redundant teammates)
    let evilFit = 0;
    if (trueEvil >= mission.failsRequired - 0.05) {
      evilFit = 3.2 - Math.abs(trueEvil - mission.failsRequired) * 1.2;
    } else if (mission.failsRequired === 2 && trueEvil >= 0.9) {
      evilFit = 0.8;
    } else {
      // Rarely propose an all-Good team early to gain massive trust (only if Good isn't at 2 wins)
      evilFit = view.goodWins < 2 && view.missionIndex === 0 ? 1.1 : -2.5;
    }

    const val = evilFit + pubSafe * 2.1 + pubClean * 1.1 + hasMe * 0.4 + (rng() - 0.5) * 0.08;
    if (val > bestVal) {
      bestVal = val;
      bestTeam = team;
    }
  }

  let say = ladySay;
  if (!say && view.missionIndex >= 1 && rng() < 0.35) {
    const trustedGood = bestTeam.find((s) => s !== mySeat && (beliefs.pEvil.get(s) ?? 0) < 0.2);
    if (trustedGood !== undefined) say = { kind: 'trust', target: trustedGood };
  }
  return { type: 'propose', team: bestTeam, ...(say ? { say } : {}) };
}

/** On its turn to speak a bot voices the leaning it would vote with, or simply passes. */
function chooseSpeech(view: AvView, level: BotLevel, rng: () => number): AvAction {
  const talk = level === 'easy' ? 0.4 : 0.65;
  if (rng() >= talk) return { type: 'endSpeech' };
  const leaning = chooseVote(view, level, rng);
  if (leaning.type !== 'vote') return { type: 'endSpeech' };
  if (leaning.say) return { type: 'endSpeech', say: leaning.say };
  return { type: 'endSpeech', say: { kind: leaning.approve ? 'good_team' : 'bad_team' } };
}

function chooseVote(view: AvView, level: BotLevel, rng: () => number): AvAction {
  const mySeat = view.viewer!;
  const vision = view.myVision!;
  const mission = avCurrentMission(view);
  const team = view.proposedTeam;
  const onTeam = team.includes(mySeat);
  const isFifth = view.rejectTrack >= 4;
  const ladySay = pendingLadyAnnouncement(view, level, rng);
  const wrap = (approve: boolean): AvAction =>
    ladySay ? { type: 'vote', approve, say: ladySay } : { type: 'vote', approve };

  if (level === 'easy') {
    if (vision.faction === 'good') {
      if (isFifth) return wrap(true);
      const p = onTeam ? 0.82 : 0.58;
      return wrap(rng() < p);
    } else {
      const knownEvilOn = team.filter((s) => s === mySeat || vision.known[s] === 'evil').length;
      const p = knownEvilOn >= 1 ? 0.72 : 0.42;
      return wrap(rng() < p);
    }
  }

  if (level === 'normal') {
    if (vision.faction === 'good') {
      if (isFifth) return wrap(true);
      const goodCount = AV_FACTION_COUNTS[view.order.length][0];
      if (!onTeam && team.length >= goodCount) return wrap(false);
      const susp = simpleSuspicion(view);
      let maxS = 0;
      let sumS = 0;
      for (const s of team) {
        const v = susp.get(s) ?? 0.4;
        if (v > maxS) maxS = v;
        sumS += v;
      }
      if (vision.role === 'merlin' && maxS >= 0.99) {
        // Merlin hides a bit on Mission 1 attempt 1
        if (view.missionIndex === 0 && view.rejectTrack === 0 && rng() < 0.35) return wrap(true);
        return wrap(false);
      }
      if (view.missionIndex === 0 && view.rejectTrack <= 1) {
        return wrap(onTeam || rng() < 0.35);
      }
      const avg = sumS / team.length;
      const cutoff = 0.36 + view.rejectTrack * 0.08 + (onTeam ? 0.06 : -0.06);
      return wrap(maxS < 0.62 && avg <= cutoff);
    } else {
      const knownEvilOn = team.filter((s) => s === mySeat || vision.known[s] === 'evil').length;
      if (isFifth) return wrap(knownEvilOn >= 1);
      if (knownEvilOn >= 1) return wrap(rng() < 0.8);
      if (view.goodWins === 2) return wrap(rng() < 0.15);
      if (view.missionIndex === 0) return wrap(rng() < 0.52);
      return wrap(rng() < 0.32);
    }
  }

  // HARD: Bayesian risk decision
  const beliefs = avComputeBeliefs(view, false);
  const { pSafe, expectedEvil } = probTeamSafe(beliefs, team, mission.failsRequired);

  if (vision.faction === 'good') {
    if (isFifth) return wrap(true);

    // Merlin camouflage: blend in with Servants on low-stakes early proposals to survive assassination
    if (vision.role === 'merlin') {
      const pub = avComputeBeliefs(view, true);
      const pubSafe = probTeamSafe(pub, team, mission.failsRequired).pSafe;
      // On Mission 1, don't stand out by rejecting every hidden-evil team on early attempts
      if (view.missionIndex === 0 && view.rejectTrack <= 1 && pSafe < 0.5) {
        const blendChance = onTeam ? 0.68 : 0.42;
        if (rng() < blendChance) return wrap(true);
      }
      // On Mission 1, if Merlin isn't on an all-Good team that looks unremarkable publicly, occasionally reject like a Servant
      if (view.missionIndex === 0 && !onTeam && view.rejectTrack === 0 && pSafe >= 0.99 && rng() < 0.48) {
        return wrap(false);
      }
      // On Mission 2 with 0 Evil wins and rejectTrack 0, if the team looks publicly clean, occasionally blend in
      if (view.missionIndex === 1 && view.evilWins === 0 && view.rejectTrack === 0 && pSafe < 0.5 && pubSafe > 0.45 && rng() < 0.25) {
        return wrap(true);
      }
    }

    const allTeams = combinations(view.order, mission.size);
    let bestPSafe = 0;
    for (const t of allTeams) {
      const r = probTeamSafe(beliefs, t, mission.failsRequired).pSafe;
      if (r > bestPSafe) bestPSafe = r;
    }

    if (view.missionIndex === 0) {
      if (pSafe >= 0.99) return wrap(true);
      if (onTeam && pSafe >= bestPSafe - 0.08) return wrap(true);
      if (view.rejectTrack >= 2 && pSafe >= bestPSafe - 0.15) return wrap(true);
      return wrap(onTeam ? rng() < 0.72 : rng() < 0.38);
    }

    const slack =
      view.rejectTrack === 0 ? 0.03 : view.rejectTrack === 1 ? 0.07 : view.rejectTrack === 2 ? 0.14 : 0.24;
    const minSafe =
      view.evilWins === 2
        ? Math.max(0.55, bestPSafe - slack)
        : Math.max(0.45 - view.rejectTrack * 0.06, bestPSafe - slack);

    return wrap(pSafe >= minSafe);
  }

  // HARD EVIL
  const canFail = expectedEvil >= mission.failsRequired - 0.15;
  if (isFifth) {
    return wrap(canFail);
  }
  if (canFail) {
    if (view.evilWins === 2 || view.goodWins === 2) return wrap(true);
    if (expectedEvil >= mission.failsRequired + 0.85 && view.rejectTrack === 0 && rng() < 0.25) {
      return wrap(false);
    }
    return wrap(rng() < 0.92);
  }
  if (view.goodWins === 2) return wrap(false);
  if (view.missionIndex === 0 && view.rejectTrack <= 1) {
    return wrap(rng() < 0.42);
  }
  return wrap(rng() < 0.12);
}

function chooseQuest(view: AvView, level: BotLevel, rng: () => number): AvAction {
  const mySeat = view.viewer!;
  const vision = view.myVision!;
  if (vision.faction === 'good') return { type: 'quest', success: true };

  const mission = avCurrentMission(view);
  if (level === 'easy') {
    return { type: 'quest', success: rng() < 0.12 };
  }

  const knownEvilOnTeam = view.proposedTeam
    .filter((s) => s === mySeat || vision.known[s] === 'evil')
    .sort((a, b) => a - b);

  if (level === 'normal') {
    // Normal Evil usually fails, occasionally passes Mission 1
    if (view.evilWins === 2 || view.goodWins === 2) return { type: 'quest', success: false };
    if (view.missionIndex === 0 && rng() < 0.22) return { type: 'quest', success: true };
    return { type: 'quest', success: false };
  }

  // HARD EVIL: coordinated fail discipline!
  const hasOberon = view.rolesInPlay.includes('oberon');

  // Match point: win immediately if we can
  if (view.evilWins === 2) {
    if (mission.failsRequired === 1) {
      return { type: 'quest', success: false };
    }
    if (knownEvilOnTeam.length >= 2 || hasOberon) {
      return { type: 'quest', success: false };
    }
  }

  // Stop Good from taking 3rd win!
  if (view.goodWins === 2) {
    if (mission.failsRequired === 1 || knownEvilOnTeam.length >= 2 || hasOberon) {
      return { type: 'quest', success: false };
    }
    // 1 Evil alone on a 2-fail mission without Oberon: failing alone just exposes self for nothing!
    return { type: 'quest', success: true };
  }

  // 2-fail Mission 4 with only 1 Evil and no Oberon: stay hidden!
  if (mission.failsRequired === 2 && knownEvilOnTeam.length < 2 && !hasOberon) {
    return { type: 'quest', success: true };
  }

  // 1-fail mission with 2+ visible Evil teammates: coordinate so ONLY ONE fails!
  if (mission.failsRequired === 1 && knownEvilOnTeam.length >= 2) {
    // Deterministic tiebreak: pick the teammate who is already more publicly suspicious (or lowest seat)
    const pub = avComputeBeliefs(view, true);
    let designated = knownEvilOnTeam[0];
    let highestSusp = -1;
    for (const s of knownEvilOnTeam) {
      const p = pub.pEvil.get(s) ?? 0;
      if (p > highestSusp + 0.05) {
        highestSusp = p;
        designated = s;
      }
    }
    return { type: 'quest', success: mySeat !== designated };
  }

  // Mission 1 stealth: Morgana sometimes plays clean on Mission 1 to trick Percival
  if (view.missionIndex === 0 && mission.size === 2 && vision.role === 'morgana' && rng() < 0.32) {
    return { type: 'quest', success: true };
  }

  return { type: 'quest', success: false };
}

function chooseLady(view: AvView, level: BotLevel, rng: () => number): AvAction {
  const targets = avLadyTargets(view);
  if (targets.length === 1) return { type: 'lady', target: targets[0] };
  if (level === 'easy') {
    return { type: 'lady', target: targets[Math.floor(rng() * targets.length)] };
  }

  const vision = view.myVision!;
  if (level === 'normal') {
    const susp = simpleSuspicion(view);
    if (vision.faction === 'good') {
      // Pick someone uncertain (closest to 0.5)
      let best = targets[0];
      let bestDist = Infinity;
      for (const t of targets) {
        const d = Math.abs((susp.get(t) ?? 0.5) - 0.5);
        if (d < bestDist) {
          bestDist = d;
          best = t;
        }
      }
      return { type: 'lady', target: best };
    }
    const goodTargets = targets.filter((t) => vision.known[t] !== 'evil');
    const pool = goodTargets.length ? goodTargets : targets;
    return { type: 'lady', target: pool[Math.floor(rng() * pool.length)] };
  }

  // HARD: maximize Shannon entropy for Good; Evil avoids giving Lady to a high-trust Good detective
  const beliefs = avComputeBeliefs(view, false);
  if (vision.faction === 'good') {
    let best = targets[0];
    let bestEntropy = -1;
    for (const t of targets) {
      const p = Math.min(0.999, Math.max(0.001, beliefs.pEvil.get(t) ?? 0.5));
      const ent = -(p * Math.log2(p) + (1 - p) * Math.log2(1 - p));
      if (ent > bestEntropy) {
        bestEntropy = ent;
        best = t;
      }
    }
    return { type: 'lady', target: best };
  }

  // Evil passes Lady to a fellow Evil teammate if possible (so Evil controls the next check too!),
  // else to a Good player with highest public suspicion
  const evilMates = targets.filter((t) => vision.known[t] === 'evil');
  if (evilMates.length > 0) return { type: 'lady', target: evilMates[0] };
  const pub = avComputeBeliefs(view, true);
  targets.sort((a, b) => (pub.pEvil.get(b) ?? 0) - (pub.pEvil.get(a) ?? 0));
  return { type: 'lady', target: targets[0] };
}

function chooseAssassinate(view: AvView, level: BotLevel, rng: () => number): AvAction {
  const mySeat = view.viewer!;
  const targets = avAssassinateTargets(view, mySeat, view.myVision);
  const target = scoreMerlinCandidates(view, targets, level, rng);
  return { type: 'assassinate', target };
}

/** Main entry for Avalon bots. Strictly reads ONLY the projected `AvView`. */
export function avBot(view: AvView, level: BotLevel = 'normal', rng: () => number = Math.random): AvAction | null {
  if (view.phase === 'finished' || view.viewer === null || !view.myVision) return null;
  const mySeat = view.viewer;

  switch (view.phase) {
    case 'propose':
      return view.leaderSeat === mySeat ? choosePropose(view, level, rng) : null;
    case 'discuss':
      return view.speakQueue[0] === mySeat ? chooseSpeech(view, level, rng) : null;
    case 'vote':
      return view.myVote === null ? chooseVote(view, level, rng) : null;
    case 'quest':
      return view.proposedTeam.includes(mySeat) && view.myQuest === null
        ? chooseQuest(view, level, rng)
        : null;
    case 'lady':
      return view.ladyHolder === mySeat ? chooseLady(view, level, rng) : null;
    case 'assassinate':
      return view.assassinSeat === mySeat ? chooseAssassinate(view, level, rng) : null;
    default:
      return null;
  }
}
