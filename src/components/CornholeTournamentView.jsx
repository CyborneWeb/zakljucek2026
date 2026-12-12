import React, { useEffect, useMemo, useState } from 'react';
import { STRINGS, formatNumberSl } from '../strings.sl.js';
import { useFlip } from '../motion.js';
import { FlameIcon } from './Header.jsx';

/**
 * Reusable visual tree / pyramid showing every Cornhole elimination round as a level
 * flowing cleanly down to the Finale. Used in both the main tournament view and TV Mode.
 */
export function CornholeTreeVisualization({
  summary,
  selectedRoundId = null,
  onSelectRound = null,
  compact = false,
}) {
  const { roundSummaries, teamsById } = summary;
  if (!roundSummaries || roundSummaries.length === 0) return null;

  // Build projected future levels so players can immediately see the full tree path to the Finale
  const lastRound = roundSummaries[roundSummaries.length - 1];
  const projectedLevels = [];
  if (lastRound && !lastRound.isFinal) {
    let nextCount = lastRound.teams.length - 1;
    let nextNum = lastRound.number + 1;
    while (nextCount >= 2) {
      projectedLevels.push({
        id: `projected-${nextNum}`,
        number: nextNum,
        teamCount: nextCount,
        isFinal: nextCount === 2,
      });
      nextCount -= 1;
      nextNum += 1;
    }
  }

  return (
    <div className={`ch-tree ${compact ? 'ch-tree-compact' : ''}`}>
      {roundSummaries.map((rs, idx) => {
        const isSelected = selectedRoundId === rs.roundId;
        const isClickable = Boolean(onSelectRound);
        const label = STRINGS.cornholeTournament.roundTitle(rs.number, rs.teams.length, rs.isFinal);
        const statusText = rs.completed
          ? STRINGS.cornholeTournament.roundStatusDone
          : STRINGS.cornholeTournament.roundStatusActive;

        return (
          <React.Fragment key={rs.roundId}>
            {idx > 0 && (
              <div className="ch-tree-connector" aria-hidden="true">
                <span className="ch-tree-connector-line" />
                <span className="ch-tree-connector-arrow">▼</span>
              </div>
            )}
            <div
              className={`ch-tree-level ${rs.isFinal ? 'is-final' : ''} ${
                !rs.completed ? 'is-active' : 'is-done'
              } ${isSelected ? 'is-selected' : ''} ${isClickable ? 'is-clickable' : ''}`}
              role={isClickable ? 'button' : undefined}
              tabIndex={isClickable ? 0 : undefined}
              onClick={isClickable ? () => onSelectRound(rs.roundId) : undefined}
              onKeyDown={
                isClickable
                  ? (e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectRound(rs.roundId);
                      }
                    }
                  : undefined
              }
            >
              <div className="ch-tree-level-head">
                <div className="ch-tree-level-title-wrap">
                  <strong className="ch-tree-level-title">{label}</strong>
                  <span className="mini-badge badge-neutral">
                    {STRINGS.cornholeTournament.roundTeamsBadge(rs.teams.length)}
                  </span>
                </div>
                <div className="ch-tree-level-meta">
                  <span className="ch-tree-progress">
                    {STRINGS.tournament.progressLabel(rs.playedMatches, rs.totalMatches)}
                  </span>
                  <span
                    className={`mini-badge ${rs.completed ? 'badge-done' : 'badge-gold'}`}
                  >
                    {statusText}
                  </span>
                </div>
              </div>

              <div className="ch-tree-nodes">
                {rs.rows.map((row) => {
                  const isChampion = rs.isFinal && rs.completed && rs.winnerTeamId === row.teamId;
                  const isRunnerUp =
                    rs.isFinal && rs.completed && rs.eliminatedTeamId === row.teamId;
                  const isEliminated =
                    !rs.isFinal && rs.completed && rs.eliminatedTeamId === row.teamId;
                  const isAdvancing =
                    !rs.isFinal && rs.completed && rs.eliminatedTeamId !== row.teamId;
                  const isBottomWarning =
                    !rs.completed &&
                    !rs.isFinal &&
                    rs.allMatchesPlayed &&
                    rs.bottomTeamIds.includes(row.teamId);

                  return (
                    <div
                      key={row.teamId}
                      className={`ch-tree-node ${isChampion ? 'node-champion' : ''} ${
                        isRunnerUp ? 'node-runnerup' : ''
                      } ${isEliminated ? 'node-eliminated' : ''} ${
                        isAdvancing ? 'node-advancing' : ''
                      } ${isBottomWarning ? 'node-warning' : ''}`}
                      style={{ '--team-color': row.color }}
                    >
                      <div className="ch-tree-node-top">
                        <span
                          className="team-color-dot"
                          style={{ backgroundColor: row.color }}
                          aria-hidden="true"
                        />
                        <span className="ch-tree-node-name">{row.name}</span>
                        {!rs.isFinal && (
                          <strong className="ch-tree-node-pts">
                            {formatNumberSl(row.points)}
                          </strong>
                        )}
                      </div>
                      {row.society && !compact && (
                        <span className="ch-tree-node-society">{row.society}</span>
                      )}
                      {isChampion && (
                        <span className="ch-node-tag tag-champion">
                          🏆 {STRINGS.cornholeTournament.statusChampion}
                        </span>
                      )}
                      {isRunnerUp && (
                        <span className="ch-node-tag tag-runnerup">
                          🥈 {STRINGS.cornholeTournament.statusRunnerUp}
                        </span>
                      )}
                      {isEliminated && (
                        <span className="ch-node-tag tag-eliminated">
                          ✕ {STRINGS.cornholeTournament.statusEliminated(rs.teams.length)}
                        </span>
                      )}
                      {isAdvancing && (
                        <span className="ch-node-tag tag-advancing">
                          ✓ {STRINGS.cornholeTournament.statusAdvancing}
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </React.Fragment>
        );
      })}

      {projectedLevels.map((proj) => (
        <React.Fragment key={proj.id}>
          <div className="ch-tree-connector is-projected" aria-hidden="true">
            <span className="ch-tree-connector-line" />
            <span className="ch-tree-connector-arrow">▼</span>
          </div>
          <div className={`ch-tree-level is-projected ${proj.isFinal ? 'is-final' : ''}`}>
            <div className="ch-tree-level-head">
              <div className="ch-tree-level-title-wrap">
                <strong className="ch-tree-level-title">
                  {STRINGS.cornholeTournament.roundTitle(proj.number, proj.teamCount, proj.isFinal)}
                </strong>
                <span className="mini-badge badge-neutral">
                  {STRINGS.cornholeTournament.roundTeamsBadge(proj.teamCount)}
                </span>
              </div>
              <span className="mini-badge badge-neutral">
                {STRINGS.cornholeTournament.roundStatusUpcoming}
              </span>
            </div>
            <div className="ch-tree-nodes">
              {Array.from({ length: proj.teamCount }, (_, slotIdx) => (
                <div key={slotIdx} className="ch-tree-node node-placeholder">
                  <span className="ch-tree-node-name">?</span>
                </div>
              ))}
            </div>
          </div>
        </React.Fragment>
      ))}
    </div>
  );
}

/**
 * Modal for recording or editing a Cornhole match result (winner + optional score).
 */
function CornholeMatchPickerModal({ match, isFinal, onChoose, onClose }) {
  const [scoreA, setScoreA] = useState(
    match?.result?.scoreA !== null && match?.result?.scoreA !== undefined
      ? String(match.result.scoreA)
      : ''
  );
  const [scoreB, setScoreB] = useState(
    match?.result?.scoreB !== null && match?.result?.scoreB !== undefined
      ? String(match.result.scoreB)
      : ''
  );

  useEffect(() => {
    if (!match) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [match, onClose]);

  if (!match) return null;

  function submitWinner(winner) {
    onChoose({
      winner,
      scoreA: scoreA.trim() !== '' ? Number(scoreA) : null,
      scoreB: scoreB.trim() !== '' ? Number(scoreB) : null,
    });
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card picker-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ch-match-picker-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="ch-match-picker-title" className="modal-title">
          {STRINGS.cornholeTournament.pickMatchTitle(match.aName, match.bName)}
        </h3>

        <div className="ch-score-inputs">
          <span className="field-label">{STRINGS.cornholeTournament.scoreOptionalHint}</span>
          <div className="ch-score-inputs-row">
            <label className="ch-score-field">
              <span>{match.aName}</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                className="text-input text-input-sm"
                placeholder="0"
                value={scoreA}
                onChange={(e) => setScoreA(e.target.value)}
              />
            </label>
            <span className="ch-score-colon">:</span>
            <label className="ch-score-field">
              <span>{match.bName}</span>
              <input
                type="number"
                min="0"
                inputMode="numeric"
                className="text-input text-input-sm"
                placeholder="0"
                value={scoreB}
                onChange={(e) => setScoreB(e.target.value)}
              />
            </label>
          </div>
        </div>

        <div className="picker-options">
          <button
            type="button"
            className={`btn picker-btn picker-win ${
              match.result?.winner === match.a ? 'picker-selected' : ''
            }`}
            onClick={() => submitWinner(match.a)}
          >
            {STRINGS.cornholeTournament.winnerWinsBtn(match.aName)}
          </button>
          {!isFinal && (
            <button
              type="button"
              className={`btn picker-btn picker-draw ${
                match.result?.winner === 'draw' ? 'picker-selected' : ''
              }`}
              onClick={() => submitWinner('draw')}
            >
              {STRINGS.cornholeTournament.drawBtn}
            </button>
          )}
          <button
            type="button"
            className={`btn picker-btn picker-win ${
              match.result?.winner === match.b ? 'picker-selected' : ''
            }`}
            onClick={() => submitWinner(match.b)}
          >
            {STRINGS.cornholeTournament.winnerWinsBtn(match.bName)}
          </button>
          {match.played && (
            <button
              type="button"
              className="btn btn-danger-ghost picker-clear"
              onClick={() => onChoose(null)}
            >
              {STRINGS.cornholeTournament.clearResultBtn}
            </button>
          )}
        </div>

        <div className="modal-actions">
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {STRINGS.common.cancel}
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Main interactive Cornhole tournament screen:
 * 1. Multi-level visual tree
 * 2. Remaining matches for the active round (with 1-click result entry)
 * 3. Current round standings + played matches
 * 4. Last-place elimination & tie-breaker (Duel for 2 tied teams, or multi-round Sudden Death)
 */
export function CornholeTournamentView({
  state,
  summary,
  readOnly,
  reducedMotion = false,
  onSetMatchResult,
  onStartMatch,
  onReleaseMatch,
  onStartTieBreaker,
  onSetDuelWinner,
  onSetSdScore,
  onAddNextSdRound,
  onClearTieBreaker,
  onFinalizeRound,
}) {
  const activeRound = summary.activeRoundSummary;
  const [selectedRoundId, setSelectedRoundId] = useState(activeRound?.roundId || null);
  const [pickerMatch, setPickerMatch] = useState(null);

  // Follow newly created rounds automatically
  useEffect(() => {
    if (activeRound?.roundId) {
      setSelectedRoundId(activeRound.roundId);
    }
  }, [activeRound?.roundId]);

  const viewedRoundSummary = useMemo(() => {
    return (
      summary.roundSummaries.find((rs) => rs.roundId === selectedRoundId) ||
      activeRound ||
      null
    );
  }, [summary.roundSummaries, selectedRoundId, activeRound]);

  const viewedRoundObj = useMemo(() => {
    if (!viewedRoundSummary) return null;
    return (state.rounds || []).find((r) => r.id === viewedRoundSummary.roundId) || null;
  }, [state.rounds, viewedRoundSummary]);

  const matchOrderKey = viewedRoundSummary
    ? `${viewedRoundSummary.roundId}|${viewedRoundSummary.remainingMatches
        .map((m) => `${m.key}:${m.isActive ? 'A' : m.bothTeamsFree ? 'F' : 'W'}`)
        .join(',')}`
    : '';
  const registerMatchEl = useFlip(matchOrderKey, !reducedMotion);

  if (!viewedRoundSummary || !viewedRoundObj) return null;

  const isViewingPast = Boolean(activeRound && viewedRoundSummary.roundId !== activeRound.roundId);
  const canEditViewedRound = !readOnly && !viewedRoundSummary.completed;
  const roundLabel = STRINGS.cornholeTournament.roundTitle(
    viewedRoundSummary.number,
    viewedRoundSummary.teams.length,
    viewedRoundSummary.isFinal
  );

  const tiedTeams = viewedRoundSummary.bottomTeamIds
    .map((id) => summary.teamsById.get(id))
    .filter(Boolean);
  const tb = viewedRoundObj.tieBreaker;
  const tbEval = viewedRoundSummary.tieBreakerEval;
  const readyElimTeam = viewedRoundSummary.readyToEliminateTeamId
    ? summary.teamsById.get(viewedRoundSummary.readyToEliminateTeamId)
    : null;
  const finalWinnerTeam = viewedRoundSummary.finalWinnerCandidateId
    ? summary.teamsById.get(viewedRoundSummary.finalWinnerCandidateId)
    : null;

  return (
    <div className="ch-tournament-layout">
      {/* Past-round banner when inspecting an earlier level */}
      {isViewingPast && activeRound && (
        <div className="notice notice-info notice-flex">
          <span>{STRINGS.cornholeTournament.inspectingPastRound(roundLabel)}</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => setSelectedRoundId(activeRound.roundId)}
          >
            {STRINGS.cornholeTournament.backToActiveRound}
          </button>
        </div>
      )}

      {/* Side-by-side split: narrower Tournament Tree on the left, Active Round Workspace on the right */}
      <div className="ch-main-split">
        {/* 1. Multi-level Tournament Tree */}
        <div className="ch-tree-column">
          <section className="panel ch-tree-panel">
            <div className="panel-header">
              <div>
                <h2 className="panel-title">{STRINGS.cornholeTournament.treeHeading}</h2>
                <p className="panel-desc">{STRINGS.cornholeTournament.treeSubtitle}</p>
              </div>
              <div className="panel-header-meta">
                <span className="count-pill">
                  {STRINGS.tournament.progressLabel(
                    summary.totalPlayedMatches,
                    summary.totalScheduledMatches
                  )}
                </span>
              </div>
            </div>

            <CornholeTreeVisualization
              summary={summary}
              selectedRoundId={viewedRoundSummary.roundId}
              onSelectRound={setSelectedRoundId}
            />
          </section>
        </div>

        {/* 2. Active Round Workspace: Remaining Matches, Decision / Tie-Breaker & Round Standings */}
        <div className="ch-workspace-column">
          {/* Remaining Matches Panel */}
          <section className="panel">
            <div className="panel-header">
              <div>
                <h3 className="panel-title">
                  {viewedRoundSummary.isFinal
                    ? STRINGS.cornholeTournament.finalMatchHeading
                    : STRINGS.cornholeTournament.remainingHeading}
                </h3>
                <p className="panel-desc">{roundLabel}</p>
              </div>
              <div className="panel-header-meta">
                <span
                  className={`mini-badge ${
                    viewedRoundSummary.remainingMatches.length === 0
                      ? 'badge-done'
                      : 'badge-gold'
                  }`}
                >
                  {STRINGS.cornholeTournament.remainingCountBadge(
                    viewedRoundSummary.remainingMatches.length
                  )}
                </span>
              </div>
            </div>

            {viewedRoundSummary.remainingMatches.length === 0 ? (
              <p className="subtle-hint">{STRINGS.cornholeTournament.remainingAllDone}</p>
            ) : (
              <div className="ch-matches-sections">
                {/* 1. Matches currently in progress */}
                {viewedRoundSummary.activeMatches.length > 0 && (
                  <div className="ch-match-group">
                    <h4 className="ch-sub-heading ch-sub-heading-live">
                      <span className="ch-live-dot" aria-hidden="true" />
                      <span>
                        {STRINGS.cornholeTournament.activeMatchesHeading} (
                        {viewedRoundSummary.activeMatches.length})
                      </span>
                    </h4>
                    <div className="ch-remaining-grid">
                      {viewedRoundSummary.activeMatches.map((m) => (
                        <div
                          key={m.key}
                          ref={(el) => registerMatchEl(m.key, el)}
                          className="ch-match-card is-live"
                        >
                          <span className="ch-live-pill">
                            <span className="ch-live-dot" aria-hidden="true" />
                            {STRINGS.cornholeTournament.inProgressBadge}
                          </span>
                          <div className="ch-match-teams">
                            <span className="ch-match-team">
                              <span
                                className="team-color-dot"
                                style={{ backgroundColor: m.aColor }}
                                aria-hidden="true"
                              />
                              <strong>{m.aName}</strong>
                            </span>
                            <span className="ch-match-vs">{STRINGS.tournament.vs}</span>
                            <span className="ch-match-team">
                              <span
                                className="team-color-dot"
                                style={{ backgroundColor: m.bColor }}
                                aria-hidden="true"
                              />
                              <strong>{m.bName}</strong>
                            </span>
                          </div>
                          {canEditViewedRound && (
                            <div className="ch-match-actions">
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={() => setPickerMatch(m)}
                              >
                                {STRINGS.cornholeTournament.recordResultBtn}
                              </button>
                              {onReleaseMatch && (
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-xs"
                                  onClick={() =>
                                    onReleaseMatch(viewedRoundSummary.roundId, m.key)
                                  }
                                >
                                  {STRINGS.cornholeTournament.releaseMatchBtn}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 2. Ready matches where BOTH teams are currently free */}
                {viewedRoundSummary.freeMatches.length > 0 && (
                  <div className="ch-match-group">
                    {viewedRoundSummary.activeMatches.length > 0 && (
                      <h4 className="ch-sub-heading ch-sub-heading-ready">
                        {STRINGS.cornholeTournament.freeMatchesHeading} (
                        {viewedRoundSummary.freeMatches.length})
                      </h4>
                    )}
                    <div className="ch-remaining-grid">
                      {viewedRoundSummary.freeMatches.map((m) => (
                        <div
                          key={m.key}
                          ref={(el) => registerMatchEl(m.key, el)}
                          className={`ch-match-card ${
                            viewedRoundSummary.activeMatches.length > 0 ? 'is-ready' : ''
                          }`}
                        >
                          <div className="ch-match-teams">
                            <span className="ch-match-team">
                              <span
                                className="team-color-dot"
                                style={{ backgroundColor: m.aColor }}
                                aria-hidden="true"
                              />
                              <strong>{m.aName}</strong>
                            </span>
                            <span className="ch-match-vs">{STRINGS.tournament.vs}</span>
                            <span className="ch-match-team">
                              <span
                                className="team-color-dot"
                                style={{ backgroundColor: m.bColor }}
                                aria-hidden="true"
                              />
                              <strong>{m.bName}</strong>
                            </span>
                          </div>
                          {canEditViewedRound && (
                            <div className="ch-match-actions">
                              {onStartMatch && (
                                <button
                                  type="button"
                                  className="btn btn-secondary btn-xs"
                                  onClick={() =>
                                    onStartMatch(viewedRoundSummary.roundId, m.key)
                                  }
                                >
                                  ▶ {STRINGS.cornholeTournament.startMatchBtn}
                                </button>
                              )}
                              <button
                                type="button"
                                className="btn btn-primary btn-xs"
                                onClick={() => setPickerMatch(m)}
                              >
                                {STRINGS.cornholeTournament.recordResultBtn}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 3. Waiting matches where at least one team is currently playing */}
                {viewedRoundSummary.waitingMatches.length > 0 && (
                  <div className="ch-match-group">
                    <h4 className="ch-sub-heading ch-sub-heading-waiting">
                      {STRINGS.cornholeTournament.waitingMatchesHeading} (
                      {viewedRoundSummary.waitingMatches.length})
                    </h4>
                    <div className="ch-remaining-grid">
                      {viewedRoundSummary.waitingMatches.map((m) => {
                        const busyNames = [
                          m.aBusy ? m.aName : null,
                          m.bBusy ? m.bName : null,
                        ].filter(Boolean);

                        return (
                          <div
                            key={m.key}
                            ref={(el) => registerMatchEl(m.key, el)}
                            className="ch-match-card is-waiting"
                          >
                            <div className="ch-match-teams">
                              <span
                                className={`ch-match-team ${m.aBusy ? 'is-busy-team' : ''}`}
                              >
                                <span
                                  className="team-color-dot"
                                  style={{ backgroundColor: m.aColor }}
                                  aria-hidden="true"
                                />
                                <strong>{m.aName}</strong>
                              </span>
                              <span className="ch-match-vs">{STRINGS.tournament.vs}</span>
                              <span
                                className={`ch-match-team ${m.bBusy ? 'is-busy-team' : ''}`}
                              >
                                <span
                                  className="team-color-dot"
                                  style={{ backgroundColor: m.bColor }}
                                  aria-hidden="true"
                                />
                                <strong>{m.bName}</strong>
                              </span>
                            </div>
                            <span className="ch-busy-note">
                              {STRINGS.cornholeTournament.waitingForTeamsNote(
                                busyNames.join(', ')
                              )}
                            </span>
                            {canEditViewedRound && (
                              <div className="ch-match-actions">
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-xs"
                                  onClick={() => setPickerMatch(m)}
                                >
                                  {STRINGS.cornholeTournament.recordResultBtn}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Played matches in this round */}
            {viewedRoundSummary.matches.some((m) => m.played) && (
              <div className="ch-played-section">
                <h4 className="ch-sub-heading">
                  {STRINGS.cornholeTournament.playedMatchesHeading}
                </h4>
                <ul className="ch-played-list">
                  {viewedRoundSummary.matches
                    .filter((m) => m.played)
                    .map((m) => {
                      const hasScores =
                        Number.isFinite(m.result?.scoreA) && Number.isFinite(m.result?.scoreB);
                      const aWon = m.result?.winner === m.a;
                      const bWon = m.result?.winner === m.b;
                      const isDraw = m.result?.winner === 'draw';

                      return (
                        <li key={m.key} className="ch-played-item">
                          <div className="ch-played-teams">
                            <span className={`ch-played-side ${aWon ? 'is-winner' : ''}`}>
                              <span
                                className="team-color-dot team-color-dot-sm"
                                style={{ backgroundColor: m.aColor }}
                                aria-hidden="true"
                              />
                              <span>{m.aName}</span>
                            </span>
                            <span className="ch-played-mid">
                              {hasScores
                                ? `${m.result.scoreA} : ${m.result.scoreB}`
                                : isDraw
                                  ? STRINGS.tournament.drawShort
                                  : STRINGS.tournament.vs}
                            </span>
                            <span className={`ch-played-side ${bWon ? 'is-winner' : ''}`}>
                              <span
                                className="team-color-dot team-color-dot-sm"
                                style={{ backgroundColor: m.bColor }}
                                aria-hidden="true"
                              />
                              <span>{m.bName}</span>
                            </span>
                          </div>
                          {canEditViewedRound && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-xs"
                              onClick={() => setPickerMatch(m)}
                            >
                              {STRINGS.cornholeTournament.editTeamBtn}
                            </button>
                          )}
                        </li>
                      );
                    })}
                </ul>
              </div>
            )}
          </section>

          {/* 3. End-of-Round Elimination / Tie-Breaker / Final Decision Panel */}
          {viewedRoundSummary.allMatchesPlayed && !viewedRoundSummary.completed && (
            <section className="panel ch-decision-panel">
              {viewedRoundSummary.isFinal ? (
                <>
                  <h3 className="panel-title">{STRINGS.cornholeTournament.finalMatchHeading}</h3>
                  {viewedRoundSummary.finalIsDraw ? (
                    <div className="notice notice-warning">
                      {STRINGS.cornholeTournament.finalDrawNotAllowed}
                    </div>
                  ) : finalWinnerTeam ? (
                    <div className="ch-decision-ready">
                      <p>
                        🏆 <strong>{finalWinnerTeam.name}</strong>
                      </p>
                      {!readOnly && (
                        <button
                          type="button"
                          className="btn btn-accent"
                          onClick={() => onFinalizeRound(viewedRoundSummary.roundId)}
                        >
                          {STRINGS.cornholeTournament.confirmFinalBtn(finalWinnerTeam.name)}
                        </button>
                      )}
                    </div>
                  ) : null}
                </>
              ) : !viewedRoundSummary.needsLastPlaceTieBreaker && readyElimTeam ? (
                <>
                  <h3 className="panel-title">
                    {STRINGS.cornholeTournament.lastPlaceEliminationHeading}
                  </h3>
                  <p className="panel-desc">
                    {STRINGS.cornholeTournament.uniqueLastPlaceBody(readyElimTeam.name)}
                  </p>
                  {!readOnly && (
                    <div className="ch-decision-actions">
                      <button
                        type="button"
                        className="btn btn-accent"
                        onClick={() => onFinalizeRound(viewedRoundSummary.roundId)}
                      >
                        {STRINGS.cornholeTournament.confirmEliminateBtn(
                          readyElimTeam.name,
                          viewedRoundSummary.teams.length
                        )}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <>
                  <h3 className="panel-title">{STRINGS.cornholeTournament.tieAtBottomHeading}</h3>
                  <p className="panel-desc">
                    {STRINGS.cornholeTournament.tieAtBottomBody(
                      tiedTeams.map((t) => t.name).join(', ')
                    )}
                  </p>

                  {/* Choose tie-breaker mode if not started yet */}
                  {!tb && !readOnly && (
                    <div className="ch-tie-mode-grid">
                      {viewedRoundSummary.canUseDuelTieBreaker && (
                        <div className="ch-tie-mode-card">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() =>
                              onStartTieBreaker(viewedRoundSummary.roundId, 'duel')
                            }
                          >
                            ⚔️ {STRINGS.cornholeTournament.chooseDuelBtn}
                          </button>
                          <p className="subtle-hint">{STRINGS.cornholeTournament.chooseDuelHint}</p>
                        </div>
                      )}
                      <div className="ch-tie-mode-card">
                        <button
                          type="button"
                          className="btn btn-accent"
                          onClick={() =>
                            onStartTieBreaker(viewedRoundSummary.roundId, 'sudden-death')
                          }
                        >
                          ⚡ {STRINGS.cornholeTournament.chooseSuddenDeathBtn}
                        </button>
                        <p className="subtle-hint">
                          {STRINGS.cornholeTournament.chooseSuddenDeathHint}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Active Duel Tie-Breaker (exact 2 teams) */}
                  {tb && tb.mode === 'duel' && (
                    <div className="ch-tie-active-box">
                      <div className="ch-tie-active-head">
                        <h4>⚔️ {STRINGS.cornholeTournament.duelHeading}</h4>
                        {!readOnly && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => onClearTieBreaker(viewedRoundSummary.roundId)}
                          >
                            {STRINGS.cornholeTournament.changeTieModeBtn}
                          </button>
                        )}
                      </div>
                      <div className="ch-duel-buttons">
                        {(tb.initialTiedTeamIds || []).map((tid) => {
                          const team = summary.teamsById.get(tid);
                          if (!team) return null;
                          const isWinner = tb.duelWinnerId === tid;
                          return (
                            <button
                              key={tid}
                              type="button"
                              disabled={readOnly}
                              className={`btn ch-duel-btn ${
                                isWinner ? 'btn-accent' : 'btn-secondary'
                              }`}
                              onClick={() => onSetDuelWinner(viewedRoundSummary.roundId, tid)}
                            >
                              <span
                                className="team-color-dot"
                                style={{ backgroundColor: team.color }}
                                aria-hidden="true"
                              />
                              <span>{STRINGS.cornholeTournament.duelWinnerLabel(team.name)}</span>
                            </button>
                          );
                        })}
                      </div>
                      {tbEval?.resolved && readyElimTeam && (
                        <div className="ch-decision-ready">
                          <p>
                            {STRINGS.cornholeTournament.duelResolvedBody(
                              summary.teamsById.get(tb.duelWinnerId)?.name || '',
                              readyElimTeam.name
                            )}
                          </p>
                          {!readOnly && (
                            <button
                              type="button"
                              className="btn btn-accent"
                              onClick={() => onFinalizeRound(viewedRoundSummary.roundId)}
                            >
                              {STRINGS.cornholeTournament.confirmEliminateBtn(
                                readyElimTeam.name,
                                viewedRoundSummary.teams.length
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Active Sudden-Death Multi-Round Tie-Breaker (2+ teams) */}
                  {tb && tb.mode === 'sudden-death' && (
                    <div className="ch-tie-active-box">
                      <div className="ch-tie-active-head">
                        <h4>⚡ {STRINGS.cornholeTournament.suddenDeathHeading}</h4>
                        {!readOnly && (
                          <button
                            type="button"
                            className="btn btn-ghost btn-xs"
                            onClick={() => onClearTieBreaker(viewedRoundSummary.roundId)}
                          >
                            {STRINGS.cornholeTournament.changeTieModeBtn}
                          </button>
                        )}
                      </div>
                      <p className="subtle-hint">{STRINGS.cornholeTournament.suddenDeathRuleNote}</p>

                      <div className="ch-sd-rounds">
                        {(tb.sdRounds || []).map((sr) => (
                          <div key={sr.roundNumber} className="ch-sd-round-card">
                            <div className="ch-sd-round-title">
                              {STRINGS.cornholeTournament.sdRoundLabel(sr.roundNumber)}
                            </div>
                            <div className="ch-sd-teams">
                              {(sr.teamIds || []).map((tid) => {
                                const team = summary.teamsById.get(tid);
                                if (!team) return null;
                                const val = sr.scores?.[tid];
                                const isSafe = tbEval?.safeTeamIds?.includes(tid);

                                return (
                                  <div key={tid} className="ch-sd-team-row">
                                    <div className="ch-sd-team-name">
                                      <span
                                        className="team-color-dot"
                                        style={{ backgroundColor: team.color }}
                                        aria-hidden="true"
                                      />
                                      <strong>{team.name}</strong>
                                      {isSafe && (
                                        <span className="mini-badge badge-done">
                                          {STRINGS.cornholeTournament.sdSafeBadge}
                                        </span>
                                      )}
                                    </div>
                                    <div className="ch-sd-score-controls">
                                      {!readOnly ? (
                                        <>
                                          {[
                                            { pts: 0, lbl: STRINGS.cornholeTournament.sdQuickMiss },
                                            { pts: 1, lbl: STRINGS.cornholeTournament.sdQuickBoard },
                                            { pts: 3, lbl: STRINGS.cornholeTournament.sdQuickHole },
                                          ].map((opt) => (
                                            <button
                                              key={opt.pts}
                                              type="button"
                                              className={`btn btn-xs ${
                                                val === opt.pts ? 'btn-accent' : 'btn-secondary'
                                              }`}
                                              onClick={() =>
                                                onSetSdScore(
                                                  viewedRoundSummary.roundId,
                                                  sr.roundNumber,
                                                  tid,
                                                  opt.pts
                                                )
                                              }
                                            >
                                              {opt.lbl}
                                            </button>
                                          ))}
                                          <input
                                            type="number"
                                            min="0"
                                            inputMode="numeric"
                                            className="text-input text-input-sm ch-sd-custom-input"
                                            value={val === null || val === undefined ? '' : val}
                                            placeholder="—"
                                            onChange={(e) =>
                                              onSetSdScore(
                                                viewedRoundSummary.roundId,
                                                sr.roundNumber,
                                                tid,
                                                e.target.value === '' ? null : Number(e.target.value)
                                              )
                                            }
                                          />
                                        </>
                                      ) : (
                                        <strong className="ch-sd-readonly-score">
                                          {val === null || val === undefined ? '—' : `${val} t.`}
                                        </strong>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ))}
                      </div>

                      {tbEval?.needsNextSdRound && !readOnly && (
                        <div className="ch-decision-ready">
                          <p>{STRINGS.cornholeTournament.sdStillTiedNote}</p>
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => onAddNextSdRound(viewedRoundSummary.roundId)}
                          >
                            {STRINGS.cornholeTournament.sdAddNextRoundBtn}
                          </button>
                        </div>
                      )}

                      {tbEval?.resolved && readyElimTeam && (
                        <div className="ch-decision-ready">
                          <p>{STRINGS.cornholeTournament.sdResolvedBody(readyElimTeam.name)}</p>
                          {!readOnly && (
                            <button
                              type="button"
                              className="btn btn-accent"
                              onClick={() => onFinalizeRound(viewedRoundSummary.roundId)}
                            >
                              {STRINGS.cornholeTournament.confirmEliminateBtn(
                                readyElimTeam.name,
                                viewedRoundSummary.teams.length
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </section>
          )}

          {/* Current Round Standings */}
          <div className="leaderboard-card">
            <div className="leaderboard-header">
              <h3 className="leaderboard-title">{STRINGS.cornholeTournament.standingsHeading}</h3>
              <span className="mini-badge badge-neutral">{roundLabel}</span>
            </div>
            <div className="table-scroll">
              <table className="lb-table">
                <thead>
                  <tr>
                    <th className="col-rank">{STRINGS.leaderboard.rank}</th>
                    <th className="col-group">{STRINGS.leaderboard.group}</th>
                    <th className="col-num">{STRINGS.leaderboard.wins}</th>
                    <th className="col-num">{STRINGS.leaderboard.draws}</th>
                    <th className="col-num">{STRINGS.leaderboard.losses}</th>
                    <th className="col-pts">{STRINGS.leaderboard.points}</th>
                  </tr>
                </thead>
                <tbody>
                  {viewedRoundSummary.rows.map((row) => {
                    const isLeader = viewedRoundSummary.playedMatches > 0 && row.rank === 1;
                    const isBottom =
                      !viewedRoundSummary.isFinal &&
                      viewedRoundSummary.allMatchesPlayed &&
                      viewedRoundSummary.bottomTeamIds.includes(row.teamId);
                    const isEliminated =
                      viewedRoundSummary.completed &&
                      !viewedRoundSummary.isFinal &&
                      viewedRoundSummary.eliminatedTeamId === row.teamId;

                    return (
                      <tr
                        key={row.teamId}
                        className={`lb-row ${isLeader ? 'lb-row-leader' : ''} ${
                          isBottom || isEliminated ? 'ch-row-danger' : ''
                        }`}
                      >
                        <td className="col-rank">
                          <span className={`rank-badge ${isLeader ? 'rank-first' : ''}`}>
                            {row.rank}
                          </span>
                        </td>
                        <td className="col-group">
                          <div className="lb-group-cell">
                            {isLeader && <FlameIcon className="leader-flame" />}
                            <span
                              className="team-color-dot"
                              style={{ backgroundColor: row.color }}
                              aria-hidden="true"
                            />
                            <span className="lb-group-name">{row.name}</span>
                          </div>
                        </td>
                        <td className="col-num">{row.wins}</td>
                        <td className="col-num">{row.draws}</td>
                        <td className="col-num">{row.losses}</td>
                        <td className="col-pts">
                          <strong>{formatNumberSl(row.points)}</strong>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Match result picker modal */}
      <CornholeMatchPickerModal
        match={pickerMatch}
        isFinal={viewedRoundSummary.isFinal}
        onClose={() => setPickerMatch(null)}
        onChoose={(res) => {
          if (pickerMatch) {
            onSetMatchResult(viewedRoundSummary.roundId, pickerMatch.key, res);
          }
          setPickerMatch(null);
        }}
      />
    </div>
  );
}

/**
 * Final rankings / placements view for the Cornhole tournament.
 */
export function CornholeResultsView({
  summary,
  resultsSealed,
  readOnly,
  onOpenCelebration,
  onRevealWinner,
}) {
  return (
    <section className="panel">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">{STRINGS.cornholeTournament.resultsHeading}</h2>
          {!summary.isFinished && (
            <p className="panel-desc">{STRINGS.cornholeTournament.resultsInProgressHint}</p>
          )}
        </div>
        <div className="panel-header-meta">
          {summary.isFinished && !resultsSealed && onOpenCelebration && (
            <button type="button" className="btn btn-accent btn-sm" onClick={onOpenCelebration}>
              🏆 {STRINGS.results.replayCelebration}
            </button>
          )}
          {resultsSealed && !readOnly && onRevealWinner && (
            <button type="button" className="btn btn-accent btn-sm" onClick={onRevealWinner}>
              🏆 {STRINGS.celebration.revealButton}
            </button>
          )}
        </div>
      </div>

      {resultsSealed ? (
        <div className="notice notice-info">{STRINGS.celebration.sealedLeaderboardHint}</div>
      ) : summary.placements.length === 0 ? (
        <p className="empty-state">{STRINGS.cornholeTournament.resultsInProgressHint}</p>
      ) : (
        <ol className="ch-placements-list">
          {summary.placements.map((p) => {
            const note =
              p.rank === 1
                ? STRINGS.cornholeTournament.championNote
                : p.rank === 2
                  ? STRINGS.cornholeTournament.runnerUpNote
                  : p.rank === 3
                    ? STRINGS.cornholeTournament.thirdPlaceNote
                    : STRINGS.cornholeTournament.eliminatedRoundNote(p.eliminatedInRound);

            return (
              <li
                key={p.teamId}
                className={`ch-placement-row ${p.rank <= 3 ? `placement-top-${p.rank}` : ''}`}
                style={{ '--team-color': p.color }}
              >
                <span className="ch-placement-rank">
                  {p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : `${p.rank}.`}
                </span>
                <span
                  className="team-color-dot team-color-dot-lg"
                  style={{ backgroundColor: p.color }}
                  aria-hidden="true"
                />
                <div className="ch-placement-info">
                  <div className="ch-placement-title">
                    <strong>{p.name}</strong>
                    {p.society && <span className="mini-badge badge-neutral">{p.society}</span>}
                  </div>
                  {p.members && p.members.length > 0 && (
                    <span className="ch-placement-members">{p.members.join(' • ')}</span>
                  )}
                </div>
                <span className="ch-placement-note">{note}</span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
