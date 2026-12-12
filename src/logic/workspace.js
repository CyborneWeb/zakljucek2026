/**
 * Extensible multi-tournament workspace store and tournament-type registry
 * for PGD Trebija organizator.
 *
 * Pure logic kept independent from React so it is thoroughly unit-testable
 * and easy to extend with new tournament formats (knockout, group+playoffs, league, etc.).
 */

import {
  DEFAULT_OFFICIAL_GAMES,
  DEFAULT_GAME_ROUNDS,
  createId,
  createInitialState,
  computeTournamentSummary,
  ensureGroupColors,
  normalizeName,
} from './tournament.js';
import { extractSyncState, validateSyncState } from './sharing.js';
import {
  computeCornholeTournamentSummary,
  createInitialCornholeState,
  normalizeCornholeState,
} from './cornholeTournament.js';

export const WORKSPACE_STORAGE_KEY = 'pgd_trebija_organizator_workspace_v1';
export const LEGACY_STORAGE_KEY = 'pgd_trebija_gamenight_state_v1';
export const WORKSPACE_VERSION = 1;

export const DEFAULT_TOURNAMENT_TYPE_ID = 'game-night-round-robin';
export const CORNHOLE_TOURNAMENT_TYPE_ID = 'cornhole-tournament';

/**
 * Registry of supported & planned tournament formats.
 * Adding a new format later only requires flipping `available: true` and wiring
 * its dedicated tournament view/engine into the workspace shell.
 */
export const TOURNAMENT_TYPES = [
  {
    id: 'game-night-round-robin',
    icon: '🔥',
    available: true,
    supportsOfficialPreset: true,
  },
  {
    id: 'cornhole-tournament',
    icon: '🎯',
    available: true,
    supportsOfficialPreset: false,
  },
  {
    id: 'knockout-bracket',
    icon: '🏆',
    available: false,
    supportsOfficialPreset: false,
  },
  {
    id: 'groups-playoffs',
    icon: '⚡',
    available: false,
    supportsOfficialPreset: false,
  },
];

export function getTournamentType(typeId) {
  return (
    TOURNAMENT_TYPES.find((t) => t.id === typeId) ||
    TOURNAMENT_TYPES.find((t) => t.id === DEFAULT_TOURNAMENT_TYPE_ID)
  );
}

export function isAvailableTournamentType(typeId) {
  const type = TOURNAMENT_TYPES.find((t) => t.id === typeId);
  return Boolean(type && type.available);
}

/**
 * Normalize legacy official game naming and ensure every group has a vibrant color.
 */
export function normalizeTournamentState(state) {
  const synced = extractSyncState(state);
  return {
    ...synced,
    groups: ensureGroupColors(synced.groups),
    games: synced.games.map((g) =>
      g.id === 'kegljanje-s-cevjo' && g.name === 'Gasilsko kegljanje s cevjo'
        ? { ...g, name: 'Kegljanje' }
        : g
    ),
  };
}

/**
 * Create a new saved tournament record.
 */
export function createTournamentRecord({
  name,
  typeId = DEFAULT_TOURNAMENT_TYPE_ID,
  preloadOfficialGames = true,
  initialState = null,
  now = Date.now(),
} = {}) {
  const cleanType = isAvailableTournamentType(typeId) ? typeId : DEFAULT_TOURNAMENT_TYPE_ID;
  const cleanName = normalizeName(name) || 'Nov turnir';

  let baseState;
  if (cleanType === CORNHOLE_TOURNAMENT_TYPE_ID) {
    baseState = initialState ? normalizeCornholeState(initialState) : createInitialCornholeState();
  } else if (initialState) {
    baseState = normalizeTournamentState(initialState);
  } else {
    baseState = createInitialState();
    if (!preloadOfficialGames) {
      baseState = {
        ...baseState,
        games: [],
        gameRounds: { ...DEFAULT_GAME_ROUNDS },
      };
    } else {
      baseState = {
        ...baseState,
        games: DEFAULT_OFFICIAL_GAMES.map((g) => ({ ...g })),
      };
    }
  }

  return {
    id: createId('trn'),
    name: cleanName,
    typeId: cleanType,
    archived: false,
    createdAt: now,
    updatedAt: now,
    state: baseState,
  };
}

/**
 * Determine a tournament's lifecycle status:
 * - 'archived': archived by the host
 * - 'finished': locked and winner decided & revealed
 * - 'in_progress': locked and actively running (not yet finished/revealed)
 * - 'draft': not locked yet (setup phase)
 */
