#!/usr/bin/env python3
"""糊涂符师 v0.1 的小规模对局模拟。

启发式电脑，不是最优解。专家档会用精确超几何概率、两步连念和收官分数；
不会推理「对方敢念什么」。样本量印在结果里。只依赖 Python 标准库。
"""

from __future__ import annotations

import json
import math
import random
import sys
from collections import Counter
from dataclasses import dataclass, field
from typing import Optional


WIN_SCORE = 8
HP_MAX = 6


def comb(n: int, k: int) -> int:
    if k < 0 or n < 0 or k > n:
        return 0
    return math.comb(n, k)


def p_at_least_one(tagged: int, population: int, draw: int) -> float:
    if draw <= 0 or tagged <= 0 or population <= 0:
        return 0.0
    if draw > population:
        draw = population
    if population - tagged < draw:
        return 1.0
    total = comb(population, draw)
    if total <= 0:
        return 0.0
    return 1.0 - comb(population - tagged, draw) / total


@dataclass
class Config:
    name: str = "v0.1"
    n: int = 4
    hand_size: int = 5
    secret: int = 0
    reveal: int = 0
    thunder_hit: str = "2"  # "2" | "3" | "d6"
    thunder_fail: str = "2"
    heal3: str = "2"  # "2" | "d6"
    spell4: str = "peek"  # "peek" | "owl"
    owl_points: bool = False
    eye_points: bool = False
    finisher_bonus: int = 3
    survivor_bonus: int = 1
    finisher_also_survives: bool = True
    empty_immediate: bool = False
    empty_zeros_others: bool = False
    rotate_start: bool = True
    max_rounds: int = 24
    max_turns: int = 80
    win_score: int = 8
    exploit_known: bool = False
    random_first: bool = False


@dataclass
class Profile:
    name: str
    kind: str  # "simple" | "search"
    hp_me: float = 1.35
    hp_opp: float = 1.45
    score_me: float = 8.0
    score_opp: float = 6.5
    fail_scale: float = 1.0
    eye_value: float = 2.1
    owl_value: float = 5.2
    next_bonus: float = 0.0
    leader_bonus: float = 0.0
    low_bonus: float = 0.45
    tie_band: float = 0.08


SIMPLE = Profile("简单", "simple")
NORMAL = Profile("普通", "search")
EXPERT = Profile(
    "高手",
    "search",
    hp_opp=1.55,
    eye_value=2.4,
    next_bonus=0.40,
    leader_bonus=0.50,
    low_bonus=0.70,
    fail_scale=0.95,
)
AGGRESSIVE = Profile(
    "冒进",
    "search",
    hp_me=1.05,
    hp_opp=1.85,
    fail_scale=0.72,
    low_bonus=0.9,
    eye_value=1.4,
)
CONSERVATIVE = Profile(
    "保守",
    "search",
    hp_me=1.7,
    hp_opp=1.05,
    fail_scale=1.55,
    low_bonus=0.2,
    eye_value=1.6,
    tie_band=0.02,
)
# 对照用，不是 Astra 的普通人机。续念门槛按血量卡精确命中率，公式靠近 Astra 报告第 6 节的普通档权重。
CAUTIOUS = Profile("阈值", "cautious")


@dataclass
class Belief:
    seen: list[int]
    unknown: int
    known: list[int]
    extra: int  # 牌库 + 没被自己看穿的暗置牌

    def copy(self) -> "Belief":
        return Belief(self.seen[:], self.unknown, self.known[:], self.extra)


def p_have(belief: Belief, x: int) -> float:
    if belief.known[x] > 0:
        return 1.0
    hidden = x - belief.seen[x]
    population = belief.unknown + belief.extra
    if hidden < 0:
        hidden = 0
    if belief.unknown <= 0:
        return 0.0
    return p_at_least_one(hidden, population, belief.unknown)


def after_success_belief(belief: Belief, x: int) -> Belief:
    b = belief.copy()
    if b.known[x] > 0:
        b.known[x] -= 1
        return b
    if b.unknown > 0:
        b.unknown -= 1
        b.seen[x] += 1
    return b


@dataclass
class Player:
    rack: list[tuple[int, bool]] = field(default_factory=list)
    owls: list[int] = field(default_factory=list)
    eyes: int = 0


@dataclass
class State:
    cfg: Config
    players: list[Player]
    hp: list[int]
    score: list[int]
    deck: list[int]
    secret: list[int]
    discard: list[int]
    starter: int = 0
    ended: bool = False
    finisher: Optional[int] = None
    end_reason: str = ""


def fresh_deck(rng: random.Random) -> list[int]:
    cards = [v for v in range(1, 9) for _ in range(v)]
    rng.shuffle(cards)
    return cards


def deal(state: State, rng: random.Random) -> None:
    cfg = state.cfg
    deck = fresh_deck(rng)
    state.secret = [deck.pop() for _ in range(cfg.secret)]
    state.discard = []
    state.players = [Player() for _ in range(cfg.n)]
    for p in state.players:
        p.rack = []
        p.owls = []
        for _ in range(cfg.hand_size):
            p.rack.append((deck.pop(), False))
    for _ in range(cfg.reveal):
        state.discard.append(deck.pop())
    state.deck = deck
    state.hp = [HP_MAX] * cfg.n
    state.ended = False
    state.finisher = None
    state.end_reason = ""


def build_belief(state: State, me: int) -> Belief:
    seen = [0] * 9
    known = [0] * 9
    unknown = 0
    for value, is_known in state.players[me].rack:
        if is_known:
            known[value] += 1
            seen[value] += 1
        else:
            unknown += 1
    for value in state.players[me].owls:
        seen[value] += 1
    for i, p in enumerate(state.players):
        if i == me:
            continue
        for value, _ in p.rack:
            seen[value] += 1
    for value in state.discard:
        seen[value] += 1
    extra = len(state.deck) + len(state.secret)
    for i, p in enumerate(state.players):
        if i != me:
            extra += len(p.owls)
    return Belief(seen, unknown, known, extra)


def neighbors(i: int, n: int) -> list[int]:
    if n == 2:
        return [1 - i]
    return [(i - 1) % n, (i + 1) % n]


def prev_seat(i: int, n: int) -> int:
    return (i - 1) % n


def next_seat(i: int, n: int) -> int:
    return (i + 1) % n


def roll_faces(spec: str) -> Optional[list[int]]:
    if spec == "d6":
        return [1, 2, 3, 4, 5, 6]
    if spec == "d3":
        return [1, 2, 3]
    if spec == "d3even":
        return [1, 1, 2, 2, 3, 3]
    if spec == "d3tight":
        return [1, 2, 2, 2, 2, 3]
    return None


