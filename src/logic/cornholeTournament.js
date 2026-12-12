/**
 * Pure engine for the "Cornhole turnir" tournament type:
 * - Teams from municipal fire departments (PGD) compete in progressive survival rounds.
 * - Each round with > 2 teams is a full round-robin among all surviving teams.
 * - After all matches in the round are played, the team with the lowest points is eliminated.
 * - Last-place ties are resolved via:
 *   1. Decisive 1v1 match ("odločilni dvoboj") — only when exactly 2 teams are tied for last.
 *   2. Sudden death rounds — each tied team selects a thrower; all tied teams throw in the round;
 *      after everyone throws, teams beating the lowest score survive; repeats as many rounds as needed
 *      until a single team is eliminated.
 * - Repeats round by round until 2 finalists remain -> Finale!
 * - Finale winner = 1st place, Finale loser = 2nd place, last eliminated (semifinal) team = 3rd place.
 */

import {
  DEFAULT_SCORING,
  createId,
  ensureGroupColors,
  generateRoundRobinPairs,
  getGroupColor,
  matchKey,
  nameKey,
  normalizeName,
  pickNextTeamColor,
} from './tournament.js';

const EPS = 1e-9;

export const DEFAULT_CORNHOLE_SCORING = {
  win: 2,
  draw: 1,
  loss: 0,
};

/**
 * Create a clean initial state for a Cornhole tournament.
 */
export function createInitialCornholeState() {
  return {
    teams: [], // [{ id, name, society, members: string[], color }]
    scoring: { ...DEFAULT_CORNHOLE_SCORING },
    started: false,
    rounds: [],
    /*
      Each round:
      {
        id: string,
        number: number, // 1-based
        isFinal: boolean, // true when teamIds.length === 2
        teamIds: string[],
        results: { [matchKey]: { winner: teamId | 'draw', scoreA?: number | null, scoreB?: number | null } },
        activeMatchKeys: string[], // matches currently marked as "in progress" in this round
        tieBreaker: null | {
          mode: 'duel' | 'sudden-death',
          initialTiedTeamIds: string[],
          // duel mode (exact 2 teams):
          duelWinnerId: string | null,
          duelScoreA?: number | null,
          duelScoreB?: number | null,
          // sudden-death mode (2+ teams, multi-round):
          sdRounds: Array<{
            roundNumber: number,
            teamIds: string[],
            scores: { [teamId]: number | null },
          }>,
        },
        eliminatedTeamId: string | null, // set when round is finalized (in non-final rounds)
        winnerTeamId: string | null,     // set when final is finalized
        completed: boolean,
      }
    */
    eliminations: [], // ordered from first eliminated (lowest rank) to last eliminated (3rd place): [{ teamId, roundNumber, rank }]
    winnerRevealed: false,
    winnerEvent: null,
  };
}

/**
 * Normalize & validate a Cornhole tournament state (used for localStorage, import, and live sync).
 */
export function normalizeCornholeState(raw) {
  const base = createInitialCornholeState();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

  const rawTeams = Array.isArray(raw.teams) ? raw.teams : [];
  const teams = ensureGroupColors(
    rawTeams
      .filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && typeof t.name === 'string')
      .map((t) => ({
        id: t.id,
        name: normalizeName(t.name) || 'Ekipa',
        society: normalizeName(t.society || ''),
        members: Array.isArray(t.members)
          ? t.members.map((m) => normalizeName(m)).filter(Boolean)
          : [],
        reserves: Array.isArray(t.reserves)
          ? t.reserves.map((m) => normalizeName(m)).filter(Boolean)
          : [],
        registrationId: typeof t.registrationId === 'string' ? t.registrationId : null,
        color: t.color,
      }))
  );

  const scoring = {
    win: Number.isFinite(Number(raw.scoring?.win))
      ? Number(raw.scoring.win)
      : DEFAULT_CORNHOLE_SCORING.win,
    draw: Number.isFinite(Number(raw.scoring?.draw))
      ? Number(raw.scoring.draw)
      : DEFAULT_CORNHOLE_SCORING.draw,
    loss: Number.isFinite(Number(raw.scoring?.loss))
      ? Number(raw.scoring.loss)
      : DEFAULT_CORNHOLE_SCORING.loss,
  };

  const rounds = Array.isArray(raw.rounds)
    ? raw.rounds
        .filter((r) => r && typeof r === 'object' && typeof r.id === 'string' && Array.isArray(r.teamIds))
        .map((r, idx) => ({
          id: r.id,
          number: Number.isFinite(Number(r.number)) ? Number(r.number) : idx + 1,
          isFinal: Boolean(r.isFinal),
          teamIds: r.teamIds.filter((id) => typeof id === 'string'),
          results: r.results && typeof r.results === 'object' && !Array.isArray(r.results) ? r.results : {},
          activeMatchKeys: Array.isArray(r.activeMatchKeys)
            ? [...new Set(r.activeMatchKeys.filter((k) => typeof k === 'string'))]
            : [],
          tieBreaker: r.tieBreaker && typeof r.tieBreaker === 'object' ? r.tieBreaker : null,
          eliminatedTeamId: typeof r.eliminatedTeamId === 'string' ? r.eliminatedTeamId : null,
          winnerTeamId: typeof r.winnerTeamId === 'string' ? r.winnerTeamId : null,
          completed: Boolean(r.completed),
        }))
    : [];

  const eliminations = Array.isArray(raw.eliminations)
    ? raw.eliminations.filter(
        (e) => e && typeof e === 'object' && typeof e.teamId === 'string'
      )
    : [];

  return {
    teams,
    scoring,
    started: Boolean(raw.started) && rounds.length > 0,
    rounds,
    eliminations,
    winnerRevealed: Boolean(raw.winnerRevealed),
    winnerEvent: raw.winnerEvent ?? null,
  };
}

