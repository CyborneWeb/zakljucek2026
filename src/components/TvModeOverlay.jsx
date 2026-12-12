import React, { useEffect, useMemo, useState } from 'react';
import { STRINGS, formatCount, formatNumberSl, pluralWord, PLURALS } from '../strings.sl.js';
import { getGameRounds, getGroupColor, matchKey } from '../logic/tournament.js';
import { computeMatchupSuggestions } from '../logic/scheduler.js';
import { AnimatedNumber, MOTION_TIMINGS } from '../motion.js';
import { FlameIcon, StationLogo } from './Header.jsx';
import { MatchGrid } from './TournamentStep.jsx';
import { CornholeTreeVisualization } from './CornholeTournamentView.jsx';

function formatClockSl(date) {
  try {
    return date.toLocaleTimeString('sl-SI', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function TvModeOverlay({
  open,
  state,
  summary,
  cornholeSummary = null,
  resultsSealed = false,
  mode = 'host',
  shareCode = null,
  spectatorStatus = null,
  reducedMotion = false,
  onClose,
}) {
  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [intervalMs, setIntervalMs] = useState(MOTION_TIMINGS.tvSlideIntervalMs);
  const [clockText, setClockText] = useState(() => formatClockSl(new Date()));

  const isCornhole = state?.tournamentTypeId === 'cornhole-tournament' && Boolean(cornholeSummary);
  const displayTitle = state?.tournamentName || STRINGS.app.title;
  const groups = state?.groups || [];
  const games = state?.games || [];
  const results = state?.results || {};
  const activeMatches = state?.activeMatches || [];
  const gameRounds = state?.gameRounds || null;

  const groupsById = useMemo(
    () => new Map(groups.map((g) => [g.id, g])),
    [groups]
  );

  // Build dynamic slide list based on current tournament state
  const slides = useMemo(() => {
    if (!state) return [];
    if (resultsSealed) {
      return [{ id: 'sealed', type: 'sealed', label: STRINGS.tvMode.slideSealed }];
    }

    if (isCornhole && cornholeSummary) {
      if (!state.started || cornholeSummary.roundSummaries.length === 0) {
        return [{ id: 'ch-standby', type: 'ch-standby', label: STRINGS.tvMode.slideStandby }];
      }
      const list = [
        { id: 'ch-tree', type: 'ch-tree', label: STRINGS.cornholeTournament.tvSlideTree },
        {
          id: 'ch-round',
          type: 'ch-round',
          label: STRINGS.cornholeTournament.tvSlideCurrentRound,
        },
      ];
      if (cornholeSummary.placements.length > 0) {
        list.push({
          id: 'ch-placements',
          type: 'ch-placements',
          label: STRINGS.cornholeTournament.tvSlidePlacements,
        });
      }
      return list;
    }

    if (!summary) return [];
    if (groups.length === 0) {
      return [{ id: 'standby', type: 'standby', label: STRINGS.tvMode.slideStandby }];
    }

    const list = [
      { id: 'leaderboard', type: 'leaderboard', label: STRINGS.tvMode.slideLeaderboard },
    ];
    if (games.length > 0) {
      list.push({ id: 'per-game', type: 'per-game', label: STRINGS.tvMode.slidePerGame });
      list.push({ id: 'stations', type: 'stations', label: STRINGS.tvMode.slideStations });
      if (groups.length >= 2) {
        for (const game of games) {
          list.push({
            id: `game-${game.id}`,
            type: 'game',
            game,
            label: game.name,
          });
        }
      }
    }
    return list;
  }, [state, summary, cornholeSummary, isCornhole, resultsSealed, groups.length, games]);

  const safeIndex = slides.length > 0 ? slideIndex % slides.length : 0;
  const activeSlide = slides[safeIndex] || null;

  // Reset slide index when entering TV mode
  useEffect(() => {
    if (!open) return;
    setSlideIndex(0);
    setPaused(false);
  }, [open]);

  // Live clock tick (every 15 seconds)
  useEffect(() => {
    if (!open) return undefined;
    setClockText(formatClockSl(new Date()));
    const id = window.setInterval(() => {
      setClockText(formatClockSl(new Date()));
    }, 15000);
    return () => window.clearInterval(id);
  }, [open]);

  // Auto-rotate slides while unpaused
  useEffect(() => {
    if (!open || paused || slides.length <= 1) return undefined;
    const id = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slides.length);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [open, paused, slides.length, intervalMs]);

  // Keyboard navigation (Esc = exit, Space/P = pause, Left/Right = switch slide)
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (slides.length > 1) setSlideIndex((prev) => (prev + 1) % slides.length);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (slides.length > 1) {
          setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length);
        }
      } else if (e.key === ' ' || e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        setPaused((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, slides.length, onClose]);

  const suggestions = useMemo(() => {
    if (!open || isCornhole || groups.length < 2 || games.length === 0) return [];
    return computeMatchupSuggestions(groups, games, results, activeMatches);
  }, [open, isCornhole, groups, games, results, activeMatches]);

  if (!open || !state || (!summary && !isCornhole) || !activeSlide) return null;

  const totalPlayed = isCornhole
    ? cornholeSummary.totalPlayedMatches
    : summary.totalPlayedMatches;
  const totalScheduled = isCornhole
    ? cornholeSummary.totalScheduledMatches
    : summary.totalRegularMatches;
  const overallPct = totalScheduled > 0 ? Math.round((totalPlayed / totalScheduled) * 100) : 0;

  const hasAnyPlayed = isCornhole
    ? totalPlayed > 0
    : summary.totalPlayedMatches > 0 || summary.hasBonusPoints;
  const winnerGroup = !isCornhole && summary.winnerId ? groupsById.get(summary.winnerId) : null;

  function cycleSpeed() {
    const opts = MOTION_TIMINGS.tvSlideSpeedOptionsMs;
    const idx = opts.indexOf(intervalMs);
    const next = opts[(idx + 1) % opts.length];
    setIntervalMs(next);
  }

  function renderPoints(val) {
    return (
      <AnimatedNumber value={val} reducedMotion={reducedMotion} format={formatNumberSl} />
    );
  }

  return (
    <div
      className="tv-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={STRINGS.tvMode.ariaLabel}
    >
      {/* Top Broadcast Bar */}
      <header className="tv-topbar">
        <div className="tv-brand">
          <div className="tv-brand-emblem">
            <StationLogo className="tv-brand-logo" />
          </div>
          <div className="tv-brand-meta">
            <div className="tv-brand-title">{displayTitle}</div>
            <div className="tv-brand-sub">
              <span>{STRINGS.app.title}</span>
              {shareCode && (
                <span className="tv-live-pill">
                  <span className="live-dot" aria-hidden="true" />
                  {STRINGS.tvMode.roomCodeBadge(shareCode)}
                </span>
              )}
              {mode === 'watch' && spectatorStatus === 'connected' && !shareCode && (
                <span className="tv-live-pill">
                  <span className="live-dot" aria-hidden="true" />
                  {STRINGS.sharing.statusConnected}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="tv-center-status">
          <div className="tv-slide-heading">{activeSlide.label}</div>
          {totalScheduled > 0 && !resultsSealed && (
            <div className="tv-overall-progress">
              <div className="tv-progress-track">
                <div
                  className="tv-progress-fill"
                  style={{ width: `${overallPct}%` }}
                />
              </div>
              <span className="tv-progress-text">
                {STRINGS.tournament.progressLabel(totalPlayed, totalScheduled)} ({overallPct} %)
              </span>
            </div>
          )}
        </div>

        <div className="tv-controls">
          {clockText && <span className="tv-clock">{clockText}</span>}
          {slides.length > 1 && (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-sm tv-ctrl-btn"
                onClick={() =>
                  setSlideIndex((prev) => (prev - 1 + slides.length) % slides.length)
                }
                aria-label={STRINGS.tvMode.prevSlide}
                title={STRINGS.tvMode.prevSlide}
              >
                ‹
              </button>
              <button
                type="button"
                className={`btn btn-sm tv-ctrl-btn ${paused ? 'btn-accent' : 'btn-ghost'}`}
                onClick={() => setPaused((v) => !v)}
                aria-pressed={paused}
              >
                {paused ? STRINGS.tvMode.resume : STRINGS.tvMode.pause}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm tv-ctrl-btn"
                onClick={() => setSlideIndex((prev) => (prev + 1) % slides.length)}
                aria-label={STRINGS.tvMode.nextSlide}
                title={STRINGS.tvMode.nextSlide}
              >
                ›
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm tv-ctrl-btn"
                onClick={cycleSpeed}
                title={STRINGS.tvMode.speedTooltip}
              >
                {Math.round(intervalMs / 1000)} s
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-secondary btn-sm tv-exit-btn"
            onClick={onClose}
          >
            {STRINGS.tvMode.exitButton}
          </button>
        </div>
      </header>

      {/* Main Rotating Broadcast Stage */}
      <main className="tv-stage">
        <div
          key={activeSlide.id}
          className={`tv-slide ${reducedMotion ? '' : 'tv-slide-animated'}`}
        >
          {/* CORNHOLE TOURNAMENT TV SLIDES */}
          {activeSlide.type === 'ch-standby' && (
            <div className="tv-center-card">
              <p className="tv-eyebrow">{STRINGS.tvMode.standbyEyebrow}</p>
              <h2 className="tv-hero-title">{displayTitle}</h2>
              <p className="tv-hero-sub">{STRINGS.tvMode.standbyHint}</p>
              <div className="tv-standby-stats">
                <div className="tv-stat-box">
                  <strong>{(state.teams || []).length}</strong>
                  <span>{pluralWord((state.teams || []).length, PLURALS.team)}</span>
                </div>
              </div>
            </div>
          )}

          {activeSlide.type === 'ch-tree' && cornholeSummary && (
            <div className="tv-panel">
              <CornholeTreeVisualization summary={cornholeSummary} compact />
            </div>
          )}

          {activeSlide.type === 'ch-round' && cornholeSummary?.activeRoundSummary && (() => {
            const rs = cornholeSummary.activeRoundSummary;
            return (
              <div className="tv-stations-layout">
                {rs.remainingMatches.length > 0 && (
                  <section className="tv-active-section">
                    <h3 className="tv-section-heading">
                      {STRINGS.cornholeTournament.remainingHeading} ({rs.remainingMatches.length})
                    </h3>
                    <div className="tv-active-grid">
                      {rs.remainingMatches.slice(0, 6).map((m) => (
                        <div
                          key={m.key}
                          className={`tv-match-card ${m.isActive ? 'tv-match-card-live' : ''}`}
                        >
                          {m.isActive && (
                            <span className="tv-live-pill">
                              <span className="ch-live-dot" aria-hidden="true" />
                              {STRINGS.cornholeTournament.inProgressBadge}
                            </span>
                          )}
                          <div className="tv-match-teams">
                            <span className="tv-team-inline">
                              <span
                                className="team-color-dot"
                                style={{ backgroundColor: m.aColor }}
                                aria-hidden="true"
                              />
                              <strong>{m.aName}</strong>
                            </span>
                            <span className="tv-match-vs">{STRINGS.tournament.vs}</span>
                            <span className="tv-team-inline">
                              <span
                                className="team-color-dot"
                                style={{ backgroundColor: m.bColor }}
                                aria-hidden="true"
                              />
                              <strong>{m.bName}</strong>
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
                <div className="tv-panel">
                  <div className="tv-table-wrap">
                    <table className="tv-lb-table">
                      <thead>
                        <tr>
                          <th className="tv-col-rank">{STRINGS.leaderboard.rank}</th>
                          <th className="tv-col-team">{STRINGS.leaderboard.group}</th>
                          <th className="tv-col-stat">{STRINGS.leaderboard.winsFull}</th>
                          <th className="tv-col-stat">{STRINGS.leaderboard.drawsFull}</th>
                          <th className="tv-col-stat">{STRINGS.leaderboard.lossesFull}</th>
                          <th className="tv-col-pts">{STRINGS.leaderboard.points}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rs.rows.map((row) => (
                          <tr key={row.teamId} className="tv-lb-row">
                            <td className="tv-col-rank">
                              <span className="tv-rank-badge">{row.rank}</span>
                            </td>
                            <td className="tv-col-team">
                              <div className="tv-team-cell">
                                <span
                                  className="team-color-dot team-color-dot-lg"
                                  style={{ backgroundColor: row.color }}
                                  aria-hidden="true"
                                />
                                <span className="tv-team-name">{row.name}</span>
                              </div>
                            </td>
                            <td className="tv-col-stat">{row.wins}</td>
                            <td className="tv-col-stat">{row.draws}</td>
                            <td className="tv-col-stat">{row.losses}</td>
                            <td className="tv-col-pts">{formatNumberSl(row.points)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {activeSlide.type === 'ch-placements' && cornholeSummary && (
            <div className="tv-panel">
              <ol className="ch-placements-list">
                {cornholeSummary.placements.map((p) => (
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
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* SEALED SUSPENSE SLIDE */}
          {activeSlide.type === 'sealed' && (
            <div className="tv-center-card tv-sealed-card">
              <div className="tv-sealed-icon" aria-hidden="true">
                🔥
              </div>
              <p className="tv-eyebrow">{STRINGS.celebration.readyEyebrow}</p>
              <h2 className="tv-hero-title">{STRINGS.celebration.readyTitle}</h2>
              <p className="tv-hero-sub">{STRINGS.celebration.sealedLeaderboardHint}</p>
            </div>
          )}

          {/* STANDBY SLIDE (before groups are generated) */}
          {activeSlide.type === 'standby' && (
            <div className="tv-center-card">
              <p className="tv-eyebrow">{STRINGS.tvMode.standbyEyebrow}</p>
              <h2 className="tv-hero-title">{displayTitle}</h2>
              <p className="tv-hero-sub">{STRINGS.tvMode.standbyHint}</p>
              <div className="tv-standby-stats">
                <div className="tv-stat-box">
                  <strong>{state.members.length}</strong>
                  <span>{pluralWord(state.members.length, PLURALS.member)}</span>
                </div>
                <div className="tv-stat-box">
                  <strong>{games.length}</strong>
                  <span>{pluralWord(games.length, PLURALS.game)}</span>
                </div>
              </div>
              {games.length > 0 && (
                <div className="tv-standby-games">
                  {games.map((g) => (
                    <span key={g.id} className="tv-game-chip">
                      {g.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* SLIDE 1: LEADERBOARD */}
          {activeSlide.type === 'leaderboard' && (
            <div className="tv-panel">
              {winnerGroup && (
                <div className="tv-winner-ribbon">
                  <span aria-hidden="true">🏆</span>
                  <span>
                    {STRINGS.celebration.eyebrow}: <strong>{winnerGroup.name}</strong>
                  </span>
                </div>
              )}
              {summary.isTiedForFirst && summary.allRegularMatchesPlayed && !summary.winnerId && (
                <div className="tv-tie-ribbon">
                  <span>⚡ {STRINGS.results.tieDetectedTitle}</span>
                </div>
              )}
              <div className="tv-table-wrap">
                <table className="tv-lb-table">
                  <thead>
                    <tr>
                      <th className="tv-col-rank">{STRINGS.leaderboard.rank}</th>
                      <th className="tv-col-team">{STRINGS.leaderboard.group}</th>
                      <th className="tv-col-stat">{STRINGS.leaderboard.winsFull}</th>
                      <th className="tv-col-stat">{STRINGS.leaderboard.drawsFull}</th>
                      <th className="tv-col-stat">{STRINGS.leaderboard.lossesFull}</th>
                      {summary.hasBonusPoints && (
                        <th className="tv-col-stat">{STRINGS.leaderboard.bonusShort}</th>
                      )}
                      <th className="tv-col-pts">{STRINGS.leaderboard.points}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.rows.map((row) => {
                      const isLeader = hasAnyPlayed && row.rank === 1;
                      return (
                        <tr
                          key={row.groupId}
                          className={`tv-lb-row ${isLeader ? 'is-leader' : ''} ${
                            row.isWinner ? 'is-winner' : ''
                          }`}
                        >
                          <td className="tv-col-rank">
                            <span className={`tv-rank-badge ${isLeader ? 'is-leader' : ''}`}>
                              {row.isWinner ? '🏆' : row.rank}
                            </span>
                          </td>
                          <td className="tv-col-team">
                            <div className="tv-team-cell">
                              {isLeader && (
                                <FlameIcon
                                  className="leader-flame"
                                  animated={!reducedMotion}
                                />
                              )}
                              {row.color && (
                                <span
                                  className="team-color-dot team-color-dot-lg"
                                  style={{ backgroundColor: row.color }}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="tv-team-name">{row.name}</span>
                              {row.currentStreak >= 2 && (
                                <span className="tv-streak-pill">
                                  🔥 {row.currentStreak}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="tv-col-stat">{row.wins}</td>
                          <td className="tv-col-stat">{row.draws}</td>
                          <td className="tv-col-stat">{row.losses}</td>
                          {summary.hasBonusPoints && (
                            <td className="tv-col-stat tv-bonus-cell">
                              {row.bonusPoints !== 0
                                ? `${row.bonusPoints > 0 ? '+' : ''}${formatNumberSl(row.bonusPoints)}`
                                : '—'}
                            </td>
                          )}
                          <td className="tv-col-pts">{renderPoints(row.points)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SLIDE 2: PER-GAME POINTS MATRIX */}
          {activeSlide.type === 'per-game' && (
            <div className="tv-panel">
              <div className="tv-table-wrap">
                <table className="tv-lb-table tv-pergame-table">
                  <thead>
                    <tr>
                      <th className="tv-col-rank">{STRINGS.leaderboard.rank}</th>
                      <th className="tv-col-team">{STRINGS.leaderboard.group}</th>
                      {games.map((g) => (
                        <th key={g.id} className="tv-col-game">
                          {g.name}
                        </th>
                      ))}
                      {summary.hasBonusPoints && (
                        <th className="tv-col-stat">{STRINGS.leaderboard.bonusShort}</th>
                      )}
                      <th className="tv-col-pts">{STRINGS.leaderboard.totalShort}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.rows.map((row) => {
                      const isLeader = hasAnyPlayed && row.rank === 1;
                      return (
                        <tr
                          key={row.groupId}
                          className={`tv-lb-row ${isLeader ? 'is-leader' : ''}`}
                        >
                          <td className="tv-col-rank">
                            <span className={`tv-rank-badge ${isLeader ? 'is-leader' : ''}`}>
                              {row.isWinner ? '🏆' : row.rank}
                            </span>
                          </td>
                          <td className="tv-col-team">
                            <div className="tv-team-cell">
                              {row.color && (
                                <span
                                  className="team-color-dot team-color-dot-lg"
                                  style={{ backgroundColor: row.color }}
                                  aria-hidden="true"
                                />
                              )}
                              <span className="tv-team-name">{row.name}</span>
                            </div>
                          </td>
                          {games.map((g) => (
                            <td key={g.id} className="tv-col-game">
                              {formatNumberSl(row.perGame[g.id] ?? 0)}
                            </td>
                          ))}
                          {summary.hasBonusPoints && (
                            <td className="tv-col-stat tv-bonus-cell">
                              {row.bonusPoints !== 0
                                ? `${row.bonusPoints > 0 ? '+' : ''}${formatNumberSl(row.bonusPoints)}`
                                : '—'}
                            </td>
                          )}
                          <td className="tv-col-pts">{formatNumberSl(row.points)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SLIDE 3: ACTIVE MATCHES & STATIONS OVERVIEW */}
          {activeSlide.type === 'stations' && (
            <div className="tv-stations-layout">
              {(activeMatches.length > 0 || suggestions.length > 0) && (
                <section className="tv-active-section">
                  <h3 className="tv-section-heading">
                    {activeMatches.length > 0 ? (
                      <>
                        <span className="live-dot" aria-hidden="true" />
                        {STRINGS.tvMode.playingNowHeading}
                      </>
                    ) : (
                      STRINGS.tvMode.upNextHeading
                    )}
                  </h3>
                  <div className="tv-active-grid">
                    {(activeMatches.length > 0 ? activeMatches : suggestions.slice(0, 4)).map(
                      (m) => {
                        const gameObj = games.find((g) => g.id === m.gameId);
                        const groupA = groupsById.get(m.a);
                        const groupB = groupsById.get(m.b);
                        const aName = groupA?.name || STRINGS.common.unknownGroup;
                        const bName = groupB?.name || STRINGS.common.unknownGroup;
                        const aColor = getGroupColor(groupA, 0);
                        const bColor = getGroupColor(groupB, 1);
                        return (
                          <div
                            key={`${m.gameId}-${matchKey(m.a, m.b)}`}
                            className={`tv-match-card ${
                              activeMatches.length > 0 ? 'is-live' : ''
                            }`}
                          >
                            <div className="tv-match-game">
                              {gameObj?.name || STRINGS.common.unknownGame}
                            </div>
                            <div className="tv-match-teams">
                              <span className="tv-team-inline">
                                <span
                                  className="team-color-dot"
                                  style={{ backgroundColor: aColor }}
                                  aria-hidden="true"
                                />
                                <strong>{aName}</strong>
                              </span>
                              <span className="tv-match-vs">{STRINGS.tournament.vs}</span>
                              <span className="tv-team-inline">
                                <span
                                  className="team-color-dot"
                                  style={{ backgroundColor: bColor }}
                                  aria-hidden="true"
                                />
                                <strong>{bName}</strong>
                              </span>
                            </div>
                          </div>
                        );
                      }
                    )}
                  </div>
                </section>
              )}

              <section className="tv-stations-grid">
                {games.map((game) => {
                  const prog = summary.gameProgress[game.id] || {
                    played: 0,
                    total: 0,
                    complete: false,
                  };
                  const pct =
                    prog.total > 0 ? Math.round((prog.played / prog.total) * 100) : 0;
                  const rounds = getGameRounds(game, gameRounds);
                  const activeOnGame = activeMatches.find((m) => m.gameId === game.id);
                  return (
                    <div
                      key={game.id}
                      className={`tv-station-card ${prog.complete ? 'is-complete' : ''}`}
                    >
                      <div className="tv-station-head">
                        <h4 className="tv-station-name">{game.name}</h4>
                        <span className="mini-badge badge-neutral">
                          {formatCount(rounds, PLURALS.round)}
                        </span>
                      </div>
                      <div className="tv-station-progress-row">
                        <span>
                          {STRINGS.tournament.progressLabel(prog.played, prog.total)}
                        </span>
                        <strong>{pct} %</strong>
                      </div>
                      <div className="tv-progress-track tv-progress-lg">
                        <div
                          className={`tv-progress-fill ${prog.complete ? 'is-done' : ''}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {activeOnGame ? (
                        <div className="tv-station-live-tag">
                          <span className="live-dot" aria-hidden="true" />
                          <span>
                            {groupsById.get(activeOnGame.a)?.name} {STRINGS.tournament.vs}{' '}
                            {groupsById.get(activeOnGame.b)?.name}
                          </span>
                        </div>
                      ) : prog.complete ? (
                        <div className="tv-station-done-tag">
                          ✓ {STRINGS.tournament.allPlayedBadge}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </section>
            </div>
          )}

          {/* SLIDES 4..N: PER-GAME MATRIX & STANDINGS */}
          {activeSlide.type === 'game' && activeSlide.game && (() => {
            const game = activeSlide.game;
            const prog = summary.gameProgress[game.id] || {
              played: 0,
              total: 0,
              complete: false,
            };
            const pct = prog.total > 0 ? Math.round((prog.played / prog.total) * 100) : 0;
            const rounds = getGameRounds(game, gameRounds);
            const activeOnGame = activeMatches.filter((m) => m.gameId === game.id);
            const activeKeys = new Set(activeOnGame.map((m) => matchKey(m.a, m.b)));
            const gameRows = [...summary.rows].sort((a, b) => {
              const diff = (b.perGame[game.id] ?? 0) - (a.perGame[game.id] ?? 0);
              if (Math.abs(diff) > 1e-9) return diff;
              return a.rank - b.rank;
            });

            return (
              <div className="tv-game-detail">
                <div className="tv-game-detail-header">
                  <div className="tv-game-detail-meta">
                    <span className="mini-badge badge-gold">
                      {formatCount(rounds, PLURALS.round)}
                    </span>
                    <span className="tv-game-progress-label">
                      {STRINGS.tournament.progressLabel(prog.played, prog.total)} ({pct} %)
                    </span>
                    {prog.complete && (
                      <span className="mini-badge badge-done">
                        {STRINGS.tournament.allPlayedBadge}
                      </span>
                    )}
                  </div>
                  {activeOnGame.length > 0 && (
                    <div className="tv-game-live-banner">
                      <span className="live-dot" aria-hidden="true" />
                      <span>
                        {STRINGS.tvMode.playingNowShort}:{' '}
                        {activeOnGame
                          .map(
                            (m) =>
                              `${groupsById.get(m.a)?.name || '?'} ${STRINGS.tournament.vs} ${
                                groupsById.get(m.b)?.name || '?'
                              }`
                          )
                          .join('  •  ')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="tv-game-detail-body">
                  <div className="tv-game-grid-pane">
                    <MatchGrid
                      groups={groups}
                      resultsMap={results[game.id] || {}}
                      readOnly
                      activeKeys={activeKeys}
                    />
                  </div>
                  <aside className="tv-game-standings-pane">
                    <h4 className="tv-mini-heading">{STRINGS.tvMode.gamePointsHeading}</h4>
                    <ol className="tv-mini-standings">
                      {gameRows.map((row, idx) => (
                        <li key={row.groupId} className="tv-mini-row">
                          <span className="tv-mini-rank">{idx + 1}.</span>
                          {row.color && (
                            <span
                              className="team-color-dot"
                              style={{ backgroundColor: row.color }}
                              aria-hidden="true"
                            />
                          )}
                          <span className="tv-mini-name">{row.name}</span>
                          <strong className="tv-mini-pts">
                            {formatNumberSl(row.perGame[game.id] ?? 0)}
                          </strong>
                        </li>
                      ))}
                    </ol>
                  </aside>
                </div>
              </div>
            );
          })()}
        </div>
      </main>

      {/* Bottom Slide Switcher + Countdown Progress */}
      {slides.length > 1 && (
        <footer className="tv-footer">
          <div className="tv-slide-pills" role="tablist" aria-label={STRINGS.tvMode.slidesNavLabel}>
            {slides.map((s, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  className={`tv-slide-pill ${isActive ? 'is-active' : ''}`}
                  onClick={() => setSlideIndex(idx)}
                >
                  <span className="tv-slide-pill-label">{s.label}</span>
                  {isActive && !paused && !reducedMotion && (
                    <span
                      key={`${s.id}-${intervalMs}-${safeIndex}`}
                      className="tv-slide-pill-bar"
                      style={{ animationDuration: `${intervalMs}ms` }}
                    />
                  )}
                </button>
              );
            })}
          </div>
          <span className="tv-kbd-hint">{STRINGS.tvMode.kbdHint}</span>
        </footer>
      )}
    </div>
  );
}