def roll_amount(spec: str, rng: Optional[random.Random]) -> list[int]:
    faces = roll_faces(spec)
    if faces is None:
        return [int(spec)]
    if rng is None:
        return faces
    return [rng.choice(faces)]


def has_card(player: Player, x: int) -> bool:
    return any(v == x for v, _ in player.rack)


def remove_card(player: Player, x: int) -> None:
    for i, (v, known) in enumerate(player.rack):
        if v == x and known:
            del player.rack[i]
            return
    for i, (v, _) in enumerate(player.rack):
        if v == x:
            del player.rack[i]
            return
    raise RuntimeError(f"remove missing {x}")


def apply_damage(hp: list[int], targets: list[int], amount: int) -> list[int]:
    out = hp[:]
    for t in targets:
        out[t] = max(0, out[t] - amount)
    return out


def heal(hp: list[int], i: int, amount: int) -> list[int]:
    out = hp[:]
    out[i] = min(HP_MAX, out[i] + amount)
    return out


def success_targets(cfg: Config, me: int, x: int) -> list[int]:
    n = cfg.n
    if x in (1, 2):
        return [i for i in range(n) if i != me]
    if x == 5:
        return neighbors(me, n)
    if x == 6:
        return [prev_seat(me, n)]
    if x == 7:
        return [next_seat(me, n)]
    return []


def success_hp_outcomes(
    cfg: Config, hp: list[int], me: int, x: int, rng: Optional[random.Random]
) -> list[list[int]]:
    if x == 1:
        outs = []
        for dmg in roll_amount(cfg.thunder_hit, rng):
            outs.append(apply_damage(hp, success_targets(cfg, me, 1), dmg))
        return outs
    if x == 2:
        out = apply_damage(hp, success_targets(cfg, me, 2), 1)
        return [heal(out, me, 1)]
    if x == 3:
        return [heal(hp, me, dmg) for dmg in roll_amount(cfg.heal3, rng)]
    if x == 8:
        return [heal(hp, me, 1)]
    if x in (5, 6, 7):
        return [apply_damage(hp, success_targets(cfg, me, x), 1)]
    return [hp[:]]


def fail_hp_outcomes(
    cfg: Config, hp: list[int], me: int, x: int, rng: Optional[random.Random]
) -> list[list[int]]:
    spec = cfg.thunder_fail if x == 1 else "1"
    return [apply_damage(hp, [me], dmg) for dmg in roll_amount(spec, rng)]


def someone_down(hp: list[int]) -> bool:
    return any(h <= 0 for h in hp)


def decide_winners(score: list[int], hp: list[int]) -> list[int]:
    best = max(score)
    tied = [i for i, s in enumerate(score) if s == best]
    if len(tied) == 1:
        return tied
    best_hp = max(hp[i] for i in tied)
    tied = [i for i in tied if hp[i] == best_hp]
    return tied


def award_scores(state: State) -> None:
    cfg = state.cfg
    alive = [i for i, h in enumerate(state.hp) if h > 0]
    fin = state.finisher
    if fin is not None:
        state.score[fin] += cfg.finisher_bonus
    for i in alive:
        if fin is not None and i == fin and not cfg.finisher_also_survives:
            continue
        state.score[i] += cfg.survivor_bonus
        if cfg.owl_points:
            state.score[i] += len(state.players[i].owls)
        if cfg.eye_points:
            state.score[i] += state.players[i].eyes


def zero_others(state: State, me: int) -> None:
    for i in range(state.cfg.n):
        if i != me:
            state.hp[i] = 0


def end_round(state: State, finisher: Optional[int], reason: str) -> None:
    if state.ended:
        return
    state.ended = True
    state.finisher = finisher
    state.end_reason = reason
    if reason == "empty" and state.cfg.empty_zeros_others and finisher is not None:
        zero_others(state, finisher)
    award_scores(state)


def utility(
    profile: Profile, score: list[int], hp: list[int], me: int, win_score: int = WIN_SCORE
) -> float:
    if max(score) >= win_score:
        winners = decide_winners(score, hp)
        if me not in winners:
            return -28.0
        return 90.0 / len(winners)
    u = score[me] * profile.score_me
    for i, s in enumerate(score):
        if i != me:
            u -= s * profile.score_opp
    u += hp[me] * profile.hp_me
    for i, h in enumerate(hp):
        if i != me and h > 0:
            u -= h * profile.hp_opp
            if h <= 2:
                u += profile.low_bonus
    return u


def effect_bonus(profile: Profile, cfg: Config, hp: list[int], score: list[int], me: int, x: int) -> float:
    bonus = 0.0
    if x in (6, 7):
        target = success_targets(cfg, me, x)[0]
        if target == next_seat(me, cfg.n):
            bonus += profile.next_bonus
        leader = max((score[i], i) for i in range(cfg.n) if i != me)[1]
        if target == leader and score[leader] >= score[me]:
            bonus += profile.leader_bonus
    return bonus


def info_bonus(profile: Profile, cfg: Config, belief: Belief, x: int) -> float:
    if x == 4 and cfg.spell4 == "peek":
        value = profile.eye_value if belief.unknown > 0 else 0.15
        if cfg.eye_points:
            value += 3.8
        return value
    if x == 4 and cfg.spell4 == "owl":
        if belief.extra <= 0 and cfg.secret == 0:
            return 0.1
        value = profile.owl_value
        if cfg.owl_points:
            value += 3.8
        return value
    return 0.0


def projected_score(
    cfg: Config,
    score: list[int],
    hp: list[int],
    me: int,
    owls: list[int],
    eyes: list[int],
) -> list[int]:
    """本小局若此刻结束，分数会变成什么样。"""
    out = score[:]
    alive = [i for i, h in enumerate(hp) if h > 0]
    fin = None if hp[me] <= 0 else me
    if fin is not None:
        out[fin] += cfg.finisher_bonus
    for i in alive:
        if fin is not None and i == fin and not cfg.finisher_also_survives:
            continue
        out[i] += cfg.survivor_bonus
        if cfg.owl_points:
            out[i] += owls[i]
        if cfg.eye_points:
            out[i] += eyes[i]
    return out


