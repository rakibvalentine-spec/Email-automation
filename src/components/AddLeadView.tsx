import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  SendHorizontal,
  XCircle,
} from 'lucide-react';
import { useGmailAuth } from '../context/GmailAuthContext';
import { useToast } from '../context/ToastContext';
import type { DraftActionResult } from '../hooks/useAdminData';
import { applyTemplateVariables } from '../lib/gmail';
import { FIELD_LIMITS, isValidEmail, normalizeEmail } from '../lib/validation';
import type { EmailLead, EmailTemplate } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface AddLeadViewProps {
  templates: EmailTemplate[];
  emailLeads: EmailLead[];
  templatesLoading: boolean;
  onCreateMainLead: (params: {
    name: string;
    phone: string;
    email: string;
    templateId: 're_main' | 'fashion_main';
  }) => Promise<DraftActionResult>;
}

type FeedbackState =
  | {
      type: 'success';
      message: string;
      email: string;
      composeUrl: string;
      resolvedSubject: string;
      resolvedBody: string;
    }
  | { type: 'warning'; message: string }
  | { type: 'auth'; message: string; expired: boolean }
  | { type: 'error'; message: string }
  | null;

export function AddLeadView({
  templates,
  emailLeads,
  templatesLoading,
  onCreateMainLead,
}: AddLeadViewProps) {
  const { connectGmail, connecting } = useGmailAuth();
  const { pushToast } = useToast();

  const mainTemplates = useMemo(
    () => templates.filter((t) => t.type === 'main'),
    [templates],
  );

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [templateId, setTemplateId] = useState<'re_main' | 'fashion_main'>('re_main');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  useEffect(() => {
    if (mainTemplates.length > 0 && !mainTemplates.some((t) => t.id === templateId)) {
      setTemplateId(mainTemplates[0].id as 're_main' | 'fashion_main');
    }
  }, [mainTemplates, templateId]);

  const selectedTemplate = useMemo(
    () => mainTemplates.find((t) => t.id === templateId) ?? null,
    [mainTemplates, templateId],
  );

  const normalizedInputEmail = normalizeEmail(email);
  const isKnownDuplicate = useMemo(() => {
    if (!normalizedInputEmail) return false;
    return emailLeads.some((l) => l.id === normalizedInputEmail);
  }, [emailLeads, normalizedInputEmail]);

  const previewSubject = selectedTemplate
    ? applyTemplateVariables(selectedTemplate.subject, name || '{{name}}')
    : '';
  const previewBody = selectedTemplate
    ? applyTemplateVariables(selectedTemplate.body, name || '{{name}}')
    : '';

  const handleCopyDraft = async (subjectText: string, bodyText: string) => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subjectText}\n\n${bodyText}`);
      pushToast({ variant: 'info', title: 'Copied to clipboard' });
    } catch {
      pushToast({ variant: 'error', title: 'Unable to copy to clipboard' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedback(null);

    if (!name.trim()) {
      setFeedback({ type: 'error', message: 'Please enter the lead name.' });
      return;
    }
    if (!phone.trim()) {
      setFeedback({ type: 'error', message: 'Please enter the phone number.' });
      return;
    }
    if (!isValidEmail(email)) {
      setFeedback({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }

    setSubmitting(true);
    try {
      const result = await onCreateMainLead({
        name,
        phone,
        email,
        templateId,
      });

      if (result.status === 'duplicate') {
        setFeedback({ type: 'warning', message: result.message });
        pushToast({
          variant: 'warning',
          title: result.message,
          description: normalizedInputEmail,
        });
      } else if (result.status === 'created') {
        setFeedback({
          type: 'success',
          message: 'Draft created',
          email: result.email,
          composeUrl: result.composeUrl,
          resolvedSubject: result.resolvedSubject,
          resolvedBody: result.resolvedBody,
        });
        pushToast({
          variant: 'success',
          title: 'Draft created',
          description: `Gmail draft ready for ${result.email}`,
          actionLabel: 'Open in Gmail',
          actionHref: result.composeUrl,
        });
        setName('');
        setPhone('');
        setEmail('');
      } else if (result.status === 'auth_required' || result.status === 'auth_expired') {
        setFeedback({
          type: 'auth',
          message: result.message,
          expired: result.status === 'auth_expired',
        });
        pushToast({
          variant: 'warning',
          title: result.message,
        });
      } else {
        setFeedback({ type: 'error', message: result.message });
        pushToast({
          variant: 'error',
          title: 'Draft creation failed',
          description: result.message,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error creating draft.';
      setFeedback({ type: 'error', message: msg });
      pushToast({ variant: 'error', title: 'Error', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left: Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-slate-900">Lead details</h2>
          <p className="mt-1 text-xs text-slate-500">
            Creates a Gmail draft via the Gmail API only after verifying the email is not already in your Email List.
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className={`mb-5 rounded-lg border p-3.5 text-sm ${
              feedback.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : feedback.type === 'warning' || feedback.type === 'auth'
                  ? 'border-amber-200 bg-amber-50 text-amber-900'
                  : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {feedback.type === 'success' && (
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
              )}
              {(feedback.type === 'warning' || feedback.type === 'auth') && (
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              )}
              {feedback.type === 'error' && (
                <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{feedback.message}</p>
                {feedback.type === 'success' && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                    <a
                      href={feedback.composeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors"
                    >
                      Open in Gmail
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyDraft(feedback.resolvedSubject, feedback.resolvedBody);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors cursor-pointer"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Copy
                    </button>
                    <span className="font-mono text-xs text-emerald-800">{feedback.email}</span>
                  </div>
                )}
                {feedback.type === 'auth' && (
                  <div className="mt-2.5">
                    <GoogleSignInButton
                      compact
                      loading={connecting}
                      label={feedback.expired ? 'Re-authenticate' : 'Sign in with Google'}
                      onClick={() => {
                        void connectGmail(feedback.expired).then((token) => {
                          if (token) setFeedback(null);
                        });
                      }}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="lead-name" className="block text-xs font-semibold text-slate-700">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id="lead-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sarah Jenkins / Apex Realty"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label htmlFor="lead-phone" className="block text-xs font-semibold text-slate-700">
              Phone <span className="text-red-500">*</span>
            </label>
            <input
              id="lead-phone"
              type="tel"
              required
              maxLength={FIELD_LIMITS.phone}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. +44 7700 900123"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label htmlFor="lead-email" className="block text-xs font-semibold text-slate-700">
              Email <span className="text-red-500">*</span>
            </label>
            <input
              id="lead-email"
              type="email"
              required
              maxLength={FIELD_LIMITS.email}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="contact@agency.com"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
            {isKnownDuplicate && (
              <p className="mt-1.5 text-xs font-medium text-amber-700">
                This email is already in your Email List — submitting will not create a duplicate draft.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="lead-template" className="block text-xs font-semibold text-slate-700">
              Template <span className="text-red-500">*</span>
            </label>
            <select
              id="lead-template"
              disabled={templatesLoading || mainTemplates.length === 0}
              value={templateId}
              onChange={(e) => setTemplateId(e.target.value as 're_main' | 'fashion_main')}
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-50"
            >
              {mainTemplates.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>
                  {tpl.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting || templatesLoading || !selectedTemplate}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creating draft...
                </>
              ) : (
                <>
                  <SendHorizontal className="h-4 w-4" />
                  Create Draft
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Right: Read-only Template Preview */}
      <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Template preview</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Read-only plain-text email that will be saved to your Gmail Drafts
          </p>
        </div>

        {templatesLoading || !selectedTemplate ? (
          <div className="p-6 space-y-3">
            <div className="h-5 w-1/2 animate-pulse rounded bg-slate-100" />
            <div className="h-40 w-full animate-pulse rounded bg-slate-100" />
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            <div className="px-6 py-3.5 text-sm space-y-1.5">
              <div className="flex items-baseline gap-3">
                <span className="w-16 shrink-0 text-xs font-medium text-slate-500">To</span>
                <span className="font-mono text-xs text-slate-800 truncate">
                  {normalizedInputEmail || 'recipient@example.com'}
                </span>
              </div>
              <div className="flex items-baseline gap-3">
                <span className="w-16 shrink-0 text-xs font-medium text-slate-500">Subject</span>
                <span className="font-semibold text-slate-900">{previewSubject}</span>
              </div>
            </div>
            <div className="px-6 py-5">
              <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 break-words">
                {previewBody}
              </pre>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
