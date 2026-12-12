/**
 * Modular Firebase (Auth + Firestore) client for PGD Trebija organizator.
 * - Zero network activity unless Firebase env vars are configured AND a cloud action is used.
 * - Live tournament execution still lives in localStorage for instant offline-capable speed.
 * - Firestore handles:
 *   1. Public team registrations (#/prijava/<eventId>) with split public/private collections.
 *   2. Organizer cloud backup & cross-computer tournament transfer.
 */

import { initializeApp, getApps } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { validateTeamRegistration } from './registrations.js';
import { extractSyncState } from './sharing.js';

const FIREBASE_CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
};

/**
 * Check whether the minimum Firebase Web App configuration has been provided via Vite env vars.
 */
export function isFirebaseConfigured() {
  return Boolean(
    FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.authDomain && FIREBASE_CONFIG.projectId
  );
}

let cachedServices = null;

/**
 * Lazily initialize Firebase App, Auth, and Firestore only when configured and requested.
 */
export function getFirebaseServices() {
  if (!isFirebaseConfigured()) return null;
  if (cachedServices) return cachedServices;

  const app = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
  const auth = getAuth(app);
  const db = getFirestore(app);
  cachedServices = { app, auth, db };
  return cachedServices;
}

/**
 * Subscribe to Firebase Auth state changes. Returns an unsubscribe function.
 */
export function subscribeAuth(callback) {
  const services = getFirebaseServices();
  if (!services) {
    callback(null);
    return () => {};
  }
  return onAuthStateChanged(services.auth, callback);
}

/**
 * Sign in as organizer using Google Sign-In popup.
 */
export async function signInWithGoogle() {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const cred = await signInWithPopup(services.auth, provider);
  return cred.user;
}

/**
 * Sign in as organizer using Email + Password (accounts managed in Firebase Console).
 */
export async function signInWithEmail(email, password) {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');
  const cred = await signInWithEmailAndPassword(services.auth, email.trim(), password);
  return cred.user;
}

/**
 * Sign out the current organizer.
 */
export async function signOutOrganizer() {
  const services = getFirebaseServices();
  if (!services) return;
  await signOut(services.auth);
}

/* ==========================================================================
   Public Team Registrations (#/prijava/<eventId>)
   ========================================================================== */

/**
 * Fetch public metadata + already-registered public team list for a registration event.
 * Never touches the private `registrations` subcollection.
 */
export async function fetchPublicRegistrationEvent(eventId) {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');

  const eventRef = doc(services.db, 'registrationEvents', eventId);
  const eventSnap = await getDoc(eventRef);
  if (!eventSnap.exists()) {
    return null;
  }

  const publicTeamsRef = collection(services.db, 'registrationEvents', eventId, 'publicTeams');
  const teamsSnap = await getDocs(query(publicTeamsRef, orderBy('createdAt', 'asc')));
  const publicTeams = teamsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

  return {
    id: eventSnap.id,
    ...eventSnap.data(),
    publicTeams,
  };
}

/**
 * Submit a new public team registration atomically into both:
 *  - registrationEvents/{eventId}/publicTeams/{regId}   (publicly readable, no contact info)
 *  - registrationEvents/{eventId}/registrations/{regId} (organizer-only readable)
 */
export async function submitTeamRegistration(eventId, formInput) {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');

  // Re-fetch latest public team names right before writing so auto-numbering stays conflict-free
  const eventData = await fetchPublicRegistrationEvent(eventId);
  if (!eventData) {
    return { ok: false, error: 'event_not_found' };
  }
  if (!eventData.open) {
    return { ok: false, error: 'event_closed' };
  }

  const existingNames = (eventData.publicTeams || []).map((t) => t.teamName);
  const validated = validateTeamRegistration(formInput, existingNames);
  if (!validated.ok) {
    return validated;
  }

  const regRef = doc(collection(services.db, 'registrationEvents', eventId, 'registrations'));
  const pubRef = doc(services.db, 'registrationEvents', eventId, 'publicTeams', regRef.id);
  const now = Date.now();

  const batch = writeBatch(services.db);
  batch.set(pubRef, {
    ...validated.publicTeam,
    createdAt: now,
  });
  batch.set(regRef, {
    ...validated.registration,
    createdAt: now,
  });
  await batch.commit();

  return {
    ok: true,
    id: regRef.id,
    teamName: validated.registration.teamName,
    publicTeam: { id: regRef.id, ...validated.publicTeam, createdAt: now },
    registration: { id: regRef.id, ...validated.registration, createdAt: now },
  };
}

/* ==========================================================================
   Organizer: Manage Registration Events & Private Submissions
   ========================================================================== */

/**
 * Create or update a registration event metadata document.
 */
