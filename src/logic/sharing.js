/**
 * Pure sharing utilities: room code generation, Peer ID mapping,
 * versioned snapshot serialization/validation, compressed URL hash snapshots,
 * and hash-based route parsing.
 */

import { DEFAULT_SCORING, isValidHexColor, sanitizeGameRounds } from './tournament.js';
import { normalizeCornholeState } from './cornholeTournament.js';

// 6 uppercase characters, excluding visually ambiguous 0/O and 1/I.
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const ROOM_CODE_LENGTH = 6;
export const PEER_ID_PREFIX = 'vzgn-';
export const MAX_SPECTATORS = 30;
export const PROTOCOL_VERSION = 1;

/**
 * Generate a 6-character uppercase room code without confusing characters (0/O/1/I).
 * @param {() => number} [rng]
 * @returns {string}
 */
export function generateRoomCode(rng = Math.random) {
  let code = '';
  for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
    const idx = Math.floor(rng() * ROOM_CODE_ALPHABET.length);
    code += ROOM_CODE_ALPHABET[Math.min(idx, ROOM_CODE_ALPHABET.length - 1)];
  }
  return code;
}

/**
 * Normalize user-typed room code (strip spaces/hyphens, uppercase).
 */
export function normalizeRoomCode(raw) {
  return String(raw ?? '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Validate that a room code has the right length and uses only allowed characters.
 */
export function isValidRoomCode(code) {
  if (typeof code !== 'string' || code.length !== ROOM_CODE_LENGTH) return false;
  for (let i = 0; i < code.length; i += 1) {
    if (!ROOM_CODE_ALPHABET.includes(code[i])) return false;
  }
  return true;
}

/**
 * Derive the PeerJS peer ID from a room code.
 */
export function roomCodeToPeerId(code) {
  return `${PEER_ID_PREFIX}${normalizeRoomCode(code)}`;
}

/**
 * Extract only the synced domain state (excludes any transient UI state).
 */
export function extractSyncState(state) {
  if (state?.tournamentTypeId === 'cornhole-tournament') {
    const clean = normalizeCornholeState(state);
    return {
      tournamentName:
        typeof state?.tournamentName === 'string' && state.tournamentName.trim()
          ? state.tournamentName.trim()
          : undefined,
      tournamentTypeId: 'cornhole-tournament',
      ...clean,
    };
  }

  return {
    tournamentName:
      typeof state?.tournamentName === 'string' && state.tournamentName.trim()
        ? state.tournamentName.trim()
        : undefined,
    tournamentTypeId:
      typeof state?.tournamentTypeId === 'string' && state.tournamentTypeId.trim()
        ? state.tournamentTypeId.trim()
        : undefined,
    members: Array.isArray(state?.members) ? state.members : [],
    games: Array.isArray(state?.games) ? state.games : [],
    groupSize: Number.isFinite(Number(state?.groupSize)) ? Number(state.groupSize) : 4,
    leftoverMode: state?.leftoverMode === 'distribute' ? 'distribute' : 'extra',
    groups: Array.isArray(state?.groups)
      ? state.groups.map((grp) =>
          isValidHexColor(grp?.color)
            ? { id: grp.id, name: grp.name, color: grp.color, memberIds: grp.memberIds }
            : { id: grp.id, name: grp.name, memberIds: grp.memberIds }
        )
      : [],
    locked: Boolean(state?.locked),
    scoring: {
      win: Number.isFinite(Number(state?.scoring?.win)) ? Number(state.scoring.win) : DEFAULT_SCORING.win,
      draw: Number.isFinite(Number(state?.scoring?.draw)) ? Number(state.scoring.draw) : DEFAULT_SCORING.draw,
      loss: Number.isFinite(Number(state?.scoring?.loss)) ? Number(state.scoring.loss) : DEFAULT_SCORING.loss,
    },
    gameRounds: sanitizeGameRounds(state?.gameRounds),
    results: state?.results && typeof state.results === 'object' ? state.results : {},
    matchHistory: Array.isArray(state?.matchHistory) ? state.matchHistory : [],
    activeMatches: Array.isArray(state?.activeMatches) ? state.activeMatches : [],
    bonusPoints: Array.isArray(state?.bonusPoints) ? state.bonusPoints : [],
    tieBreakers: Array.isArray(state?.tieBreakers) ? state.tieBreakers : [],
    tieBreakerEvent: state?.tieBreakerEvent ?? null,
    winnerEvent: state?.winnerEvent ?? null,
    winnerRevealed:
      typeof state?.winnerRevealed === 'boolean'
        ? state.winnerRevealed
        : Boolean(state?.winnerEvent),
    shuffleId: Number.isFinite(Number(state?.shuffleId)) ? Number(state.shuffleId) : 0,
  };
}

/**
 * Validate a domain state object strictly (used for incoming snapshots and JSON import).
 * @returns {{ valid: boolean, state?: object, error?: string }}
 */
export function validateSyncState(candidate) {
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    return { valid: false, error: 'State must be an object' };
  }

  if (candidate.tournamentTypeId === 'cornhole-tournament') {
    if (!Array.isArray(candidate.teams)) {
      return { valid: false, error: 'Missing teams array' };
    }
    for (const t of candidate.teams) {
      if (!t || typeof t !== 'object' || typeof t.id !== 'string' || typeof t.name !== 'string') {
        return { valid: false, error: 'Invalid team entry' };
      }
    }
    if (!Array.isArray(candidate.rounds)) {
      return { valid: false, error: 'Missing rounds array' };
    }
    return { valid: true, state: extractSyncState(candidate) };
  }

  if (!Array.isArray(candidate.members)) {
    return { valid: false, error: 'Missing members array' };
  }
  for (const m of candidate.members) {
    if (!m || typeof m !== 'object' || typeof m.id !== 'string' || typeof m.name !== 'string') {
      return { valid: false, error: 'Invalid member entry' };
    }
  }

  if (!Array.isArray(candidate.games)) {
    return { valid: false, error: 'Missing games array' };
  }
  for (const g of candidate.games) {
    if (!g || typeof g !== 'object' || typeof g.id !== 'string' || typeof g.name !== 'string') {
      return { valid: false, error: 'Invalid game entry' };
    }
  }

  if (!Array.isArray(candidate.groups)) {
    return { valid: false, error: 'Missing groups array' };
  }
  for (const grp of candidate.groups) {
    if (
      !grp ||
      typeof grp !== 'object' ||
      typeof grp.id !== 'string' ||
      typeof grp.name !== 'string' ||
      !Array.isArray(grp.memberIds) ||
      !grp.memberIds.every((id) => typeof id === 'string')
    ) {
      return { valid: false, error: 'Invalid group entry' };
    }
  }

  if (typeof candidate.locked !== 'boolean') {
    return { valid: false, error: 'Missing locked boolean' };
  }

  if (!candidate.results || typeof candidate.results !== 'object' || Array.isArray(candidate.results)) {
    return { valid: false, error: 'Invalid results map' };
  }
  for (const gameResults of Object.values(candidate.results)) {
    if (!gameResults || typeof gameResults !== 'object' || Array.isArray(gameResults)) {
      return { valid: false, error: 'Invalid game results object' };
    }
    for (const val of Object.values(gameResults)) {
      if (typeof val !== 'string') {
        return { valid: false, error: 'Invalid match result value' };
      }
    }
  }

  if (!Array.isArray(candidate.tieBreakers)) {
    return { valid: false, error: 'Missing tieBreakers array' };
  }
  for (const tb of candidate.tieBreakers) {
    if (
      !tb ||
      typeof tb !== 'object' ||
      typeof tb.id !== 'string' ||
      typeof tb.gameId !== 'string' ||
      !Array.isArray(tb.groupIds) ||
      !tb.groupIds.every((id) => typeof id === 'string') ||
      !tb.results ||
      typeof tb.results !== 'object' ||
      Array.isArray(tb.results)
    ) {
      return { valid: false, error: 'Invalid tieBreaker round' };
    }
  }

  if (!candidate.scoring || typeof candidate.scoring !== 'object') {
    return { valid: false, error: 'Missing scoring object' };
  }
  if (
    !Number.isFinite(Number(candidate.scoring.win)) ||
    !Number.isFinite(Number(candidate.scoring.draw)) ||
    !Number.isFinite(Number(candidate.scoring.loss))
  ) {
    return { valid: false, error: 'Invalid scoring numbers' };
  }

  return { valid: true, state: extractSyncState(candidate) };
}

/**
 * Create a versioned live snapshot protocol message.
 */
export function createSnapshotMessage(state, sentAt = Date.now()) {
  return {
    v: PROTOCOL_VERSION,
    type: 'snapshot',
    state: extractSyncState(state),
    sentAt,
  };
}

/**
 * Validate an incoming WebRTC snapshot message on the spectator side.
 */
export function validateSnapshotMessage(msg) {
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    return { valid: false, error: 'Message must be an object' };
  }
  if (msg.v !== PROTOCOL_VERSION) {
    return { valid: false, error: `Unsupported protocol version: ${msg.v}` };
  }
  if (msg.type !== 'snapshot') {
    return { valid: false, error: `Unexpected message type: ${msg.type}` };
  }
  const stateResult = validateSyncState(msg.state);
  if (!stateResult.valid) {
    return stateResult;
  }
  return {
    valid: true,
    state: stateResult.state,
    sentAt: Number.isFinite(Number(msg.sentAt)) ? Number(msg.sentAt) : null,
  };
}