/**
 * Add a team manually before the tournament starts.
 */
export function addCornholeTeam(
  state,
  { name, society = '', members = [], reserves = [], registrationId = null }
) {
  if (state.started) return { ok: false, error: 'already_started' };
  const cleanName = normalizeName(name);
  if (!cleanName) return { ok: false, error: 'empty_name' };

  const key = nameKey(cleanName);
  if ((state.teams || []).some((t) => nameKey(t.name) === key)) {
    return { ok: false, error: 'duplicate_name' };
  }

  const cleanMembers = (Array.isArray(members) ? members : [])
    .map((m) => normalizeName(m))
    .filter(Boolean);

  const cleanReserves = (Array.isArray(reserves) ? reserves : [])
    .map((m) => normalizeName(m))
    .filter(Boolean);

  const team = {
    id: createId('team'),
    name: cleanName,
    society: normalizeName(society),
    members: cleanMembers,
    reserves: cleanReserves,
    registrationId: typeof registrationId === 'string' ? registrationId : null,
    color: pickNextTeamColor(state.teams || []),
  };

  return {
    ok: true,
    team,
    nextState: {
      ...state,
      teams: [...(state.teams || []), team],
    },
  };
}

/**
 * Import an array of online registration records into a Cornhole tournament's team list,
 * skipping any already-imported registration or duplicate team name.
 */
export function importCornholeRegistrations(state, registrations = []) {
  if (state.started) {
    return { ok: false, addedCount: 0, skippedCount: registrations.length, nextState: state };
  }
  let nextState = state;
  let addedCount = 0;
  let skippedCount = 0;

  for (const reg of registrations) {
    if (!reg || !reg.teamName) {
      skippedCount += 1;
      continue;
    }
    const alreadyById =
      reg.id && (nextState.teams || []).some((t) => t.registrationId && t.registrationId === reg.id);
    if (alreadyById) {
      skippedCount += 1;
      continue;
    }
    const res = addCornholeTeam(nextState, {
      name: reg.teamName,
      society: reg.society || '',
      members: reg.members || [],
      reserves: reg.reserves || [],
      registrationId: reg.id || null,
    });
    if (res.ok) {
      nextState = res.nextState;
      addedCount += 1;
    } else {
      skippedCount += 1;
    }
  }

  return { ok: true, addedCount, skippedCount, nextState };
}

/**
 * Update an existing team's name, society, members, or reserves.
 */
export function updateCornholeTeam(
  state,
  teamId,
  { name, society = '', members = [], reserves = undefined }
) {
  const cleanName = normalizeName(name);
  if (!cleanName) return { ok: false, error: 'empty_name' };

  const key = nameKey(cleanName);
  if ((state.teams || []).some((t) => t.id !== teamId && nameKey(t.name) === key)) {
    return { ok: false, error: 'duplicate_name' };
  }

  const cleanMembers = (Array.isArray(members) ? members : [])
    .map((m) => normalizeName(m))
    .filter(Boolean);

  const hasReservesArg = Array.isArray(reserves);
  const cleanReserves = hasReservesArg
    ? reserves.map((m) => normalizeName(m)).filter(Boolean)
    : null;

  return {
    ok: true,
    nextState: {
      ...state,
      teams: (state.teams || []).map((t) =>
        t.id === teamId
          ? {
              ...t,
              name: cleanName,
              society: normalizeName(society),
              members: cleanMembers,
              reserves: hasReservesArg ? cleanReserves : t.reserves || [],
            }
          : t
      ),
    },
  };
}

