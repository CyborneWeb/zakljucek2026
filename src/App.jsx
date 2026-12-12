import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LazyMotion, MotionConfig, domAnimation, m } from 'motion/react';
import { STRINGS } from './strings.sl.js';
import {
  DEFAULT_OFFICIAL_GAMES,
  addLateGroup,
  addLateMemberToGroup,
  createId,
  createInitialState,
  computeTournamentSummary,
  ensureGroupColors,
  getOfficialGameRuleKey,
  matchKey,
  moveMemberToGroup,
  pickTieBreakerGame,
  pruneEmptyGroups,
  renameGroup,
  resolveTieBreakerVotes,
  sortByNameSl,
  splitIntoGroups,
} from './logic/tournament.js';
import { computeMatchupSuggestions } from './logic/scheduler.js';
import {
  decodeSnapshotFromHashData,
  extractSyncState,
  parseRouteFromLocation,
  validateSyncState,
} from './logic/sharing.js';
import { buildPodiumEntries, isResultsSealed } from './logic/podium.js';
import { openOrDownloadGroupsPdf } from './logic/groupsPdf.js';
import {
  CORNHOLE_TOURNAMENT_TYPE_ID,
  LEGACY_STORAGE_KEY,
  WORKSPACE_STORAGE_KEY,
  addTournamentToWorkspace,
  createDefaultWorkspace,
  createTournamentRecord,
  deleteTournamentFromWorkspace,
  duplicateTournamentInWorkspace,
  getTournamentType,
  getWorkspaceSwitchLock,
  migrateLegacyStateToWorkspace,
  setTournamentArchived,
  updateTournamentInWorkspace,
  validateWorkspace,
} from './logic/workspace.js';
import {
  addCornholeTeam,
  addNextSuddenDeathRound,
  clearLastPlaceTieBreaker,
  computeCornholeTournamentSummary,
  createInitialCornholeState,
  finalizeCornholeRound,
  importCornholeRegistrations,
  normalizeCornholeState,
  releaseCornholeMatch,
  removeCornholeTeam,
  resetCornholeProgress,
  setCornholeMatchResult,
  setDuelTieBreakerWinner,
  setSuddenDeathThrowScore,
  startCornholeMatch,
  startCornholeTournament,
  startLastPlaceTieBreaker,
  updateCornholeTeam,
} from './logic/cornholeTournament.js';
import stationLogoUrl from './assets/pgd-logo(1).svg';
import {
  AnimatedNumber,
  useFlip,
  usePrefersReducedMotion,
} from './motion.js';
import { useHost, useSpectator } from './hooks/useSharing.js';
import { useCloudAuth } from './hooks/useCloudAuth.js';
import { useWakeLock } from './hooks/useWakeLock.js';
import { useFullscreen } from './hooks/useFullscreen.js';
import { Header } from './components/Header.jsx';
import { TournamentNavbar } from './components/TournamentNavbar.jsx';
import { TournamentHub, CreateTournamentDialog } from './components/TournamentHub.jsx';
import { CornholeTeamsStep } from './components/CornholeTeamsStep.jsx';
import {
  CornholeResultsView,
  CornholeTournamentView,
} from './components/CornholeTournamentView.jsx';
import { MembersStep } from './components/MembersStep.jsx';
import { GamesStep } from './components/GamesStep.jsx';
import { GroupsStep } from './components/GroupsStep.jsx';
import { TournamentStep } from './components/TournamentStep.jsx';
import { ResultsStep } from './components/ResultsStep.jsx';
import { TieBreakerReel } from './components/TieBreakerReel.jsx';
import { WinnerCelebration } from './components/WinnerCelebration.jsx';
import { SettingsDialog } from './components/SettingsDialog.jsx';
import { ShareDialog, JoinSpectatorDialog, CornerQrWidget } from './components/ShareDialog.jsx';
import { LateArrivalDialog } from './components/LateArrivalDialog.jsx';
import { BonusPointsDialog } from './components/BonusPointsDialog.jsx';
import { RenameGroupDialog } from './components/RenameGroupDialog.jsx';
import { TeamInfoDialog } from './components/TeamInfoDialog.jsx';
import { StationCounterDialog } from './components/StationCounterDialog.jsx';
import { TvModeOverlay } from './components/TvModeOverlay.jsx';
import { PublicRegistrationPage } from './components/PublicRegistrationPage.jsx';
import { CloudSyncDialog } from './components/CloudSyncDialog.jsx';
import { Toast } from './components/ConfirmDialog.jsx';

const ANIM_PREF_KEY = 'pgd_trebija_gamenight_anim_v1';
const WAKE_LOCK_PREF_KEY = 'pgd_trebija_gamenight_wakelock_v1';
const THEME_PREF_KEY = 'pgd_trebija_gamenight_theme_v1';
const MY_TEAM_PREF_KEY = 'pgd_trebija_gamenight_my_team_v1';

const EMPTY_SHARE_FALLBACK = createInitialState();

const STEP_ORDER = ['members', 'games', 'groups', 'tournament', 'results'];
const CORNHOLE_STEP_ORDER = ['teams', 'bracket', 'results'];

const IDLE_SHUFFLE = {
  active: false,
  activeGroupIndex: -1,
  spotlightStage: 'idle', // 'idle' | 'selecting' | 'complete' | 'shrinking'
  revealedGroups: 0,
  totalGroups: 0,
  memberStaggerSec: 0.22,
  shuffleKey: 0,
};

function loadWorkspace() {
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const checked = validateWorkspace(parsed);
      if (checked.valid) return checked.workspace;
    }
    // Seamless one-time migration from legacy single-tournament storage
    const legacyRaw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      const migrated = migrateLegacyStateToWorkspace(
        legacyParsed,
        STRINGS.app.defaultTournamentName
      );
      if (migrated) return migrated;
    }
  } catch {
    // ignore storage parse errors
  }
  return createDefaultWorkspace(STRINGS.app.defaultTournamentName);
}