/**
 * Convert Uint8Array to base64url string (RFC 4648 section 5).
 */
export function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const base64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Convert base64url string back to Uint8Array.
 */
export function base64UrlToBytes(str) {
  if (typeof str !== 'string' || !/^[A-Za-z0-9\-_]+$/.test(str)) {
    throw new Error('Invalid base64url characters');
  }
  let base64 = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = base64.length % 4;
  if (pad === 1) {
    throw new Error('Invalid base64url length');
  }
  if (pad > 0) {
    base64 += '='.repeat(4 - pad);
  }
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
  return new Uint8Array(Buffer.from(base64, 'base64'));
}

async function compressBytes(bytes) {
  if (typeof CompressionStream !== 'function') {
    return { compressed: false, data: bytes };
  }
  const readable = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const compressedStream = readable.pipeThrough(new CompressionStream('gzip'));
  const buffer = await new Response(compressedStream).arrayBuffer();
  return { compressed: true, data: new Uint8Array(buffer) };
}

async function decompressBytes(bytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('DecompressionStream is not supported in this browser');
  }
  const readable = new ReadableStream({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });
  const decompressedStream = readable.pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(decompressedStream).arrayBuffer();
  return new Uint8Array(buffer);
}

/**
 * Encode tournament state into a compact URL-safe snapshot payload (`z.<b64url>` or `r.<b64url>`).
 */
