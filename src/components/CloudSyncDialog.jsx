import React, { useCallback, useEffect, useMemo, useState } from 'react';
import qrcode from 'qrcode-generator';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import { buildAppHashUrl } from '../logic/sharing.js';
import { buildRegistrationEventId } from '../logic/registrations.js';
import {
  deleteCloudTournament,
  deleteTeamRegistration,
  fetchOrganizerRegistrations,
  listCloudTournaments,
  listRegistrationEvents,
  saveRegistrationEvent,
  saveTournamentToCloud,
} from '../logic/firebase.js';
import { CORNHOLE_TOURNAMENT_TYPE_ID, getTournamentType } from '../logic/workspace.js';

function MiniQr({ value }) {
  const svgMarkup = useMemo(() => {
    if (!value) return '';
    const qr = qrcode(0, 'M');
    qr.addData(value);
    qr.make();
    return qr.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
  }, [value]);

  return (
    <div
      className="qr-wrap cloud-qr-wrap"
      role="img"
      aria-label={STRINGS.sharing.qrAlt}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
}

function formatDateTimeSl(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('sl-SI', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '—';
  }
}

function mapAuthError(code) {
  if (!code) return '';
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found' ||
    code === 'auth/invalid-email'
  ) {
    return STRINGS.cloud.authErrorInvalid;
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return STRINGS.cloud.authErrorPopupClosed;
  }
  if (code === 'permission-denied' || String(code).includes('permission-denied')) {
    return STRINGS.cloud.permissionDeniedHint;
  }
  return STRINGS.cloud.authErrorGeneric;
}

/**
 * Organizer Cloud Dialog (Firebase Auth + Firestore):
 * - Tab 1: Manage public team registration forms (#/prijava/<slug>), view private leader contacts/notes,
 *          and import registered teams directly into the active Cornhole tournament.
 * - Tab 2: Save/load tournaments across computers while keeping live tournament play in localStorage.
 */
