import React, { useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import stationLogoUrl from '../assets/pgd-logo(1).svg';
import { usePwaInstall } from '../hooks/usePwaInstall.js';

export function StationLogo({ className = '', decorative = false }) {
  return (
    <img
      src={stationLogoUrl}
      alt={decorative ? '' : STRINGS.app.logoAlt}
      aria-hidden={decorative || undefined}
      className={`station-logo ${className}`}
    />
  );
}

export function FlameIcon({ className = '', animated = false }) {
  return (
    <svg
      className={`flame-icon ${animated ? 'flame-animated' : ''} ${className}`}
      viewBox="0 0 24 24"
      width="22"
      height="22"
      aria-hidden="true"
    >
      <path
        className="flame-outer"
        d="M12.6 2.2c.8 4.2-3.4 6.2-3.4 10.6 0 2.1 1.3 3.4 2.7 3.9-.8-1.8.4-3.9 2.2-5.3 0 2.7 2.8 4 2.8 7.1 0 3.1-2.2 4.8-4.9 4.8-4.1 0-7-3.1-7-7.2 0-4.9 3.6-8.4 7.6-13.9z"
      />
      <path
        className="flame-inner"
        d="M13 11.8c-1.3 1.7-1.7 3.4-.9 5.1.8 1.3 2.6 1.7 3.8.4 1.3-1.3.9-3.9-.9-5.6-.4 1.3-1.2 1.7-2 .1z"
      />
    </svg>
  );
}

export function Header({
  mode, // 'host' | 'watch' | 'snapshot'
  hasActiveTournament = true,
  activeTournamentName = null,
  activeTournamentTypeLabel = null,
  snapshotTimeLabel,
  spectatorStatus,
  onRetrySpectator,
  onLeaveSpectator,
  onOpenJoinDialog,
  onOpenShareDialog,
  onOpenCloud = null,
  cloudSignedIn = false,
  onOpenSettings,
  hostSharingActive,
  hostSpectatorCount,
  resumeCode,
  onResumeSharing,
  onDismissResume,
  theme = 'dark',
  onToggleTheme,
  isFullscreen = false,
  onToggleFullscreen,
  onOpenTvMode = null,
  reducedMotion,
}) {
  const isReadOnly = mode !== 'host';
  const { isInstalled, isMobile, isIos, requestInstall } = usePwaInstall();
  const [showInstallHelp, setShowInstallHelp] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuLabel = mobileMenuOpen
    ? STRINGS.header.closeMenu
    : STRINGS.header.openMenu;
  const themeLabel =
    theme === 'dark' ? STRINGS.header.switchToLight : STRINGS.header.switchToDark;
  const fullscreenLabel = isFullscreen
    ? STRINGS.header.exitFullscreen
    : STRINGS.header.enterFullscreen;

  async function handleInstallClick() {
    try {
      const promptShown = await requestInstall();
      if (!promptShown) setShowInstallHelp(true);
    } catch (error) {
      console.error('PWA installation prompt failed:', error);
      setShowInstallHelp(true);
    }
  }

  return (
    <header className="app-header">
      <div className="header-inner">
        <div className="brand">
          <div className="brand-emblem">
            <StationLogo className="brand-logo" />
          </div>
          <div className="brand-text">
            <h1 className="brand-title">{STRINGS.app.title}</h1>
            <span className="brand-subtitle">
              {activeTournamentName
                ? activeTournamentTypeLabel
                  ? `${activeTournamentName} • ${activeTournamentTypeLabel}`
                  : activeTournamentName
                : STRINGS.app.subtitle}
            </span>
          </div>
        </div>

        <button
          type="button"
          className="mobile-menu-toggle"
          aria-expanded={mobileMenuOpen}
          aria-controls="header-actions"
          aria-label={mobileMenuLabel}
          onClick={() => setMobileMenuOpen((open) => !open)}
        >
          <svg
            viewBox="0 0 24 24"
            width="22"
            height="22"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            {mobileMenuOpen ? (
              <path d="m6 6 12 12M18 6 6 18" />
            ) : (
              <path d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
          <span>{mobileMenuLabel}</span>
        </button>

        <div
          id="header-actions"
          className={`header-actions ${mobileMenuOpen ? 'is-mobile-open' : ''}`}
          onClick={(event) => {
            if (event.target.closest('button')) setMobileMenuOpen(false);
          }}
        >
          {isMobile && !isInstalled && (
            <button
              type="button"
              className="btn btn-secondary btn-sm install-app-btn"
              onClick={handleInstallClick}
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="5" y="2" width="14" height="20" rx="2" />
                <path d="M12 18h.01M12 6v7m-3-3 3 3 3-3" />
              </svg>
              {STRINGS.header.installApp}
            </button>
          )}
          <div
            className={`header-quick-row ${mode !== 'host' ? 'header-quick-row-icons-only' : ''}`}
          >
            <button
              type="button"
              className="btn btn-ghost btn-sm theme-toggle-btn"
              onClick={onToggleTheme}
              aria-label={themeLabel}
              title={themeLabel}
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                </svg>
              )}
            </button>

            {onToggleFullscreen && (
              <button
                type="button"
                className={`btn btn-ghost btn-sm fullscreen-toggle-btn ${isFullscreen ? 'is-active' : ''}`}
                onClick={onToggleFullscreen}
                aria-label={fullscreenLabel}
                aria-pressed={isFullscreen}
                title={fullscreenLabel}
              >
                {isFullscreen ? (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 3v3a2 2 0 0 1-2 2H3" />
                    <path d="M21 8h-3a2 2 0 0 1-2-2V3" />
                    <path d="M3 16h3a2 2 0 0 1 2 2v3" />
                    <path d="M16 21v-3a2 2 0 0 1 2-2h3" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                    <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                    <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                    <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                  </svg>
                )}
              </button>
            )}

            {mode === 'host' && hasActiveTournament && (
              <button
                type="button"
                className="btn btn-accent btn-sm header-share-btn"
                onClick={onOpenShareDialog}
              >
                {STRINGS.header.share}
              </button>
            )}
          </div>

          {onOpenTvMode && hasActiveTournament && (
            <button
              type="button"
              className="btn btn-secondary btn-sm tv-mode-btn"
              onClick={onOpenTvMode}
              title={STRINGS.header.tvModeTitle}
            >
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="2" y="4" width="20" height="13" rx="2" />
                <path d="M8 21h8M12 17v4" />
              </svg>
              <span>{STRINGS.header.tvMode}</span>
            </button>
          )}

          {mode === 'host' && (
            <>
              {hostSharingActive && (
                <button
                  type="button"
                  className="live-pill"
                  onClick={onOpenShareDialog}
                  title={STRINGS.header.sharingLive}
                >
                  <span className="live-dot" aria-hidden="true" />
                  <span>{formatCount(hostSpectatorCount, PLURALS.spectator)}</span>
                </button>
              )}
              {onOpenCloud && (
                <button
                  type="button"
                  className={`btn btn-sm ${cloudSignedIn ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={onOpenCloud}
                >
                  ☁️ {cloudSignedIn ? STRINGS.cloud.headerButtonSignedIn : STRINGS.cloud.headerButton}
                </button>
              )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onOpenJoinDialog}
              >
                {STRINGS.header.joinSpectator}
              </button>
              {hasActiveTournament && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={onOpenSettings}
                  aria-label={STRINGS.header.settings}
                >
                  {STRINGS.header.settings}
                </button>
              )}
            </>
          )}

          {isReadOnly && (
            <>
              <span className="readonly-badge">{STRINGS.header.readOnlyBadge}</span>
              {mode === 'watch' && (
                <span className={`conn-badge conn-${spectatorStatus}`}>
                  <span className="conn-dot" aria-hidden="true" />
                  {spectatorStatus === 'connected' && STRINGS.sharing.statusConnected}
                  {spectatorStatus === 'connecting' && STRINGS.sharing.statusConnecting}
                  {spectatorStatus === 'disconnected' && STRINGS.sharing.statusDisconnected}
                  {spectatorStatus === 'full' && STRINGS.sharing.statusFull}
                  {spectatorStatus === 'error' && STRINGS.sharing.statusError}
                </span>
              )}
              {mode === 'watch' &&
                (spectatorStatus === 'disconnected' || spectatorStatus === 'error') && (
                  <button
                    type="button"
                    className="btn btn-accent btn-sm"
                    onClick={onRetrySpectator}
                  >
                    {STRINGS.sharing.retryButton}
                  </button>
                )}
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={onLeaveSpectator}
              >
                {STRINGS.header.leaveSpectator}
              </button>
            </>
          )}
        </div>
      </div>

      {mode === 'snapshot' && snapshotTimeLabel && (
        <div className="banner banner-info">
          <strong>{STRINGS.header.snapshotBanner(snapshotTimeLabel)}</strong>
          <span> — {STRINGS.sharing.snapshotReadOnlyHint}</span>
        </div>
      )}

      {mode === 'host' && resumeCode && !hostSharingActive && (
        <div className="banner banner-warning">
          <span>{STRINGS.header.resumeShareBanner(resumeCode)}</span>
          <div className="banner-actions">
            <button type="button" className="btn btn-accent btn-sm" onClick={onResumeSharing}>
              {STRINGS.header.resumeShareBtn}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onDismissResume}>
              {STRINGS.header.dismissResumeBtn}
            </button>
          </div>
        </div>
      )}

      {showInstallHelp && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setShowInstallHelp(false)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="install-dialog-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header-row">
              <h3 id="install-dialog-title" className="modal-title">
                {STRINGS.header.installDialogTitle}
              </h3>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowInstallHelp(false)}
                aria-label={STRINGS.common.close}
              >
                ✕
              </button>
            </div>
            <p className="modal-body">
              {isIos
                ? STRINGS.header.installIosInstructions
                : STRINGS.header.installBrowserInstructions}
            </p>
            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-accent"
                onClick={() => setShowInstallHelp(false)}
              >
                {STRINGS.common.close}
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
