import React, { useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import {
  CORNHOLE_TOURNAMENT_TYPE_ID,
  DEFAULT_TOURNAMENT_TYPE_ID,
  TOURNAMENT_TYPES,
  getTournamentStatusInfo,
  getTournamentType,
} from '../logic/workspace.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';

function formatDateShortSl(ts) {
  try {
    return new Date(ts).toLocaleDateString('sl-SI', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export function CreateTournamentDialog({ open, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [typeId, setTypeId] = useState(DEFAULT_TOURNAMENT_TYPE_ID);
  const [preloadOfficial, setPreloadOfficial] = useState(true);
  const [error, setError] = useState('');

  if (!open) return null;

  const selectedType = getTournamentType(typeId);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError(STRINGS.hub.nameErrorEmpty);
      return;
    }
    onCreate({
      name: trimmed,
      typeId,
      preloadOfficialGames: selectedType?.supportsOfficialPreset ? preloadOfficial : false,
    });
    setName('');
    setTypeId(DEFAULT_TOURNAMENT_TYPE_ID);
    setPreloadOfficial(true);
    setError('');
    onClose();
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-tournament-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header-row">
          <h3 id="create-tournament-title" className="modal-title">
            {STRINGS.hub.createModalTitle}
          </h3>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label={STRINGS.common.close}
          >
            ✕
          </button>
        </div>

        <form className="hub-create-form" onSubmit={handleSubmit} noValidate>
          <div className="late-field">
            <label htmlFor="new-tournament-name" className="field-label">
              {STRINGS.hub.nameLabel}
            </label>
            <input
              id="new-tournament-name"
              type="text"
              className="text-input"
              placeholder={STRINGS.hub.namePlaceholder}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (error) setError('');
              }}
              autoFocus
              autoComplete="off"
            />
            {error && <p className="field-error">{error}</p>}
          </div>

          <fieldset className="late-field">
            <legend className="field-label">{STRINGS.hub.typeLabel}</legend>
            <div className="tournament-type-grid">
              {TOURNAMENT_TYPES.map((t) => {
                const copy = STRINGS.tournamentTypes[t.id];
                const isSelected = typeId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    className={`tournament-type-card ${isSelected ? 'is-selected' : ''} ${
                      !t.available ? 'is-upcoming' : ''
                    }`}
                    disabled={!t.available}
                    aria-pressed={isSelected}
                    onClick={() => t.available && setTypeId(t.id)}
                  >
                    <div className="tournament-type-head">
                      <span className="tournament-type-icon" aria-hidden="true">
                        {t.icon}
                      </span>
                      <strong className="tournament-type-name">{copy?.name || t.id}</strong>
                      <span
                        className={`mini-badge ${
                          t.available ? 'badge-done' : 'badge-neutral'
                        }`}
                      >
                        {t.available
                          ? STRINGS.tournamentTypes.availableBadge
                          : STRINGS.tournamentTypes.comingSoonBadge}
                      </span>
                    </div>
                    <p className="tournament-type-desc">{copy?.description}</p>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {selectedType?.supportsOfficialPreset && (
            <label className="hub-checkbox-row">
              <input
                type="checkbox"
                checked={preloadOfficial}
                onChange={(e) => setPreloadOfficial(e.target.checked)}
              />
              <span>{STRINGS.hub.preloadOfficialLabel}</span>
            </label>
          )}

          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={onClose}>
              {STRINGS.common.cancel}
            </button>
            <button type="submit" className="btn btn-primary">
              {STRINGS.hub.createSubmitBtn}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function TournamentHub({
  tournaments,
  onOpenTournament,
  onOpenCreateDialog,
  onRenameTournament,
  onDuplicateTournament,
  onArchiveTournament,
  onDeleteTournament,
  onOpenJoinDialog,
}) {
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [renaming, setRenaming] = useState(null); // { id, name }
  const [renameValue, setRenameValue] = useState('');
  const [renameError, setRenameError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null); // { id, name }

  const { activeTournaments, archivedTournaments, runningTournament } = useMemo(() => {
    const active = [];
    const archived = [];
    let running = null;

    for (const trn of tournaments || []) {
      const info = getTournamentStatusInfo(trn);
      const enriched = { trn, info };
      if (trn.archived) {
        archived.push(enriched);
      } else {
        active.push(enriched);
        if (info.inProgress && !running) {
          running = trn;
        }
      }
    }
    return {
      activeTournaments: active,
      archivedTournaments: archived,
      runningTournament: running,
    };
  }, [tournaments]);

  function startRename(trn) {
    setRenaming({ id: trn.id, name: trn.name });
    setRenameValue(trn.name);
    setRenameError('');
  }

  function submitRename(e) {
    e.preventDefault();
    const trimmed = renameValue.trim();
    if (!trimmed) {
      setRenameError(STRINGS.hub.nameErrorEmpty);
      return;
    }
    if (renaming) {
      onRenameTournament(renaming.id, trimmed);
    }
    setRenaming(null);
  }

  function renderStatusBadge(status) {
    if (status === 'in_progress') {
      return <span className="hub-status-badge status-in-progress">{STRINGS.hub.statusInProgress}</span>;
    }
    if (status === 'finished') {
      return <span className="hub-status-badge status-finished">{STRINGS.hub.statusFinished}</span>;
    }
    if (status === 'archived') {
      return <span className="hub-status-badge status-archived">{STRINGS.hub.statusArchived}</span>;
    }
    return <span className="hub-status-badge status-draft">{STRINGS.hub.statusDraft}</span>;
  }

  function renderCard({ trn, info }) {
    const typeMeta = getTournamentType(trn.typeId);
    const typeCopy = STRINGS.tournamentTypes[typeMeta.id];
    const blockedByOtherRunning = Boolean(runningTournament && runningTournament.id !== trn.id);

    return (
      <article
        key={trn.id}
        className={`hub-card ${info.inProgress ? 'hub-card-running' : ''} ${
          trn.archived ? 'hub-card-archived' : ''
        }`}
      >
        <div className="hub-card-top">
          <div className="hub-card-title-row">
            <span className="hub-type-icon" aria-hidden="true">
              {typeMeta.icon}
            </span>
            <h3 className="hub-card-title">{trn.name}</h3>
          </div>
          <div className="hub-card-badges">
            <span className="mini-badge badge-neutral">{typeCopy?.shortName}</span>
            {renderStatusBadge(info.status)}
          </div>
        </div>

        <div className="hub-card-stats">
          {trn.typeId === CORNHOLE_TOURNAMENT_TYPE_ID ? (
            <>
              <span>{formatCount(info.groupCount, PLURALS.team)}</span>
              {info.memberCount > 0 && (
                <>
                  <span>•</span>
                  <span>{formatCount(info.memberCount, PLURALS.member)}</span>
                </>
              )}
              {info.totalMatches > 0 && (
                <>
                  <span>•</span>
                  <span>
                    {STRINGS.tournament.progressLabel(info.playedMatches, info.totalMatches)}
                  </span>
                </>
              )}
            </>
          ) : (
            <>
              <span>{formatCount(info.memberCount, PLURALS.member)}</span>
              <span>•</span>
              <span>{formatCount(info.gameCount, PLURALS.game)}</span>
              <span>•</span>
              <span>{formatCount(info.groupCount, PLURALS.group)}</span>
              {info.totalMatches > 0 && (
                <>
                  <span>•</span>
                  <span>
                    {STRINGS.tournament.progressLabel(info.playedMatches, info.totalMatches)}
                  </span>
                </>
              )}
            </>
          )}
        </div>

        {info.winnerName && (
          <div className="hub-card-winner">
            <span aria-hidden="true">🏆</span>
            <span>{STRINGS.hub.winnerBadge(info.winnerName)}</span>
          </div>
        )}

        <div className="hub-card-meta">
          <span>{STRINGS.hub.updatedLabel(formatDateShortSl(trn.updatedAt))}</span>
        </div>

        <div className="hub-card-actions">
          <button
            type="button"
            className={`btn btn-sm ${info.inProgress ? 'btn-accent' : 'btn-primary'}`}
            disabled={blockedByOtherRunning}
            title={blockedByOtherRunning ? STRINGS.hub.switchLockedInProgress : undefined}
            onClick={() => onOpenTournament(trn.id)}
          >
            {info.inProgress ? STRINGS.hub.continueBtn : STRINGS.hub.openBtn} →
          </button>
          <div className="hub-card-secondary-actions">
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              onClick={() => startRename(trn)}
            >
              {STRINGS.hub.renameBtn}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={Boolean(runningTournament)}
              onClick={() => onDuplicateTournament(trn.id)}
            >
              {STRINGS.hub.duplicateBtn}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-xs"
              disabled={info.inProgress}
              title={info.inProgress ? STRINGS.hub.switchLockedInProgress : undefined}
              onClick={() => onArchiveTournament(trn.id, !trn.archived)}
            >
              {trn.archived ? STRINGS.hub.unarchiveBtn : STRINGS.hub.archiveBtn}
            </button>
            <button
              type="button"
              className="btn btn-danger-ghost btn-xs"
              disabled={info.inProgress}
              title={info.inProgress ? STRINGS.hub.switchLockedInProgress : undefined}
              onClick={() => setConfirmDelete({ id: trn.id, name: trn.name })}
            >
              {STRINGS.hub.deleteBtn}
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="hub-page">
      <section className="panel hub-hero">
        <div className="panel-header">
          <div>
            <h2 className="panel-title">{STRINGS.hub.heroTitle}</h2>
            <p className="panel-desc">{STRINGS.hub.heroDescription}</p>
          </div>
          <div className="panel-header-meta">
            <button
              type="button"
              className="btn btn-primary"
              disabled={Boolean(runningTournament)}
              title={runningTournament ? STRINGS.hub.switchLockedInProgress : undefined}
              onClick={onOpenCreateDialog}
            >
              + {STRINGS.hub.newTournamentBtn}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onOpenJoinDialog}
            >
              {STRINGS.header.joinSpectator}
            </button>
          </div>
        </div>

        {runningTournament && (
          <div className="notice notice-warning notice-flex">
            <span>{STRINGS.hub.inProgressNotice}</span>
            <button
              type="button"
              className="btn btn-accent btn-sm"
              onClick={() => onOpenTournament(runningTournament.id)}
            >
              {STRINGS.hub.continueBtn}: {runningTournament.name} →
            </button>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="hub-section-head">
          <h3 className="hub-section-title">{STRINGS.hub.activeHeading}</h3>
          <span className="count-pill">
            {formatCount(activeTournaments.length, PLURALS.tournament)}
          </span>
        </div>

        {activeTournaments.length === 0 ? (
          <p className="empty-state">{STRINGS.hub.noActiveTournaments}</p>
        ) : (
          <div className="hub-grid">{activeTournaments.map(renderCard)}</div>
        )}
      </section>

      <section className="panel">
        <div className="hub-section-head">
          <h3 className="hub-section-title">{STRINGS.hub.formatsOverviewHeading}</h3>
        </div>
        <div className="tournament-type-grid">
          {TOURNAMENT_TYPES.map((t) => {
            const copy = STRINGS.tournamentTypes[t.id];
            return (
              <div
                key={t.id}
                className={`tournament-type-card tournament-type-overview ${
                  !t.available ? 'is-upcoming' : ''
                }`}
              >
                <div className="tournament-type-head">
                  <span className="tournament-type-icon" aria-hidden="true">
                    {t.icon}
                  </span>
                  <strong className="tournament-type-name">{copy?.name || t.id}</strong>
                  <span
                    className={`mini-badge ${t.available ? 'badge-done' : 'badge-neutral'}`}
                  >
                    {t.available
                      ? STRINGS.tournamentTypes.availableBadge
                      : STRINGS.tournamentTypes.comingSoonBadge}
                  </span>
                </div>
                <p className="tournament-type-desc">{copy?.description}</p>
              </div>
            );
          })}
        </div>
      </section>

      {archivedTournaments.length > 0 && (
        <section className="panel">
          <button
            type="button"
            className="general-rules-toggle hub-archive-toggle"
            aria-expanded={archivedOpen}
            onClick={() => setArchivedOpen((v) => !v)}
          >
            <span className="collapse-chevron" aria-hidden="true">
              {archivedOpen ? '▾' : '▸'}
            </span>
            <strong>
              {STRINGS.hub.archivedHeading} ({archivedTournaments.length})
            </strong>
          </button>
          {archivedOpen && (
            <div className="hub-grid hub-archive-grid">
              {archivedTournaments.map(renderCard)}
            </div>
          )}
        </section>
      )}

      {/* Rename tournament modal */}
      {renaming && (
        <div
          className="modal-backdrop"
          role="presentation"
          onClick={() => setRenaming(null)}
        >
          <div
            className="modal-card"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rename-trn-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="rename-trn-title" className="modal-title">
              {STRINGS.hub.renameModalTitle}
            </h3>
            <form className="rename-group-form" onSubmit={submitRename} noValidate>
              <div className="late-field">
                <label htmlFor="rename-trn-input" className="field-label">
                  {STRINGS.hub.nameLabel}
                </label>
                <input
                  id="rename-trn-input"
                  type="text"
                  className="text-input"
                  value={renameValue}
                  onChange={(e) => {
                    setRenameValue(e.target.value);
                    if (renameError) setRenameError('');
                  }}
                  autoFocus
                  autoComplete="off"
                />
                {renameError && <p className="field-error">{renameError}</p>}
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => setRenaming(null)}
                >
                  {STRINGS.common.cancel}
                </button>
                <button type="submit" className="btn btn-primary">
                  {STRINGS.hub.renameSaveBtn}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={STRINGS.hub.confirmDeleteTitle}
        body={confirmDelete ? STRINGS.hub.confirmDeleteBody(confirmDelete.name) : ''}
        danger
        confirmLabel={STRINGS.hub.deleteBtn}
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => {
          if (confirmDelete) onDeleteTournament(confirmDelete.id);
          setConfirmDelete(null);
        }}
      />
    </div>
  );
}