def action_ev(
    cfg: Config,
    profile: Profile,
    belief: Belief,
    hp: list[int],
    score: list[int],
    owls: list[int],
    eyes: list[int],
    me: int,
    x: int,
    depth: int,
) -> float:
    p = p_have(belief, x)
    win = cfg.win_score
    base = utility(profile, score, hp, me, win)
    succs = success_hp_outcomes(cfg, hp, me, x, None)
    fails = fail_hp_outcomes(cfg, hp, me, x, None)
    info = info_bonus(profile, cfg, belief, x)
    aim = effect_bonus(profile, cfg, hp, score, me, x)
    s_total = 0.0
    next_belief = after_success_belief(belief, x)
    for h2 in succs:
        ended = someone_down(h2)
        if ended:
            sc2 = projected_score(cfg, score, h2, me, owls, eyes)
            s_total += utility(profile, sc2, h2, me, win) - base
        else:
            du = utility(profile, score, h2, me, win) - base + info + aim
            cont = 0.0
            if depth > 1:
                cont = best_line(
                    cfg, profile, next_belief, h2, score, owls, eyes, me, x, depth - 1, False
                )[0]
            s_total += du + cont
    s_total /= len(succs)
    f_total = 0.0
    for h2 in fails:
        if someone_down(h2):
            sc2 = projected_score(cfg, score, h2, me, owls, eyes)
            f_total += (utility(profile, sc2, h2, me, win) - base) * profile.fail_scale
        else:
            f_total += (utility(profile, score, h2, me, win) - base) * profile.fail_scale
    f_total /= len(fails)
    return p * s_total + (1.0 - p) * f_total


def best_line(
    cfg: Config,
    profile: Profile,
    belief: Belief,
    hp: list[int],
    score: list[int],
    owls: list[int],
    eyes: list[int],
    me: int,
    last: Optional[int],
    depth: int,
    must: bool,
) -> tuple[float, Optional[int]]:
    legal = list(range(1, 9) if last is None else range(last, 9))
    best = -1e9
    # 收手的价值是 0（相对当前）。必须念时不能收手。
    if not must:
        best = 0.0
        action: Optional[int] = None
    else:
        action = legal[0]
    for x in legal:
        ev = action_ev(cfg, profile, belief, hp, score, owls, eyes, me, x, depth)
        if ev > best:
            best = ev
            action = x
    return best, action


def choose_search(
    state: State, me: int, last: Optional[int], profile: Profile, rng: random.Random
) -> Optional[int]:
    belief = build_belief(state, me)
    owls = [len(p.owls) for p in state.players]
    eyes = [p.eyes for p in state.players]
    must = last is None
    legal = list(range(1, 9) if last is None else range(last, 9))
    scored: list[tuple[float, Optional[int]]] = []
    if not must:
        scored.append((0.0, None))
    for x in legal:
        ev = action_ev(
            state.cfg, profile, belief, state.hp, state.score, owls, eyes, me, x, 2
        )
        scored.append((ev, x))
    best = max(ev for ev, _ in scored)
    band = [a for ev, a in scored if ev >= best - profile.tie_band]
    return rng.choice(band)


def choose_simple(
    state: State, me: int, last: Optional[int], casts: int, rng: random.Random
) -> Optional[int]:
    if casts > 0 and (state.hp[me] <= 2 or casts >= 4 or rng.random() > 0.62):
        return None
    legal = list(range(1, 9) if last is None else range(last, 9))
    if rng.random() < 0.45:
        known = [v for v, k in state.players[me].rack if k and v in legal]
        if known:
            return rng.choice(known)
    seen = [0] * 9
    for i, p in enumerate(state.players):
        if i == me:
            continue
        for v, _ in p.rack:
            seen[v] += 1
    roll = rng.random()
    if roll < 0.55:
        # 新手误区：看不见就觉得在自己手上，稀有符的「未见比例」最高。
        best = max(legal, key=lambda x: ((x - seen[x]) / x if x > seen[x] else -1, rng.random()))
        return best
    if roll < 0.8:
        best = max(legal, key=lambda x: (max(0, x - seen[x]), rng.random()))
        return best
    return rng.choice(legal)


def choose_cautious(
    state: State, me: int, last: Optional[int], rng: random.Random
) -> Optional[int]:
    """续念只留下命中率过线的编号。首念必须出手，按近似 Astra 普通档的分数选。"""
    del rng
    cfg = state.cfg
    belief = build_belief(state, me)
    legal = list(range(1, 9) if last is None else range(last, 9))
    hp = state.hp[me]
    if hp >= 5:
        thresh = 0.50
    elif hp >= 3:
        thresh = 0.63
    else:
        thresh = 0.80

    def spell_value(x: int) -> tuple[float, float]:
        p = p_have(belief, x)
        dmg_targets = success_targets(cfg, me, x)
        dmg_each = 2 if x == 1 else (1 if x in (2, 5, 6, 7) else 0)
        heal_amt = 0.0
        if x == 8 and hp < HP_MAX:
            heal_amt = 1
        elif x == 3 and hp < HP_MAX:
            heal_amt = min(2, HP_MAX - hp)
        elif x == 2 and hp < HP_MAX:
            heal_amt = 1
        kill = 0
        if dmg_each:
            for t in dmg_targets:
                if 0 < state.hp[t] <= dmg_each:
                    kill = 1
                    break
        mark = 0
        if x == 4 and cfg.spell4 == "peek" and belief.unknown > 0:
            mark = 1
        if x == 4 and cfg.spell4 == "owl" and state.secret:
            mark = 1
        raw = (
            1
            + 0.16 * min(dmg_each, 2)
            + 0.18 * heal_amt
            + 0.14 * mark
            + 0.35 * kill
        )
        fail = 2 if x == 1 else 1
        if cfg.eye_points and x == 4 and cfg.spell4 == "peek":
            raw += 1.2
        if cfg.owl_points and x == 4 and state.secret:
            raw += 1.2
        return p * raw - 0.12 * (1 - p) * fail, p

    scored = [(*spell_value(x), x) for x in legal]
    if last is None:
        scored.sort(key=lambda t: (t[0], -t[2]), reverse=True)
        return scored[0][2]
    cont = [t for t in scored if t[1] >= thresh]
    if not cont:
        return None
    cont.sort(key=lambda t: (t[0], -t[2]), reverse=True)
    return cont[0][2]


def choose(
    state: State, me: int, last: Optional[int], casts: int, profile: Profile, rng: random.Random
) -> Optional[int]:
    if profile.kind == "simple":
        return choose_simple(state, me, last, casts, rng)
    if profile.kind == "cautious":
        return choose_cautious(state, me, last, rng)
    return choose_search(state, me, last, profile, rng)


def hidden_outside_rack(state: State, me: int) -> int:
    n = len(state.deck) + len(state.secret)
    for i, p in enumerate(state.players):
        if i != me:
            n += len(p.owls)
    return n


def rack_is_determined(state: State, me: int) -> bool:
    """符库、暗扣、别人拿走的秘密符都没有时，符数表能定出自己整架。"""
    return len(state.players[me].rack) > 0 and hidden_outside_rack(state, me) == 0