/**
 * Remove a team (only allowed before tournament starts).
 */
export function removeCornholeTeam(state, teamId) {
  if (state.started) return state;
  return {
    ...state,
    teams: (state.teams || []).filter((t) => t.id !== teamId),
  };
}

/**
 * Create a new round object for the given list of surviving team IDs.
 */
export function createCornholeRound(teamIds, roundNumber) {
  return {
    id: createId('rnd'),
    number: roundNumber,
    isFinal: teamIds.length === 2,
    teamIds: [...teamIds],
    results: {},
    activeMatchKeys: [],
    tieBreaker: null,
    eliminatedTeamId: null,
    winnerTeamId: null,
    completed: false,
  };
}

/**
 * Start the Cornhole tournament by locking teams and creating Round 1.
 */
export function startCornholeTournament(state) {
  const teams = state.teams || [];
  if (teams.length < 2) {
    return { ok: false, error: 'need_two_teams' };
  }
  const round1 = createCornholeRound(
    teams.map((t) => t.id),
    1
  );
  return {
    ok: true,
    nextState: {
      ...state,
      started: true,
      rounds: [round1],
      eliminations: [],
      winnerRevealed: false,
      winnerEvent: null,
    },
  };
}

/**
 * Reset tournament progress while keeping registered teams & scoring settings.
 */
export function resetCornholeProgress(state) {
  return {
    ...state,
    started: false,
    rounds: [],
    eliminations: [],
    winnerRevealed: false,
    winnerEvent: null,
  };
}

/**
 * Record or clear a match result within a specific round.
 * In a Final round, draws are not permitted as a final outcome (unless cleared).
 */
export function setCornholeMatchResult(state, roundId, mKey, result) {
  return {
    ...state,
    rounds: (state.rounds || []).map((rnd) => {
      if (rnd.id !== roundId || rnd.completed) return rnd;
      const nextResults = { ...(rnd.results || {}) };
      if (!result || !result.winner) {
        delete nextResults[mKey];
      } else {
        const cleanScoreA =
          result.scoreA !== undefined && result.scoreA !== null && result.scoreA !== ''
            ? Number(result.scoreA)
            : null;
        const cleanScoreB =
          result.scoreB !== undefined && result.scoreB !== null && result.scoreB !== ''
            ? Number(result.scoreB)
            : null;
        nextResults[mKey] = {
          winner: result.winner,
          scoreA: Number.isFinite(cleanScoreA) ? cleanScoreA : null,
          scoreB: Number.isFinite(cleanScoreB) ? cleanScoreB : null,
        };
      }
      // If match results changed, clear any stale in-progress tie-breaker for this round
      // and release the match from activeMatchKeys once a result is recorded.
      const prevActive = Array.isArray(rnd.activeMatchKeys) ? rnd.activeMatchKeys : [];
      const nextActive =
        result && result.winner ? prevActive.filter((k) => k !== mKey) : prevActive;
      return {
        ...rnd,
        results: nextResults,
        activeMatchKeys: nextActive,
        tieBreaker: null,
      };
    }),
  };
}

/**
 * Mark an unplayed match in a Cornhole round as "in progress".
 * Prevents double-booking a team that is already busy in another in-progress match.
 */
export function startCornholeMatch(state, roundId, mKey) {
  return {
    ...state,
    rounds: (state.rounds || []).map((rnd) => {
      if (rnd.id !== roundId || rnd.completed) return rnd;
      const results = rnd.results || {};
      if (results[mKey]?.winner) return rnd;

      const pairs = generateRoundRobinPairs((rnd.teamIds || []).map((id) => ({ id })));
      const pairByKey = new Map(pairs.map((p) => [p.key, p]));
      const target = pairByKey.get(mKey);
      if (!target) return rnd;

      const prevActive = Array.isArray(rnd.activeMatchKeys) ? rnd.activeMatchKeys : [];
      if (prevActive.includes(mKey)) return rnd;

      // Clean current active keys and collect busy teams
      const busyTeams = new Set();
      const validActive = [];
      for (const k of prevActive) {
        const p = pairByKey.get(k);
        if (!p || results[k]?.winner) continue;
        if (busyTeams.has(p.a) || busyTeams.has(p.b)) continue;
        busyTeams.add(p.a);
        busyTeams.add(p.b);
        validActive.push(k);
      }

      // Block starting if either team is currently busy
      if (busyTeams.has(target.a) || busyTeams.has(target.b)) {
        return rnd;
      }

      return {
        ...rnd,
        activeMatchKeys: [...validActive, mKey],
      };
    }),
  };
}

/**
 * Unmark an in-progress match in a Cornhole round so both teams become free again.
 */
