import React, { useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { getGroupColor } from '../logic/tournament.js';
import { ConfirmDialog } from './ConfirmDialog.jsx';

function parseMembersInput(raw) {
  return String(raw || '')
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function CornholeTeamsStep({
  teams,
  started,
  readOnly,
  onAddTeam,
  onUpdateTeam,
  onRemoveTeam,
  onStartTournament,
  onGoToTournament,
}) {
  const [name, setName] = useState('');
  const [society, setSociety] = useState('');
  const [membersText, setMembersText] = useState('');
  const [error, setError] = useState('');

  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editSociety, setEditSociety] = useState('');
  const [editMembersText, setEditMembersText] = useState('');
  const [editError, setEditError] = useState('');
  const [confirmStartOpen, setConfirmStartOpen] = useState(false);

  const canAddOrRemove = !readOnly && !started;
  const canEditDetails = !readOnly;

  function handleAddSubmit(e) {
    e.preventDefault();
    if (!canAddOrRemove) return;
    const outcome = onAddTeam({
      name,
      society,
      members: parseMembersInput(membersText),
    });
    if (!outcome?.ok) {
      setError(
        outcome?.error === 'duplicate_name'
          ? STRINGS.cornholeTournament.errorDuplicateName
          : STRINGS.cornholeTournament.errorEmptyName
      );
      return;
    }
    setName('');
    setSociety('');
    setMembersText('');
    setError('');
  }

  function startEdit(team) {
    setEditingId(team.id);
    setEditName(team.name);
    setEditSociety(team.society || '');
    setEditMembersText((team.members || []).join(', '));
    setEditError('');
  }

  function saveEdit(e) {
    e.preventDefault();
    if (!editingId) return;
    const outcome = onUpdateTeam(editingId, {
      name: editName,
      society: editSociety,
      members: parseMembersInput(editMembersText),
    });
    if (!outcome?.ok) {
      setEditError(
        outcome?.error === 'duplicate_name'
          ? STRINGS.cornholeTournament.errorDuplicateName
          : STRINGS.cornholeTournament.errorEmptyName
      );
      return;
    }
    setEditingId(null);
    setEditError('');
  }

  return (
    <section className="panel" aria-labelledby="ch-teams-heading">
      <div className="panel-header">
        <div>
          <h2 id="ch-teams-heading" className="panel-title">
            {STRINGS.cornholeTournament.teamsTitle}
          </h2>
          <p className="panel-desc">{STRINGS.cornholeTournament.teamsDescription}</p>
        </div>
        <div className="panel-header-meta">
          <span className="count-pill">{formatCount(teams.length, PLURALS.team)}</span>
        </div>
      </div>

      {started && !readOnly && (
        <div className="notice notice-info notice-flex">
          <span>{STRINGS.cornholeTournament.startedTeamsNotice}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={onGoToTournament}>
            {STRINGS.cornholeTournament.goToTournamentBtn} →
          </button>
        </div>
      )}

      {canAddOrRemove && (
        <form className="ch-team-form" onSubmit={handleAddSubmit} noValidate>
          <div className="ch-team-form-grid">
            <div className="ch-form-field">
              <label htmlFor="ch-team-name" className="field-label">
                {STRINGS.cornholeTournament.teamNameLabel}
              </label>
              <input
                id="ch-team-name"
                type="text"
                className="text-input"
                placeholder={STRINGS.cornholeTournament.teamNamePlaceholder}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                autoComplete="off"
              />
            </div>

            <div className="ch-form-field">
              <label htmlFor="ch-team-society" className="field-label">
                {STRINGS.cornholeTournament.societyLabel}
              </label>
              <input
                id="ch-team-society"
                type="text"
                className="text-input"
                placeholder={STRINGS.cornholeTournament.societyPlaceholder}
                value={society}
                onChange={(e) => setSociety(e.target.value)}
                autoComplete="off"
              />
            </div>

            <div className="ch-form-field ch-form-field-wide">
              <label htmlFor="ch-team-members" className="field-label">
                {STRINGS.cornholeTournament.membersLabel}
              </label>
              <input
                id="ch-team-members"
                type="text"
                className="text-input"
                placeholder={STRINGS.cornholeTournament.membersPlaceholder}
                value={membersText}
                onChange={(e) => setMembersText(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>

          <div className="ch-team-form-actions">
            {error && <p className="field-error ch-inline-err">{error}</p>}
            <button type="submit" className="btn btn-primary">
              + {STRINGS.cornholeTournament.addTeamBtn}
            </button>
          </div>
        </form>
      )}

      {teams.length >= 2 && (
        <div className="notice notice-info ch-format-banner">
          <span>🎯 {STRINGS.cornholeTournament.formatSummary(teams.length)}</span>
        </div>
      )}

      {teams.length === 0 ? (
        <p className="empty-state">{STRINGS.cornholeTournament.emptyTeams}</p>
      ) : (
        <ul className="ch-teams-list">
          {teams.map((team, idx) => {
            const teamColor = getGroupColor(team, idx);
            const isEditing = editingId === team.id;

            return (
              <li
                key={team.id}
                className="ch-team-card"
                style={{ '--team-color': teamColor }}
              >
                {isEditing ? (
                  <form className="ch-team-edit-form" onSubmit={saveEdit} noValidate>
                    <div className="ch-team-form-grid">
                      <input
                        type="text"
                        className="text-input text-input-sm"
                        placeholder={STRINGS.cornholeTournament.teamNamePlaceholder}
                        value={editName}
                        onChange={(e) => {
                          setEditName(e.target.value);
                          if (editError) setEditError('');
                        }}
                        autoFocus
                      />
                      <input
                        type="text"
                        className="text-input text-input-sm"
                        placeholder={STRINGS.cornholeTournament.societyPlaceholder}
                        value={editSociety}
                        onChange={(e) => setEditSociety(e.target.value)}
                      />
                      <input
                        type="text"
                        className="text-input text-input-sm ch-form-field-wide"
                        placeholder={STRINGS.cornholeTournament.membersPlaceholder}
                        value={editMembersText}
                        onChange={(e) => setEditMembersText(e.target.value)}
                      />
                    </div>
                    {editError && <p className="field-error">{editError}</p>}
                    <div className="edit-row-actions">
                      <button type="submit" className="btn btn-primary btn-sm">
                        {STRINGS.cornholeTournament.saveTeamBtn}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingId(null)}
                      >
                        {STRINGS.common.cancel}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="ch-team-card-row">
                    <div className="ch-team-info">
                      <div className="ch-team-title-line">
                        <span
                          className="team-color-dot team-color-dot-lg"
                          style={{ backgroundColor: teamColor }}
                          aria-hidden="true"
                        />
                        <span className="item-index">{idx + 1}.</span>
                        <strong className="ch-team-name">{team.name}</strong>
                        {team.society && (
                          <span className="mini-badge badge-neutral">{team.society}</span>
                        )}
                      </div>
                      {team.members && team.members.length > 0 && (
                        <p className="ch-team-members">{team.members.join(' • ')}</p>
                      )}
                    </div>
                    {canEditDetails && (
                      <div className="item-actions">
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => startEdit(team)}
                        >
                          {STRINGS.cornholeTournament.editTeamBtn}
                        </button>
                        {canAddOrRemove && (
                          <button
                            type="button"
                            className="btn btn-danger-ghost btn-sm"
                            onClick={() => onRemoveTeam(team.id)}
                          >
                            {STRINGS.cornholeTournament.removeTeamBtn}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!readOnly && !started && (
        <div className="panel-footer">
          {teams.length < 2 ? (
            <p className="subtle-hint">{STRINGS.cornholeTournament.needTwoTeams}</p>
          ) : (
            <button
              type="button"
              className="btn btn-accent"
              onClick={() => setConfirmStartOpen(true)}
            >
              {STRINGS.cornholeTournament.startTournamentBtn} →
            </button>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmStartOpen}
        title={STRINGS.cornholeTournament.confirmStartTitle}
        body={STRINGS.cornholeTournament.confirmStartBody(teams.length)}
        confirmLabel={STRINGS.cornholeTournament.startTournamentBtn}
        onCancel={() => setConfirmStartOpen(false)}
        onConfirm={() => {
          setConfirmStartOpen(false);
          onStartTournament();
        }}
      />
    </section>
  );
}
