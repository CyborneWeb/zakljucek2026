import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { STRINGS, formatCount, PLURALS } from '../strings.sl.js';
import {
  MAX_REGULAR_MEMBERS,
  MAX_RESERVE_MEMBERS,
  MUNICIPAL_SOCIETIES,
  generateAutoTeamName,
} from '../logic/registrations.js';
import {
  fetchPublicRegistrationEvent,
  isFirebaseConfigured,
  submitTeamRegistration,
} from '../logic/firebase.js';
import stationLogoUrl from '../assets/pgd-logo(1).svg';

const EMPTY_MEMBERS = Array.from({ length: MAX_REGULAR_MEMBERS }, () => '');
const EMPTY_RESERVES = Array.from({ length: MAX_RESERVE_MEMBERS }, () => '');

/**
 * Public team registration page accessed via `#/prijava/<eventId>`.
 * Anyone with the link can submit a team registration; private leader contact info & notes
 * are stored in an organizer-only Firestore subcollection while only team names & societies
 * are publicly visible.
 */
export function PublicRegistrationPage({ eventId, onBackToApp }) {
  const configured = isFirebaseConfigured();
  const [loading, setLoading] = useState(configured);
  const [eventData, setEventData] = useState(null);
  const [loadError, setLoadError] = useState(null);

  // Form state
  const [society, setSociety] = useState('');
  const [teamName, setTeamName] = useState('');
  const [members, setMembers] = useState(EMPTY_MEMBERS);
  const [reserves, setReserves] = useState(EMPTY_RESERVES);
  const [leaderName, setLeaderName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedResult, setSubmittedResult] = useState(null);

  const loadEvent = useCallback(async () => {
    if (!configured) return;
    setLoading(true);
    setLoadError(null);
    try {
      const data = await fetchPublicRegistrationEvent(eventId);
      setEventData(data);
    } catch (err) {
      setLoadError(err?.message || 'load_failed');
    } finally {
      setLoading(false);
    }
  }, [configured, eventId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const existingNames = useMemo(
    () => (eventData?.publicTeams || []).map((t) => t.teamName),
    [eventData?.publicTeams]
  );

  const autoNamePreview = useMemo(() => {
    if (!society) return '';
    return generateAutoTeamName(society, existingNames);
  }, [society, existingNames]);

  function updateMember(idx, value) {
    setMembers((prev) => prev.map((v, i) => (i === idx ? value : v)));
    if (formError) setFormError('');
  }

  function updateReserve(idx, value) {
    setReserves((prev) => prev.map((v, i) => (i === idx ? value : v)));
    if (formError) setFormError('');
  }

  function resetFormForAnother() {
    setTeamName('');
    setMembers(EMPTY_MEMBERS);
    setReserves(EMPTY_RESERVES);
    setNotes('');
    setFormError('');
    setSubmittedResult(null);
    loadEvent();
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (submitting) return;
    setFormError('');
    setSubmitting(true);
    try {
      const outcome = await submitTeamRegistration(eventId, {
        society,
        teamName,
        members,
        reserves,
        leaderName,
        contactPhone,
        contactEmail,
        notes,
      });
      if (!outcome.ok) {
        const msg =
          STRINGS.registrationForm.errors[outcome.error] ||
          STRINGS.registrationForm.errors.generic;
        setFormError(msg);
        return;
      }

      setSubmittedResult(outcome.registration);
      // Append immediately to local public list so count updates right away
      setEventData((prev) =>
        prev
          ? {
              ...prev,
              publicTeams: [...(prev.publicTeams || []), outcome.publicTeam],
            }
          : prev
      );
    } catch {
      setFormError(STRINGS.registrationForm.errors.generic);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="reg-public-wrap">
      <div className="reg-public-header">
        <div className="reg-public-brand">
          <div className="brand-emblem" aria-hidden="true">
            <img src={stationLogoUrl} alt="" className="station-logo brand-logo" />
          </div>
          <div>
            <span className="reg-public-eyebrow">{STRINGS.registrationForm.eyebrow}</span>
            <h1 className="reg-public-title">
              {eventData?.title || STRINGS.app.title}
            </h1>
          </div>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onBackToApp}>
          ← {STRINGS.registrationForm.backToAppBtn}
        </button>
      </div>

      {!configured ? (
        <section className="panel">
          <div className="notice notice-warning">{STRINGS.registrationForm.notConfigured}</div>
        </section>
      ) : loading ? (
        <section className="panel">
          <p className="empty-state">{STRINGS.registrationForm.loading}</p>
        </section>
      ) : loadError || !eventData ? (
        <section className="panel">
          <h2 className="panel-title">{STRINGS.registrationForm.notFoundTitle}</h2>
          <p className="panel-desc">{STRINGS.registrationForm.notFoundBody}</p>
        </section>
      ) : (
        <div className="reg-public-grid">
          {/* Main Registration Form or Success Card */}
          <section className="panel reg-form-panel">
            {(eventData.eventDate || eventData.location || eventData.description) && (
              <div className="reg-event-meta">
                <div className="reg-event-badges">
                  {eventData.eventDate && (
                    <span className="mini-badge badge-gold">📅 {eventData.eventDate}</span>
                  )}
                  {eventData.location && (
                    <span className="mini-badge badge-neutral">📍 {eventData.location}</span>
                  )}
                </div>
                {eventData.description && (
                  <p className="reg-event-desc">{eventData.description}</p>
                )}
              </div>
            )}

            {!eventData.open ? (
              <div className="notice notice-warning">
                <strong>{STRINGS.registrationForm.closedTitle}</strong> —{' '}
                {STRINGS.registrationForm.closedBody}
              </div>
            ) : submittedResult ? (
              <div className="reg-success-card">
                <div className="reg-success-icon" aria-hidden="true">✅</div>
                <h2 className="panel-title">{STRINGS.registrationForm.successTitle}</h2>
                <p className="panel-desc">
                  {STRINGS.registrationForm.successSubtitle(
                    submittedResult.teamName,
                    submittedResult.society
                  )}
                </p>
                <div className="reg-success-summary">
                  <div>
                    <strong>{STRINGS.cloud.regMembersLabel}:</strong>{' '}
                    {submittedResult.members.join(', ')}
                  </div>
                  {submittedResult.reserves.length > 0 && (
                    <div>
                      <strong>{STRINGS.cloud.regReservesLabel}:</strong>{' '}
                      {submittedResult.reserves.join(', ')}
                    </div>
                  )}
                  <div>
                    <strong>{STRINGS.cloud.regLeaderLabel}:</strong> {submittedResult.leaderName}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={resetFormForAnother}
                >
                  + {STRINGS.registrationForm.registerAnotherBtn}
                </button>
              </div>
            ) : (
              <form className="reg-form" onSubmit={handleSubmit} noValidate>
                {/* 1. Society Dropdown + Optional Team Name */}
                <div className="reg-form-section">
                  <div className="ch-form-field">
                    <label htmlFor="reg-society" className="field-label">
                      {STRINGS.registrationForm.societyLabel}
                    </label>
                    <select
                      id="reg-society"
                      className="text-input reg-select"
                      value={society}
                      onChange={(e) => {
                        setSociety(e.target.value);
                        if (formError) setFormError('');
                      }}
                      required
                    >
                      <option value="">{STRINGS.registrationForm.societyPlaceholder}</option>
                      {MUNICIPAL_SOCIETIES.map((soc) => (
                        <option key={soc} value={soc}>
                          {soc}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="ch-form-field">
                    <label htmlFor="reg-team-name" className="field-label">
                      {STRINGS.registrationForm.teamNameLabel}
                    </label>
                    <input
                      id="reg-team-name"
                      type="text"
                      className="text-input"
                      maxLength={80}
                      placeholder={STRINGS.registrationForm.teamNamePlaceholder(autoNamePreview)}
                      value={teamName}
                      onChange={(e) => {
                        setTeamName(e.target.value);
                        if (formError) setFormError('');
                      }}
                      autoComplete="off"
                    />
                    {autoNamePreview && !teamName.trim() && (
                      <p className="reg-auto-preview">
                        {STRINGS.registrationForm.autoNamePreview(autoNamePreview)}
                        <strong>{autoNamePreview}</strong>
                      </p>
                    )}
                  </div>
                </div>

                {/* 2. Regular Members (up to 4) */}
                <div className="reg-form-section">
                  <h3 className="ch-sub-heading">{STRINGS.registrationForm.membersHeading}</h3>
                  <div className="reg-members-grid">
                    {members.map((val, idx) => (
                      <div key={idx} className="ch-form-field">
                        <label htmlFor={`reg-member-${idx}`} className="field-label">
                          {STRINGS.registrationForm.memberSlotLabel(idx + 1)}
                        </label>
                        <input
                          id={`reg-member-${idx}`}
                          type="text"
                          className="text-input"
                          maxLength={80}
                          placeholder={STRINGS.registrationForm.memberSlotPlaceholder}
                          value={val}
                          onChange={(e) => updateMember(idx, e.target.value)}
                          autoComplete="off"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Optional Reserves (up to 2) */}
                <div className="reg-form-section">
                  <h3 className="ch-sub-heading">{STRINGS.registrationForm.reservesHeading}</h3>
                  <div className="reg-members-grid">
                    {reserves.map((val, idx) => (
                      <div key={idx} className="ch-form-field">
                        <label htmlFor={`reg-reserve-${idx}`} className="field-label">
                          {STRINGS.registrationForm.reserveSlotLabel(idx + 1)}
                        </label>
                        <input
                          id={`reg-reserve-${idx}`}
                          type="text"
                          className="text-input"
                          maxLength={80}
                          placeholder={STRINGS.registrationForm.memberSlotPlaceholder}
                          value={val}
                          onChange={(e) => updateReserve(idx, e.target.value)}
                          autoComplete="off"
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* 4. Leader Contact Info (Private - Organizer Only) */}
                <div className="reg-form-section reg-private-section">
                  <h3 className="ch-sub-heading">{STRINGS.registrationForm.contactHeading}</h3>
                  <p className="reg-privacy-note">🔒 {STRINGS.registrationForm.privacyBadge}</p>

                  <div className="ch-form-field">
                    <label htmlFor="reg-leader" className="field-label">
                      {STRINGS.registrationForm.leaderNameLabel}
                    </label>
                    <input
                      id="reg-leader"
                      type="text"
                      className="text-input"
                      maxLength={100}
                      placeholder={STRINGS.registrationForm.leaderNamePlaceholder}
                      value={leaderName}
                      onChange={(e) => {
                        setLeaderName(e.target.value);
                        if (formError) setFormError('');
                      }}
                      required
                    />
                  </div>

                  <div className="reg-members-grid">
                    <div className="ch-form-field">
                      <label htmlFor="reg-phone" className="field-label">
                        {STRINGS.registrationForm.phoneLabel}
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        className="text-input"
                        maxLength={40}
                        placeholder={STRINGS.registrationForm.phonePlaceholder}
                        value={contactPhone}
                        onChange={(e) => {
                          setContactPhone(e.target.value);
                          if (formError) setFormError('');
                        }}
                      />
                    </div>
                    <div className="ch-form-field">
                      <label htmlFor="reg-email" className="field-label">
                        {STRINGS.registrationForm.emailLabel}
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        className="text-input"
                        maxLength={120}
                        placeholder={STRINGS.registrationForm.emailPlaceholder}
                        value={contactEmail}
                        onChange={(e) => {
                          setContactEmail(e.target.value);
                          if (formError) setFormError('');
                        }}
                      />
                    </div>
                  </div>
                  <p className="subtle-hint">{STRINGS.registrationForm.contactHint}</p>

                  <div className="ch-form-field">
                    <label htmlFor="reg-notes" className="field-label">
                      {STRINGS.registrationForm.notesLabel}
                    </label>
                    <textarea
                      id="reg-notes"
                      className="text-input reg-textarea"
                      rows={3}
                      maxLength={500}
                      placeholder={STRINGS.registrationForm.notesPlaceholder}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </div>
                </div>

                {formError && <p className="field-error">{formError}</p>}

                <div className="reg-submit-row">
                  <button
                    type="submit"
                    className="btn btn-accent btn-lg"
                    disabled={submitting}
                  >
                    {submitting
                      ? STRINGS.registrationForm.submittingBtn
                      : STRINGS.registrationForm.submitBtn}
                  </button>
                </div>
              </form>
            )}
          </section>

          {/* Public Registered Teams Sidebar (NO contact info or private notes!) */}
          <aside className="panel reg-public-sidebar">
            <h2 className="panel-title">
              {STRINGS.registrationForm.registeredListHeading(
                (eventData.publicTeams || []).length
              )}
            </h2>
            {(eventData.publicTeams || []).length === 0 ? (
              <p className="subtle-hint">{STRINGS.registrationForm.registeredListEmpty}</p>
            ) : (
              <ul className="reg-public-list">
                {eventData.publicTeams.map((t, idx) => (
                  <li key={t.id || idx} className="reg-public-item">
                    <span className="item-index">{idx + 1}.</span>
                    <strong className="reg-public-team-name">{t.teamName}</strong>
                    <span className="mini-badge badge-neutral">{t.society}</span>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