export function releaseCornholeMatch(state, roundId, mKey) {
  return {
    ...state,
    rounds: (state.rounds || []).map((rnd) => {
      if (rnd.id !== roundId || rnd.completed) return rnd;
      const prevActive = Array.isArray(rnd.activeMatchKeys) ? rnd.activeMatchKeys : [];
      if (!prevActive.includes(mKey)) return rnd;
      return {
        ...rnd,
        activeMatchKeys: prevActive.filter((k) => k !== mKey),
      };
    }),
  };
}

/**
 * Compute detailed standings, match list, remaining matches, and bottom tie status for one round.
 */
export function computeCornholeRoundSummary(round, teamsById, scoring = DEFAULT_CORNHOLE_SCORING) {
  const roundTeams = (round.teamIds || [])
    .map((id, idx) => {
      const t = teamsById.get(id);
      return t
        ? { ...t, color: getGroupColor(t, idx) }
        : { id, name: 'Neznana ekipa', society: '', members: [], color: getGroupColor(null, idx) };
    });

  const pairs = generateRoundRobinPairs(roundTeams);
  const results = round.results || {};
  const stats = new Map();

  for (const t of roundTeams) {
    stats.set(t.id, {
      teamId: t.id,
      name: t.name,
      society: t.society || '',
      color: t.color,
      wins: 0,
      draws: 0,
      losses: 0,
      played: 0,
      points: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      scoreDiff: 0,
      rank: 1,
    });
  }

  const matches = [];
  const rawRemaining = [];

  for (let pairIdx = 0; pairIdx < pairs.length; pairIdx += 1) {
    const pair = pairs[pairIdx];
    const res = results[pair.key] || null;
    const teamA = teamsById.get(pair.a);
    const teamB = teamsById.get(pair.b);
    const entry = {
      key: pair.key,
      a: pair.a,
      b: pair.b,
      aName: teamA?.name || 'Neznana ekipa',
      bName: teamB?.name || 'Neznana ekipa',
      aColor: getGroupColor(teamA, 0),
      bColor: getGroupColor(teamB, 1),
      result: res,
      played: Boolean(res && res.winner),
      pairIndex: pairIdx,
    };
    matches.push(entry);

    if (!entry.played) {
      rawRemaining.push(entry);
      continue;
    }

    const rowA = stats.get(pair.a);
    const rowB = stats.get(pair.b);
    if (!rowA || !rowB) continue;

    rowA.played += 1;
    rowB.played += 1;

    if (Number.isFinite(res.scoreA) && Number.isFinite(res.scoreB)) {
      rowA.scoreFor += res.scoreA;
      rowA.scoreAgainst += res.scoreB;
      rowB.scoreFor += res.scoreB;
      rowB.scoreAgainst += res.scoreA;
      rowA.scoreDiff = rowA.scoreFor - rowA.scoreAgainst;
      rowB.scoreDiff = rowB.scoreFor - rowB.scoreAgainst;
    }

    if (res.winner === 'draw') {
      rowA.draws += 1;
      rowB.draws += 1;
      rowA.points += scoring.draw ?? DEFAULT_SCORING.draw;
      rowB.points += scoring.draw ?? DEFAULT_SCORING.draw;
    } else if (res.winner === pair.a) {
      rowA.wins += 1;
      rowB.losses += 1;
      rowA.points += scoring.win ?? DEFAULT_SCORING.win;
      rowB.points += scoring.loss ?? DEFAULT_SCORING.loss;
    } else if (res.winner === pair.b) {
      rowB.wins += 1;
      rowA.losses += 1;
      rowB.points += scoring.win ?? DEFAULT_SCORING.win;
      rowA.points += scoring.loss ?? DEFAULT_SCORING.loss;
    }
  }

  // Normalize active (in-progress) matches: drop played or conflicting entries
  const rawRemainingByKey = new Map(rawRemaining.map((m) => [m.key, m]));
  const busyTeamSet = new Set();
  const activeKeySet = new Set();
  const activeMatches = [];

  if (!round.completed && Array.isArray(round.activeMatchKeys)) {
    for (const k of round.activeMatchKeys) {
      const m = rawRemainingByKey.get(k);
      if (!m) continue;
      if (busyTeamSet.has(m.a) || busyTeamSet.has(m.b)) continue;
      busyTeamSet.add(m.a);
      busyTeamSet.add(m.b);
      activeKeySet.add(k);
      activeMatches.push({
        ...m,
        isActive: true,
        bothTeamsFree: false,
        aBusy: true,
        bBusy: true,
      });
    }
  }

  // Partition non-active remaining matches into free-team matches (top) and busy-team matches (bottom)
  const freeMatches = [];
  const waitingMatches = [];

  for (const m of rawRemaining) {
    if (activeKeySet.has(m.key)) continue;
    const aBusy = busyTeamSet.has(m.a);
    const bBusy = busyTeamSet.has(m.b);
    const enriched = {
      ...m,
      isActive: false,
      bothTeamsFree: !aBusy && !bBusy,
      aBusy,
      bBusy,
      combinedPlayed: (stats.get(m.a)?.played || 0) + (stats.get(m.b)?.played || 0),
    };
    if (enriched.bothTeamsFree) {
      freeMatches.push(enriched);
    } else {
      waitingMatches.push(enriched);
    }
  }

  // Prioritize teams with fewer played matches in this round so nobody sits idle
  freeMatches.sort((x, y) => {
    if (x.combinedPlayed !== y.combinedPlayed) return x.combinedPlayed - y.combinedPlayed;
    return x.pairIndex - y.pairIndex;
  });

  // For waiting matches, show 1-busy-team ahead of 2-busy-teams, then fewest played
  waitingMatches.sort((x, y) => {
    const busyCountX = (x.aBusy ? 1 : 0) + (x.bBusy ? 1 : 0);
    const busyCountY = (y.aBusy ? 1 : 0) + (y.bBusy ? 1 : 0);
    if (busyCountX !== busyCountY) return busyCountX - busyCountY;
    if (x.combinedPlayed !== y.combinedPlayed) return x.combinedPlayed - y.combinedPlayed;
    return x.pairIndex - y.pairIndex;
  });

  // Ordered remainingMatches: active first, then both-teams-free, then waiting-on-busy-team
  const remainingMatches = [...activeMatches, ...freeMatches, ...waitingMatches];

  // Sort standings descending by points, then wins, then name
  const rows = [...stats.values()].sort((a, b) => {
    if (Math.abs(b.points - a.points) > EPS) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.name.localeCompare(b.name, 'sl', { sensitivity: 'base' });
  });

  // Competition ranking by points
  for (let i = 0; i < rows.length; i += 1) {
    if (i === 0) {
      rows[i].rank = 1;
    } else if (Math.abs(rows[i].points - rows[i - 1].points) <= EPS) {
      rows[i].rank = rows[i - 1].rank;
    } else {
      rows[i].rank = i + 1;
    }
  }

  const totalMatches = pairs.length;
  const playedMatches = totalMatches - remainingMatches.length;
  const allMatchesPlayed = totalMatches > 0 && remainingMatches.length === 0;

  // Determine bottom-place team(s) for elimination rounds, or winner for final round
  let bottomTeamIds = [];
  let needsLastPlaceTieBreaker = false;
  let finalWinnerCandidateId = null;
  let finalIsDraw = false;

  if (allMatchesPlayed && rows.length > 0) {
    if (round.isFinal) {
      const finalMatch = matches[0];
      if (finalMatch?.result?.winner === 'draw') {
        finalIsDraw = true;
      } else if (finalMatch?.result?.winner) {
        finalWinnerCandidateId = finalMatch.result.winner;
      }
    } else {
      const minPoints = Math.min(...rows.map((r) => r.points));
      bottomTeamIds = rows
        .filter((r) => Math.abs(r.points - minPoints) <= EPS)
        .map((r) => r.teamId);
      needsLastPlaceTieBreaker = bottomTeamIds.length >= 2;
    }
  }

  // Evaluate tie-breaker state if active
  const tieBreakerEval = evaluateLastPlaceTieBreaker(round.tieBreaker);

  let readyToEliminateTeamId = null;
  if (!round.isFinal && allMatchesPlayed && !round.completed) {
    if (bottomTeamIds.length === 1) {
      readyToEliminateTeamId = bottomTeamIds[0];
    } else if (tieBreakerEval?.eliminatedTeamId) {
      readyToEliminateTeamId = tieBreakerEval.eliminatedTeamId;
    }
  }

  return {
    roundId: round.id,
    number: round.number,
    isFinal: round.isFinal,
    completed: round.completed,
    eliminatedTeamId: round.eliminatedTeamId,
    winnerTeamId: round.winnerTeamId,
    teams: roundTeams,
    rows,
    matches,
    remainingMatches,
    activeMatches,
    freeMatches,
    waitingMatches,
    busyTeamIds: [...busyTeamSet],
    playedMatches,
    totalMatches,
    allMatchesPlayed,
    bottomTeamIds,
    needsLastPlaceTieBreaker,
    canUseDuelTieBreaker: bottomTeamIds.length === 2,
    tieBreakerEval,
    readyToEliminateTeamId,
    finalWinnerCandidateId,
    finalIsDraw,
  };
}

