import React from 'react';
import { STRINGS } from '../strings.sl.js';
import { getTournamentStatusInfo, getTournamentType } from '../logic/workspace.js';

/**
 * Top tournament switcher navbar for PGD Trebija organizator.
 * Allows switching between saved tournaments, returning to the Hub, or creating a new tournament —
 * and automatically locks switching while a tournament is actively in progress or live-sharing.
 */
export function TournamentNavbar({
  tournaments,
  activeTournamentId,
  switchLock,
  onGoHome,
  onSelectTournament,
  onOpenCreateDialog,
}) {
  const activeList = (tournaments || []).filter((t) => !t.archived);
  const isLocked = Boolean(switchLock?.locked);
  const lockReasonText =
    switchLock?.reason === 'sharing'
      ? STRINGS.hub.switchLockedSharing
      : STRINGS.hub.switchLockedInProgress;
  const lockShortText =
    switchLock?.reason === 'sharing'
      ? STRINGS.hub.switchLockedSharingShort
      : STRINGS.hub.switchLockedShort;

  return (
    <nav className="org-navbar no-print" aria-label={STRINGS.hub.navLabel}>
      <div className="org-navbar-inner">
        <button
          type="button"
          className={`org-nav-home-btn ${activeTournamentId === null ? 'is-active' : ''}`}
          disabled={isLocked && activeTournamentId !== null}
          title={isLocked && activeTournamentId !== null ? lockReasonText : undefined}
          onClick={onGoHome}
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="3" width="7" height="7" rx="1.5" />
            <rect x="14" y="3" width="7" height="7" rx="1.5" />
            <rect x="3" y="14" width="7" height="7" rx="1.5" />
            <rect x="14" y="14" width="7" height="7" rx="1.5" />
          </svg>
          <span>{STRINGS.hub.allTournamentsBtn}</span>
        </button>

        <div className="org-nav-tabs" role="list">
          {activeList.map((trn) => {
            const isActive = trn.id === activeTournamentId;
            const info = getTournamentStatusInfo(trn);
            const typeMeta = getTournamentType(trn.typeId);
            const disabled = isLocked && !isActive;

            return (
              <button
                key={trn.id}
                type="button"
                role="listitem"
                className={`org-nav-pill ${isActive ? 'is-active' : ''} org-status-${info.status}`}
                disabled={disabled}
                aria-current={isActive ? 'page' : undefined}
                title={disabled ? lockReasonText : `${trn.name} (${STRINGS.tournamentTypes[typeMeta.id]?.shortName || ''})`}
                onClick={() => onSelectTournament(trn.id)}
              >
                <span className={`org-status-dot dot-${info.status}`} aria-hidden="true" />
                <span className="org-nav-pill-name">{trn.name}</span>
              </button>
            );
          })}
        </div>

        <div className="org-nav-right">
          {isLocked && (
            <span className="org-nav-lock-badge" title={lockReasonText}>
              <svg
                viewBox="0 0 24 24"
                width="13"
                height="13"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <span>{lockShortText}</span>
            </span>
          )}
          <button
            type="button"
            className="btn btn-accent btn-xs org-nav-new-btn"
            disabled={isLocked}
            title={isLocked ? lockReasonText : STRINGS.hub.newTournamentBtn}
            onClick={onOpenCreateDialog}
          >
            + {STRINGS.hub.newTournamentBtn}
          </button>
        </div>
      </div>
    </nav>
  );
}
