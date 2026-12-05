import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Reply,
  Search,
  XCircle,
} from 'lucide-react';
import { useGmailAuth } from '../context/GmailAuthContext';
import { useToast } from '../context/ToastContext';
import type { DraftActionResult } from '../hooks/useAdminData';
import { applyTemplateVariables } from '../lib/gmail';
import { FIELD_LIMITS, formatNicheLabel, isValidEmail, normalizeEmail } from '../lib/validation';
import type { EmailLead, EmailTemplate, FollowupLead } from '../types';
import { GoogleSignInButton } from './GoogleSignInButton';

interface FollowupViewProps {
  templates: EmailTemplate[];
  emailLeads: EmailLead[];
  followupLeads: FollowupLead[];
  templatesLoading: boolean;
  onCreateFollowupLead: (params: {
    name: string;
    email: string;
    templateId: 're_followup' | 'fashion_followup';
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

export function FollowupView({
  templates,
  emailLeads,
  followupLeads,
  templatesLoading,
  onCreateFollowupLead,
}: FollowupViewProps) {
  const { connectGmail, connecting } = useGmailAuth();
  const { pushToast } = useToast();

  const followupTemplates = useMemo(
    () => templates.filter((t) => t.type === 'followup'),
    [templates],
  );

  const followupSet = useMemo(
    () => new Set(followupLeads.map((f) => f.id)),
    [followupLeads],
  );

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [templateId, setTemplateId] = useState<'re_followup' | 'fashion_followup'>('re_followup');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);

  const comboboxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (followupTemplates.length > 0 && !followupTemplates.some((t) => t.id === templateId)) {
      setTemplateId(followupTemplates[0].id as 're_followup' | 'fashion_followup');
    }
  }, [followupTemplates, templateId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (comboboxRef.current && !comboboxRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const normalizedEmail = normalizeEmail(email);

  const matchingSuggestions = useMemo(() => {
    const q = normalizedEmail;
    const filtered = emailLeads.filter((lead) => {
      if (!q) return true;
      return (
        lead.email.includes(q) ||
        lead.name.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q)
      );
    });
    return filtered.slice(0, 8);
  }, [emailLeads, normalizedEmail]);

  const matchedLead = useMemo(
    () => emailLeads.find((l) => l.id === normalizedEmail) ?? null,
    [emailLeads, normalizedEmail],
  );

  const handleSelectLead = (lead: EmailLead) => {
    setEmail(lead.email);
    setName(lead.name);
    setTemplateId(lead.niche === 'fashion' ? 'fashion_followup' : 're_followup');
    setDropdownOpen(false);
    setFeedback(null);
  };

  const handleEmailChange = (value: string) => {
    setEmail(value);
    setDropdownOpen(true);
    const norm = normalizeEmail(value);
    const exactMatch = emailLeads.find((l) => l.id === norm);
    if (exactMatch) {
      setName(exactMatch.name);
      setTemplateId(exactMatch.niche === 'fashion' ? 'fashion_followup' : 're_followup');
    }
  };

  const selectedTemplate = useMemo(
    () => followupTemplates.find((t) => t.id === templateId) ?? null,
    [followupTemplates, templateId],
  );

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

    if (!isValidEmail(email)) {
      setFeedback({ type: 'error', message: 'Please enter a valid email address.' });
      return;
    }

    const effectiveName = name.trim() || matchedLead?.name || '';
    if (!effectiveName) {
      setFeedback({
        type: 'error',
        message: 'Please enter a name for this lead.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const result = await onCreateFollowupLead({
        name: effectiveName,
        email,
        templateId,
      });

      if (result.status === 'no_main_email') {
        setFeedback({ type: 'error', message: result.message });
        pushToast({
          variant: 'error',
          title: result.message,
          description: normalizedEmail,
        });
      } else if (result.status === 'duplicate') {
        setFeedback({ type: 'warning', message: result.message });
        pushToast({
          variant: 'warning',
          title: result.message,
          description: normalizedEmail,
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
          description: `Follow-up Gmail draft ready for ${result.email}`,
          actionLabel: 'Open in Gmail',
          actionHref: result.composeUrl,
        });
        setEmail('');
        setName('');
      } else if (result.status === 'auth_required' || result.status === 'auth_expired') {
        setFeedback({
          type: 'auth',
          message: result.message,
          expired: result.status === 'auth_expired',
        });
        pushToast({ variant: 'warning', title: result.message });
      } else {
        setFeedback({ type: 'error', message: result.message });
        pushToast({
          variant: 'error',
          title: 'Follow-up draft failed',
          description: result.message,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected error creating follow-up.';
      setFeedback({ type: 'error', message: msg });
      pushToast({ variant: 'error', title: 'Error', description: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left: Follow-up Form */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-slate-900">Follow-up details</h2>
          <p className="mt-1 text-xs text-slate-500">
            Search an existing lead from your Email List. Follow-ups are blocked if no main email exists or if a follow-up was already created.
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
          <div ref={comboboxRef} className="relative">
            <label htmlFor="followup-email" className="block text-xs font-semibold text-slate-700">
              Lead Email <span className="text-red-500">*</span>
            </label>
            <div className="relative mt-1.5">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="followup-email"
                type="email"
                required
                autoComplete="off"
                maxLength={FIELD_LIMITS.email}
                value={email}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => handleEmailChange(e.target.value)}
                placeholder="Search email_list or enter email..."
                className="block w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3.5 py-2.5 font-mono text-sm text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            {dropdownOpen && matchingSuggestions.length > 0 && (
              <ul
                role="listbox"
                className="absolute z-20 mt-1.5 max-h-60 w-full overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
              >
                {matchingSuggestions.map((lead) => {
                  const alreadyFollowedUp = followupSet.has(lead.id);
                  return (
                    <li key={lead.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectLead(lead)}
                        className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900">{lead.name}</p>
                          <p className="truncate font-mono text-xs text-slate-500">{lead.email}</p>
                        </div>
                        <div className="shrink-0 text-right text-xs">
                          <p className="text-slate-500">{formatNicheLabel(lead.niche)}</p>
                          {alreadyFollowedUp && (
                            <p className="font-medium text-amber-700">Follow-up made</p>
                          )}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}

            {matchedLead && followupSet.has(matchedLead.id) && (
              <p className="mt-1.5 text-xs font-medium text-amber-700">
                Follow-up already made for this lead.
              </p>
            )}
          </div>

          <div>
            <label htmlFor="followup-name" className="block text-xs font-semibold text-slate-700">
              Name <span className="text-red-500">*</span>
            </label>
            <input
              id="followup-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.name}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Auto-filled from Email List (editable)"
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div>
            <label htmlFor="followup-template" className="block text-xs font-semibold text-slate-700">
              Follow-up Template <span className="text-red-500">*</span>
            </label>
            <select
              id="followup-template"
              disabled={templatesLoading || followupTemplates.length === 0}
              value={templateId}
              onChange={(e) =>
                setTemplateId(e.target.value as 're_followup' | 'fashion_followup')
              }
              className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 disabled:bg-slate-50"
            >
              {followupTemplates.map((tpl) => (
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
                  Creating follow-up draft...
                </>
              ) : (
                <>
                  <Reply className="h-4 w-4" />
                  Create Follow-up Draft
                </>
              )}
            </button>
          </div>
        </form>
      </section>

      {/* Right: Template Preview */}
      <section className="rounded-xl border border-slate-200 bg-white lg:col-span-7">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Follow-up preview</h2>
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
                  {normalizedEmail || 'recipient@example.com'}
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
