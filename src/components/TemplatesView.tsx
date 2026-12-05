import React, { useEffect, useMemo, useState } from 'react';
import { Loader2, RotateCcw, Save } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { useToast } from '../context/ToastContext';
import { DEFAULT_TEMPLATES } from '../defaultTemplates';
import { applyTemplateVariables } from '../lib/gmail';
import { FIELD_LIMITS, formatDateTime, formatNicheLabel } from '../lib/validation';
import type { EmailTemplate, TemplateId } from '../types';

interface TemplatesViewProps {
  templates: EmailTemplate[];
  loading: boolean;
  onSaveTemplate: (templateId: TemplateId, subject: string, body: string) => Promise<void>;
  onResetTemplate: (templateId: TemplateId) => Promise<void>;
}

export function TemplatesView({
  templates,
  loading,
  onSaveTemplate,
  onResetTemplate,
}: TemplatesViewProps) {
  const { pushToast } = useToast();

  const [selectedId, setSelectedId] = useState<TemplateId>('re_main');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sampleName, setSampleName] = useState('Alex');
  const [saving, setSaving] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const activeTemplate = useMemo(
    () => templates.find((t) => t.id === selectedId) ?? templates[0] ?? null,
    [templates, selectedId],
  );

  useEffect(() => {
    if (activeTemplate) {
      setSelectedId(activeTemplate.id);
      setSubject(activeTemplate.subject);
      setBody(activeTemplate.body);
    }
  }, [activeTemplate?.id, activeTemplate?.subject, activeTemplate?.body]);

  const hasUnsavedChanges = Boolean(
    activeTemplate &&
      (subject !== activeTemplate.subject || body !== activeTemplate.body),
  );

  const matchesDefault = Boolean(
    activeTemplate &&
      subject === DEFAULT_TEMPLATES[activeTemplate.id].subject &&
      body === DEFAULT_TEMPLATES[activeTemplate.id].body,
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTemplate || saving) return;

    if (!subject.trim()) {
      pushToast({ variant: 'error', title: 'Subject is required' });
      return;
    }
    if (!body.trim()) {
      pushToast({ variant: 'error', title: 'Body is required' });
      return;
    }

    setSaving(true);
    try {
      await onSaveTemplate(activeTemplate.id, subject, body);
      pushToast({
        variant: 'success',
        title: 'Template saved',
        description: `${activeTemplate.label} has been updated.`,
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Save failed',
        description: err instanceof Error ? err.message : 'Unable to save template.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = async () => {
    if (!activeTemplate || resetting) return;
    setResetting(true);
    try {
      await onResetTemplate(activeTemplate.id);
      const def = DEFAULT_TEMPLATES[activeTemplate.id];
      setSubject(def.subject);
      setBody(def.body);
      setResetModalOpen(false);
      pushToast({
        variant: 'success',
        title: 'Template restored',
        description: `${activeTemplate.label} has been reset to its default wording.`,
      });
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Reset failed',
        description: err instanceof Error ? err.message : 'Unable to reset template.',
      });
    } finally {
      setResetting(false);
    }
  };

  const previewSubject = applyTemplateVariables(subject, sampleName || 'Alex');
  const previewBody = applyTemplateVariables(body, sampleName || 'Alex');

  if (loading && templates.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 space-y-4">
        <div className="h-6 w-52 animate-pulse rounded bg-slate-100" />
        <div className="h-64 w-full animate-pulse rounded bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* 4 Template Selector Tabs */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {templates.map((tpl) => {
          const isSelected = activeTemplate?.id === tpl.id;
          return (
            <button
              key={tpl.id}
              type="button"
              onClick={() => {
                setSelectedId(tpl.id);
                setSubject(tpl.subject);
                setBody(tpl.body);
              }}
              className={`rounded-xl border p-4 text-left transition-colors cursor-pointer ${
                isSelected
                  ? 'border-teal-600 bg-teal-50/50'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <p className="text-sm font-semibold text-slate-900">{tpl.label}</p>
              <p className="mt-1 text-xs text-slate-500">
                {formatNicheLabel(tpl.niche)} · {tpl.type === 'main' ? 'Main email' : 'Follow-up'}
              </p>
            </button>
          );
        })}
      </div>

      {/* Editor + Live Preview */}
      {activeTemplate && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <form
            onSubmit={handleSave}
            className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 space-y-5"
          >
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {activeTemplate.label}
                </h2>
                <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                  ID: {activeTemplate.id} · Updated {formatDateTime(activeTemplate.updatedAt)}
                </p>
              </div>
              <button
                type="button"
                disabled={resetting || matchesDefault}
                onClick={() => setResetModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap self-start sm:self-auto cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset to default
              </button>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
              Optional: use <code className="font-mono font-semibold text-slate-800">{'{{name}}'}</code> to insert the lead&apos;s name, e.g.{' '}
              <span className="font-mono text-slate-800">Hello {'{{name}}'},</span>
            </div>

            <div>
              <label
                htmlFor="tpl-subject"
                className="block text-xs font-semibold text-slate-700"
              >
                Subject
              </label>
              <input
                id="tpl-subject"
                type="text"
                required
                maxLength={FIELD_LIMITS.subject}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="tpl-body"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Body (plain text)
                </label>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {body.length} / {FIELD_LIMITS.body}
                </span>
              </div>
              <textarea
                id="tpl-body"
                required
                rows={15}
                maxLength={FIELD_LIMITS.body}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="mt-1.5 block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-3 text-sm leading-relaxed text-slate-900 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="flex items-center justify-between gap-4 pt-1">
              <span className="text-xs text-slate-500">
                {hasUnsavedChanges ? 'Unsaved changes' : 'All changes saved'}
              </span>
              <button
                type="submit"
                disabled={saving || !hasUnsavedChanges}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                {saving ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save template
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Live Preview */}
          <section className="rounded-xl border border-slate-200 bg-white lg:col-span-5">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Live preview</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Exact line breaks preserved in Gmail
                </p>
              </div>
              <input
                type="text"
                aria-label="Sample lead name for preview"
                value={sampleName}
                onChange={(e) => setSampleName(e.target.value)}
                placeholder="Preview name"
                className="w-28 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 focus:border-teal-600 focus:outline-none"
              />
            </div>
            <div className="divide-y divide-slate-100">
              <div className="px-5 py-3.5">
                <p className="text-xs font-medium text-slate-500">Subject</p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900 break-words">
                  {previewSubject || '—'}
                </p>
              </div>
              <div className="px-5 py-5">
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-800 break-words">
                  {previewBody || '—'}
                </pre>
              </div>
            </div>
          </section>
        </div>
      )}

      <ConfirmModal
        open={resetModalOpen}
        title="Reset template to default?"
        description={
          activeTemplate
            ? `This will overwrite "${activeTemplate.label}" with the original wording from defaultTemplates.js.`
            : ''
        }
        confirmLabel="Reset to default"
        variant="warning"
        loading={resetting}
        onConfirm={() => {
          void handleConfirmReset();
        }}
        onCancel={() => setResetModalOpen(false)}
      />
    </div>
  );
}