export function CloudSyncDialog({
  open,
  initialTab = 'registrations',
  cloudAuth,
  workspace,
  activeTournament,
  onImportRegistrations,
  onLoadCloudTournament,
  onShowToast,
  onClose,
}) {
  const [tab, setTab] = useState(initialTab);
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  // Registration events state
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('__new__');
  const [eventSlug, setEventSlug] = useState('');
  const [eventTitle, setEventTitle] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventLocation, setEventLocation] = useState('PGD Trebija');
  const [eventDesc, setEventDesc] = useState('');
  const [eventOpen, setEventOpen] = useState(true);
  const [savingEvent, setSavingEvent] = useState(false);

  const [registrations, setRegistrations] = useState([]);
  const [loadingRegs, setLoadingRegs] = useState(false);
  const [regError, setRegError] = useState('');

  // Cloud transfer state
  const [cloudDocs, setCloudDocs] = useState([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [savingCloud, setSavingCloud] = useState(false);
  const [cloudError, setCloudError] = useState('');

  useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  // Seed default slug/title when switching to "create new"
  const initNewEventDraft = useCallback(() => {
    const defaultTitle = activeTournament?.name || 'Cornhole turnir PGD Trebija';
    setSelectedEventId('__new__');
    setEventSlug(buildRegistrationEventId(defaultTitle));
    setEventTitle(defaultTitle);
    setEventDate('');
    setEventLocation('PGD Trebija');
    setEventDesc('');
    setEventOpen(true);
    setRegistrations([]);
  }, [activeTournament?.name]);

  const loadRegistrationsForEvent = useCallback(async (evId) => {
    if (!evId || evId === '__new__') {
      setRegistrations([]);
      return;
    }
    setLoadingRegs(true);
    setRegError('');
    try {
      const list = await fetchOrganizerRegistrations(evId);
      setRegistrations(list);
    } catch (err) {
      setRegError(mapAuthError(err?.code || err?.message));
    } finally {
      setLoadingRegs(false);
    }
  }, []);

  const refreshEvents = useCallback(async () => {
    if (!cloudAuth.user) return;
    setLoadingRegs(true);
    setRegError('');
    try {
      const list = await listRegistrationEvents();
      setEvents(list);

      // Prefer event linked to active tournament, otherwise most recent event, otherwise new draft
      const matched =
        (activeTournament && list.find((ev) => ev.tournamentId === activeTournament.id)) ||
        list[0] ||
        null;
      if (matched) {
        setSelectedEventId(matched.id);
        setEventSlug(matched.id);
        setEventTitle(matched.title || '');
        setEventDate(matched.eventDate || '');
        setEventLocation(matched.location || '');
        setEventDesc(matched.description || '');
        setEventOpen(Boolean(matched.open));
        await loadRegistrationsForEvent(matched.id);
      } else {
        initNewEventDraft();
      }
    } catch (err) {
      setRegError(mapAuthError(err?.code || err?.message));
    } finally {
      setLoadingRegs(false);
    }
  }, [cloudAuth.user, activeTournament, initNewEventDraft, loadRegistrationsForEvent]);

  const refreshCloudTournaments = useCallback(async () => {
    if (!cloudAuth.user) return;
    setLoadingCloud(true);
    setCloudError('');
    try {
      const list = await listCloudTournaments();
      setCloudDocs(list);
    } catch (err) {
      setCloudError(mapAuthError(err?.code || err?.message));
    } finally {
      setLoadingCloud(false);
    }
  }, [cloudAuth.user]);

  // Fetch data automatically when modal opens & organizer is signed in
  useEffect(() => {
    if (!open || !cloudAuth.configured || !cloudAuth.user) return;
    if (tab === 'registrations') {
      refreshEvents();
    } else {
      refreshCloudTournaments();
    }
  }, [open, tab, cloudAuth.configured, cloudAuth.user, refreshEvents, refreshCloudTournaments]);

  if (!open) return null;

  const isCornholeReadyForImport = Boolean(
    activeTournament &&
      activeTournament.typeId === CORNHOLE_TOURNAMENT_TYPE_ID &&
      !activeTournament.state?.started
  );

  const importedRegIds = new Set(
    (activeTournament?.state?.teams || [])
      .map((t) => t.registrationId)
      .filter(Boolean)
  );
  const importedTeamNames = new Set(
    (activeTournament?.state?.teams || []).map((t) => (t.name || '').trim().toLowerCase())
  );

  const unimportedRegs = registrations.filter(
    (r) =>
      !importedRegIds.has(r.id) &&
      !importedTeamNames.has((r.teamName || '').trim().toLowerCase())
  );

  const savedEventExists = selectedEventId !== '__new__' && events.some((e) => e.id === selectedEventId);
  const publicRegistrationUrl = savedEventExists
    ? buildAppHashUrl(`#/prijava/${encodeURIComponent(selectedEventId)}`)
    : '';

  async function handleEmailSignIn(e) {
    e.preventDefault();
    if (!emailInput.trim() || !passwordInput) return;
    await cloudAuth.signInEmail(emailInput, passwordInput);
    setPasswordInput('');
  }

  function handleSelectEventOption(val) {
    if (val === '__new__') {
      initNewEventDraft();
      return;
    }
    const found = events.find((ev) => ev.id === val);
    if (!found) return;
    setSelectedEventId(found.id);
    setEventSlug(found.id);
    setEventTitle(found.title || '');
    setEventDate(found.eventDate || '');
    setEventLocation(found.location || '');
    setEventDesc(found.description || '');
    setEventOpen(Boolean(found.open));
    loadRegistrationsForEvent(found.id);
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    const cleanSlug = buildRegistrationEventId(eventTitle, eventSlug);
    if (!cleanSlug) return;
    setSavingEvent(true);
    setRegError('');
    try {
      const saved = await saveRegistrationEvent(
        cleanSlug,
        {
          title: eventTitle.trim() || activeTournament?.name || 'Turnir',
          description: eventDesc.trim(),
          eventDate: eventDate.trim(),
          location: eventLocation.trim(),
          open: eventOpen,
          tournamentId: activeTournament?.id || null,
          tournamentTypeId: activeTournament?.typeId || CORNHOLE_TOURNAMENT_TYPE_ID,
        },
        cloudAuth.user?.email || ''
      );
      setEvents((prev) => {
        const without = prev.filter((item) => item.id !== saved.id);
        return [saved, ...without];
      });
      setSelectedEventId(saved.id);
      setEventSlug(saved.id);
      onShowToast(STRINGS.cloud.regSavedToast, 'success');
      await loadRegistrationsForEvent(saved.id);
    } catch (err) {
      setRegError(mapAuthError(err?.code || err?.message));
    } finally {
      setSavingEvent(false);
    }
  }

  async function handleCopyRegistrationLink() {
    if (!publicRegistrationUrl) return;
    try {
      await navigator.clipboard.writeText(publicRegistrationUrl);
      onShowToast(STRINGS.cloud.regLinkCopiedToast, 'success');
    } catch {
      onShowToast(STRINGS.common.copiedFallback, 'warning');
    }
  }

  async function handleDeleteRegistration(reg) {
    if (!window.confirm(STRINGS.cloud.regDeleteConfirm(reg.teamName))) return;
    setRegError('');
    try {
      await deleteTeamRegistration(selectedEventId, reg.id);
      setRegistrations((prev) => prev.filter((r) => r.id !== reg.id));
      onShowToast(STRINGS.cloud.regDeletedToast(reg.teamName), 'info');
    } catch (err) {
      setRegError(mapAuthError(err?.code || err?.message));
    }
  }

  function handleImportList(list) {
    if (!isCornholeReadyForImport || !onImportRegistrations) return;
    const outcome = onImportRegistrations(list);
    if (outcome) {
      onShowToast(
        STRINGS.cloud.regImportedToast(outcome.addedCount, outcome.skippedCount),
        outcome.addedCount > 0 ? 'success' : 'info'
      );
    }
  }

  async function handleSaveSingleToCloud(tournamentRec) {
    if (!tournamentRec) return;
    setSavingCloud(true);
    setCloudError('');
    try {
      await saveTournamentToCloud(tournamentRec, cloudAuth.user?.email || '');
      onShowToast(STRINGS.cloud.savedToCloudToast(tournamentRec.name), 'success');
      await refreshCloudTournaments();
    } catch (err) {
      setCloudError(mapAuthError(err?.code || err?.message));
    } finally {
      setSavingCloud(false);
    }
  }

  async function handleSaveAllToCloud() {
    const list = workspace?.tournaments || [];
    if (list.length === 0) return;
    setSavingCloud(true);
    setCloudError('');
    try {
      for (const rec of list) {
        await saveTournamentToCloud(rec, cloudAuth.user?.email || '');
      }
      onShowToast(STRINGS.cloud.savedAllToCloudToast(list.length), 'success');
      await refreshCloudTournaments();
    } catch (err) {
      setCloudError(mapAuthError(err?.code || err?.message));
    } finally {
      setSavingCloud(false);
    }
  }

  function handleLoadFromCloud(docItem) {
    if (!docItem?.stateJson) return;
    const existsLocally = (workspace?.tournaments || []).some((t) => t.id === docItem.id);
    if (existsLocally && !window.confirm(STRINGS.cloud.cloudLoadOverwriteConfirm(docItem.name))) {
      return;
    }
    const ok = onLoadCloudTournament(docItem);
    if (ok) {
      onShowToast(STRINGS.cloud.cloudLoadedToast(docItem.name), 'success');
    }
  }

  async function handleDeleteFromCloud(docItem) {
    if (!window.confirm(STRINGS.cloud.cloudDeleteConfirm(docItem.name))) return;
    setCloudError('');
    try {
      await deleteCloudTournament(docItem.id);
      setCloudDocs((prev) => prev.filter((d) => d.id !== docItem.id));
      onShowToast(STRINGS.cloud.cloudDeletedToast(docItem.name), 'info');
    } catch (err) {
      setCloudError(mapAuthError(err?.code || err?.message));
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal-card cloud-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cloud-dialog-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 id="cloud-dialog-title" className="modal-title">
            ☁️ {STRINGS.cloud.dialogTitle}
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

        {/* State 1: Firebase not yet configured via env vars */}
        {!cloudAuth.configured ? (
          <div className="cloud-setup-box">
            <div className="notice notice-info">
              <strong>{STRINGS.cloud.notConfiguredTitle}</strong>
              <p className="cloud-setup-body">{STRINGS.cloud.notConfiguredBody}</p>
            </div>
            <h4 className="ch-sub-heading">{STRINGS.cloud.notConfiguredStepsHeading}</h4>
            <ol className="cloud-steps-list">
              {STRINGS.cloud.notConfiguredSteps.map((stepText, idx) => (
                <li key={idx}>{stepText}</li>
              ))}
            </ol>
          </div>
        ) : !cloudAuth.user ? (
          /* State 2: Organizer Login (Google + Email/Password) */
          <div className="cloud-auth-box">
            <h4 className="cloud-section-title">{STRINGS.cloud.signInTitle}</h4>
            <p className="panel-desc">{STRINGS.cloud.signInDesc}</p>

            <button
              type="button"
              className="btn btn-accent cloud-google-btn"
              disabled={cloudAuth.authBusy}
              onClick={cloudAuth.signInGoogle}
            >
              {cloudAuth.authBusy ? STRINGS.cloud.signingIn : STRINGS.cloud.signInGoogleBtn}
            </button>

            <div className="cloud-divider">
              <span>{STRINGS.cloud.signInEmailDivider}</span>
            </div>

            <form className="cloud-email-form" onSubmit={handleEmailSignIn} noValidate>
              <div className="ch-form-field">
                <label htmlFor="cloud-email" className="field-label">
                  {STRINGS.cloud.emailLabel}
                </label>
                <input
                  id="cloud-email"
                  type="email"
                  className="text-input"
                  value={emailInput}
                  onChange={(e) => {
                    setEmailInput(e.target.value);
                    cloudAuth.clearError();
                  }}
                  autoComplete="email"
                  required
                />
              </div>
              <div className="ch-form-field">
                <label htmlFor="cloud-pass" className="field-label">
                  {STRINGS.cloud.passwordLabel}
                </label>
                <input
                  id="cloud-pass"
                  type="password"
                  className="text-input"
                  value={passwordInput}
                  onChange={(e) => {
                    setPasswordInput(e.target.value);
                    cloudAuth.clearError();
                  }}
                  autoComplete="current-password"
                  required
                />
              </div>
              {cloudAuth.errorCode && (
                <p className="field-error">{mapAuthError(cloudAuth.errorCode)}</p>
              )}
              <button
                type="submit"
                className="btn btn-primary"
                disabled={cloudAuth.authBusy || !emailInput.trim() || !passwordInput}
              >
                {cloudAuth.authBusy ? STRINGS.cloud.signingIn : STRINGS.cloud.signInEmailBtn}
              </button>
            </form>
          </div>
        ) : (
          /* State 3: Signed-in Organizer Workspace */
          <div className="cloud-signed-in">
            <div className="cloud-user-bar">
              <span className="cloud-user-email">
                {STRINGS.cloud.signedInAs(cloudAuth.user.email || cloudAuth.user.uid)}
              </span>
              <button
                type="button"
                className="btn btn-ghost btn-xs"
                onClick={cloudAuth.signOut}
              >
                {STRINGS.cloud.signOutBtn}
              </button>
            </div>

            <div className="cloud-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'registrations'}
                className={`btn btn-sm ${tab === 'registrations' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setTab('registrations')}
              >
                📋 {STRINGS.cloud.tabRegistrations}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'transfer'}
                className={`btn btn-sm ${tab === 'transfer' ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setTab('transfer')}
              >
                ☁️ {STRINGS.cloud.tabTransfer}
              </button>
            </div>

            {tab === 'registrations' ? (
              <div className="cloud-tab-body">
                {regError && <div className="notice notice-warning">{regError}</div>}

                {/* Select existing registration form or create a new one */}
                <div className="ch-form-field">
                  <label htmlFor="cloud-event-select" className="field-label">
                    {STRINGS.cloud.regEventsListLabel}
                  </label>
                  <select
                    id="cloud-event-select"
                    className="text-input reg-select"
                    value={selectedEventId}
                    onChange={(e) => handleSelectEventOption(e.target.value)}
                  >
                    <option value="__new__">{STRINGS.cloud.regCreateNewOption}</option>
                    {events.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title} ({ev.id}) {ev.open ? '• Odprto' : '• Zaprto'}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Event Metadata Editor */}
                <form className="cloud-event-form" onSubmit={handleSaveEvent}>
                  <div className="ch-team-form-grid">
                    <div className="ch-form-field">
                      <label htmlFor="cloud-ev-slug" className="field-label">
                        {STRINGS.cloud.regEventSlugLabel}
                      </label>
                      <input
                        id="cloud-ev-slug"
                        type="text"
                        className="text-input text-input-sm"
                        value={eventSlug}
                        onChange={(e) => setEventSlug(e.target.value)}
                        disabled={savedEventExists}
                        required
                      />
                    </div>
                    <div className="ch-form-field">
                      <label htmlFor="cloud-ev-title" className="field-label">
                        {STRINGS.cloud.regEventTitleLabel}
                      </label>
                      <input
                        id="cloud-ev-title"
                        type="text"
                        className="text-input text-input-sm"
                        value={eventTitle}
                        onChange={(e) => setEventTitle(e.target.value)}
                        required
                      />
                    </div>
                    <div className="ch-form-field">
                      <label htmlFor="cloud-ev-date" className="field-label">
                        {STRINGS.cloud.regEventDateLabel}
                      </label>
                      <input
                        id="cloud-ev-date"
                        type="text"
                        className="text-input text-input-sm"
                        placeholder={STRINGS.cloud.regEventDatePlaceholder}
                        value={eventDate}
                        onChange={(e) => setEventDate(e.target.value)}
                      />
                    </div>
                    <div className="ch-form-field">
                      <label htmlFor="cloud-ev-loc" className="field-label">
                        {STRINGS.cloud.regEventLocationLabel}
                      </label>
                      <input
                        id="cloud-ev-loc"
                        type="text"
                        className="text-input text-input-sm"
                        placeholder={STRINGS.cloud.regEventLocationPlaceholder}
                        value={eventLocation}
                        onChange={(e) => setEventLocation(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="ch-form-field">
                    <label htmlFor="cloud-ev-desc" className="field-label">
                      {STRINGS.cloud.regEventDescLabel}
                    </label>
                    <textarea
                      id="cloud-ev-desc"
                      className="text-input text-input-sm reg-textarea"
                      rows={2}
                      placeholder={STRINGS.cloud.regEventDescPlaceholder}
                      value={eventDesc}
                      onChange={(e) => setEventDesc(e.target.value)}
                    />
                  </div>
                  <div className="cloud-event-footer">
                    <label className="cloud-checkbox-label">
                      <input
                        type="checkbox"
                        checked={eventOpen}
                        onChange={(e) => setEventOpen(e.target.checked)}
                      />
                      <span>{STRINGS.cloud.regEventOpenLabel}</span>
                    </label>
                    <button
                      type="submit"
                      className="btn btn-primary btn-sm"
                      disabled={savingEvent}
                    >
                      {savingEvent ? STRINGS.cloud.regSaving : STRINGS.cloud.regSaveEventBtn}
                    </button>
                  </div>
                </form>

                {/* Shareable Public Link + QR Code */}
                {publicRegistrationUrl && (
                  <div className="cloud-link-card">
                    <div className="cloud-link-info">
                      <span className="field-label">{STRINGS.cloud.regPublicLinkLabel}</span>
                      <code className="cloud-link-code">{publicRegistrationUrl}</code>
                      <div className="cloud-link-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-xs"
                          onClick={handleCopyRegistrationLink}
                        >
                          📋 {STRINGS.cloud.regCopyLinkBtn}
                        </button>
                        <a
                          href={publicRegistrationUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-ghost btn-xs"
                        >
                          ↗ {STRINGS.cloud.regOpenFormBtn}
                        </a>
                      </div>
                    </div>
                    <MiniQr value={publicRegistrationUrl} />
                  </div>
                )}

                {/* Incoming Registrations List */}
                {savedEventExists && (
                  <div className="cloud-reg-list-section">
                    <div className="cloud-list-header">
                      <div className="cloud-list-title-wrap">
                        <h4 className="ch-sub-heading">
                          {STRINGS.cloud.tabRegistrations}
                        </h4>
                        <span className="count-pill count-pill-sm">
                          {STRINGS.cloud.regCountBadge(registrations.length)}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-xs"
                        disabled={loadingRegs}
                        onClick={() => loadRegistrationsForEvent(selectedEventId)}
                      >
                        ↻ {STRINGS.cloud.regRefreshBtn}
                      </button>
                    </div>

                    {!isCornholeReadyForImport && registrations.length > 0 && (
                      <p className="subtle-hint">{STRINGS.cloud.regImportRequiresCornhole}</p>
                    )}

                    {isCornholeReadyForImport && unimportedRegs.length > 0 && (
                      <button
                        type="button"
                        className="btn btn-accent btn-sm"
                        onClick={() => handleImportList(unimportedRegs)}
                      >
                        ⬇ {STRINGS.cloud.regImportAllBtn(unimportedRegs.length)}
                      </button>
                    )}

                    {loadingRegs ? (
                      <p className="subtle-hint">{STRINGS.cloud.regLoadingList}</p>
                    ) : registrations.length === 0 ? (
                      <p className="empty-state">{STRINGS.cloud.regEmptyList}</p>
                    ) : (
                      <ul className="cloud-reg-list">
                        {registrations.map((reg) => {
                          const isImported =
                            importedRegIds.has(reg.id) ||
                            importedTeamNames.has((reg.teamName || '').trim().toLowerCase());

                          return (
                            <li key={reg.id} className="cloud-reg-card">
                              <div className="cloud-reg-top">
                                <div className="cloud-reg-title-line">
                                  <strong>{reg.teamName}</strong>
                                  <span className="mini-badge badge-neutral">{reg.society}</span>
                                  {reg.autoNamed && (
                                    <span className="mini-badge badge-gold">
                                      {STRINGS.cloud.regAutoNamedBadge}
                                    </span>
                                  )}
                                  {isImported && (
                                    <span className="mini-badge badge-done">
                                      ✓ {STRINGS.cloud.regAlreadyImportedBadge}
                                    </span>
                                  )}
                                </div>
                                <span className="cloud-reg-time">
                                  {formatDateTimeSl(reg.createdAt)}
                                </span>
                              </div>

                              <div className="cloud-reg-details">
                                <div>
                                  <strong>{STRINGS.cloud.regMembersLabel}:</strong>{' '}
                                  {(reg.members || []).join(', ') || '—'}
                                </div>
                                {reg.reserves && reg.reserves.length > 0 && (
                                  <div>
                                    <strong>{STRINGS.cloud.regReservesLabel}:</strong>{' '}
                                    {reg.reserves.join(', ')}
                                  </div>
                                )}
                                <div>
                                  <strong>{STRINGS.cloud.regLeaderLabel}:</strong>{' '}
                                  {reg.leaderName || '—'}
                                  {reg.contactPhone && (
                                    <>
                                      {' · '}
                                      <a href={`tel:${reg.contactPhone}`} className="cloud-contact-link">
                                        {reg.contactPhone}
                                      </a>
                                    </>
                                  )}
                                  {reg.contactEmail && (
                                    <>
                                      {' · '}
                                      <a href={`mailto:${reg.contactEmail}`} className="cloud-contact-link">
                                        {reg.contactEmail}
                                      </a>
                                    </>
                                  )}
                                </div>
                                {reg.notes && (
                                  <div className="cloud-reg-notes">
                                    <strong>{STRINGS.cloud.regNotesLabel}:</strong> {reg.notes}
                                  </div>
                                )}
                              </div>

                              <div className="cloud-reg-actions">
                                {isCornholeReadyForImport && !isImported && (
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-xs"
                                    onClick={() => handleImportList([reg])}
                                  >
                                    ⬇ {STRINGS.cloud.regImportSingleBtn}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  className="btn btn-danger-ghost btn-xs"
                                  onClick={() => handleDeleteRegistration(reg)}
                                >
                                  {STRINGS.cloud.regDeleteBtn}
                                </button>
                              </div>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            ) : (
              /* Tab 2: Cross-computer tournament backup / transfer */
              <div className="cloud-tab-body">
                <p className="panel-desc">{STRINGS.cloud.transferDesc}</p>
                {cloudError && <div className="notice notice-warning">{cloudError}</div>}

                <div className="cloud-transfer-actions">
                  {activeTournament && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={savingCloud}
                      onClick={() => handleSaveSingleToCloud(activeTournament)}
                    >
                      ☁️{' '}
                      {savingCloud
                        ? STRINGS.cloud.savingToCloud
                        : STRINGS.cloud.saveCurrentBtn(activeTournament.name)}
                    </button>
                  )}
                  {(workspace?.tournaments || []).length > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={savingCloud}
                      onClick={handleSaveAllToCloud}
                    >
                      {STRINGS.cloud.saveAllLocalBtn} ({workspace.tournaments.length})
                    </button>
                  )}
                </div>

                <div className="cloud-list-header">
                  <h4 className="ch-sub-heading">{STRINGS.cloud.cloudListHeading}</h4>
                  <button
                    type="button"
                    className="btn btn-ghost btn-xs"
                    disabled={loadingCloud}
                    onClick={refreshCloudTournaments}
                  >
                    ↻ {STRINGS.cloud.cloudRefreshBtn}
                  </button>
                </div>

                {loadingCloud ? (
                  <p className="subtle-hint">{STRINGS.cloud.regLoadingList}</p>
                ) : cloudDocs.length === 0 ? (
                  <p className="empty-state">{STRINGS.cloud.cloudListEmpty}</p>
                ) : (
                  <ul className="cloud-reg-list">
                    {cloudDocs.map((docItem) => {
                      const typeInfo = getTournamentType(docItem.typeId);
                      const countText =
                        docItem.typeId === CORNHOLE_TOURNAMENT_TYPE_ID
                          ? formatCount(docItem.summaryMeta?.teamCount || 0, PLURALS.team)
                          : formatCount(docItem.summaryMeta?.memberCount || 0, PLURALS.member);

                      return (
                        <li key={docItem.id} className="cloud-reg-card">
                          <div className="cloud-reg-top">
                            <div className="cloud-reg-title-line">
                              <strong>{docItem.name}</strong>
                              <span className="mini-badge badge-neutral">
                                {typeInfo?.name || docItem.typeId}
                              </span>
                              <span className="mini-badge badge-gold">{countText}</span>
                            </div>
                          </div>
                          <p className="subtle-hint">
                            {STRINGS.cloud.cloudUpdatedLabel(
                              formatDateTimeSl(docItem.updatedAt),
                              docItem.updatedBy
                            )}
                          </p>
                          <div className="cloud-reg-actions">
                            <button
                              type="button"
                              className="btn btn-primary btn-xs"
                              onClick={() => handleLoadFromCloud(docItem)}
                            >
                              ⬇ {STRINGS.cloud.cloudLoadBtn}
                            </button>
                            <button
                              type="button"
                              className="btn btn-danger-ghost btn-xs"
                              onClick={() => handleDeleteFromCloud(docItem)}
                            >
                              {STRINGS.cloud.cloudDeleteBtn}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