/**
 * Evaluate a last-place tie-breaker (either 'duel' for 2 teams or multi-round 'sudden-death').
 *
 * Sudden-death rule:
 * - In each round, every still-at-risk team throws once and receives points (>= 0).
 * - Scores only count once ALL teams in that sudden-death round have thrown.
 * - If all teams got the exact same score -> tied again -> another round is needed.
 * - Otherwise, any team with score > minScore SURVIVES (is safe!).
 * - If exactly 1 team has score === minScore -> that team is eliminated!
 * - If 2+ teams tie at minScore -> those teams continue to the next sudden-death round.
 */
export function evaluateLastPlaceTieBreaker(tieBreaker) {
  if (!tieBreaker) return null;

  if (tieBreaker.mode === 'duel') {
    const [a, b] = tieBreaker.initialTiedTeamIds || [];
    if (tieBreaker.duelWinnerId && (tieBreaker.duelWinnerId === a || tieBreaker.duelWinnerId === b)) {
      const loser = tieBreaker.duelWinnerId === a ? b : a;
      return {
        mode: 'duel',
        resolved: true,
        eliminatedTeamId: loser,
        safeTeamIds: [tieBreaker.duelWinnerId],
        atRiskTeamIds: [loser],
        needsNextSdRound: false,
      };
    }
    return {
      mode: 'duel',
      resolved: false,
      eliminatedTeamId: null,
      safeTeamIds: [],
      atRiskTeamIds: tieBreaker.initialTiedTeamIds || [],
      needsNextSdRound: false,
    };
  }

  if (tieBreaker.mode === 'sudden-death') {
    const initial = tieBreaker.initialTiedTeamIds || [];
    const sdRounds = tieBreaker.sdRounds || [];
    const safeSet = new Set();
    let currentAtRisk = [...initial];
    let lastRoundComplete = false;

    for (const sr of sdRounds) {
      const participants = sr.teamIds || currentAtRisk;
      const scores = sr.scores || {};
      const allThrown =
        participants.length > 0 &&
        participants.every((tid) => scores[tid] !== null && scores[tid] !== undefined && Number.isFinite(Number(scores[tid])));

      lastRoundComplete = allThrown;
      if (!allThrown) {
        currentAtRisk = [...participants];
        break;
      }

      const numericScores = participants.map((tid) => ({
        teamId: tid,
        score: Number(scores[tid]),
      }));
      const minScore = Math.min(...numericScores.map((s) => s.score));
      const maxScore = Math.max(...numericScores.map((s) => s.score));

      if (Math.abs(maxScore - minScore) <= EPS) {
        // Everyone in this sudden-death round tied -> all remain at risk
        currentAtRisk = [...participants];
      } else {
        const stillLowest = [];
        for (const item of numericScores) {
          if (item.score > minScore + EPS) {
            safeSet.add(item.teamId);
          } else {
            stillLowest.push(item.teamId);
          }
        }
        currentAtRisk = stillLowest;
        if (currentAtRisk.length === 1) {
          return {
            mode: 'sudden-death',
            resolved: true,
            eliminatedTeamId: currentAtRisk[0],
            safeTeamIds: [...safeSet],
            atRiskTeamIds: currentAtRisk,
            needsNextSdRound: false,
          };
        }
      }
    }

    return {
      mode: 'sudden-death',
      resolved: false,
      eliminatedTeamId: null,
      safeTeamIds: [...safeSet],
      atRiskTeamIds: currentAtRisk,
      needsNextSdRound: sdRounds.length === 0 || (lastRoundComplete && currentAtRisk.length >= 2),
    };
  }

  return null;
}