export async function encodeSnapshotToHashData(state, timestamp = Date.now()) {
  const payload = {
    v: PROTOCOL_VERSION,
    ts: timestamp,
    state: extractSyncState(state),
  };
  const json = JSON.stringify(payload);
  const rawBytes = new TextEncoder().encode(json);
  const { compressed, data } = await compressBytes(rawBytes);
  const prefix = compressed ? 'z.' : 'r.';
  return `${prefix}${bytesToBase64Url(data)}`;
}

/**
 * Decode and validate a snapshot URL hash payload.
 * @returns {Promise<{ valid: boolean, state?: object, timestamp?: number, error?: string }>}
 */
export async function decodeSnapshotFromHashData(encoded) {
  try {
    if (typeof encoded !== 'string' || encoded.length < 4) {
      return { valid: false, error: 'Snapshot payload is too short' };
    }
    const prefix = encoded.slice(0, 2);
    const body = encoded.slice(2);
    if (prefix !== 'z.' && prefix !== 'r.') {
      return { valid: false, error: 'Unknown snapshot encoding prefix' };
    }

    const bytes = base64UrlToBytes(body);
    const jsonBytes = prefix === 'z.' ? await decompressBytes(bytes) : bytes;
    const jsonStr = new TextDecoder().decode(jsonBytes);
    const parsed = JSON.parse(jsonStr);

    if (!parsed || typeof parsed !== 'object' || parsed.v !== PROTOCOL_VERSION) {
      return { valid: false, error: 'Unsupported snapshot version' };
    }

    const validated = validateSyncState(parsed.state);
    if (!validated.valid) {
      return validated;
    }

    return {
      valid: true,
      state: validated.state,
      timestamp: Number.isFinite(Number(parsed.ts)) ? Number(parsed.ts) : Date.now(),
    };
  } catch (err) {
    return { valid: false, error: err instanceof Error ? err.message : 'Failed to decode snapshot' };
  }
}