export function getTournamentStatusInfo(tournament) {
  if (!tournament || !tournament.state) {
    return {
      status: 'draft',
      inProgress: false,
      memberCount: 0,
      gameCount: 0,
      groupCount: 0,
      playedMatches: 0,
      totalMatches: 0,
      winnerName: null,
    };
  }

  const st = tournament.state;

  if (tournament.typeId === CORNHOLE_TOURNAMENT_TYPE_ID) {
    const chSum = computeCornholeTournamentSummary(st);
    const winnerRevealed = Boolean(chSum.winnerTeamId && st.winnerRevealed);
    const winnerName =
      winnerRevealed && chSum.winnerTeamId
        ? chSum.teamsById.get(chSum.winnerTeamId)?.name || null
        : null;

    let status = 'draft';
    if (tournament.archived) {
      status = 'archived';
    } else if (st.started && winnerRevealed) {
      status = 'finished';
    } else if (st.started) {
      status = 'in_progress';
    }

    return {
      status,
      inProgress: status === 'in_progress',
      memberCount: (st.teams || []).reduce((acc, t) => acc + (t.members?.length || 0), 0),
      gameCount: 1,
      groupCount: (st.teams || []).length,
      playedMatches: chSum.totalPlayedMatches,
      totalMatches: chSum.totalScheduledMatches,
      winnerName,
    };
  }

  const summary = computeTournamentSummary(st);
  const groupsById = new Map((st.groups || []).map((g) => [g.id, g]));
  const winnerRevealed = Boolean(summary.winnerId && st.winnerRevealed);
  const winnerName =
    winnerRevealed && summary.winnerId ? groupsById.get(summary.winnerId)?.name || null : null;

  let status = 'draft';
  if (tournament.archived) {
    status = 'archived';
  } else if (st.locked && winnerRevealed) {
    status = 'finished';
  } else if (st.locked) {
    status = 'in_progress';
  }

  return {
    status,
    inProgress: status === 'in_progress',
    memberCount: (st.members || []).length,
    gameCount: (st.games || []).length,
    groupCount: (st.groups || []).length,
    playedMatches: summary.totalPlayedMatches,
    totalMatches: summary.totalRegularMatches,
    winnerName,
  };
}

/**
 * Determine whether switching between tournaments or changing tournament format is locked.
 * Switching is blocked while live sharing is active OR while the currently open tournament
 * is actively in progress (locked and not yet finished/revealed).
 */
export function getWorkspaceSwitchLock(activeTournament, { hostSharingActive = false } = {}) {
  if (hostSharingActive) {
    return { locked: true, reason: 'sharing' };
  }
  if (activeTournament) {
    const info = getTournamentStatusInfo(activeTournament);
    if (info.inProgress) {
      return { locked: true, reason: 'in_progress' };
    }
  }
  return { locked: false, reason: null };
}

/**
 * Create a fresh default workspace containing one starter tournament.
 */
export function createDefaultWorkspace(defaultName = 'Zaključek operative 2026', now = Date.now()) {
  const starter = createTournamentRecord({
    name: defaultName,
    typeId: DEFAULT_TOURNAMENT_TYPE_ID,
    preloadOfficialGames: true,
    now,
  });
  return {
    version: WORKSPACE_VERSION,
    activeTournamentId: null, // Land on the Hub so user sees all tournaments & formats
    tournaments: [starter],
  };
}

/**
 * Validate and normalize a parsed workspace object from storage.
 */
export function validateWorkspace(candidate) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { valid: false, error: 'Workspace must be an object' };
  }
  if (!Array.isArray(candidate.tournaments)) {
    return { valid: false, error: 'Missing tournaments array' };
  }

  const tournaments = [];
  for (const item of candidate.tournaments) {
    if (!item || typeof item !== 'object' || typeof item.id !== 'string') continue;
    const typeId = isAvailableTournamentType(item.typeId)
      ? item.typeId
      : DEFAULT_TOURNAMENT_TYPE_ID;

    let normalizedState = null;
    if (typeId === CORNHOLE_TOURNAMENT_TYPE_ID) {
      if (!item.state || typeof item.state !== 'object' || !Array.isArray(item.state.teams)) {
        continue;
      }
      normalizedState = normalizeCornholeState(item.state);
    } else {
      const stateCheck = validateSyncState(item.state);
      if (!stateCheck.valid) continue;
      normalizedState = normalizeTournamentState(stateCheck.state);
    }

    tournaments.push({
      id: item.id,
      name: normalizeName(item.name) || 'Turnir',
      typeId,
      archived: Boolean(item.archived),
      createdAt: Number.isFinite(Number(item.createdAt)) ? Number(item.createdAt) : Date.now(),
      updatedAt: Number.isFinite(Number(item.updatedAt)) ? Number(item.updatedAt) : Date.now(),
      state: normalizedState,
    });
  }

  const activeId =
    typeof candidate.activeTournamentId === 'string' &&
    tournaments.some((t) => t.id === candidate.activeTournamentId)
      ? candidate.activeTournamentId
      : null;

  return {
    valid: true,
    workspace: {
      version: WORKSPACE_VERSION,
      activeTournamentId: activeId,
      tournaments,
    },
  };
}

