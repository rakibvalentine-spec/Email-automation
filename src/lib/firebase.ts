import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const AUTHORIZED_ADMIN_EMAILS = [
  'rakib.valentine@gmail.com',
  'abrarplus26@gmail.com',
] as const;

export const GMAIL_COMPOSE_SCOPE = 'https://www.googleapis.com/auth/gmail.compose';
export const SCOPES = [GMAIL_COMPOSE_SCOPE];

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export function isAuthorizedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return (AUTHORIZED_ADMIN_EMAILS as readonly string[]).includes(email.trim().toLowerCase());
}

export function createGoogleProvider(forceConsent = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    prompt: forceConsent ? 'consent select_account' : 'select_account',
  });
  return provider;
}
