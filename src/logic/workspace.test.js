import { describe, it, expect } from 'vitest';
import {
  CORNHOLE_TOURNAMENT_TYPE_ID,
  DEFAULT_TOURNAMENT_TYPE_ID,
  TOURNAMENT_TYPES,
  addTournamentToWorkspace,
  createDefaultWorkspace,
  createTournamentRecord,
  deleteTournamentFromWorkspace,
  duplicateTournamentInWorkspace,
  getTournamentStatusInfo,
  getWorkspaceSwitchLock,
  migrateLegacyStateToWorkspace,
  setTournamentArchived,
  validateWorkspace,
} from './workspace.js';
import { createInitialState, matchKey } from './tournament.js';
import {
  addCornholeTeam,
  finalizeCornholeRound,
  setCornholeMatchResult,
  startCornholeTournament,
} from './cornholeTournament.js';
import { extractSyncState, validateSyncState } from './sharing.js';

describe('Multi-tournament workspace & tournament types registry', () => {
  it('exposes an extensible tournament types registry with game-night-round-robin active', () => {
    expect(TOURNAMENT_TYPES.length).toBeGreaterThanOrEqual(4);
    const active = TOURNAMENT_TYPES.find((t) => t.id === DEFAULT_TOURNAMENT_TYPE_ID);
    expect(active).toBeDefined();
    expect(active.available).toBe(true);
  });

  it('creates starter workspace and supports creating, duplicating, archiving, and deleting tournaments', () => {
    const ws = createDefaultWorkspace('Zaključek operative 2026', 1000);
    expect(ws.tournaments).toHaveLength(1);
    expect(ws.activeTournamentId).toBeNull();

    const custom = createTournamentRecord({
      name: 'Spomladanski turnir',
      preloadOfficialGames: false,
      now: 2000,
    });
    expect(custom.state.games).toEqual([]);

    const ws2 = addTournamentToWorkspace(ws, custom, { openImmediately: true });
    expect(ws2.tournaments).toHaveLength(2);
    expect(ws2.activeTournamentId).toBe(custom.id);

    const ws3 = duplicateTournamentInWorkspace(ws2, ws.tournaments[0].id, '(kopija)', 3000);
    expect(ws3.tournaments).toHaveLength(3);
    expect(ws3.tournaments[0].name).toBe('Zaključek operative 2026 (kopija)');
    expect(ws3.tournaments[0].state.locked).toBe(false);

    const ws4 = setTournamentArchived(ws3, custom.id, true, 4000);
    expect(ws4.activeTournamentId).toBeNull();
    expect(ws4.tournaments.find((t) => t.id === custom.id).archived).toBe(true);

    const ws5 = deleteTournamentFromWorkspace(ws4, custom.id);
    expect(ws5.tournaments).toHaveLength(2);
  });

  it('locks tournament switching when active tournament is in progress or live sharing is active', () => {
    const draft = createTournamentRecord({ name: 'Priprava' });
    expect(getTournamentStatusInfo(draft).status).toBe('draft');
    expect(getWorkspaceSwitchLock(draft)).toEqual({ locked: false, reason: null });

    // Live sharing always locks switching
    expect(getWorkspaceSwitchLock(draft, { hostSharingActive: true })).toEqual({
      locked: true,
      reason: 'sharing',
    });

    // Locked tournament with unfinished matches -> in_progress -> locks switching
    const running = {
      ...draft,
      state: {
        ...draft.state,
        members: [
          { id: 'm1', name: 'Ana' },
          { id: 'm2', name: 'Bojan' },
        ],
        groups: [
          { id: 'g1', name: 'Skupina 1', color: '#EF4444', memberIds: ['m1'] },
          { id: 'g2', name: 'Skupina 2', color: '#3B82F6', memberIds: ['m2'] },
        ],
        games: [{ id: 'cornhole', name: 'Cornhole' }],
        locked: true,
        results: {},
        winnerRevealed: false,
      },
    };
    expect(getTournamentStatusInfo(running).status).toBe('in_progress');
    expect(getWorkspaceSwitchLock(running)).toEqual({
      locked: true,
      reason: 'in_progress',
    });

    // Once finished and winner revealed -> status becomes 'finished' -> switching unlocks!
    const finished = {
      ...running,
      state: {
        ...running.state,
        results: { cornhole: { [matchKey('g1', 'g2')]: 'g1' } },
        winnerRevealed: true,
      },
    };
    const info = getTournamentStatusInfo(finished);
    expect(info.status).toBe('finished');
    expect(info.winnerName).toBe('Skupina 1');
    expect(getWorkspaceSwitchLock(finished)).toEqual({ locked: false, reason: null });
  });

  it('migrates legacy single-tournament localStorage data cleanly', () => {
    const legacy = {
      ...createInitialState(),
      members: [{ id: 'm1', name: 'Matic' }],
      locked: false,
    };
    const ws = migrateLegacyStateToWorkspace(legacy, 'Zaključek operative 2026', 5000);
    expect(ws).not.toBeNull();
    expect(ws.tournaments).toHaveLength(1);
    expect(ws.tournaments[0].state.members).toEqual([{ id: 'm1', name: 'Matic' }]);

    const checked = validateWorkspace(ws);
    expect(checked.valid).toBe(true);
    expect(checked.workspace.tournaments).toHaveLength(1);
  });

  it('creates, locks while running, finishes, duplicates, and syncs a Cornhole tournament', () => {
    let trn = createTournamentRecord({
      name: 'Občinski Cornhole 2026',
      typeId: CORNHOLE_TOURNAMENT_TYPE_ID,
    });
    expect(trn.typeId).toBe(CORNHOLE_TOURNAMENT_TYPE_ID);
    expect(getTournamentStatusInfo(trn).status).toBe('draft');
    expect(getWorkspaceSwitchLock(trn).locked).toBe(false);

    let st = addCornholeTeam(trn.state, { name: 'PGD Trebija', society: 'PGD Trebija' }).nextState;
    st = addCornholeTeam(st, { name: 'PGD Poljane', society: 'PGD Poljane' }).nextState;
    st = startCornholeTournament(st).nextState;
    trn = { ...trn, state: st };

    expect(getTournamentStatusInfo(trn).status).toBe('in_progress');
    expect(getWorkspaceSwitchLock(trn)).toEqual({ locked: true, reason: 'in_progress' });

    // Round-trip sync validation for Cornhole tournament snapshots
    const syncPayload = extractSyncState({
      ...trn.state,
      tournamentName: trn.name,
      tournamentTypeId: trn.typeId,
    });
    const validated = validateSyncState(syncPayload);
    expect(validated.valid).toBe(true);
    expect(validated.state.tournamentTypeId).toBe(CORNHOLE_TOURNAMENT_TYPE_ID);
    expect(validated.state.teams).toHaveLength(2);

    // Finish Final and reveal winner -> unlocks switching!
    const [a, b] = st.teams;
    const rndId = st.rounds[0].id;
    st = setCornholeMatchResult(st, rndId, matchKey(a.id, b.id), { winner: a.id });
    st = finalizeCornholeRound(st, rndId).nextState;
    st = { ...st, winnerRevealed: true };
    trn = { ...trn, state: st };

    const info = getTournamentStatusInfo(trn);
    expect(info.status).toBe('finished');
    expect(info.winnerName).toBe('PGD Trebija');
    expect(getWorkspaceSwitchLock(trn).locked).toBe(false);
  });
});