/**
 * Migrate a legacy single-tournament storage payload into the new multi-tournament workspace.
 */
export function migrateLegacyStateToWorkspace(
  legacyParsed,
  defaultName = 'Zaključek operative 2026',
  now = Date.now()
) {
  const validated = validateSyncState(legacyParsed);
  if (!validated.valid) return null;

  const migrated = createTournamentRecord({
    name: normalizeName(legacyParsed?.tournamentName) || defaultName,
    typeId: DEFAULT_TOURNAMENT_TYPE_ID,
    initialState: validated.state,
    now,
  });

  // If the legacy tournament was already actively running, open directly into it
  const info = getTournamentStatusInfo(migrated);
  return {
    version: WORKSPACE_VERSION,
    activeTournamentId: info.inProgress ? migrated.id : null,
    tournaments: [migrated],
  };
}

/**
 * Pure workspace state transformers.
 */
export function addTournamentToWorkspace(workspace, record, { openImmediately = true } = {}) {
  return {
    ...workspace,
    activeTournamentId: openImmediately ? record.id : workspace.activeTournamentId,
    tournaments: [record, ...(workspace.tournaments || [])],
  };
}

export function updateTournamentInWorkspace(workspace, tournamentId, updater, now = Date.now()) {
  return {
    ...workspace,
    tournaments: (workspace.tournaments || []).map((t) => {
      if (t.id !== tournamentId) return t;
      const updated = typeof updater === 'function' ? updater(t) : { ...t, ...updater };
      return { ...updated, updatedAt: now };
    }),
  };
}

export function duplicateTournamentInWorkspace(
  workspace,
  sourceId,
  copySuffix = '(kopija)',
  now = Date.now()
) {
  const src = (workspace.tournaments || []).find((t) => t.id === sourceId);
  if (!src) return workspace;

  if (src.typeId === CORNHOLE_TOURNAMENT_TYPE_ID) {
    const freshCornhole = {
      ...createInitialCornholeState(),
      teams: (src.state.teams || []).map((t) => ({
        ...t,
        members: [...(t.members || [])],
      })),
      scoring: { ...(src.state.scoring || {}) },
    };
    const clone = createTournamentRecord({
      name: `${src.name} ${copySuffix}`.trim(),
      typeId: CORNHOLE_TOURNAMENT_TYPE_ID,
      initialState: freshCornhole,
      now,
    });
    return addTournamentToWorkspace(workspace, clone, { openImmediately: false });
  }

  // Duplicate copies setup (members, games, scoring, rounds) with a clean fresh tournament
  const freshState = {
    ...createInitialState(),
    members: (src.state.members || []).map((m) => ({ ...m })),
    games: (src.state.games || []).map((g) => ({ ...g })),
    groupSize: src.state.groupSize,
    leftoverMode: src.state.leftoverMode,
    scoring: { ...src.state.scoring },
    gameRounds: { ...(src.state.gameRounds || DEFAULT_GAME_ROUNDS) },
  };

  const clone = createTournamentRecord({
    name: `${src.name} ${copySuffix}`.trim(),
    typeId: src.typeId,
    initialState: freshState,
    now,
  });

  return addTournamentToWorkspace(workspace, clone, { openImmediately: false });
}

export function setTournamentArchived(workspace, tournamentId, archived, now = Date.now()) {
  const next = updateTournamentInWorkspace(
    workspace,
    tournamentId,
    (t) => ({ ...t, archived: Boolean(archived) }),
    now
  );
  // If archiving the currently viewed tournament, return to the hub
  if (archived && next.activeTournamentId === tournamentId) {
    return { ...next, activeTournamentId: null };
  }
  return next;
}

export function deleteTournamentFromWorkspace(workspace, tournamentId) {
  const remaining = (workspace.tournaments || []).filter((t) => t.id !== tournamentId);
  const nextActive =
    workspace.activeTournamentId === tournamentId ? null : workspace.activeTournamentId;
  return {
    ...workspace,
    activeTournamentId: nextActive,
    tournaments: remaining,
  };
}
