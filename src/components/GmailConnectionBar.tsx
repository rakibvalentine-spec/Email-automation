import React from 'react';
import { AlertTriangle, Mail } from 'lucide-react';
import { useGmailAuth } from '../context/GmailAuthContext';
import { DRAFT_GMAIL_ACCOUNT } from '../lib/firebase';
import { GoogleSignInButton } from './GoogleSignInButton';

export function GmailConnectionBar() {
  const { isConnected, sessionExpired, connecting, authError, connectGmail } = useGmailAuth();

  if (isConnected) {
    return null;
  }

  return (
    <div
      role="status"
      className={`mb-6 flex flex-col gap-3 rounded-xl border px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between ${
        sessionExpired
          ? 'border-amber-200 bg-amber-50/90'
          : 'border-slate-200 bg-white'
      }`}
    >
      <div className="flex items-start gap-3">
        {sessionExpired ? (
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        ) : (
          <Mail className="h-5 w-5 text-teal-600 shrink-0 mt-0.5" />
        )}
        <div>
          <p
            className={`text-sm font-semibold ${
              sessionExpired ? 'text-amber-950' : 'text-slate-900'
            }`}
          >
            {sessionExpired
              ? 'Session expired, please sign in again'
              : `Connect ${DRAFT_GMAIL_ACCOUNT} to create drafts directly`}
          </p>
          <p
            className={`mt-0.5 text-xs ${
              sessionExpired ? 'text-amber-800' : 'text-slate-600'
            }`}
          >
            {authError
              ? authError
              : 'Authorizes Gmail draft creation only (emails are never sent automatically). Tokens stay in memory only.'}
          </p>
        </div>
      </div>

      <GoogleSignInButton
        compact
        loading={connecting}
        label={sessionExpired ? 'Re-authenticate with Google' : 'Sign in with Google'}
        onClick={() => {
          void connectGmail(sessionExpired);
        }}
      />
    </div>
  );
}