/**
 * Start a last-place tie-breaker ('duel' only if 2 tied teams, or 'sudden-death' for 2+ tied teams).
 */
export function startLastPlaceTieBreaker(state, roundId, mode) {
  const teamsById = new Map((state.teams || []).map((t) => [t.id, t]));
  const rnd = (state.rounds || []).find((r) => r.id === roundId);
  if (!rnd || rnd.completed || rnd.isFinal) return state;

  const summary = computeCornholeRoundSummary(rnd, teamsById, state.scoring);
  if (!summary.needsLastPlaceTieBreaker) return state;

  const tiedIds = summary.bottomTeamIds;
  if (mode === 'duel' && tiedIds.length !== 2) return state;
  if (mode !== 'duel' && mode !== 'sudden-death') return state;

  const tieBreaker =
    mode === 'duel'
      ? {
          mode: 'duel',
          initialTiedTeamIds: tiedIds,
          duelWinnerId: null,
          duelScoreA: null,
          duelScoreB: null,
          sdRounds: [],
        }
      : {
          mode: 'sudden-death',
          initialTiedTeamIds: tiedIds,
          duelWinnerId: null,
          sdRounds: [
            {
              roundNumber: 1,
              teamIds: [...tiedIds],
              scores: Object.fromEntries(tiedIds.map((id) => [id, null])),
            },
          ],
        };

  return {
    ...state,
    rounds: state.rounds.map((r) => (r.id === roundId ? { ...r, tieBreaker } : r)),
  };
}