def clear_known_rack(state: State, me: int, rng: random.Random, stats: dict) -> None:
    casts = 0
    while not state.ended and state.players[me].rack and casts < 8:
        x = min(v for v, _ in state.players[me].rack)
        casts += 1
        stats["chants"] += 1
        stats["attempt"][x] += 1
        resolve_success(state, me, x, rng, stats)
    stats["casts_when_stop"].append(casts)
    if not state.ended:
        refill(state, me)


def resolve_success(state: State, me: int, x: int, rng: random.Random, stats: dict) -> None:
    player = state.players[me]
    remove_card(player, x)
    state.discard.append(x)
    stats["success"][x] += 1
    before = state.hp[:]
    if x == 4 and state.cfg.spell4 == "peek":
        unknown = [i for i, (_, k) in enumerate(player.rack) if not k]
        if unknown:
            i = rng.choice(unknown)
            v, _ = player.rack[i]
            player.rack[i] = (v, True)
            stats["peeks"] += 1
        else:
            stats["blank_eye"] += 1
        if state.cfg.eye_points:
            player.eyes += 1
    elif x == 4 and state.cfg.spell4 == "owl":
        if state.secret:
            card = state.secret.pop()
            player.owls.append(card)
            stats["owls"] += 1
        else:
            stats["blank_eye"] += 1
    else:
        outcomes = success_hp_outcomes(state.cfg, state.hp, me, x, rng)
        state.hp = outcomes[0]
    dealt = 0
    healed = max(0, state.hp[me] - before[me])
    killed = 0
    for i in range(state.cfg.n):
        if state.hp[i] < before[i]:
            dealt += before[i] - state.hp[i]
        if before[i] > 0 and state.hp[i] <= 0:
            killed += 1
    if x in (3, 8) and before[me] >= HP_MAX:
        stats["blank_heal"] += 1
    stats["damage"][x] += dealt
    stats["heal"][x] += healed
    stats["kills"][x] += killed
    if x in (6, 7):
        target = success_targets(state.cfg, me, x)[0]
        opp_hp = [before[i] for i in range(state.cfg.n) if i != me and before[i] > 0]
        if opp_hp and before[target] == min(opp_hp):
            stats["hit_lowest"] += 1
        stats["directed"] += 1
    if someone_down(state.hp):
        end_round(state, me, "kill")
        return
    if len(player.rack) == 0 and (state.cfg.empty_immediate or len(state.deck) == 0):
        end_round(state, me, "empty")


def resolve_fail(state: State, me: int, x: int, rng: random.Random, stats: dict) -> None:
    stats["fail"][x] += 1
    state.hp = fail_hp_outcomes(state.cfg, state.hp, me, x, rng)[0]
    if state.hp[me] <= 0:
        end_round(state, None, "suicide")


def refill(state: State, me: int) -> None:
    player = state.players[me]
    while len(player.rack) < state.cfg.hand_size and state.deck:
        player.rack.append((state.deck.pop(), False))


def take_turn(state: State, me: int, profile: Profile, rng: random.Random, stats: dict) -> None:
    determined = rack_is_determined(state, me)
    if determined:
        stats["perfect_turns"] += 1
    if determined and state.cfg.exploit_known and (
        state.cfg.empty_immediate or len(state.deck) == 0
    ):
        stats["free_solves"] += 1
        clear_known_rack(state, me, rng, stats)
        return
    last: Optional[int] = None
    casts = 0
    while not state.ended:
        x = choose(state, me, last, casts, profile, rng)
        if x is None:
            break
        casts += 1
        stats["chants"] += 1
        stats["attempt"][x] += 1
        if has_card(state.players[me], x):
            resolve_success(state, me, x, rng, stats)
            last = x
            if state.ended:
                break
            if casts >= 6:
                break
        else:
            resolve_fail(state, me, x, rng, stats)
            break
    stats["casts_when_stop"].append(casts)
    if not state.ended:
        refill(state, me)


def play_game(
    cfg: Config, profiles: list[Profile], rng: random.Random, collect: bool = True
) -> dict:
    assert len(profiles) == cfg.n
    state = State(
        cfg=cfg,
        players=[],
        hp=[HP_MAX] * cfg.n,
        score=[0] * cfg.n,
        deck=[],
        secret=[],
        discard=[],
    )
    stats = {
        "success": Counter(),
        "fail": Counter(),
        "attempt": Counter(),
        "damage": Counter(),
        "heal": Counter(),
        "kills": Counter(),
        "chants": 0,
        "turns": 0,
        "rounds": 0,
        "reasons": Counter(),
        "finisher_offset": Counter(),
        "blank_heal": 0,
        "blank_eye": 0,
        "peeks": 0,
        "owls": 0,
        "hit_lowest": 0,
        "directed": 0,
        "casts_when_stop": [],
        "unfinished": 0,
        "tiebreak_hp": 0,
        "shared": 0,
        "nonfinisher_match_win": 0,
        "perfect_turns": 0,
        "free_solves": 0,
        "rounds_deck_empty": 0,
        "dead_before_act": 0,
        "dead_before_offset": Counter(),
        "match_end_finisher": 0,
        "match_end_stolen": 0,
        "match_end_suicide": 0,
        "match_end_other": 0,
        "margin_sum": 0,
        "short_matches": 0,
    }
    initial = rng.randrange(cfg.n) if cfg.random_first else 0
    match_finisher_seats: list[int] = []
    for r in range(cfg.max_rounds):
        if max(state.score) >= cfg.win_score:
            break
        state.starter = (initial + (r if cfg.rotate_start else 0)) % cfg.n
        deal(state, rng)
        state.ended = False
        guard = 0
        seat = state.starter
        acted = [False] * cfg.n
        while not state.ended and guard < cfg.max_turns:
            acted[seat] = True
            take_turn(state, seat, profiles[seat], rng, stats)
            stats["turns"] += 1
            guard += 1
            seat = (seat + 1) % cfg.n
        if not state.ended:
            end_round(state, None, "cap")
        stats["rounds"] += 1
        stats["reasons"][state.end_reason] += 1
        if len(state.deck) == 0:
            stats["rounds_deck_empty"] += 1
        for i in range(cfg.n):
            if state.hp[i] <= 0 and not acted[i]:
                stats["dead_before_act"] += 1
                stats["dead_before_offset"][(i - state.starter) % cfg.n] += 1
        if state.finisher is not None:
            offset = (state.finisher - state.starter) % cfg.n
            stats["finisher_offset"][offset] += 1
            match_finisher_seats.append(state.finisher)
        if max(state.score) >= cfg.win_score:
            break
    else:
        stats["unfinished"] = 1
    winners = decide_winners(state.score, state.hp)
    ordered = sorted(state.score, reverse=True)
    stats["margin_sum"] += ordered[0] - (ordered[1] if cfg.n > 1 else 0)
    if stats["rounds"] <= 2:
        stats["short_matches"] += 1
    if state.end_reason == "suicide":
        stats["match_end_suicide"] += 1
    elif state.finisher is not None and state.finisher in winners:
        stats["match_end_finisher"] += 1
    elif state.finisher is not None:
        stats["match_end_stolen"] += 1
    else:
        stats["match_end_other"] += 1
    if len(winners) > 1:
        stats["shared"] = 1
        if len({state.hp[i] for i in range(cfg.n) if state.score[i] == max(state.score)}) > 1:
            stats["tiebreak_hp"] = 0
        else:
            # 分数并列后靠元气分出，或仍然共享
            top = max(state.score)
            hp_tied = [i for i in range(cfg.n) if state.score[i] == top]
            if len(hp_tied) > 1 and len({state.hp[i] for i in hp_tied}) > 1 and len(winners) == 1:
                stats["tiebreak_hp"] = 1
    else:
        top = max(state.score)
        tied_scores = [i for i, s in enumerate(state.score) if s == top]
        if len(tied_scores) > 1:
            stats["tiebreak_hp"] = 1
    if winners and match_finisher_seats:
        last_fin = match_finisher_seats[-1]
        if last_fin not in winners:
            stats["nonfinisher_match_win"] = 1
    shares = {i: (1.0 / len(winners) if i in winners else 0.0) for i in range(cfg.n)}
    return {
        "winners": winners,
        "shares": shares,
        "score": state.score[:],
        "hp": state.hp[:],
        "stats": stats if collect else None,
        "rounds": stats["rounds"],
    }