/**
 * Parse the app's hash URL into a mode.
 * Supports:
 *   #/watch/<CODE>
 *   #/snapshot/<DATA>
 *   anything else -> host mode
 */
/**
 * Parse a route path (from either pathname or hash) into an app mode.
 * Supports:
 *   /watch/<CODE>
 *   /snapshot/<DATA>
 *   /prijava/<EVENT_ID> (or /register/<EVENT_ID>)
 *   anything else -> host mode
 */
export function parseRouteFromHash(hashOrPath) {
  const clean = String(hashOrPath ?? '').replace(/^#/, '');
  const watchMatch = clean.match(/^\/watch\/([^/?#]+)/i);
  if (watchMatch) {
    return { mode: 'watch', code: normalizeRoomCode(decodeURIComponent(watchMatch[1])) };
  }
  const snapMatch = clean.match(/^\/snapshot\/(.+)$/i);
  if (snapMatch) {
    return { mode: 'snapshot', data: snapMatch[1] };
  }
  const registerMatch = clean.match(/^\/(?:prijava|register)\/([^/?#]+)/i);
  if (registerMatch) {
    return { mode: 'register', eventId: decodeURIComponent(registerMatch[1]).trim() };
  }
  return { mode: 'host' };
}

/**
 * Parse the current browser location supporting clean SPA paths (e.g. /prijava/2026, /watch/ABC123)
 * as well as legacy hash URLs (#/prijava/..., #/watch/..., #/snapshot/...).
 */
export function parseRouteFromLocation(locationLike, basePath = '/') {
  const rawPathname = String(locationLike?.pathname ?? '/');
  const normBase = String(basePath || '/').replace(/\/+$/, '');
  const strippedPath =
    normBase && rawPathname.startsWith(`${normBase}/`)
      ? rawPathname.slice(normBase.length)
      : rawPathname === normBase
        ? '/'
        : rawPathname;

  const fromPath = parseRouteFromHash(strippedPath);
  if (fromPath.mode !== 'host') {
    return fromPath;
  }

  return parseRouteFromHash(locationLike?.hash ?? '');
}

/**
 * Build a clean absolute URL (without #) for an app path like `/prijava/2026` or `/watch/ABC123`.
 */
export function buildAppUrl(routePath) {
  const basePath = (import.meta?.env?.BASE_URL || '/').replace(/\/+$/, '');
  const clean = String(routePath || '/').replace(/^#/, '');
  const normalized = clean.startsWith('/') ? clean : `/${clean}`;
  return `${window.location.origin}${basePath}${normalized}`;
}

/**
 * Build an absolute URL pointing to a hash route on the current origin + base path
 * (used for long compressed snapshot payloads so they never hit HTTP URL path length limits).
 */
export function buildAppHashUrl(hashPath) {
  const basePath = (import.meta?.env?.BASE_URL || '/').replace(/\/+$/, '') || '';
  const clean = hashPath.startsWith('#') ? hashPath : `#${hashPath}`;
  return `${window.location.origin}${basePath}/${clean}`;
}
