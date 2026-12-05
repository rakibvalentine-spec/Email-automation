import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

export const DRAFT_GMAIL_ACCOUNT = 'abrarplus26@gmail.com';
export const AUTHORIZED_ADMIN_EMAILS = [
  'abrarplus26@gmail.com',
  'rakib.valentine@gmail.com',
] as const;

export const GMAIL_COMPOSE_SCOPE = 'https://www.googleapis.com/auth/gmail.compose';
export const SCOPES = [GMAIL_COMPOSE_SCOPE];

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

export function isDraftGmailAccount(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === DRAFT_GMAIL_ACCOUNT;
}

export function createGoogleProvider(forceConsent = false): GoogleAuthProvider {
  const provider = new GoogleAuthProvider();
  SCOPES.forEach((scope) => provider.addScope(scope));
  provider.setCustomParameters({
    prompt: forceConsent ? 'consent select_account' : 'select_account',
    login_hint: DRAFT_GMAIL_ACCOUNT,
  });
  return provider;
}