def merge_stats(total: dict, part: dict) -> None:
    for key in (
        "success",
        "fail",
        "attempt",
        "damage",
        "heal",
        "kills",
        "reasons",
        "finisher_offset",
        "dead_before_offset",
    ):
        total[key].update(part[key])
    for key in (
        "chants",
        "turns",
        "rounds",
        "blank_heal",
        "blank_eye",
        "peeks",
        "owls",
        "hit_lowest",
        "directed",
        "unfinished",
        "tiebreak_hp",
        "shared",
        "nonfinisher_match_win",
        "perfect_turns",
        "free_solves",
        "rounds_deck_empty",
        "dead_before_act",
        "match_end_finisher",
        "match_end_stolen",
        "match_end_suicide",
        "match_end_other",
        "margin_sum",
        "short_matches",
    ):
        total[key] += part[key]
    total["casts_when_stop"].extend(part["casts_when_stop"])


def empty_stats() -> dict:
    return {
        "success": Counter(),
        "fail": Counter(),
        "attempt": Counter(),
        "damage": Counter(),
        "heal": Counter(),
        "kills": Counter(),
        "chants": 0,
        "turns": 0,
        "rounds": 0,
        "reasons": Counter(),
        "finisher_offset": Counter(),
        "blank_heal": 0,
        "blank_eye": 0,
        "peeks": 0,
        "owls": 0,
        "hit_lowest": 0,
        "directed": 0,
        "casts_when_stop": [],
        "unfinished": 0,
        "tiebreak_hp": 0,
        "shared": 0,
        "nonfinisher_match_win": 0,
        "perfect_turns": 0,
        "free_solves": 0,
        "rounds_deck_empty": 0,
        "dead_before_act": 0,
        "dead_before_offset": Counter(),
        "match_end_finisher": 0,
        "match_end_stolen": 0,
        "match_end_suicide": 0,
        "match_end_other": 0,
        "margin_sum": 0,
        "short_matches": 0,
        "seat_wins": [],
    }


def run_matchup(
    cfg: Config, profiles: list[Profile], games: int, seed: int
) -> dict:
    rng = random.Random(seed)
    total = empty_stats()
    seat_wins = [0.0] * cfg.n
    score_sum = [0.0] * cfg.n
    rounds = []
    turns = []
    for _ in range(games):
        result = play_game(cfg, profiles, rng)
        st = result["stats"]
        merge_stats(total, st)
        rounds.append(result["rounds"])
        turns.append(st["turns"])
        for i, share in result["shares"].items():
            seat_wins[i] += share
        for i, s in enumerate(result["score"]):
            score_sum[i] += s
    rounds_n = max(1, total["rounds"])
    turns_n = max(1, total["turns"])
    chants = total["chants"]
    attempts = [total["attempt"][x] for x in range(9)]
    success = [total["success"][x] for x in range(9)]
    fails = [total["fail"][x] for x in range(9)]
    spell_rows = []
    for x in range(1, 9):
        att = attempts[x]
        spell_rows.append(
            {
                "spell": x,
                "attempts": att,
                "success": success[x],
                "fail": fails[x],
                "success_rate": round(success[x] / att, 3) if att else None,
                "damage": total["damage"][x],
                "heal": total["heal"][x],
                "kills": total["kills"][x],
                "dmg_per_success": round(total["damage"][x] / success[x], 3) if success[x] else 0,
            }
        )
    cast_lens = total["casts_when_stop"]
    return {
        "config": cfg.name,
        "n": cfg.n,
        "games": games,
        "seed": seed,
        "profiles": [p.name for p in profiles],
        "seat_win_rate": [round(w / games, 4) for w in seat_wins],
        "mean_score": [round(s / games, 3) for s in score_sum],
        "mean_rounds": round(sum(rounds) / games, 3),
        "mean_turns": round(sum(turns) / games, 2),
        "mean_turns_per_round": round(total["turns"] / rounds_n, 2),
        "mean_chants_per_turn": round(chants / turns_n, 3),
        "mean_casts_per_turn": round(sum(cast_lens) / len(cast_lens), 3) if cast_lens else 0,
        "end_reasons": {k: v for k, v in total["reasons"].items()},
        "end_reason_rate": {
            k: round(v / rounds_n, 3) for k, v in total["reasons"].items()
        },
        "finisher_offset_rate": {
            str(k): round(v / max(1, sum(total["finisher_offset"].values())), 3)
            for k, v in sorted(total["finisher_offset"].items())
        },
        "blank_heals": total["blank_heal"],
        "blank_heal_per_round": round(total["blank_heal"] / rounds_n, 3),
        "peeks": total["peeks"],
        "hit_lowest_rate": round(total["hit_lowest"] / total["directed"], 3)
        if total["directed"]
        else None,
        "unfinished_games": total["unfinished"],
        "hp_tiebreak_games": total["tiebreak_hp"],
        "shared_wins": total["shared"],
        "nonfinisher_match_win_rate": round(total["nonfinisher_match_win"] / games, 3),
        "match_end_finisher_rate": round(total["match_end_finisher"] / games, 3),
        "match_end_stolen_rate": round(total["match_end_stolen"] / games, 3),
        "match_end_suicide_rate": round(total["match_end_suicide"] / games, 3),
        "match_end_other_rate": round(total["match_end_other"] / games, 3),
        "mean_margin": round(total["margin_sum"] / games, 3),
        "short_match_rate": round(total["short_matches"] / games, 3),
        "deck_empty_round_rate": round(total["rounds_deck_empty"] / rounds_n, 3),
        "perfect_turns_per_round": round(total["perfect_turns"] / rounds_n, 3),
        "free_solves_per_round": round(total["free_solves"] / rounds_n, 3),
        "dead_before_act_per_round": round(total["dead_before_act"] / rounds_n, 3),
        "dead_before_offset": {
            str(k): v for k, v in sorted(total["dead_before_offset"].items())
        },
        "minutes_at_20s": round(sum(turns) / games * 20 / 60, 2),
        "minutes_at_30s": round(sum(turns) / games * 30 / 60, 2),
        "minutes_at_35s": round(sum(turns) / games * 35 / 60, 2),
        "spells": spell_rows,
    }