/**
 * Record the winner of a 2-team last-place decisive duel.
 */
export function setDuelTieBreakerWinner(state, roundId, winnerTeamId) {
  return {
    ...state,
    rounds: (state.rounds || []).map((r) => {
      if (r.id !== roundId || r.completed || r.tieBreaker?.mode !== 'duel') return r;
      return {
        ...r,
        tieBreaker: {
          ...r.tieBreaker,
          duelWinnerId: winnerTeamId || null,
        },
      };
    }),
  };
}

/**
 * Record a team's throw score in a sudden-death round (null to clear).
 */
export function setSuddenDeathThrowScore(state, roundId, sdRoundNumber, teamId, score) {
  return {
    ...state,
    rounds: (state.rounds || []).map((r) => {
      if (r.id !== roundId || r.completed || r.tieBreaker?.mode !== 'sudden-death') return r;
      const numeric =
        score === null || score === undefined || score === '' ? null : Math.max(0, Number(score));
      const cleanVal = numeric !== null && Number.isFinite(numeric) ? numeric : null;

      // Update the target sudden-death round and truncate any subsequent rounds if earlier round edited
      const updatedSdRounds = (r.tieBreaker.sdRounds || [])
        .filter((sr) => sr.roundNumber <= sdRoundNumber)
        .map((sr) =>
          sr.roundNumber === sdRoundNumber
            ? { ...sr, scores: { ...(sr.scores || {}), [teamId]: cleanVal } }
            : sr
        );

      return {
        ...r,
        tieBreaker: {
          ...r.tieBreaker,
          sdRounds: updatedSdRounds,
        },
      };
    }),
  };
}

/**
 * Add the next sudden-death round for teams still tied at the bottom.
 */
export function addNextSuddenDeathRound(state, roundId) {
  return {
    ...state,
    rounds: (state.rounds || []).map((r) => {
      if (r.id !== roundId || r.completed || r.tieBreaker?.mode !== 'sudden-death') return r;
      const evalRes = evaluateLastPlaceTieBreaker(r.tieBreaker);
      if (!evalRes || !evalRes.needsNextSdRound || evalRes.atRiskTeamIds.length < 2) return r;

      const nextNum = (r.tieBreaker.sdRounds || []).length + 1;
      const nextRound = {
        roundNumber: nextNum,
        teamIds: [...evalRes.atRiskTeamIds],
        scores: Object.fromEntries(evalRes.atRiskTeamIds.map((id) => [id, null])),
      };
      return {
        ...r,
        tieBreaker: {
          ...r.tieBreaker,
          sdRounds: [...(r.tieBreaker.sdRounds || []), nextRound],
        },
      };
    }),
  };
}

/**
 * Cancel/reset the current round's last-place tie-breaker (e.g. to switch between Duel and Sudden Death).
 */
export function clearLastPlaceTieBreaker(state, roundId) {
  return {
    ...state,
    rounds: (state.rounds || []).map((r) =>
      r.id === roundId && !r.completed ? { ...r, tieBreaker: null } : r
    ),
  };
}

/**
 * Finalize the active round:
 * - In elimination rounds (> 2 teams): eliminate the determined last-place team,
 *   record its final rank (= current surviving team count), and spawn the next round!
 * - In the Final round (2 teams): record the tournament champion & runner-up!
 */
