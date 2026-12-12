import { describe, it, expect } from 'vitest';
import {
  addCornholeTeam,
  addNextSuddenDeathRound,
  computeCornholeTournamentSummary,
  createInitialCornholeState,
  evaluateLastPlaceTieBreaker,
  finalizeCornholeRound,
  releaseCornholeMatch,
  setCornholeMatchResult,
  setDuelTieBreakerWinner,
  setSuddenDeathThrowScore,
  startCornholeMatch,
  startCornholeTournament,
  startLastPlaceTieBreaker,
} from './cornholeTournament.js';
import { matchKey } from './tournament.js';

function make4TeamState() {
  let state = createInitialCornholeState();
  state = addCornholeTeam(state, { name: 'Trebija 1', society: 'PGD Trebija', members: ['Matic', 'Jan'] }).nextState;
  state = addCornholeTeam(state, { name: 'Poljane A', society: 'PGD Poljane', members: ['Luka'] }).nextState;
  state = addCornholeTeam(state, { name: 'Gorenja vas', society: 'PGD Gorenja vas' }).nextState;
  state = addCornholeTeam(state, { name: 'Sovodenj', society: 'PGD Sovodenj' }).nextState;
  return state;
}

describe('Cornhole municipal elimination-round-robin tournament engine', () => {
  it('blocks duplicate/empty team names and requires at least 2 teams to start', () => {
    let state = createInitialCornholeState();
    expect(addCornholeTeam(state, { name: '   ' }).ok).toBe(false);
    expect(startCornholeTournament(state).ok).toBe(false);

    const r1 = addCornholeTeam(state, { name: 'PGD Trebija' });
    expect(r1.ok).toBe(true);
    expect(r1.team.color).toMatch(/^#[0-9A-F]{6}$/i);
    state = r1.nextState;

    expect(addCornholeTeam(state, { name: 'pgd trebija' }).ok).toBe(false);
    expect(startCornholeTournament(state).ok).toBe(false);
  });

  it('runs a full 4-team survival tournament through Round 1 -> Semifinal (3rd place) -> Finale (1st & 2nd)', () => {
    let state = startCornholeTournament(make4TeamState()).nextState;
    const [t1, t2, t3, t4] = state.teams;

    // Round 1: 4 teams -> 6 matches. t4 loses all 3 -> strictly last place (4th)
    const r1Id = state.rounds[0].id;
    let sum = computeCornholeTournamentSummary(state);
    expect(sum.activeRoundSummary.totalMatches).toBe(6);
    expect(sum.activeRoundSummary.remainingMatches).toHaveLength(6);

    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t2.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t3.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t4.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t2.id, t3.id), { winner: t2.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t2.id, t4.id), { winner: t2.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t3.id, t4.id), { winner: t3.id });

    sum = computeCornholeTournamentSummary(state);
    expect(sum.activeRoundSummary.remainingMatches).toHaveLength(0);
    expect(sum.activeRoundSummary.readyToEliminateTeamId).toBe(t4.id);

    const fin1 = finalizeCornholeRound(state, r1Id);
    expect(fin1.ok).toBe(true);
    expect(fin1.eliminatedTeamId).toBe(t4.id);
    expect(fin1.eliminatedRank).toBe(4);
    state = fin1.nextState;

    // Round 2 (Semifinal): 3 teams -> 3 matches. t3 loses both -> 3rd place!
    expect(state.rounds).toHaveLength(2);
    const r2Id = state.rounds[1].id;
    expect(state.rounds[1].teamIds).toEqual([t1.id, t2.id, t3.id]);
    expect(state.rounds[1].isFinal).toBe(false);

    state = setCornholeMatchResult(state, r2Id, matchKey(t1.id, t2.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r2Id, matchKey(t1.id, t3.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r2Id, matchKey(t2.id, t3.id), { winner: t2.id });

    const fin2 = finalizeCornholeRound(state, r2Id);
    expect(fin2.ok).toBe(true);
    expect(fin2.eliminatedTeamId).toBe(t3.id);
    expect(fin2.eliminatedRank).toBe(3);
    state = fin2.nextState;

    // Round 3 (FINALE): 2 teams -> t2 upsets t1 in the Final!
    expect(state.rounds).toHaveLength(3);
    const finalRnd = state.rounds[2];
    expect(finalRnd.isFinal).toBe(true);
    expect(finalRnd.teamIds).toEqual([t1.id, t2.id]);

    state = setCornholeMatchResult(state, finalRnd.id, matchKey(t1.id, t2.id), {
      winner: t2.id,
      scoreA: 11,
      scoreB: 15,
    });
    const fin3 = finalizeCornholeRound(state, finalRnd.id, 9999);
    expect(fin3.ok).toBe(true);
    expect(fin3.finished).toBe(true);
    state = fin3.nextState;

    const finalSum = computeCornholeTournamentSummary(state);
    expect(finalSum.isFinished).toBe(true);
    expect(finalSum.winnerTeamId).toBe(t2.id);
    expect(finalSum.runnerUpTeamId).toBe(t1.id);
    expect(finalSum.placements.map((p) => [p.rank, p.teamId])).toEqual([
      [1, t2.id],
      [2, t1.id],
      [3, t3.id],
      [4, t4.id],
    ]);
    // Podium order for celebration reveal: 3rd -> 2nd -> 1st
    expect(finalSum.podiumEntries.map((e) => e.rank)).toEqual([3, 2, 1]);
  });

  it('resolves a 2-team last-place tie via decisive duel (and disallows duel for 3-way tie)', () => {
    let state = startCornholeTournament(make4TeamState()).nextState;
    const [t1, t2, t3, t4] = state.teams;
    const r1Id = state.rounds[0].id;

    // t1 & t2 beat t3 & t4; t3 & t4 draw -> t3 and t4 tied at bottom (1 pt each)
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t2.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t3.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t4.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t2.id, t3.id), { winner: t2.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t2.id, t4.id), { winner: t2.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t3.id, t4.id), { winner: 'draw' });

    let sum = computeCornholeTournamentSummary(state);
    expect(sum.activeRoundSummary.needsLastPlaceTieBreaker).toBe(true);
    expect(sum.activeRoundSummary.canUseDuelTieBreaker).toBe(true);
    expect(sum.activeRoundSummary.bottomTeamIds).toEqual([t3.id, t4.id]);

    state = startLastPlaceTieBreaker(state, r1Id, 'duel');
    state = setDuelTieBreakerWinner(state, r1Id, t4.id);

    sum = computeCornholeTournamentSummary(state);
    expect(sum.activeRoundSummary.readyToEliminateTeamId).toBe(t3.id);
  });

  it('resolves multi-team sudden death across multiple rounds until everyone throws and one lowest team remains', () => {
    let state = startCornholeTournament(make4TeamState()).nextState;
    const [t1, t2, t3, t4] = state.teams;
    const r1Id = state.rounds[0].id;

    // t1 wins all 3; t2 beats t3, t3 beats t4, t4 beats t2 -> 3-way tie at bottom (2 pts each)!
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t2.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t3.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t1.id, t4.id), { winner: t1.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t2.id, t3.id), { winner: t2.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t3.id, t4.id), { winner: t3.id });
    state = setCornholeMatchResult(state, r1Id, matchKey(t2.id, t4.id), { winner: t4.id });

    let sum = computeCornholeTournamentSummary(state);
    expect(sum.activeRoundSummary.bottomTeamIds).toHaveLength(3);
    // Duel is NOT allowed when 3 teams are tied!
    expect(sum.activeRoundSummary.canUseDuelTieBreaker).toBe(false);
    const ignoredDuel = startLastPlaceTieBreaker(state, r1Id, 'duel');
    expect(ignoredDuel.rounds[0].tieBreaker).toBeNull();

    // Start Sudden Death
    state = startLastPlaceTieBreaker(state, r1Id, 'sudden-death');

    // SD Round 1: t2 throws 3, t3 throws 0, t4 hasn't thrown yet -> NOT resolved yet!
    state = setSuddenDeathThrowScore(state, r1Id, 1, t2.id, 3);
    state = setSuddenDeathThrowScore(state, r1Id, 1, t3.id, 0);
    let eval1 = evaluateLastPlaceTieBreaker(state.rounds[0].tieBreaker);
    expect(eval1.resolved).toBe(false);
    expect(eval1.needsNextSdRound).toBe(false);

    // t4 throws 0 -> t2 (3 pts) is SAFE! t3 & t4 tied at 0 -> need SD Round 2!
    state = setSuddenDeathThrowScore(state, r1Id, 1, t4.id, 0);
    eval1 = evaluateLastPlaceTieBreaker(state.rounds[0].tieBreaker);
    expect(eval1.resolved).toBe(false);
    expect(eval1.safeTeamIds).toEqual([t2.id]);
    expect(eval1.atRiskTeamIds).toEqual([t3.id, t4.id]);
    expect(eval1.needsNextSdRound).toBe(true);

    // SD Round 2: both t3 and t4 score 1 -> still tied! Need SD Round 3!
    state = addNextSuddenDeathRound(state, r1Id);
    state = setSuddenDeathThrowScore(state, r1Id, 2, t3.id, 1);
    state = setSuddenDeathThrowScore(state, r1Id, 2, t4.id, 1);
    let eval2 = evaluateLastPlaceTieBreaker(state.rounds[0].tieBreaker);
    expect(eval2.resolved).toBe(false);
    expect(eval2.needsNextSdRound).toBe(true);

    // SD Round 3: t3 scores 3 (hole!), t4 scores 1 (board) -> t3 survives, t4 is eliminated!
    state = addNextSuddenDeathRound(state, r1Id);
    state = setSuddenDeathThrowScore(state, r1Id, 3, t3.id, 3);
    state = setSuddenDeathThrowScore(state, r1Id, 3, t4.id, 1);
    const eval3 = evaluateLastPlaceTieBreaker(state.rounds[0].tieBreaker);
    expect(eval3.resolved).toBe(true);
    expect(eval3.eliminatedTeamId).toBe(t4.id);

    sum = computeCornholeTournamentSummary(state);
    expect(sum.activeRoundSummary.readyToEliminateTeamId).toBe(t4.id);
  });

  it('tracks in-progress matches and rearranges free-team matches to the top', () => {
    let state = startCornholeTournament(make4TeamState()).nextState;
    const [t1, t2, t3, t4] = state.teams;
    const r1Id = state.rounds[0].id;

    // Start T1 vs T2 -> T3 vs T4 is the only match where both teams are free!
    const k12 = matchKey(t1.id, t2.id);
    const k34 = matchKey(t3.id, t4.id);
    const k13 = matchKey(t1.id, t3.id);

    state = startCornholeMatch(state, r1Id, k12);
    let rs = computeCornholeTournamentSummary(state).activeRoundSummary;
    expect(rs.activeMatches.map((m) => m.key)).toEqual([k12]);
    expect(rs.freeMatches.map((m) => m.key)).toEqual([k34]);
    expect(rs.waitingMatches).toHaveLength(4);
    // Ordered remainingMatches puts active first, then free-team match, then waiting matches
    expect(rs.remainingMatches[0].key).toBe(k12);
    expect(rs.remainingMatches[1].key).toBe(k34);

    // Attempting to start T1 vs T3 while T1 is busy must be ignored
    state = startCornholeMatch(state, r1Id, k13);
    rs = computeCornholeTournamentSummary(state).activeRoundSummary;
    expect(rs.activeMatches.map((m) => m.key)).toEqual([k12]);

    // Starting T3 vs T4 simultaneously succeeds (both teams are free)
    state = startCornholeMatch(state, r1Id, k34);
    rs = computeCornholeTournamentSummary(state).activeRoundSummary;
    expect(rs.activeMatches.map((m) => m.key)).toEqual([k12, k34]);
    expect(rs.freeMatches).toHaveLength(0);
    expect(rs.waitingMatches).toHaveLength(4);

    // Recording a result for T1 vs T2 automatically clears it from in-progress and frees T1 & T2
    state = setCornholeMatchResult(state, r1Id, k12, { winner: t1.id });
    rs = computeCornholeTournamentSummary(state).activeRoundSummary;
    expect(rs.activeMatches.map((m) => m.key)).toEqual([k34]);
    // Still 0 free matches because every remaining match involves T3 or T4
    expect(rs.freeMatches).toHaveLength(0);

    // Releasing T3 vs T4 frees everyone immediately
    state = releaseCornholeMatch(state, r1Id, k34);
    rs = computeCornholeTournamentSummary(state).activeRoundSummary;
    expect(rs.activeMatches).toHaveLength(0);
    expect(rs.freeMatches).toHaveLength(5);
    expect(rs.waitingMatches).toHaveLength(0);
  });
});