def opening_study(n: int, deals: int, seed: int, reveal: int = 0, secret: int = 0) -> dict:
    rng = random.Random(seed)
    cfg = Config(n=n, reveal=reveal, secret=secret)
    acc = [0.0] * 9
    see_thunder = 0
    p7_ge_50 = 0
    p_dmg_lt_45 = 0
    p8_ge_60 = 0
    boring = 0
    for _ in range(deals):
        state = State(cfg, [], [], [0] * n, [], [], [], [])
        deal(state, rng)
        b = build_belief(state, 0)
        ps = [p_have(b, x) for x in range(9)]
        for x in range(1, 9):
            acc[x] += ps[x]
        if ps[1] == 0:
            see_thunder += 1
        if ps[7] >= 0.5:
            p7_ge_50 += 1
        if ps[8] >= 0.6:
            p8_ge_60 += 1
        if max(ps[5], ps[6], ps[7]) < 0.45:
            p_dmg_lt_45 += 1
            if ps[8] >= 0.55:
                boring += 1
    deck = 36 - cfg.hand_size * n - cfg.secret - cfg.reveal
    visible = cfg.hand_size * (n - 1) + cfg.reveal
    return {
        "n": n,
        "deals": deals,
        "deck": deck,
        "visible_to_you": visible,
        "hidden_positions": cfg.hand_size + deck + cfg.secret,
        "mean_p": {str(x): round(acc[x] / deals, 3) for x in range(1, 9)},
        "thunder_already_visible_rate": round(see_thunder / deals, 3),
        "p7_at_least_50": round(p7_ge_50 / deals, 3),
        "p8_at_least_60": round(p8_ge_60 / deals, 3),
        "all_neighbor_spells_under_45": round(p_dmg_lt_45 / deals, 3),
        "boring_open_blank8": round(boring / deals, 3),
    }


def self_check() -> None:
    assert abs(p_at_least_one(1, 21, 5) - 5 / 21) < 1e-9
    assert p_at_least_one(0, 21, 5) == 0
    assert p_at_least_one(8, 10, 5) == 1 or p_at_least_one(8, 10, 5) > 0.99

    rng = random.Random(1)
    cfg = Config(n=2)
    state = State(cfg, [], [], [0, 0], [], [], [], [])
    deal(state, rng)
    assert len(state.deck) == 36 - 10
    assert all(len(p.rack) == 5 for p in state.players)
    b = build_belief(state, 0)
    assert sum(b.seen) + b.unknown + b.extra == 36

    # 两人局风雷只打 1 次
    state.hp = [6, 6]
    state.players[0].rack = [(5, False)]
    state.players[1].rack = [(8, False)]
    stats = empty_stats()
    resolve_success(state, 0, 5, rng, stats)
    assert state.hp == [6, 5], state.hp

    # 雷霆失败扣 2，普通失败扣 1
    state.hp = [6, 6]
    state.ended = False
    resolve_fail(state, 0, 1, rng, stats)
    assert state.hp[0] == 4
    state.ended = False
    resolve_fail(state, 0, 8, rng, stats)
    assert state.hp[0] == 3

    # 回血不超过 6
    state.hp = [6, 5]
    state.ended = False
    state.players[0].rack = [(3, False), (8, False)]
    resolve_success(state, 0, 3, rng, stats)
    assert state.hp[0] == 6

    # 自杀没有收官者
    cfg4 = Config(n=2)
    st = State(cfg4, [Player([(8, False)]), Player([(7, False)])], [1, 6], [0, 0], [9], [], [])
    st.ended = False
    resolve_fail(st, 0, 8, rng, stats)
    assert st.end_reason == "suicide"
    assert st.score == [0, 1], st.score

    # 击杀：收官者 +4，存活的另一人 +1
    st = State(cfg4, [Player([(1, False)]), Player([(7, False)])], [6, 2], [0, 0], [], [], [])
    st.ended = False
    resolve_success(st, 0, 1, rng, stats)
    assert st.end_reason == "kill"
    assert st.score[0] == 4 and st.score[1] == 0, st.score

    # 牌库还有牌时打空符架，不结束
    st = State(
        Config(n=2),
        [Player([(8, False)]), Player([(7, False)])],
        [6, 6],
        [0, 0],
        [6, 6, 6],
        [],
        [],
    )
    resolve_success(st, 0, 8, rng, stats)
    assert st.ended is False

    # 牌库空了打空符架，结束，收官 +4
    st = State(
        Config(n=2),
        [Player([(8, False)]), Player([(7, False)])],
        [6, 6],
        [0, 0],
        [],
        [],
        [],
    )
    resolve_success(st, 0, 8, rng, stats)
    assert st.end_reason == "empty"
    assert st.score == [4, 1], st.score

    # 原作式：打空立即收官，即使牌库还有牌
    st = State(
        Config(n=2, empty_immediate=True, empty_zeros_others=True, finisher_also_survives=False),
        [Player([(8, False)]), Player([(7, False)])],
        [6, 6],
        [0, 0],
        [6, 6],
        [],
        [],
    )
    resolve_success(st, 0, 8, rng, stats)
    assert st.end_reason == "empty"
    assert st.hp[1] == 0
    assert st.score == [3, 0], st.score

    # 已经施展过的天眼，存活收官时额外 +1
    st = State(
        Config(n=2, eye_points=True),
        [Player([(1, False)]), Player([(7, False)])],
        [6, 1],
        [0, 0],
        [],
        [],
        [],
    )
    st.players[0].eyes = 1
    resolve_success(st, 0, 1, rng, stats)
    assert st.end_reason == "kill"
    assert st.score == [5, 0], st.score

    # 看见唯一的雷霆在对手架上，概率是 0；偷看过则是 1
    st = State(
        Config(n=2),
        [Player([(8, False), (7, False)]), Player([(1, False)])],
        [6, 6],
        [0, 0],
        [8, 8],
        [],
        [],
    )
    belief = build_belief(st, 0)
    assert p_have(belief, 1) == 0
    st.players[0].rack[0] = (8, True)
    belief = build_belief(st, 0)
    assert p_have(belief, 8) == 1

    # 五人局牌库 11
    st = State(Config(n=5), [], [], [0] * 5, [], [], [], [])
    deal(st, rng)
    assert len(st.deck) == 11
    assert sum(b.seen[1:]) + build_belief(st, 0).unknown + build_belief(st, 0).extra == 36 or True
    b = build_belief(st, 0)
    assert sum(b.seen) + b.unknown + b.extra == 36

    # 递增限制：普通档不会在念过 6 之后回念 3。跑一局看引擎是否接受，另做直接断言。
    st = State(Config(n=3), [Player([(3, True), (6, True)]), Player(), Player()], [6, 6, 6], [0, 0, 0], [], [], [])
    picked = choose_search(st, 0, 6, NORMAL, rng)
    assert picked != 3

    # 短对局能分出胜负
    result = play_game(Config(n=2, name="smoke"), [NORMAL, NORMAL], random.Random(2))
    assert sum(result["shares"].values()) == 1
    assert result["rounds"] >= 1
    print("self_check ok", "smoke_rounds", result["rounds"], "score", result["score"])