export function finalizeCornholeRound(state, roundId, now = Date.now()) {
  const teamsById = new Map((state.teams || []).map((t) => [t.id, t]));
  const rnd = (state.rounds || []).find((r) => r.id === roundId);
  if (!rnd || rnd.completed) return { ok: false, error: 'invalid_round' };

  const summary = computeCornholeRoundSummary(rnd, teamsById, state.scoring);
  if (!summary.allMatchesPlayed) return { ok: false, error: 'matches_incomplete' };

  if (rnd.isFinal) {
    const winnerId = summary.finalWinnerCandidateId;
    if (!winnerId) return { ok: false, error: 'final_needs_winner' };
    const loserId = rnd.teamIds.find((id) => id !== winnerId) || null;

    const updatedRounds = state.rounds.map((r) =>
      r.id === roundId
        ? { ...r, completed: true, activeMatchKeys: [], winnerTeamId: winnerId, eliminatedTeamId: loserId }
        : r
    );

    return {
      ok: true,
      finished: true,
      winnerTeamId: winnerId,
      nextState: {
        ...state,
        rounds: updatedRounds,
        winnerEvent: null,
        winnerRevealed: false,
      },
    };
  }

  // Elimination round (> 2 teams)
  const eliminatedId = summary.readyToEliminateTeamId;
  if (!eliminatedId) return { ok: false, error: 'tie_unresolved' };

  const eliminatedRank = rnd.teamIds.length; // e.g. 3 teams in semifinal -> eliminated gets 3rd place!
  const advancingIds = rnd.teamIds.filter((id) => id !== eliminatedId);
  const nextRound = createCornholeRound(advancingIds, rnd.number + 1);

  const updatedRounds = [
    ...state.rounds.map((r) =>
      r.id === roundId
        ? { ...r, completed: true, activeMatchKeys: [], eliminatedTeamId: eliminatedId }
        : r
    ),
    nextRound,
  ];

  return {
    ok: true,
    finished: false,
    eliminatedTeamId: eliminatedId,
    eliminatedRank,
    nextState: {
      ...state,
      rounds: updatedRounds,
      eliminations: [
        ...(state.eliminations || []),
        { teamId: eliminatedId, roundNumber: rnd.number, rank: eliminatedRank },
      ],
    },
  };
}

/**
 * Compute overall tournament summary, placements, tree levels, and podium entries.
 */
export function computeCornholeTournamentSummary(state) {
  const teams = state.teams || [];
  const teamsById = new Map(
    teams.map((t, idx) => [t.id, { ...t, color: getGroupColor(t, idx) }])
  );
  const rounds = state.rounds || [];
  const roundSummaries = rounds.map((r) =>
    computeCornholeRoundSummary(r, teamsById, state.scoring)
  );

  const activeRoundSummary =
    roundSummaries.find((rs) => !rs.completed) || roundSummaries[roundSummaries.length - 1] || null;

  const finalRound = roundSummaries.find((rs) => rs.isFinal && rs.completed) || null;
  const winnerTeamId = finalRound?.winnerTeamId || null;
  const runnerUpTeamId = finalRound?.eliminatedTeamId || null;
  const isFinished = Boolean(finalRound && winnerTeamId);

  // Build final standings order (1st, 2nd, 3rd, 4th, ...)
  const placements = [];
  if (winnerTeamId && teamsById.has(winnerTeamId)) {
    const t = teamsById.get(winnerTeamId);
    placements.push({ rank: 1, teamId: t.id, name: t.name, society: t.society, color: t.color, members: t.members });
  }
  if (runnerUpTeamId && teamsById.has(runnerUpTeamId)) {
    const t = teamsById.get(runnerUpTeamId);
    placements.push({ rank: 2, teamId: t.id, name: t.name, society: t.society, color: t.color, members: t.members });
  }
  // Eliminations sorted from highest finish (3rd, 4th, ...) to lowest
  const sortedElims = [...(state.eliminations || [])].sort((a, b) => a.rank - b.rank);
  for (const el of sortedElims) {
    const t = teamsById.get(el.teamId);
    if (t && !placements.some((p) => p.teamId === t.id)) {
      placements.push({
        rank: el.rank,
        teamId: t.id,
        name: t.name,
        society: t.society,
        color: t.color,
        members: t.members,
        eliminatedInRound: el.roundNumber,
      });
    }
  }

  const totalPlayedMatches = roundSummaries.reduce((sum, rs) => sum + rs.playedMatches, 0);
  const totalScheduledMatches = roundSummaries.reduce((sum, rs) => sum + rs.totalMatches, 0);

  // Podium entries compatible with WinnerCelebration (reveal order: 3rd -> 2nd -> 1st)
  const podiumTop = placements.slice(0, 3);
  const podiumEntries = [...podiumTop]
    .sort((a, b) => b.rank - a.rank)
    .map((p) => ({
      slot: p.rank,
      rank: p.rank,
      groupId: p.teamId,
      name: p.name,
      subtitle: p.society || null,
      points: null,
      members: (p.members || []).map((mName, mIdx) => ({
        id: `${p.teamId}_m_${mIdx}`,
        name: mName,
      })),
      isWinner: p.rank === 1,
    }));

  return {
    teamsById,
    roundSummaries,
    activeRoundSummary,
    isFinished,
    winnerTeamId,
    runnerUpTeamId,
    placements,
    podiumEntries,
    totalPlayedMatches,
    totalScheduledMatches,
    resultsSealed: Boolean(isFinished && !state.winnerRevealed),
  };
}
