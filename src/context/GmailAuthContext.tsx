import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  createGoogleProvider,
  DRAFT_GMAIL_ACCOUNT,
  isDraftGmailAccount,
} from '../lib/firebase';

interface GmailAuthContextValue {
  user: User | null;
  connectedEmail: string | null;
  accessToken: string | null;
  isConnected: boolean;
  connecting: boolean;
  sessionExpired: boolean;
  authError: string | null;
  connectGmail: (forceConsent?: boolean) => Promise<string | null>;
  disconnectGmail: () => Promise<void>;
  markSessionExpired: () => void;
  clearAuthError: () => void;
}

const GmailAuthContext = createContext<GmailAuthContextValue | null>(null);

export function GmailAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const isSigningInRef = useRef(false);
  const cachedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        if (!isDraftGmailAccount(firebaseUser.email)) {
          cachedTokenRef.current = null;
          setUser(null);
          setAccessToken(null);
          setAuthError(`Please sign in with ${DRAFT_GMAIL_ACCOUNT} to create email drafts.`);
          try {
            await signOut(auth);
          } catch {
            // Ignore secondary sign-out errors
          }
          return;
        }
        setUser(firebaseUser);
        if (!cachedTokenRef.current && !isSigningInRef.current) {
          setAccessToken(null);
        }
      } else {
        cachedTokenRef.current = null;
        setUser(null);
        setAccessToken(null);
      }
    });

    return unsubscribe;
  }, []);

  const connectGmail = useCallback(async (forceConsent = false): Promise<string | null> => {
    setConnecting(true);
    setAuthError(null);
    isSigningInRef.current = true;
    try {
      const provider = createGoogleProvider(forceConsent);
      const result = await signInWithPopup(auth, provider);

      if (!isDraftGmailAccount(result.user.email)) {
        cachedTokenRef.current = null;
        setUser(null);
        setAccessToken(null);
        await signOut(auth);
        setAuthError(`Please sign in with ${DRAFT_GMAIL_ACCOUNT} to create email drafts.`);
        return null;
      }

      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken ?? null;

      if (!token) {
        throw new Error('Could not obtain a Gmail access token. Please try again and grant draft permission.');
      }

      cachedTokenRef.current = token;
      setUser(result.user);
      setAccessToken(token);
      setSessionExpired(false);
      return token;
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Google sign-in popup was closed before completing.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup was blocked by your browser. Please allow popups and try again.');
      } else {
        setAuthError(error instanceof Error ? error.message : 'Unable to connect Gmail.');
      }
      return null;
    } finally {
      isSigningInRef.current = false;
      setConnecting(false);
    }
  }, []);

  const disconnectGmail = useCallback(async () => {
    cachedTokenRef.current = null;
    setAccessToken(null);
    setSessionExpired(false);
    setAuthError(null);
    try {
      await signOut(auth);
    } catch {
      // Ignore sign-out errors
    }
  }, []);

  const markSessionExpired = useCallback(() => {
    cachedTokenRef.current = null;
    setAccessToken(null);
    setSessionExpired(true);
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
  }, []);

  const isConnected = Boolean(accessToken);
  const connectedEmail = isConnected ? user?.email ?? null : null;

  return (
    <GmailAuthContext.Provider
      value={{
        user,
        connectedEmail,
        accessToken,
        isConnected,
        connecting,
        sessionExpired,
        authError,
        connectGmail,
        disconnectGmail,
        markSessionExpired,
        clearAuthError,
      }}
    >
      {children}
    </GmailAuthContext.Provider>
  );
}

export function useGmailAuth(): GmailAuthContextValue {
  const ctx = useContext(GmailAuthContext);
  if (!ctx) {
    throw new Error('useGmailAuth must be used inside GmailAuthProvider');
  }
  return ctx;
}