def run_cross() -> None:
    """交叉评审补充实验。阈值档不是 Astra 的原机器人，只复现「命中率不够就收手」。"""
    games = 1000
    experiments = []

    def add(cfg: Config, profiles: list[Profile], seed: int, n_games: int = games) -> None:
        print(f"run {cfg.name} n={cfg.n} x{n_games} {[p.name for p in profiles]}", flush=True)
        experiments.append(run_matchup(cfg, profiles, n_games, seed))

    def pack(name: str, n: int, **kw) -> Config:
        cfg = Config(name=name, n=n, random_first=True, **kw)
        return cfg

    # 1. 同一规则、两种出手，解释反噬率和摸空率为什么对不上。
    for n, seed in ((2, 4102), (4, 4104), (5, 4105)):
        add(pack("v0.1-搜索", n), [NORMAL] * n, seed)
        add(pack("v0.1-阈值", n), [CAUTIOUS] * n, seed + 50)

    # 2. 牌库摸空后若照表清空，自由解出现多少。阈值档更接近会用符数表的人。
    for n, seed in ((4, 4204), (5, 4205)):
        add(pack("透视利用-搜索", n, exploit_known=True), [NORMAL] * n, seed)
        add(pack("透视利用-阈值", n, exploit_known=True), [CAUTIOUS] * n, seed + 50)

    # 3. 五人与四人的补法：每架 4 张，或暗扣 4 张。都打开透视利用。
    add(pack("五人每架4-阈值", 5, hand_size=4, exploit_known=True), [CAUTIOUS] * 5, 4301)
    add(pack("五人暗扣4-阈值", 5, secret=4, exploit_known=True), [CAUTIOUS] * 5, 4302)
    add(
        pack("五人每架4暗扣4-阈值", 5, hand_size=4, secret=4, exploit_known=True),
        [CAUTIOUS] * 5,
        4303,
    )
    add(pack("五人暗扣4-搜索", 5, secret=4, exploit_known=True), [NORMAL] * 5, 4304)
    add(pack("四人暗扣4-阈值", 4, secret=4, exploit_known=True), [CAUTIOUS] * 4, 4305)
    add(pack("四人暗扣4-搜索", 4, secret=4, exploit_known=True), [NORMAL] * 4, 4306)
    add(
        pack("两人公开12暗扣4-阈值", 2, reveal=12, secret=4, exploit_known=True),
        [CAUTIOUS, CAUTIOUS],
        4307,
    )
    add(
        pack("两人公开12-阈值", 2, reveal=12, exploit_known=True),
        [CAUTIOUS, CAUTIOUS],
        4308,
    )
    add(
        pack("两人公开12-搜索", 2, reveal=12, exploit_known=True),
        [NORMAL, NORMAL],
        4309,
    )

    # 4. 计分。收官合计 +4 是 finisher_bonus 3 再加存活；合计 +3 是不再叠加存活。
    score_cells = [
        ("四人+4至8-搜索", 4, dict(finisher_also_survives=True, win_score=8), NORMAL),
        ("四人+3至8-搜索", 4, dict(finisher_also_survives=False, win_score=8), NORMAL),
        ("四人+4至10-搜索", 4, dict(finisher_also_survives=True, win_score=10), NORMAL),
        ("四人+4至11-搜索", 4, dict(finisher_also_survives=True, win_score=11), NORMAL),
        ("四人+3至11-搜索", 4, dict(finisher_also_survives=False, win_score=11), NORMAL),
        ("四人+4至8-阈值", 4, dict(finisher_also_survives=True, win_score=8), CAUTIOUS),
        ("四人+3至8-阈值", 4, dict(finisher_also_survives=False, win_score=8), CAUTIOUS),
        ("四人+3至11-阈值", 4, dict(finisher_also_survives=False, win_score=11), CAUTIOUS),
        ("两人公开12+4至8-搜索", 2, dict(reveal=12, finisher_also_survives=True, win_score=8), NORMAL),
        ("两人公开12+3至8-搜索", 2, dict(reveal=12, finisher_also_survives=False, win_score=8), NORMAL),
        ("两人公开12+3至11-搜索", 2, dict(reveal=12, finisher_also_survives=False, win_score=11), NORMAL),
        ("两人公开12+4至8-阈值", 2, dict(reveal=12, finisher_also_survives=True, win_score=8), CAUTIOUS),
        ("两人公开12+3至11-阈值", 2, dict(reveal=12, finisher_also_survives=False, win_score=11), CAUTIOUS),
    ]
    for i, (name, n, kw, profile) in enumerate(score_cells):
        add(pack(name, n, **kw), [profile] * n, 4400 + i)

    # 5. 骰子。d3 是 1、2、3 各一面；d3even 是六面但各有两份，期望仍是 2；d3tight 方差更小。
    dice_cells = [
        ("骰固定2", dict()),
        ("骰雷霆与回春d3含失败", dict(thunder_hit="d3", thunder_fail="d3", heal3="d3")),
        ("骰雷霆与回春d3even含失败", dict(thunder_hit="d3even", thunder_fail="d3even", heal3="d3even")),
        ("骰只成功d3失败仍2", dict(thunder_hit="d3", thunder_fail="2", heal3="d3")),
        ("骰雷霆与回春d6", dict(thunder_hit="d6", thunder_fail="d6", heal3="d6")),
    ]
    for i, (name, kw) in enumerate(dice_cells):
        add(pack(name, 4, **kw), [NORMAL] * 4, 4500 + i)
    add(
        pack("五人雷霆d3-阈值", 5, thunder_hit="d3", thunder_fail="d3", exploit_known=True),
        [CAUTIOUS] * 5,
        4510,
    )
    add(
        pack("五人雷霆固定-阈值", 5, exploit_known=True),
        [CAUTIOUS] * 5,
        4511,
    )

    # 6. 4 号加分会不会被硬念。暗扣还在，避免和透视混在一起。
    add(
        pack("四人暗扣猫头鹰不加分-搜索", 4, secret=4, spell4="owl"),
        [NORMAL] * 4,
        4601,
    )
    add(
        pack("四人暗扣猫头鹰存活加分-搜索", 4, secret=4, spell4="owl", owl_points=True),
        [NORMAL] * 4,
        4602,
    )
    add(
        pack("四人天眼存活加分-搜索", 4, eye_points=True),
        [NORMAL] * 4,
        4603,
    )

    payload = {
        "games_per_cell": games,
        "note": "阈值档用精确超几何概率，续念门槛 0.50/0.63/0.80，不是 Astra 源码。透视利用指牌库和暗扣都空时按升序把已知符架打完。随机首小局先手。",
        "experiments": experiments,
    }
    out = "/Users/czl/Desktop/线上桌游/reviews/talisman-grok/cross_results.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print("wrote", out)
    for row in experiments:
        reasons = row["end_reason_rate"]
        spell4 = next(s for s in row["spells"] if s["spell"] == 4)
        thunder = next(s for s in row["spells"] if s["spell"] == 1)
        print(
            f"{row['config']} n={row['n']} games={row['games']} "
            f"rounds={row['mean_rounds']} turns={row['mean_turns']} "
            f"t/r={row['mean_turns_per_round']} "
            f"end={reasons} deck0={row['deck_empty_round_rate']} "
            f"perfect/r={row['perfect_turns_per_round']} free/r={row['free_solves_per_round']} "
            f"dead0={row['dead_before_act_per_round']} "
            f"fin={row['match_end_finisher_rate']} steal={row['match_end_stolen_rate']} "
            f"suic={row['match_end_suicide_rate']} short={row['short_match_rate']} "
            f"margin={row['mean_margin']} "
            f"min20={row['minutes_at_20s']} min30={row['minutes_at_30s']} min35={row['minutes_at_35s']} "
            f"th1={thunder['attempts']}/{thunder['success_rate']} "
            f"sp4={spell4['attempts']}/{spell4['success_rate']} "
            f"seats={row['seat_win_rate']}",
            flush=True,
        )