export async function saveRegistrationEvent(eventId, payload, userEmail = '') {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');

  const now = Date.now();
  const ref = doc(services.db, 'registrationEvents', eventId);
  const existing = await getDoc(ref);
  const prev = existing.exists() ? existing.data() : {};

  const nextDoc = {
    title: String(payload.title || prev.title || 'Turnir').trim(),
    description: String(payload.description ?? prev.description ?? '').trim(),
    eventDate: String(payload.eventDate ?? prev.eventDate ?? '').trim(),
    location: String(payload.location ?? prev.location ?? 'PGD Trebija').trim(),
    open: typeof payload.open === 'boolean' ? payload.open : Boolean(prev.open ?? true),
    tournamentId: payload.tournamentId ?? prev.tournamentId ?? null,
    tournamentTypeId: payload.tournamentTypeId ?? prev.tournamentTypeId ?? 'cornhole-tournament',
    createdAt: prev.createdAt || now,
    updatedAt: now,
    updatedBy: userEmail || prev.updatedBy || '',
  };

  await setDoc(ref, nextDoc, { merge: true });
  return { id: eventId, ...nextDoc };
}

/**
 * Fetch all registration events created by organizers.
 */
export async function listRegistrationEvents() {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');

  const snap = await getDocs(
    query(collection(services.db, 'registrationEvents'), orderBy('updatedAt', 'desc'))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Fetch full private registrations (including leader contact info, members, reserves, notes)
 * for a given registration event. Requires organizer authentication.
 */
export async function fetchOrganizerRegistrations(eventId) {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');

  const regCol = collection(services.db, 'registrationEvents', eventId, 'registrations');
  const snap = await getDocs(query(regCol, orderBy('createdAt', 'asc')));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Delete a team registration from both private and public subcollections.
 */
export async function deleteTeamRegistration(eventId, regId) {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');

  const batch = writeBatch(services.db);
  batch.delete(doc(services.db, 'registrationEvents', eventId, 'registrations', regId));
  batch.delete(doc(services.db, 'registrationEvents', eventId, 'publicTeams', regId));
  await batch.commit();
}

/* ==========================================================================
   Organizer: Cloud Backup & Cross-Computer Tournament Transfer
   ========================================================================== */

/**
 * Save a tournament record (with its full sanitized state) to Firestore so it can be
 * loaded on another computer.
 */
export async function saveTournamentToCloud(tournamentRecord, userEmail = '') {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');
  if (!tournamentRecord || !tournamentRecord.id) {
    throw new Error('invalid_tournament');
  }

  const now = Date.now();
  const cleanState = extractSyncState({
    ...tournamentRecord.state,
    tournamentName: tournamentRecord.name,
    tournamentTypeId: tournamentRecord.typeId,
  });

  const payload = {
    id: tournamentRecord.id,
    name: tournamentRecord.name,
    typeId: tournamentRecord.typeId,
    archived: Boolean(tournamentRecord.archived),
    createdAt: tournamentRecord.createdAt || now,
    updatedAt: now,
    updatedBy: userEmail || '',
    // Store serialized JSON string to avoid Firestore nested map / undefined edge cases
    stateJson: JSON.stringify(cleanState),
    summaryMeta: {
      teamCount:
        tournamentRecord.typeId === 'cornhole-tournament'
          ? (tournamentRecord.state?.teams || []).length
          : (tournamentRecord.state?.groups || []).length,
      memberCount: (tournamentRecord.state?.members || []).length,
      started: Boolean(tournamentRecord.state?.started || tournamentRecord.state?.locked),
    },
  };

  await setDoc(doc(services.db, 'cloudTournaments', tournamentRecord.id), payload);
  return payload;
}

/**
 * List all cloud-saved tournaments available to the organizer.
 */
export async function listCloudTournaments() {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');

  const snap = await getDocs(
    query(collection(services.db, 'cloudTournaments'), orderBy('updatedAt', 'desc'))
  );
  return snap.docs.map((d) => {
    const data = d.data();
    return {
      id: d.id,
      name: data.name || 'Turnir',
      typeId: data.typeId || 'game-night',
      archived: Boolean(data.archived),
      createdAt: data.createdAt || 0,
      updatedAt: data.updatedAt || 0,
      updatedBy: data.updatedBy || '',
      summaryMeta: data.summaryMeta || {},
      stateJson: data.stateJson || null,
    };
  });
}

/**
 * Delete a cloud-saved tournament document.
 */
export async function deleteCloudTournament(docId) {
  const services = getFirebaseServices();
  if (!services) throw new Error('firebase_not_configured');
  await deleteDoc(doc(services.db, 'cloudTournaments', docId));
}