function loadAnimPreference() {
  try {
    const raw = window.localStorage.getItem(ANIM_PREF_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return true;
}

function loadWakeLockPreference() {
  try {
    const raw = window.localStorage.getItem(WAKE_LOCK_PREF_KEY);
    if (raw === 'false') return false;
    if (raw === 'true') return true;
  } catch {
    // ignore storage errors
  }
  return true;
}

function loadThemePreference() {
  try {
    const raw = window.localStorage.getItem(THEME_PREF_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // ignore storage errors
  }
  return 'dark';
}

function loadMyTeamPreference() {
  try {
    const raw = window.localStorage.getItem(MY_TEAM_PREF_KEY);
    return raw && typeof raw === 'string' ? raw : null;
  } catch {
    return null;
  }
}

function formatTimeSl(timestamp) {
  try {
    return new Date(timestamp).toLocaleTimeString('sl-SI', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function chooseBestSpectatorStep(state) {
  if (!state) return 'members';
  if (state.tournamentTypeId === CORNHOLE_TOURNAMENT_TYPE_ID) {
    const chSum = computeCornholeTournamentSummary(state);
    if (chSum.isFinished) return 'results';
    if (state.started) return 'bracket';
    return 'teams';
  }
  const summary = computeTournamentSummary(state);
  if (summary.winnerId || summary.allRegularMatchesPlayed) return 'results';
  if (state.locked && state.games.length > 0) return 'tournament';
  if (state.groups.length > 0) return 'groups';
  if (state.games.length > 0) return 'games';
  return 'members';
}

export function App() {
  const [route, setRoute] = useState(() =>
    parseRouteFromLocation(window.location, import.meta.env.BASE_URL)
  );
  const [workspace, setWorkspace] = useState(loadWorkspace);
  const [activeStep, setActiveStep] = useState('members');
  const [createTournamentOpen, setCreateTournamentOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [cloudOpen, setCloudOpen] = useState(false);
  const [cloudInitialTab, setCloudInitialTab] = useState('registrations');
  const [lateArrivalOpen, setLateArrivalOpen] = useState(false);
  const [bonusOpen, setBonusOpen] = useState(false);
  const [renamingGroupId, setRenamingGroupId] = useState(null);
  const [inspectedTeamId, setInspectedTeamId] = useState(null);
  const [counterRequest, setCounterRequest] = useState(null); // { gameId, teamAId, teamBId }
  const [tvModeOpen, setTvModeOpen] = useState(false);
  const [myTeamId, setMyTeamId] = useState(loadMyTeamPreference);
  const [toast, setToast] = useState(null);

  const activeTournament = useMemo(
    () =>
      workspace.activeTournamentId
        ? workspace.tournaments.find((t) => t.id === workspace.activeTournamentId) || null
        : null,
    [workspace]
  );

  const hostState = useMemo(
    () =>
      activeTournament
        ? {
            ...activeTournament.state,
            tournamentName: activeTournament.name,
            tournamentTypeId: activeTournament.typeId,
          }
        : null,
    [activeTournament]
  );

  const setHostState = useCallback((updater) => {
    setWorkspace((prev) => {
      if (!prev.activeTournamentId) return prev;
      return updateTournamentInWorkspace(prev, prev.activeTournamentId, (trn) => {
        const nextState = typeof updater === 'function' ? updater(trn.state) : updater;
        return { ...trn, state: nextState };
      });
    });
  }, []);

  const [animationsEnabled, setAnimationsEnabled] = useState(loadAnimPreference);
  const [keepAwakeEnabled, setKeepAwakeEnabled] = useState(loadWakeLockPreference);
  const [theme, setTheme] = useState(loadThemePreference);
  const osReducedMotion = usePrefersReducedMotion();
  const reducedMotion = osReducedMotion || !animationsEnabled;

  // Purely visual animation states (never synced, never block underlying state)
  const [shuffleAnim, setShuffleAnim] = useState(IDLE_SHUFFLE);
  const shuffleTimersRef = useRef([]);

  const [activeSpinEvent, setActiveSpinEvent] = useState(null);
  const lastSeenSpinRef = useRef(hostState?.tieBreakerEvent?.roundId ?? null);

  const [celebrationOpen, setCelebrationOpen] = useState(false);
  const [revealGateDismissed, setRevealGateDismissed] = useState(false);
  const lastSeenWinnerRef = useRef(hostState?.winnerEvent?.timestamp ?? null);

  // Snapshot view state (in-memory only)
  const [snapshotView, setSnapshotView] = useState({
    loading: false,
    valid: false,
    state: null,
    timestamp: null,
  });

  const spectatorInitializedStepRef = useRef(false);

  const cancelShuffleAnimation = useCallback(() => {
    for (const id of shuffleTimersRef.current) {
      window.clearTimeout(id);
    }
    shuffleTimersRef.current = [];
    setShuffleAnim(IDLE_SHUFFLE);
  }, []);

  // Cancel any in-flight shuffle animation when leaving the groups tab or enabling reduced motion
  useEffect(() => {
    if (activeStep !== 'groups' || reducedMotion) {
      cancelShuffleAnimation();
    }
  }, [activeStep, reducedMotion, cancelShuffleAnimation]);

  useEffect(() => cancelShuffleAnimation, [cancelShuffleAnimation]);

  const syncRouteFromLocation = useCallback(() => {
    const next = parseRouteFromLocation(window.location, import.meta.env.BASE_URL);
    setRoute(next);
    spectatorInitializedStepRef.current = false;
    setCelebrationOpen(false);
    setActiveSpinEvent(null);
    cancelShuffleAnimation();
  }, [cancelShuffleAnimation]);

  const navigateToPath = useCallback(
    (routePath) => {
      const basePath = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
      const clean = routePath.startsWith('/') ? routePath : `/${routePath}`;
      const target = `${basePath}${clean}` || '/';
      window.history.pushState({}, '', target);
      syncRouteFromLocation();
    },
    [syncRouteFromLocation]
  );

  // Clean History API + legacy hash routing listener
  useEffect(() => {
    window.addEventListener('popstate', syncRouteFromLocation);
    window.addEventListener('hashchange', syncRouteFromLocation);
    return () => {
      window.removeEventListener('popstate', syncRouteFromLocation);
      window.removeEventListener('hashchange', syncRouteFromLocation);
    };
  }, [syncRouteFromLocation]);

  // Decode URL snapshot whenever entering #/snapshot/<data>
  useEffect(() => {
    if (route.mode !== 'snapshot') return undefined;
    let cancelled = false;
    setSnapshotView({ loading: true, valid: false, state: null, timestamp: null });

    decodeSnapshotFromHashData(route.data).then((decoded) => {
      if (cancelled) return;
      if (decoded.valid) {
        lastSeenWinnerRef.current = decoded.state.winnerEvent?.timestamp ?? null;
        lastSeenSpinRef.current = decoded.state.tieBreakerEvent?.roundId ?? null;
        setSnapshotView({
          loading: false,
          valid: true,
          state: decoded.state,
          timestamp: decoded.timestamp,
        });
        setActiveStep(chooseBestSpectatorStep(decoded.state));
      } else {
        setSnapshotView({ loading: false, valid: false, state: null, timestamp: null });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [route]);

  const showToast = useCallback((message, tone = 'info') => {
    setToast({ message, tone, id: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Persist multi-tournament workspace to localStorage
  useEffect(() => {
    try {
      window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
    } catch {
      // ignore quota errors
    }
  }, [workspace]);

  useEffect(() => {
    try {
      window.localStorage.setItem(ANIM_PREF_KEY, String(animationsEnabled));
    } catch {
      // ignore storage errors
    }
  }, [animationsEnabled]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WAKE_LOCK_PREF_KEY, String(keepAwakeEnabled));
    } catch {
      // ignore storage errors
    }
  }, [keepAwakeEnabled]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'light' ? '#ffffff' : '#181a1f');
    }
    try {
      window.localStorage.setItem(THEME_PREF_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      if (myTeamId) window.localStorage.setItem(MY_TEAM_PREF_KEY, myTeamId);
      else window.localStorage.removeItem(MY_TEAM_PREF_KEY);
    } catch {
      // ignore storage errors
    }
  }, [myTeamId]);

  // Live sharing hooks (lazy-loads PeerJS only when actively used)
  const hostShare = useHost(hostState || EMPTY_SHARE_FALLBACK);
  const spectator = useSpectator(route.mode === 'watch' ? route.code : null, route.mode === 'watch');
  const cloudAuth = useCloudAuth();

  // Block switching between tournaments while one is actively running or sharing live
  const switchLock = useMemo(
    () => getWorkspaceSwitchLock(activeTournament, { hostSharingActive: hostShare.isActive }),
    [activeTournament, hostShare.isActive]
  );

  // Keep the main host device (and active TV display mode) awake
  const shouldKeepAwake =
    tvModeOpen || (route.mode === 'host' && (keepAwakeEnabled || hostShare.isActive));
  const wakeLock = useWakeLock(shouldKeepAwake);

  // Fullscreen display support (desktop, Android mobile/tablet, iPadOS + iOS fallback)
  const fullscreen = useFullscreen();
  const tvEnteredFullscreenRef = useRef(false);
  const handleToggleFullscreen = useCallback(async () => {
    const result = await fullscreen.toggleFullscreen();
    if (result === 'fallback' && !fullscreen.isStandalone) {
      showToast(STRINGS.header.fullscreenIosHint, 'info');
    }
  }, [fullscreen, showToast]);

  const handleOpenTvMode = useCallback(async () => {
    setTvModeOpen(true);
    if (!fullscreen.isFullscreen) {
      tvEnteredFullscreenRef.current = true;
      await fullscreen.enterFullscreen();
    } else {
      tvEnteredFullscreenRef.current = false;
    }
  }, [fullscreen]);

  const handleCloseTvMode = useCallback(async () => {
    setTvModeOpen(false);
    if (tvEnteredFullscreenRef.current) {
      tvEnteredFullscreenRef.current = false;
      await fullscreen.exitFullscreen();
    }
  }, [fullscreen]);

  // Auto-select glanceable tab on first snapshot received as live spectator
  useEffect(() => {
    if (route.mode === 'watch' && spectator.remoteState && !spectatorInitializedStepRef.current) {
      spectatorInitializedStepRef.current = true;
      lastSeenWinnerRef.current = spectator.remoteState.winnerEvent?.timestamp ?? null;
      lastSeenSpinRef.current = spectator.remoteState.tieBreakerEvent?.roundId ?? null;
      setActiveStep(chooseBestSpectatorStep(spectator.remoteState));
    }
  }, [route.mode, spectator.remoteState]);

  const readOnly = route.mode !== 'host';
  const activeState =
    route.mode === 'host'
      ? hostState
      : route.mode === 'watch'
        ? spectator.remoteState
        : route.mode === 'snapshot'
          ? snapshotView.state
          : null;

  const handleExportGroupsPdf = useCallback(async () => {
    if (!activeState || !activeState.groups.length) return;
    try {
      await openOrDownloadGroupsPdf({
        groups: activeState.groups,
        members: activeState.members,
        groupSize: activeState.groupSize,
        logoUrl: stationLogoUrl,
        tournamentName: activeState.tournamentName || activeTournament?.name || STRINGS.app.title,
      });
    } catch (err) {
      console.error('Groups PDF export failed:', err);
      showToast(STRINGS.groups.printGroupsPdfError, 'error');
    }
  }, [activeState, activeTournament?.name, showToast]);

  const isCornholeMode = activeState?.tournamentTypeId === CORNHOLE_TOURNAMENT_TYPE_ID;

  const summary = useMemo(
    () => (activeState && !isCornholeMode ? computeTournamentSummary(activeState) : null),
    [activeState, isCornholeMode]
  );

  const cornholeSummary = useMemo(
    () => (activeState && isCornholeMode ? computeCornholeTournamentSummary(activeState) : null),
    [activeState, isCornholeMode]
  );

  // Clear local "My Team" if that team no longer exists in the active tournament
  useEffect(() => {
    if (!activeState || isCornholeMode || !myTeamId) return;
    if (activeState.groups.length > 0 && !activeState.groups.some((g) => g.id === myTeamId)) {
      setMyTeamId(null);
    }
  }, [activeState, isCornholeMode, myTeamId]);

  // Turn alert: vibrate & toast when the player's own team newly enters an active match
  const seenMyActiveMatchesRef = useRef({ teamId: null, keys: new Set() });
  useEffect(() => {
    if (!activeState || isCornholeMode || !myTeamId) {
      seenMyActiveMatchesRef.current = { teamId: myTeamId, keys: new Set() };
      return;
    }
    const currentMine = (activeState.activeMatches || []).filter(
      (m) => m.a === myTeamId || m.b === myTeamId
    );
    const currentKeys = new Set(currentMine.map((m) => `${m.gameId}::${m.key}`));

    if (seenMyActiveMatchesRef.current.teamId !== myTeamId) {
      seenMyActiveMatchesRef.current = { teamId: myTeamId, keys: currentKeys };
      return;
    }

    const newlyStarted = currentMine.find(
      (m) => !seenMyActiveMatchesRef.current.keys.has(`${m.gameId}::${m.key}`)
    );
    seenMyActiveMatchesRef.current = { teamId: myTeamId, keys: currentKeys };

    if (newlyStarted) {
      const game = activeState.games.find((g) => g.id === newlyStarted.gameId);
      const oppId = newlyStarted.a === myTeamId ? newlyStarted.b : newlyStarted.a;
      const opp = activeState.groups.find((g) => g.id === oppId);
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate([140, 70, 140]);
        } catch {
          // ignore vibrate failures
        }
      }
      showToast(
        STRINGS.myTeam.turnAlertToast(
          game?.name || STRINGS.common.unknownGame,
          opp?.name || STRINGS.common.unknownGroup
        ),
        'success'
      );
    }
  }, [activeState, myTeamId, showToast]);

  // Trigger cosmetic tie-breaker reel on both host and live spectators
  useEffect(() => {
    const evt = activeState?.tieBreakerEvent;
    if (!evt || !evt.roundId) return;
    if (evt.roundId === lastSeenSpinRef.current) return;
    lastSeenSpinRef.current = evt.roundId;
    if (evt.animate !== false && !reducedMotion && route.mode !== 'snapshot') {
      setActiveSpinEvent(evt);
    }
  }, [activeState?.tieBreakerEvent, reducedMotion, route.mode]);

  // Trigger winner celebration overlay on live spectators when host launches announcement
  useEffect(() => {
    const evt = activeState?.winnerEvent;
    if (!evt || !evt.timestamp) return;
    if (evt.timestamp === lastSeenWinnerRef.current) return;
    lastSeenWinnerRef.current = evt.timestamp;
    if (route.mode !== 'snapshot') {
      setRevealGateDismissed(false);
      setActiveStep('results');
      setCelebrationOpen(true);
    }
  }, [activeState?.winnerEvent, route.mode]);

  const resultsSealed = useMemo(() => {
    if (isCornholeMode) {
      if (route.mode === 'snapshot') return false;
      return Boolean(cornholeSummary?.resultsSealed);
    }
    return isResultsSealed(summary, activeState, route.mode);
  }, [isCornholeMode, cornholeSummary, summary, activeState, route.mode]);

  // Re-arm the full-screen gate whenever tournament returns to unsealed/in-progress state
  useEffect(() => {
    if (!resultsSealed) {
      setRevealGateDismissed(false);
    }
  }, [resultsSealed]);

  // FLIP animation registrar for live leaderboard rank reordering
  const leaderboardOrderKey = useMemo(
    () => (summary ? summary.rows.map((r) => r.groupId).join('|') : ''),
    [summary]
  );
  const registerLeaderboardRowEl = useFlip(leaderboardOrderKey, !reducedMotion);

  const canAccessGroups = Boolean(
    activeState && !isCornholeMode && activeState.members.length >= 2
  );
  const canAccessTournament = Boolean(
    activeState && !isCornholeMode && activeState.locked && activeState.games.length >= 1
  );
  const canAccessResults = Boolean(
    activeState &&
      (isCornholeMode
        ? activeState.started
        : activeState.locked && activeState.groups.length >= 2)
  );

  function isStepDisabled(step) {
    if (!activeState) return true;
    if (isCornholeMode) {
      if (step === 'bracket' || step === 'results') return !activeState.started;
      return false;
    }
    if (step === 'groups') return !canAccessGroups;
    if (step === 'tournament') return !canAccessTournament;
    if (step === 'results') return !canAccessResults;
    return false;
  }

  function handleJoinSpectator(code) {
    setJoinOpen(false);
    navigateToPath(`/watch/${encodeURIComponent(code)}`);
  }

  function handleLeaveSpectator() {
    navigateToPath('/');
    setActiveStep('members');
  }

  // Full-screen team-by-team spotlight reveal:
  // Each team pops up full-screen -> members slide in one by one -> holds ~1s -> shrinks into grid
  const playShuffleShowpiece = useCallback(
    (nextGroups, shuffleKey = Date.now()) => {
      cancelShuffleAnimation();
      if (reducedMotion || nextGroups.length === 0) return;

      const totalGroups = nextGroups.length;
      const memberStaggerSec = totalGroups >= 8 ? 0.45 : 0.65;
      const memberStaggerMs = Math.round(memberStaggerSec * 1000);
      const cardIntroMs = 520;
      const memberAnimMs = 550;
      const holdCompleteMs = 1500; // Wait ~1.5s once the full team is selected
      const shrinkMs = 580;

      const timers = [];
      let cursor = 0;

      const schedule = (delay, state) => {
        if (delay === 0) {
          setShuffleAnim(state);
          return;
        }
        const id = window.setTimeout(() => setShuffleAnim(state), delay);
        timers.push(id);
      };

      for (let idx = 0; idx < totalGroups; idx += 1) {
        const memberCount = Math.max(1, nextGroups[idx].memberIds.length);
        const selectingDurationMs =
          cardIntroMs + (memberCount - 1) * memberStaggerMs + memberAnimMs;

        // 1. Present team full-screen and slide members in
        schedule(cursor, {
          active: true,
          activeGroupIndex: idx,
          spotlightStage: 'selecting',
          revealedGroups: idx,
          totalGroups,
          memberStaggerSec,
          shuffleKey,
        });
        cursor += selectingDurationMs;

        // 2. Team fully selected -> hold full-screen for ~1s with golden glow
        schedule(cursor, {
          active: true,
          activeGroupIndex: idx,
          spotlightStage: 'complete',
          revealedGroups: idx,
          totalGroups,
          memberStaggerSec,
          shuffleKey,
        });
        cursor += holdCompleteMs;

        // 3. Smoothly shrink team down into the groups grid
        schedule(cursor, {
          active: true,
          activeGroupIndex: idx,
          spotlightStage: 'shrinking',
          revealedGroups: idx + 1,
          totalGroups,
          memberStaggerSec,
          shuffleKey,
        });
        cursor += shrinkMs;
      }

      const endTimer = window.setTimeout(() => {
        setShuffleAnim(IDLE_SHUFFLE);
        shuffleTimersRef.current = [];
      }, cursor);
      timers.push(endTimer);

      shuffleTimersRef.current = timers;
    },
    [cancelShuffleAnimation, reducedMotion]
  );

  // Members handlers (host only)
  function handleAddMember(name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: [...prev.members, { id: createId('m'), name }],
    }));
  }

  function handleEditMember(memberId, name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: prev.members.map((m) => (m.id === memberId ? { ...m, name } : m)),
    }));
  }

  function handleRemoveMember(memberId) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.id !== memberId),
      groups: prev.groups.map((g) => ({
        ...g,
        memberIds: g.memberIds.filter((id) => id !== memberId),
      })),
    }));
  }

  function handleSortMembers() {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      members: sortByNameSl(prev.members),
    }));
  }

  // Games handlers (host only)
  function handleAddGame(name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      games: [...prev.games, { id: createId('g'), name }],
    }));
  }

  function handleRemoveGame(gameId) {
    if (readOnly) return;
    setHostState((prev) => {
      const nextResults = { ...prev.results };
      delete nextResults[gameId];
      return {
        ...prev,
        games: prev.games.filter((g) => g.id !== gameId),
        results: nextResults,
        matchHistory: (prev.matchHistory || []).filter((e) => e.gameId !== gameId),
        activeMatches: (prev.activeMatches || []).filter((m) => m.gameId !== gameId),
        tieBreakers: prev.tieBreakers.filter((tb) => tb.gameId !== gameId),
      };
    });
  }

  function handleToggleOfficialGame(officialId) {
    if (readOnly) return;
    setHostState((prev) => {
      const existing = prev.games.find((g) => getOfficialGameRuleKey(g) === officialId);
      if (existing) {
        const nextResults = { ...prev.results };
        delete nextResults[existing.id];
        return {
          ...prev,
          games: prev.games.filter((g) => g.id !== existing.id),
          results: nextResults,
          matchHistory: (prev.matchHistory || []).filter((e) => e.gameId !== existing.id),
          activeMatches: (prev.activeMatches || []).filter((m) => m.gameId !== existing.id),
          tieBreakers: prev.tieBreakers.filter((tb) => tb.gameId !== existing.id),
        };
      }

      const template = DEFAULT_OFFICIAL_GAMES.find((og) => og.id === officialId);
      if (!template) return prev;
      // Insert enabled official games in canonical official order before custom games
      const officialOrder = new Map(DEFAULT_OFFICIAL_GAMES.map((og, idx) => [og.id, idx]));
      const nextGames = [...prev.games, { ...template }].sort((a, b) => {
        const ka = getOfficialGameRuleKey(a);
        const kb = getOfficialGameRuleKey(b);
        const oa = ka ? officialOrder.get(ka) : 999;
        const ob = kb ? officialOrder.get(kb) : 999;
        return oa - ob;
      });
      return {
        ...prev,
        games: nextGames,
      };
    });
  }

  // Groups handlers (host only)
  function handleGenerateGroups() {
    if (readOnly) return;
    // Compute groups purely first, update state immediately, then layer visual dealing animation
    const nextGroups = splitIntoGroups(
      hostState.members,
      hostState.groupSize,
      hostState.leftoverMode,
      Math.random,
      STRINGS.groups.defaultGroupName
    );
    const nextShuffleId = (hostState.shuffleId || 0) + 1;
    setHostState((prev) => ({
      ...prev,
      groups: nextGroups,
      shuffleId: nextShuffleId,
    }));
    playShuffleShowpiece(nextGroups, nextShuffleId);
  }

  function handleRenameGroup(groupId, name) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      groups: prev.groups.map((g) => (g.id === groupId ? { ...g, name } : g)),
    }));
  }

  function handleCommitRenameGroup(groupId, rawName) {
    if (readOnly) return { ok: false, error: 'readonly' };
    const outcome = renameGroup(hostState, groupId, rawName);
    if (!outcome.ok) return outcome;
    setHostState(outcome.nextState);
    if (outcome.previousName !== outcome.group.name) {
      showToast(
        STRINGS.groups.renameGroupSuccess(outcome.previousName, outcome.group.name),
        'success'
      );
    }
    return outcome;
  }

  function handleMoveMember(memberId, targetGroupId) {
    if (readOnly) return;
    cancelShuffleAnimation();
    setHostState((prev) => ({
      ...prev,
      groups: moveMemberToGroup(prev.groups, memberId, targetGroupId),
    }));
  }

  function handleAddLateMember(name, preferredGroupId) {
    if (readOnly) return false;
    const outcome = addLateMemberToGroup(hostState, name, preferredGroupId);
    if (!outcome.ok) return false;
    cancelShuffleAnimation();
    setHostState(outcome.nextState);
    showToast(
      STRINGS.groups.lateArrivalSuccess(outcome.member.name, outcome.group.name),
      'success'
    );
    return true;
  }

  function handleAddLateGroup(groupName, memberNames) {
    if (readOnly) return false;
    const outcome = addLateGroup(
      hostState,
      groupName,
      memberNames,
      STRINGS.groups.defaultGroupName
    );
    if (!outcome.ok) return false;
    cancelShuffleAnimation();
    setCelebrationOpen(false);
    setRevealGateDismissed(false);
    setHostState(outcome.nextState);
    showToast(
      STRINGS.groups.lateNewGroupSuccess(outcome.group.name, outcome.members.length),
      'success'
    );
    return true;
  }

  function handleLockGroups() {
    if (readOnly) return;
    const nonEmptyGroups = pruneEmptyGroups(hostState.groups);
    if (nonEmptyGroups.length < 2) return;
    const removedEmptyCount = hostState.groups.length - nonEmptyGroups.length;
    cancelShuffleAnimation();
    setRevealGateDismissed(false);
    setCelebrationOpen(false);
    setHostState((prev) => {
      const pruned = pruneEmptyGroups(prev.groups);
      if (pruned.length < 2) return prev;
      return {
        ...prev,
        groups: pruned,
        locked: true,
        results: {},
        matchHistory: [],
        activeMatches: [],
        bonusPoints: [],
        tieBreakers: [],
        tieBreakerEvent: null,
        winnerEvent: null,
        winnerRevealed: false,
      };
    });
    if (removedEmptyCount > 0) {
      showToast(STRINGS.groups.emptyGroupsPrunedToast(removedEmptyCount), 'info');
    }
    setActiveStep('tournament');
  }

  function handleUnlockGroups() {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      locked: false,
    }));
  }

  // Tournament & tie-breaker handlers (host only)
  function handleSetMatchResult(gameId, key, val) {
    if (readOnly) return;
    setHostState((prev) => {
      const gameMap = { ...(prev.results[gameId] || {}) };
      if (val === null) {
        delete gameMap[key];
      } else {
        gameMap[key] = val;
      }
      const nextHistory = (prev.matchHistory || []).filter(
        (entry) => !(entry.gameId === gameId && entry.key === key)
      );
      if (val !== null) {
        nextHistory.push({ gameId, key, value: val, at: Date.now() });
      }
      const nextActiveMatches =
        val !== null
          ? (prev.activeMatches || []).filter(
              (m) => !(m.gameId === gameId && matchKey(m.a, m.b) === key)
            )
          : prev.activeMatches || [];
      const nextState = {
        ...prev,
        results: { ...prev.results, [gameId]: gameMap },
        matchHistory: nextHistory,
        activeMatches: nextActiveMatches,
        tieBreakers: [],
        tieBreakerEvent: null,
      };
      const nextSummary = computeTournamentSummary(nextState);
      if (!nextSummary.winnerId) {
        nextState.winnerEvent = null;
        nextState.winnerRevealed = false;
      } else if (!prev.winnerRevealed || prev.winnerEvent?.winnerId !== nextSummary.winnerId) {
        nextState.winnerEvent = null;
        nextState.winnerRevealed = false;
      }
      return nextState;
    });
  }

  function handleStartActiveMatches(matchList) {
    if (readOnly || !Array.isArray(matchList) || matchList.length === 0) return;
    setHostState((prev) => {
      const currentActive = computeMatchupSuggestions(prev).activeMatches;
      const busyGames = new Set(currentActive.map((m) => m.gameId));
      const busyGroups = new Set();
      for (const m of currentActive) {
        busyGroups.add(m.a);
        busyGroups.add(m.b);
      }

      const additions = [];
      const now = Date.now();
      for (const item of matchList) {
        if (!item || !item.gameId || !item.a || !item.b || item.a === item.b) continue;
        const key = matchKey(item.a, item.b);
        if (prev.results?.[item.gameId]?.[key]) continue;
        if (busyGames.has(item.gameId) || busyGroups.has(item.a) || busyGroups.has(item.b)) {
          continue;
        }
        busyGames.add(item.gameId);
        busyGroups.add(item.a);
        busyGroups.add(item.b);
        additions.push({
          gameId: item.gameId,
          key,
          a: item.a,
          b: item.b,
          startedAt: now,
        });
      }

      if (additions.length === 0) return prev;
      return {
        ...prev,
        activeMatches: [
          ...currentActive.map(({ gameId, key, a, b, startedAt }) => ({
            gameId,
            key,
            a,
            b,
            startedAt,
          })),
          ...additions,
        ],
      };
    });
  }

  function handleReleaseActiveMatch(gameId, key) {
    if (readOnly) return;
    setHostState((prev) => ({
      ...prev,
      activeMatches: (prev.activeMatches || []).filter(
        (m) => !(m.gameId === gameId && matchKey(m.a, m.b) === key)
      ),
    }));
  }

  function handleAddBonusPoint(groupId, points, reason) {
    if (readOnly) return;
    const pts = Math.round(Number(points) * 1000) / 1000;
    if (!Number.isFinite(pts) || Math.abs(pts) < 1e-9) return;
    const targetGroup = hostState.groups.find((g) => g.id === groupId);
    if (!targetGroup) return;

    setHostState((prev) => {
      const entry = {
        id: createId('bp'),
        groupId,
        points: pts,
        reason: reason || '',
        createdAt: Date.now(),
      };
      const nextState = {
        ...prev,
        bonusPoints: [...(prev.bonusPoints || []), entry],
        tieBreakers: [],
        tieBreakerEvent: null,
      };
      const nextSummary = computeTournamentSummary(nextState);
      if (!nextSummary.winnerId || nextSummary.winnerId !== prev.winnerEvent?.winnerId) {
        nextState.winnerEvent = null;
        nextState.winnerRevealed = false;
      }
      return nextState;
    });
    showToast(STRINGS.bonus.addedToast(targetGroup.name, pts), 'success');
  }

  function handleRemoveBonusPoint(entryId) {
    if (readOnly) return;
    setHostState((prev) => {
      const nextState = {
        ...prev,
        bonusPoints: (prev.bonusPoints || []).filter((e) => e.id !== entryId),
        tieBreakers: [],
        tieBreakerEvent: null,
      };
      const nextSummary = computeTournamentSummary(nextState);
      if (!nextSummary.winnerId || nextSummary.winnerId !== prev.winnerEvent?.winnerId) {
        nextState.winnerEvent = null;
        nextState.winnerRevealed = false;
      }
      return nextState;
    });
    showToast(STRINGS.bonus.removedToast, 'info');
  }

  function handleStartTieBreaker(options = { mode: 'random' }) {
    if (readOnly) return;
    setHostState((prev) => {
      const curSummary = computeTournamentSummary(prev);
      if (!curSummary.needsTieBreaker || curSummary.nextTieBreakerGroupIds.length < 2) {
        return prev;
      }

      const mode = options?.mode || 'random';
      let chosenGame = null;
      let selectionMode = 'random';
      let candidateGameIds = null;
      let shouldAnimate = true;

      if (mode === 'manual') {
        chosenGame = prev.games.find((g) => g.id === options.gameId) || null;
        selectionMode = 'manual';
        shouldAnimate = false;
      } else if (mode === 'vote') {
        const resolved = resolveTieBreakerVotes(prev.games, options.votes || {});
        if (!resolved.ok) return prev;
        chosenGame = resolved.chosenGame;
        if (resolved.mode === 'majority') {
          selectionMode = 'vote-majority';
          shouldAnimate = false;
        } else {
          selectionMode = 'vote-draw';
          candidateGameIds = resolved.candidateGameIds;
          shouldAnimate = true;
        }
      } else {
        const usedGameIds = prev.tieBreakers.map((tb) => tb.gameId);
        chosenGame = pickTieBreakerGame(prev.games, usedGameIds);
        selectionMode = 'random';
        shouldAnimate = true;
      }

      if (!chosenGame) return prev;
      const roundId = createId('tb');
      const round = {
        id: roundId,
        gameId: chosenGame.id,
        groupIds: curSummary.nextTieBreakerGroupIds,
        results: {},
        selectionMode,
        createdAt: Date.now(),
      };
      return {
        ...prev,
        tieBreakers: [...prev.tieBreakers, round],
        tieBreakerEvent: {
          roundId,
          gameId: chosenGame.id,
          candidateGameIds,
          animate: shouldAnimate,
          timestamp: Date.now(),
        },
      };
    });
  }

  function handleSetTieBreakerResult(roundId, key, val) {
    if (readOnly) return;
    setHostState((prev) => {
      const nextTieBreakers = prev.tieBreakers.map((tb) => {
        if (tb.id !== roundId) return tb;
        const nextResults = { ...(tb.results || {}) };
        if (val === null) delete nextResults[key];
        else nextResults[key] = val;
        return { ...tb, results: nextResults };
      });
      const nextState = { ...prev, tieBreakers: nextTieBreakers };
      const nextSummary = computeTournamentSummary(nextState);
      if (!nextSummary.winnerId) {
        nextState.winnerEvent = null;
        nextState.winnerRevealed = false;
      } else if (!prev.winnerRevealed || prev.winnerEvent?.winnerId !== nextSummary.winnerId) {
        nextState.winnerEvent = null;
        nextState.winnerRevealed = false;
      }
      return nextState;
    });
  }

  function handleRevealWinner() {
    const resolvedWinnerId = isCornholeMode
      ? cornholeSummary?.winnerTeamId
      : summary?.winnerId;
    if (readOnly || !resolvedWinnerId) return;
    const now = Date.now();
    lastSeenWinnerRef.current = now;
    setRevealGateDismissed(false);
    setHostState((prev) => ({
      ...prev,
      winnerRevealed: true,
      winnerEvent: { winnerId: resolvedWinnerId, timestamp: now },
    }));
    setActiveStep('results');
    setCelebrationOpen(true);
  }

  // Cornhole tournament host actions
  function handleCornholeAddTeam(payload) {
    if (readOnly || !hostState) return { ok: false };
    const outcome = addCornholeTeam(hostState, payload);
    if (outcome.ok) setHostState(outcome.nextState);
    return outcome;
  }

  function handleCornholeUpdateTeam(teamId, payload) {
    if (readOnly || !hostState) return { ok: false };
    const outcome = updateCornholeTeam(hostState, teamId, payload);
    if (outcome.ok) setHostState(outcome.nextState);
    return outcome;
  }

  function handleCornholeRemoveTeam(teamId) {
    if (readOnly) return;
    setHostState((prev) => removeCornholeTeam(prev, teamId));
  }

  function handleCornholeStart() {
    if (readOnly || !hostState) return;
    const outcome = startCornholeTournament(hostState);
    if (!outcome.ok) return;
    setHostState(outcome.nextState);
    setActiveStep('bracket');
  }

  function handleCornholeSetMatchResult(roundId, mKey, result) {
    if (readOnly) return;
    setHostState((prev) => setCornholeMatchResult(prev, roundId, mKey, result));
  }

  function handleCornholeStartMatch(roundId, mKey) {
    if (readOnly) return;
    setHostState((prev) => startCornholeMatch(prev, roundId, mKey));
  }

  function handleCornholeReleaseMatch(roundId, mKey) {
    if (readOnly) return;
    setHostState((prev) => releaseCornholeMatch(prev, roundId, mKey));
  }

  function handleCornholeStartTieBreaker(roundId, mode) {
    if (readOnly) return;
    setHostState((prev) => startLastPlaceTieBreaker(prev, roundId, mode));
  }

  function handleCornholeSetDuelWinner(roundId, winnerId) {
    if (readOnly) return;
    setHostState((prev) => setDuelTieBreakerWinner(prev, roundId, winnerId));
  }

  function handleCornholeSetSdScore(roundId, sdRoundNum, teamId, score) {
    if (readOnly) return;
    setHostState((prev) => setSuddenDeathThrowScore(prev, roundId, sdRoundNum, teamId, score));
  }

  function handleCornholeAddNextSdRound(roundId) {
    if (readOnly) return;
    setHostState((prev) => addNextSuddenDeathRound(prev, roundId));
  }

  function handleCornholeClearTieBreaker(roundId) {
    if (readOnly) return;
    setHostState((prev) => clearLastPlaceTieBreaker(prev, roundId));
  }

  function handleCornholeFinalizeRound(roundId) {
    if (readOnly || !hostState) return;
    const outcome = finalizeCornholeRound(hostState, roundId);
    if (!outcome.ok) return;
    setHostState(outcome.nextState);
    if (outcome.finished) {
      setActiveStep('results');
    }
  }

  function handleImportCornholeRegistrations(registrationsList) {
    if (readOnly || !hostState || !isCornholeMode) return null;
    const outcome = importCornholeRegistrations(hostState, registrationsList);
    if (outcome.ok && outcome.addedCount > 0) {
      setHostState(outcome.nextState);
    }
    return outcome;
  }

  function handleLoadCloudTournament(cloudDoc) {
    if (route.mode !== 'host' || !cloudDoc?.stateJson) return false;
    try {
      const parsed = JSON.parse(cloudDoc.stateJson);
      const validated = validateSyncState(parsed);
      if (!validated.valid) {
        showToast(STRINGS.settings.importError, 'error');
        return false;
      }

      const isCh =
        cloudDoc.typeId === CORNHOLE_TOURNAMENT_TYPE_ID ||
        validated.state.tournamentTypeId === CORNHOLE_TOURNAMENT_TYPE_ID;
      const cleanState = isCh
        ? normalizeCornholeState(validated.state)
        : {
            ...validated.state,
            groups: ensureGroupColors(validated.state.groups),
          };
      const typeId = isCh ? CORNHOLE_TOURNAMENT_TYPE_ID : 'game-night';
      const now = Date.now();

      setWorkspace((prev) => {
        const exists = prev.tournaments.some((t) => t.id === cloudDoc.id);
        if (exists) {
          return {
            ...prev,
            tournaments: prev.tournaments.map((t) =>
              t.id === cloudDoc.id
                ? {
                    ...t,
                    name: cloudDoc.name || t.name,
                    typeId,
                    archived: Boolean(cloudDoc.archived),
                    updatedAt: cloudDoc.updatedAt || now,
                    state: cleanState,
                  }
                : t
            ),
            activeTournamentId: cloudDoc.id,
          };
        }
        return {
          ...prev,
          tournaments: [
            {
              id: cloudDoc.id,
              name: cloudDoc.name || 'Turnir',
              typeId,
              archived: Boolean(cloudDoc.archived),
              createdAt: cloudDoc.createdAt || now,
              updatedAt: cloudDoc.updatedAt || now,
              state: cleanState,
            },
            ...prev.tournaments,
          ],
          activeTournamentId: cloudDoc.id,
        };
      });

      resetTransientTournamentUi(cleanState);
      setActiveStep(
        isCh
          ? chooseBestSpectatorStep({ ...cleanState, tournamentTypeId: typeId })
          : cleanState.locked
            ? chooseBestSpectatorStep(cleanState)
            : 'members'
      );
      setCloudOpen(false);
      return true;
    } catch {
      showToast(STRINGS.settings.importError, 'error');
      return false;
    }
  }

  // Backup & reset handlers (host only)
  function handleExportJson() {
    if (readOnly) return;
    const data = JSON.stringify(extractSyncState(hostState), null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gasilski-vecer-iger-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(STRINGS.settings.exportSuccess, 'success');
  }

  function handleImportJson(text) {
    if (readOnly) return;
    try {
      const parsed = JSON.parse(text);
      const validated = validateSyncState(parsed);
      if (!validated.valid) {
        showToast(STRINGS.settings.importError, 'error');
        return;
      }
      cancelShuffleAnimation();
      lastSeenWinnerRef.current = validated.state.winnerEvent?.timestamp ?? null;
      lastSeenSpinRef.current = validated.state.tieBreakerEvent?.roundId ?? null;
      if (isCornholeMode && validated.state.tournamentTypeId === CORNHOLE_TOURNAMENT_TYPE_ID) {
        setHostState(normalizeCornholeState(validated.state));
      } else if (!isCornholeMode && validated.state.tournamentTypeId !== CORNHOLE_TOURNAMENT_TYPE_ID) {
        setHostState({
          ...validated.state,
          groups: ensureGroupColors(validated.state.groups),
        });
      } else {
        showToast(STRINGS.settings.importError, 'error');
        return;
      }
      showToast(STRINGS.settings.importSuccess, 'success');
    } catch {
      showToast(STRINGS.settings.importError, 'error');
    }
  }

  function handleResetTournament() {
    if (readOnly) return;
    cancelShuffleAnimation();
    setCelebrationOpen(false);
    setRevealGateDismissed(false);
    setActiveSpinEvent(null);
    if (isCornholeMode) {
      setHostState((prev) => resetCornholeProgress(prev));
      setActiveStep('teams');
      return;
    }
    setHostState((prev) => ({
      ...prev,
      groups: [],
      locked: false,
      results: {},
      matchHistory: [],
      activeMatches: [],
      bonusPoints: [],
      tieBreakers: [],
      tieBreakerEvent: null,
      winnerEvent: null,
      winnerRevealed: false,
    }));
    setActiveStep('groups');
  }

  function handleResetAll() {
    if (readOnly) return;
    cancelShuffleAnimation();
    setCelebrationOpen(false);
    setRevealGateDismissed(false);
    setActiveSpinEvent(null);
    if (isCornholeMode) {
      setHostState(createInitialCornholeState());
      setActiveStep('teams');
      return;
    }
    setHostState(createInitialState());
    setActiveStep('members');
  }

  function resetTransientTournamentUi(nextState = null) {
    cancelShuffleAnimation();
    setCelebrationOpen(false);
    setRevealGateDismissed(false);
    setActiveSpinEvent(null);
    setCounterRequest(null);
    setInspectedTeamId(null);
    setRenamingGroupId(null);
    setTvModeOpen(false);
    lastSeenWinnerRef.current = nextState?.winnerEvent?.timestamp ?? null;
    lastSeenSpinRef.current = nextState?.tieBreakerEvent?.roundId ?? null;
  }

  function guardSwitchLocked() {
    if (!switchLock.locked) return false;
    showToast(
      switchLock.reason === 'sharing'
        ? STRINGS.hub.switchLockedSharing
        : STRINGS.hub.switchLockedInProgress,
      'warning'
    );
    return true;
  }

  function handleGoHome() {
    if (route.mode !== 'host') return;
    if (workspace.activeTournamentId !== null && guardSwitchLocked()) return;
    resetTransientTournamentUi(null);
    setWorkspace((prev) => ({ ...prev, activeTournamentId: null }));
  }

  function handleSelectTournament(tournamentId) {
    if (route.mode !== 'host') return;
    if (tournamentId === workspace.activeTournamentId) return;
    if (guardSwitchLocked()) return;
    const target = workspace.tournaments.find((t) => t.id === tournamentId);
    if (!target) return;
    resetTransientTournamentUi(target.state);
    setWorkspace((prev) => ({ ...prev, activeTournamentId: tournamentId }));
    if (target.typeId === CORNHOLE_TOURNAMENT_TYPE_ID) {
      setActiveStep(
        chooseBestSpectatorStep({ ...target.state, tournamentTypeId: target.typeId })
      );
    } else {
      setActiveStep(target.state.locked ? chooseBestSpectatorStep(target.state) : 'members');
    }
  }

  function handleOpenCreateTournament() {
    if (route.mode !== 'host') return;
    if (guardSwitchLocked()) return;
    setCreateTournamentOpen(true);
  }

  function handleCreateTournament({ name, typeId, preloadOfficialGames }) {
    if (route.mode !== 'host') return;
    if (guardSwitchLocked()) return;
    const record = createTournamentRecord({
      name,
      typeId,
      preloadOfficialGames,
    });
    resetTransientTournamentUi(record.state);
    setWorkspace((prev) => addTournamentToWorkspace(prev, record, { openImmediately: true }));
    setActiveStep(typeId === CORNHOLE_TOURNAMENT_TYPE_ID ? 'teams' : 'members');
    showToast(STRINGS.hub.createdToast(record.name), 'success');
  }

  function handleRenameTournament(tournamentId, nextName) {
    setWorkspace((prev) =>
      updateTournamentInWorkspace(prev, tournamentId, (t) => ({ ...t, name: nextName }))
    );
    showToast(STRINGS.hub.renamedToast(nextName), 'success');
  }

  function handleDuplicateTournament(tournamentId) {
    const src = workspace.tournaments.find((t) => t.id === tournamentId);
    if (!src) return;
    setWorkspace((prev) =>
      duplicateTournamentInWorkspace(prev, tournamentId, STRINGS.hub.copySuffix)
    );
    showToast(STRINGS.hub.duplicatedToast(src.name), 'success');
  }

  function handleArchiveTournament(tournamentId, archived) {
    const target = workspace.tournaments.find((t) => t.id === tournamentId);
    if (!target) return;
    setWorkspace((prev) => setTournamentArchived(prev, tournamentId, archived));
    showToast(
      archived ? STRINGS.hub.archivedToast(target.name) : STRINGS.hub.unarchivedToast(target.name),
      'info'
    );
  }

  function handleDeleteTournament(tournamentId) {
    const target = workspace.tournaments.find((t) => t.id === tournamentId);
    if (!target) return;
    setWorkspace((prev) => deleteTournamentFromWorkspace(prev, tournamentId));
    showToast(STRINGS.hub.deletedToast(target.name), 'info');
  }

  const activeTournamentName =
    activeState?.tournamentName || activeTournament?.name || null;
  const activeTournamentTypeMeta = activeTournament
    ? getTournamentType(activeTournament.typeId)
    : activeState?.tournamentTypeId
      ? getTournamentType(activeState.tournamentTypeId)
      : null;
  const activeTournamentTypeLabel = activeTournamentTypeMeta
    ? STRINGS.tournamentTypes[activeTournamentTypeMeta.id]?.shortName || null
    : null;

  // Podium entries (Top 3 in reveal order: 3rd -> 2nd -> 1st)
  const podiumEntries = useMemo(() => {
    if (!activeState) return [];
    if (isCornholeMode) return cornholeSummary?.podiumEntries || [];
    return summary ? buildPodiumEntries(summary, activeState.members) : [];
  }, [activeState, isCornholeMode, cornholeSummary, summary]);

  const showRevealGate = resultsSealed && !revealGateDismissed && !celebrationOpen;
  const celebrationMode = celebrationOpen && podiumEntries.length > 0
    ? 'ceremony'
    : showRevealGate
      ? 'gate'
      : null;

  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion={reducedMotion ? 'always' : 'user'}>
        <div
          className={`app-shell ${readOnly ? 'spectator-mode' : ''}`}
          data-reduced-motion={reducedMotion ? 'true' : 'false'}
        >
      {route.mode === 'register' ? (
        <main className="main-content">
          <PublicRegistrationPage
            eventId={route.eventId}
            onBackToApp={handleLeaveSpectator}
          />
        </main>
      ) : (
        <>
      <Header
        mode={route.mode}
        hasActiveTournament={Boolean(activeState)}
        activeTournamentName={activeTournamentName}
        activeTournamentTypeLabel={activeTournamentTypeLabel}
        snapshotTimeLabel={
          route.mode === 'snapshot' && snapshotView.timestamp
            ? formatTimeSl(snapshotView.timestamp)
            : null
        }
        spectatorStatus={spectator.status}
        onRetrySpectator={spectator.retry}
        onLeaveSpectator={handleLeaveSpectator}
        onOpenJoinDialog={() => setJoinOpen(true)}
        onOpenShareDialog={() => setShareOpen(true)}
        onOpenCloud={() => {
          setCloudInitialTab(
            isCornholeMode && !activeState?.started ? 'registrations' : 'transfer'
          );
          setCloudOpen(true);
        }}
        cloudSignedIn={Boolean(cloudAuth.user)}
        onOpenSettings={() => setSettingsOpen(true)}
        hostSharingActive={hostShare.isActive}
        hostSpectatorCount={hostShare.spectatorCount}
        resumeCode={hostShare.resumeCode}
        onResumeSharing={() => hostShare.startSharing(hostShare.resumeCode)}
        onDismissResume={hostShare.dismissResume}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        isFullscreen={fullscreen.isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenTvMode={activeState ? handleOpenTvMode : null}
        reducedMotion={reducedMotion}
      />

      {route.mode === 'host' && (
        <TournamentNavbar
          tournaments={workspace.tournaments}
          activeTournamentId={workspace.activeTournamentId}
          switchLock={switchLock}
          onGoHome={handleGoHome}
          onSelectTournament={handleSelectTournament}
          onOpenCreateDialog={handleOpenCreateTournament}
        />
      )}

      {activeState && (
        <nav className="stepper-nav no-print" aria-label={STRINGS.steps.navLabel}>
          <div className="stepper-inner" role="tablist">
            {(isCornholeMode ? CORNHOLE_STEP_ORDER : STEP_ORDER).map((step, idx) => {
              const disabled = isStepDisabled(step);
              const active = activeStep === step;
              const label = isCornholeMode
                ? step === 'teams'
                  ? STRINGS.cornholeTournament.stepTeams
                  : step === 'bracket'
                    ? STRINGS.cornholeTournament.stepBracket
                    : STRINGS.cornholeTournament.stepResults
                : STRINGS.steps[step];
              return (
                <button
                  key={step}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={disabled}
                  className={`step-tab ${active ? 'step-tab-active' : ''}`}
                  onClick={() => setActiveStep(step)}
                >
                  <span className="step-num">{idx + 1}</span>
                  <span className="step-label">{label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <main className="main-content">
        {/* Multi-tournament Hub home view when host has no open tournament */}
        {route.mode === 'host' && !activeState && (
          <TournamentHub
            tournaments={workspace.tournaments}
            onOpenTournament={handleSelectTournament}
            onOpenCreateDialog={handleOpenCreateTournament}
            onRenameTournament={handleRenameTournament}
            onDuplicateTournament={handleDuplicateTournament}
            onArchiveTournament={handleArchiveTournament}
            onDeleteTournament={handleDeleteTournament}
            onOpenJoinDialog={() => setJoinOpen(true)}
          />
        )}

        {/* Live spectator waiting / error / full fallback states before first snapshot */}
        {route.mode === 'watch' && !activeState && (
          <section className="panel spectator-status-panel">
            <h2>
              {spectator.status === 'full'
                ? STRINGS.sharing.statusFull
                : spectator.status === 'error' || spectator.status === 'disconnected'
                  ? STRINGS.sharing.statusError
                  : STRINGS.sharing.statusConnecting}
            </h2>
            <p>
              {spectator.status === 'full'
                ? STRINGS.sharing.roomFullMessage
                : spectator.status === 'error' || spectator.status === 'disconnected'
                  ? STRINGS.sharing.connectionFailedHint
                  : STRINGS.sharing.waitingForSnapshot}
            </p>
            <div className="banner-actions">
              {spectator.status !== 'full' && (
                <button type="button" className="btn btn-accent" onClick={spectator.retry}>
                  {STRINGS.sharing.retryButton}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLeaveSpectator}
              >
                {STRINGS.header.leaveSpectator}
              </button>
            </div>
          </section>
        )}

        {/* Live spectator disconnection hint when already showing last known state */}
        {route.mode === 'watch' &&
          activeState &&
          (spectator.status === 'error' || spectator.status === 'disconnected') && (
            <div className="notice notice-warning notice-flex">
              <span>{STRINGS.sharing.connectionFailedHint}</span>
              <button type="button" className="btn btn-accent btn-sm" onClick={spectator.retry}>
                {STRINGS.sharing.retryButton}
              </button>
            </div>
          )}

        {/* Invalid URL snapshot state */}
        {route.mode === 'snapshot' && !snapshotView.loading && !snapshotView.valid && (
          <section className="panel spectator-status-panel">
            <h2>{STRINGS.sharing.snapshotInvalidTitle}</h2>
            <p>{STRINGS.sharing.snapshotInvalidBody}</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleLeaveSpectator}
            >
              {STRINGS.header.leaveSpectator}
            </button>
          </section>
        )}

        {/* Cornhole municipal elimination tournament views */}
        {activeState && isCornholeMode && cornholeSummary && (
          <m.div
            key={`ch-${activeStep}`}
            className="step-transition"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {(activeStep === 'teams' || !activeState.started) && (
              <CornholeTeamsStep
                teams={activeState.teams || []}
                started={Boolean(activeState.started)}
                readOnly={readOnly}
                onAddTeam={handleCornholeAddTeam}
                onUpdateTeam={handleCornholeUpdateTeam}
                onRemoveTeam={handleCornholeRemoveTeam}
                onStartTournament={handleCornholeStart}
                onGoToTournament={() => setActiveStep('bracket')}
                onOpenCloudModal={() => {
                  setCloudInitialTab('registrations');
                  setCloudOpen(true);
                }}
              />
            )}

            {activeStep === 'bracket' && activeState.started && (
              <CornholeTournamentView
                state={activeState}
                summary={cornholeSummary}
                readOnly={readOnly}
                reducedMotion={reducedMotion}
                onSetMatchResult={handleCornholeSetMatchResult}
                onStartMatch={handleCornholeStartMatch}
                onReleaseMatch={handleCornholeReleaseMatch}
                onStartTieBreaker={handleCornholeStartTieBreaker}
                onSetDuelWinner={handleCornholeSetDuelWinner}
                onSetSdScore={handleCornholeSetSdScore}
                onAddNextSdRound={handleCornholeAddNextSdRound}
                onClearTieBreaker={handleCornholeClearTieBreaker}
                onFinalizeRound={handleCornholeFinalizeRound}
              />
            )}

            {activeStep === 'results' && activeState.started && (
              <CornholeResultsView
                summary={cornholeSummary}
                resultsSealed={resultsSealed}
                readOnly={readOnly}
                onOpenCelebration={() => setCelebrationOpen(true)}
                onRevealWinner={handleRevealWinner}
              />
            )}
          </m.div>
        )}

        {/* Main step views (Game Night Round-Robin) */}
        {activeState && !isCornholeMode && summary && (
          <m.div
            key={activeStep}
            className="step-transition"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeStep === 'members' && (
              <MembersStep
                members={activeState.members}
                groupsCount={activeState.groups.length}
                locked={activeState.locked}
                readOnly={readOnly}
                onAddMember={handleAddMember}
                onEditMember={handleEditMember}
                onRemoveMember={handleRemoveMember}
                onSortMembers={handleSortMembers}
                onOpenLateArrival={() => setLateArrivalOpen(true)}
                onNext={() => setActiveStep('games')}
              />
            )}

            {activeStep === 'games' && (
              <GamesStep
                games={activeState.games}
                gameRounds={activeState.gameRounds}
                locked={activeState.locked}
                readOnly={readOnly}
                onAddGame={handleAddGame}
                onRemoveGame={handleRemoveGame}
                onToggleOfficialGame={handleToggleOfficialGame}
                onNext={() => setActiveStep('groups')}
              />
            )}

            {activeStep === 'groups' && (
              <GroupsStep
                members={activeState.members}
                groups={activeState.groups}
                groupSize={activeState.groupSize}
                leftoverMode={activeState.leftoverMode}
                locked={activeState.locked}
                gamesCount={activeState.games.length}
                readOnly={readOnly}
                onChangeGroupSize={(val) => setHostState((p) => ({ ...p, groupSize: val }))}
                onChangeLeftoverMode={(mode) =>
                  setHostState((p) => ({ ...p, leftoverMode: mode }))
                }
                onGenerateGroups={handleGenerateGroups}
                onRenameGroup={handleRenameGroup}
                onRequestRenameGroup={!readOnly ? setRenamingGroupId : null}
                myTeamId={myTeamId}
                onToggleMyTeam={setMyTeamId}
                onMoveMember={handleMoveMember}
                onLockGroups={handleLockGroups}
                onUnlockGroups={handleUnlockGroups}
                onOpenLateArrival={() => setLateArrivalOpen(true)}
                onExportGroupsPdf={handleExportGroupsPdf}
                onGoToTournament={() => setActiveStep('tournament')}
                revealActive={shuffleAnim.active}
                activeRevealGroupIndex={shuffleAnim.activeGroupIndex}
                revealSpotlightStage={shuffleAnim.spotlightStage}
                revealedGroupsCount={shuffleAnim.revealedGroups}
                revealMemberStaggerSec={shuffleAnim.memberStaggerSec}
                revealKey={shuffleAnim.shuffleKey}
                onSkipReveal={cancelShuffleAnimation}
                reducedMotion={reducedMotion}
              />
            )}

            {activeStep === 'tournament' && (
              <TournamentStep
                groups={activeState.groups}
                members={activeState.members}
                games={activeState.games}
                results={activeState.results}
                matchHistory={activeState.matchHistory || []}
                activeMatches={activeState.activeMatches || []}
                locked={activeState.locked}
                readOnly={readOnly}
                summary={summary}
                resultsSealed={resultsSealed}
                myTeamId={myTeamId}
                onSelectMyTeam={setMyTeamId}
                onOpenCounter={setCounterRequest}
                onSetMatchResult={handleSetMatchResult}
                onStartActiveMatches={handleStartActiveMatches}
                onReleaseActiveMatch={handleReleaseActiveMatch}
                onOpenLateArrival={() => setLateArrivalOpen(true)}
                onOpenBonusPoints={() => setBonusOpen(true)}
                onRequestRenameGroup={!readOnly ? setRenamingGroupId : null}
                onInspectTeam={setInspectedTeamId}
                onGoToResults={() => setActiveStep('results')}
                onRevealWinner={handleRevealWinner}
                registerLeaderboardRowEl={registerLeaderboardRowEl}
                AnimatedNumber={AnimatedNumber}
                reducedMotion={reducedMotion}
              />
            )}

            {activeStep === 'results' && (
              <ResultsStep
                groups={activeState.groups}
                members={activeState.members}
                games={activeState.games}
                tieBreakers={activeState.tieBreakers}
                summary={summary}
                readOnly={readOnly}
                resultsSealed={resultsSealed}
                onStartTieBreaker={handleStartTieBreaker}
                onSetTieBreakerResult={handleSetTieBreakerResult}
                onOpenBonusPoints={() => setBonusOpen(true)}
                onRequestRenameGroup={!readOnly ? setRenamingGroupId : null}
                onInspectTeam={setInspectedTeamId}
                myTeamId={myTeamId}
                onOpenCelebration={() => setCelebrationOpen(true)}
                onRevealWinner={handleRevealWinner}
                TieBreakerReelComponent={TieBreakerReel}
                activeSpinEvent={activeSpinEvent}
                onSpinComplete={() => setActiveSpinEvent(null)}
                registerLeaderboardRowEl={registerLeaderboardRowEl}
                AnimatedNumber={AnimatedNumber}
                reducedMotion={reducedMotion}
              />
            )}
          </m.div>
        )}
      </main>

      <WinnerCelebration
        mode={celebrationMode}
        podiumEntries={podiumEntries}
        wonViaTieBreaker={Boolean(summary?.wonViaTieBreaker)}
        readOnly={readOnly}
        reducedMotion={reducedMotion}
        onStartReveal={handleRevealWinner}
        onDismissGate={() => setRevealGateDismissed(true)}
        onClose={() => setCelebrationOpen(false)}
      />

      {activeState && !isCornholeMode && (
        <TeamInfoDialog
          open={Boolean(inspectedTeamId)}
          group={activeState.groups.find((g) => g.id === inspectedTeamId) || null}
          groups={activeState.groups}
          members={activeState.members}
          games={activeState.games}
          results={activeState.results}
          activeMatches={activeState.activeMatches || []}
          summary={summary}
          resultsSealed={resultsSealed}
          myTeamId={myTeamId}
          onToggleMyTeam={setMyTeamId}
          onInspectTeam={setInspectedTeamId}
          onClose={() => setInspectedTeamId(null)}
        />
      )}

      {activeState && (summary || cornholeSummary) && (
        <TvModeOverlay
          open={tvModeOpen}
          state={activeState}
          summary={summary}
          cornholeSummary={cornholeSummary}
          resultsSealed={resultsSealed}
          mode={route.mode}
          shareCode={
            route.mode === 'host'
              ? hostShare.isActive
                ? hostShare.code
                : null
              : route.mode === 'watch'
                ? route.code
                : null
          }
          spectatorStatus={spectator.status}
          reducedMotion={reducedMotion}
          onClose={handleCloseTvMode}
        />
      )}

      {activeState && !isCornholeMode && (
        <StationCounterDialog
          open={Boolean(counterRequest)}
          game={
            counterRequest
              ? activeState.games.find((g) => g.id === counterRequest.gameId) || null
              : null
          }
          gameRounds={activeState.gameRounds}
          groups={activeState.groups}
          initialTeamAId={counterRequest?.teamAId || ''}
          initialTeamBId={counterRequest?.teamBId || ''}
          readOnly={readOnly}
          onSaveResult={
            !readOnly
              ? (gameId, key, val, gameName, label) => {
                  handleSetMatchResult(gameId, key, val);
                  showToast(
                    STRINGS.stationCounter.savedToTournamentToast(gameName, label),
                    'success'
                  );
                }
              : null
          }
          onClose={() => setCounterRequest(null)}
        />
      )}

      {!readOnly && (
        <>
          <JoinSpectatorDialog
            open={joinOpen}
            onClose={() => setJoinOpen(false)}
            onJoin={handleJoinSpectator}
          />
          <CreateTournamentDialog
            open={createTournamentOpen}
            onClose={() => setCreateTournamentOpen(false)}
            onCreate={handleCreateTournament}
          />
          <CloudSyncDialog
            open={cloudOpen}
            initialTab={cloudInitialTab}
            cloudAuth={cloudAuth}
            workspace={workspace}
            activeTournament={activeTournament}
            onImportRegistrations={handleImportCornholeRegistrations}
            onLoadCloudTournament={handleLoadCloudTournament}
            onShowToast={showToast}
            onClose={() => setCloudOpen(false)}
          />
          {hostState && (
            <>
              <CornerQrWidget
                hostShare={hostShare}
                onOpenShareDialog={() => setShareOpen(true)}
              />
              <ShareDialog
                open={shareOpen}
                onClose={() => setShareOpen(false)}
                hostState={hostState}
                hostShare={hostShare}
                wakeLock={wakeLock}
                onToast={showToast}
              />
              {!isCornholeMode && (
                <>
                  <LateArrivalDialog
                    open={lateArrivalOpen}
                    onClose={() => setLateArrivalOpen(false)}
                    members={hostState.members}
                    groups={hostState.groups}
                    groupSize={hostState.groupSize}
                    onAddLateMember={handleAddLateMember}
                    onAddLateGroup={handleAddLateGroup}
                  />
                  <BonusPointsDialog
                    open={bonusOpen}
                    onClose={() => setBonusOpen(false)}
                    groups={hostState.groups}
                    summary={summary}
                    bonusPoints={hostState.bonusPoints || []}
                    onAddBonus={handleAddBonusPoint}
                    onRemoveBonus={handleRemoveBonusPoint}
                  />
                  <RenameGroupDialog
                    open={Boolean(renamingGroupId)}
                    group={hostState.groups.find((g) => g.id === renamingGroupId) || null}
                    members={hostState.members}
                    onClose={() => setRenamingGroupId(null)}
                    onConfirmRename={handleCommitRenameGroup}
                  />
                </>
              )}
              <SettingsDialog
                open={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                scoring={hostState.scoring}
                onUpdateScoring={(scoring) => setHostState((p) => ({ ...p, scoring }))}
                games={isCornholeMode ? [] : hostState.games}
                gameRounds={hostState.gameRounds}
                onUpdateGameRounds={
                  isCornholeMode ? null : (gameRounds) => setHostState((p) => ({ ...p, gameRounds }))
                }
                animationsEnabled={animationsEnabled}
                osReducedMotion={osReducedMotion}
                onToggleAnimations={() => setAnimationsEnabled((v) => !v)}
                keepAwakeEnabled={keepAwakeEnabled}
                wakeLock={wakeLock}
                onToggleKeepAwake={() => setKeepAwakeEnabled((v) => !v)}
                onExportJson={handleExportJson}
                onImportJson={handleImportJson}
                onResetTournament={handleResetTournament}
                onResetAll={handleResetAll}
              />
            </>
          )}
        </>
      )}
        </>
      )}

      <Toast message={toast?.message} tone={toast?.tone} />
        </div>
      </MotionConfig>
    </LazyMotion>
  );
}
