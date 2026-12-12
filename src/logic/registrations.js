/**
 * Pure domain logic for municipal fire-department team registrations and cloud event slugs.
 * Zero Firebase SDK imports — completely unit-testable and reusable across host & public form.
 */

import { nameKey, normalizeName } from './tournament.js';

/**
 * The 7 volunteer fire societies (PGD) in the municipality, shown in the registration dropdown.
 * Note: Team auto-names use these short names WITHOUT the "PGD" prefix (e.g. "Trebija 1").
 */
export const MUNICIPAL_SOCIETIES = [
  'Trebija',
  'Sovodenj',
  'Gorenja vas',
  'Lučine',
  'Javorje',
  'Poljane',
  'Hotavlje',
];

export const MAX_REGULAR_MEMBERS = 4;
export const MAX_RESERVE_MEMBERS = 2;

const BASIC_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Generate a URL-safe slug/ID for a public registration event (e.g. "cornhole-2026-ab12").
 */
export function buildRegistrationEventId(tournamentName = '', existingId = '') {
  const cleanExisting = String(existingId || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (cleanExisting.length >= 3) return cleanExisting.slice(0, 48);

  const ascii = String(tournamentName || 'turnir')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  const suffix = Math.random().toString(36).slice(2, 6);
  return `${ascii || 'turnir'}-${suffix}`;
}

/**
 * Auto-generate a team name from the society name + lowest unused positive integer
 * (e.g. "Trebija 1", "Trebija 2", ... — without the "PGD" prefix).
 *
 * @param {string} society
 * @param {string[]} existingTeamNames
 * @returns {string}
 */
export function generateAutoTeamName(society, existingTeamNames = []) {
  const cleanSociety = normalizeName(society).replace(/^PGD\s+/i, '');
  if (!cleanSociety) return '';

  const taken = new Set(
    (Array.isArray(existingTeamNames) ? existingTeamNames : [])
      .map((n) => nameKey(n))
      .filter(Boolean)
  );

  let n = 1;
  while (taken.has(nameKey(`${cleanSociety} ${n}`))) {
    n += 1;
  }
  return `${cleanSociety} ${n}`;
}

/**
 * Validate and normalize a public team registration submission.
 * Produces BOTH:
 *  - `publicTeam`: safe public summary (teamName, society, counts — NO phone/email/notes)
 *  - `registration`: full private organizer record (members, reserves, leader contact, notes)
 *
 * @param {object} input
 * @param {string[]} existingTeamNames
 */
export function validateTeamRegistration(input, existingTeamNames = []) {
  const society = normalizeName(input?.society || '');
  if (!MUNICIPAL_SOCIETIES.includes(society)) {
    return { ok: false, error: 'invalid_society' };
  }

  const rawMembers = Array.isArray(input?.members) ? input.members : [];
  const members = rawMembers.map((m) => normalizeName(m)).filter(Boolean);
  if (members.length < 1) {
    return { ok: false, error: 'need_member' };
  }
  if (members.length > MAX_REGULAR_MEMBERS) {
    return { ok: false, error: 'too_many_members' };
  }

  const rawReserves = Array.isArray(input?.reserves) ? input.reserves : [];
  const reserves = rawReserves.map((m) => normalizeName(m)).filter(Boolean);
  if (reserves.length > MAX_RESERVE_MEMBERS) {
    return { ok: false, error: 'too_many_reserves' };
  }

  const leaderName = normalizeName(input?.leaderName || '');
  if (!leaderName) {
    return { ok: false, error: 'empty_leader' };
  }

  const contactPhone = normalizeName(input?.contactPhone || '').slice(0, 40);
  const contactEmail = normalizeName(input?.contactEmail || '').slice(0, 120);

  if (contactEmail && !BASIC_EMAIL_RE.test(contactEmail)) {
    return { ok: false, error: 'invalid_email' };
  }
  if (contactPhone.length < 5 && contactEmail.length < 5) {
    return { ok: false, error: 'need_contact' };
  }

  const notes = String(input?.notes || '').trim().slice(0, 500);

  const takenKeys = new Set(
    (Array.isArray(existingTeamNames) ? existingTeamNames : [])
      .map((n) => nameKey(n))
      .filter(Boolean)
  );

  const rawTeamName = normalizeName(input?.teamName || '');
  let teamName = rawTeamName;
  let autoNamed = false;

  if (!teamName) {
    teamName = generateAutoTeamName(society, existingTeamNames);
    autoNamed = true;
  } else if (takenKeys.has(nameKey(teamName))) {
    return { ok: false, error: 'duplicate_team_name' };
  }

  if (teamName.length > 80) {
    teamName = teamName.slice(0, 80);
  }

  return {
    ok: true,
    publicTeam: {
      teamName,
      society,
      autoNamed,
      membersCount: members.length,
      reservesCount: reserves.length,
    },
    registration: {
      teamName,
      society,
      autoNamed,
      members,
      reserves,
      leaderName,
      contactPhone,
      contactEmail,
      notes,
    },
  };
}
