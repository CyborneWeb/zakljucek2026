import { useCallback, useEffect, useState } from 'react';
import {
  isFirebaseConfigured,
  signInWithEmail,
  signInWithGoogle,
  signOutOrganizer,
  subscribeAuth,
} from '../logic/firebase.js';

/**
 * React hook managing optional Firebase organizer authentication (Google + Email/Password).
 * Does nothing when Firebase env vars are not configured.
 */
export function useCloudAuth() {
  const configured = isFirebaseConfigured();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(configured);
  const [authBusy, setAuthBusy] = useState(false);
  const [errorCode, setErrorCode] = useState(null);

  useEffect(() => {
    if (!configured) {
      setLoading(false);
      return undefined;
    }
    const unsub = subscribeAuth((nextUser) => {
      setUser(nextUser || null);
      setLoading(false);
    });
    return () => unsub();
  }, [configured]);

  const signInGoogle = useCallback(async () => {
    setErrorCode(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
      return { ok: true };
    } catch (err) {
      const code = err?.code || err?.message || 'auth_failed';
      setErrorCode(code);
      return { ok: false, code };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signInEmail = useCallback(async (email, password) => {
    setErrorCode(null);
    setAuthBusy(true);
    try {
      await signInWithEmail(email, password);
      return { ok: true };
    } catch (err) {
      const code = err?.code || err?.message || 'auth_failed';
      setErrorCode(code);
      return { ok: false, code };
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOut = useCallback(async () => {
    setErrorCode(null);
    setAuthBusy(true);
    try {
      await signOutOrganizer();
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const clearError = useCallback(() => setErrorCode(null), []);

  return {
    configured,
    user,
    loading,
    authBusy,
    errorCode,
    signInGoogle,
    signInEmail,
    signOut,
    clearError,
  };
}