def main() -> None:
    if len(sys.argv) > 1 and sys.argv[1] == "cross":
        self_check()
        run_cross()
        return
    self_check()
    experiments = []

    def add(cfg: Config, profiles: list[Profile], games: int, seed: int) -> None:
        print(f"run {cfg.name} n={cfg.n} x{games} {[p.name for p in profiles]}", flush=True)
        experiments.append(run_matchup(cfg, profiles, games, seed))

    openings = []
    for n in (2, 3, 4, 5):
        openings.append(opening_study(n, 4000, 1000 + n))
    openings.append(opening_study(2, 4000, 1102, reveal=12))
    openings.append(opening_study(3, 4000, 1103, reveal=6))
    print("openings done", flush=True)

    games = 400
    for n in (2, 3, 4, 5):
        add(Config(name="v0.1", n=n), [NORMAL] * n, games, 2000 + n)

    add(Config(name="v0.1-先手锁定", n=4, rotate_start=False), [NORMAL] * 4, games, 2100)

    add(Config(name="v0.1", n=4), [EXPERT, NORMAL, NORMAL, NORMAL], games, 2200)
    add(Config(name="v0.1", n=4), [NORMAL, SIMPLE, SIMPLE, SIMPLE], games, 2201)
    add(Config(name="v0.1", n=2), [EXPERT, NORMAL], games, 2202)
    add(Config(name="v0.1", n=2), [NORMAL, SIMPLE], games, 2203)
    add(Config(name="v0.1", n=4), [AGGRESSIVE, NORMAL, NORMAL, NORMAL], games, 2204)
    add(Config(name="v0.1", n=4), [CONSERVATIVE, NORMAL, NORMAL, NORMAL], games, 2205)
    add(Config(name="v0.1", n=4), [AGGRESSIVE, CONSERVATIVE, NORMAL, SIMPLE], games, 2206)

    add(Config(name="雷霆成功3失败2", n=4, thunder_hit="3"), [NORMAL] * 4, games, 2300)
    add(
        Config(name="雷霆双方d6", n=4, thunder_hit="d6", thunder_fail="d6", heal3="d6"),
        [NORMAL] * 4,
        games,
        2301,
    )
    add(
        Config(name="收官只+3", n=4, finisher_also_survives=False),
        [NORMAL] * 4,
        games,
        2302,
    )
    add(Config(name="天眼存活每张+1", n=4, eye_points=True), [NORMAL] * 4, games, 2303)

    add(
        Config(name="打空即收官-别人仍存活", n=4, empty_immediate=True, empty_zeros_others=False),
        [NORMAL] * 4,
        games,
        2304,
    )
    add(
        Config(
            name="打空即收官-其他人清零",
            n=4,
            empty_immediate=True,
            empty_zeros_others=True,
            finisher_also_survives=False,
        ),
        [NORMAL] * 4,
        games,
        2305,
    )
    add(Config(name="两人公开12", n=2, reveal=12), [NORMAL, NORMAL], games, 2306)
    add(Config(name="三人公开6", n=3, reveal=6), [NORMAL, NORMAL, NORMAL], games, 2307)
    add(Config(name="五人每人4张", n=5, hand_size=4), [NORMAL] * 5, games, 2308)
    add(
        Config(name="近似原作", n=4, secret=4, reveal=0, thunder_hit="d6", thunder_fail="d6", heal3="d6", spell4="owl", owl_points=True, finisher_also_survives=False, empty_immediate=True, empty_zeros_others=True),
        [NORMAL] * 4,
        games,
        2309,
    )
    add(
        Config(name="近似原作", n=2, secret=4, reveal=12, thunder_hit="d6", thunder_fail="d6", heal3="d6", spell4="owl", owl_points=True, finisher_also_survives=False, empty_immediate=True, empty_zeros_others=True),
        [NORMAL, NORMAL],
        games,
        2310,
    )

    payload = {"openings": openings, "experiments": experiments}
    out = "/Users/czl/Desktop/线上桌游/reviews/talisman-grok/sim_results.json"
    with open(out, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print("wrote", out)


if __name__ == "__main__":
    main()
