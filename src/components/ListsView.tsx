import React, { useMemo, useState } from 'react';
import { Download, ExternalLink, Search, Trash2 } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { useToast } from '../context/ToastContext';
import { GMAIL_DRAFTS_URL } from '../lib/gmail';
import { downloadCsv, formatDateShort, formatNicheLabel } from '../lib/validation';
import type { EmailLead, EmailTemplate, FollowupLead, Niche } from '../types';

interface ListsViewProps {
  emailLeads: EmailLead[];
  followupLeads: FollowupLead[];
  templates: EmailTemplate[];
  loading: boolean;
  onDeleteMainLead: (emailId: string) => Promise<void>;
  onDeleteFollowupLead: (emailId: string) => Promise<void>;
}

type ListTab = 'email' | 'followup';
type NicheFilter = 'all' | Niche;

export function ListsView({
  emailLeads,
  followupLeads,
  templates,
  loading,
  onDeleteMainLead,
  onDeleteFollowupLead,
}: ListsViewProps) {
  const { pushToast } = useToast();

  const [activeTab, setActiveTab] = useState<ListTab>('email');
  const [searchQuery, setSearchQuery] = useState('');
  const [nicheFilter, setNicheFilter] = useState<NicheFilter>('all');

  const [pendingDelete, setPendingDelete] = useState<{
    tab: ListTab;
    email: string;
    name: string;
  } | null>(null);
  const [deleting, setDeleting] = useState(false);

  const templateMap = useMemo(() => {
    const map = new Map<string, string>();
    templates.forEach((t) => map.set(t.id, t.label));
    return map;
  }, [templates]);

  const followupSet = useMemo(
    () => new Set(followupLeads.map((f) => f.id)),
    [followupLeads],
  );

  const phoneByEmail = useMemo(() => {
    const map = new Map<string, string>();
    emailLeads.forEach((l) => map.set(l.id, l.phone));
    return map;
  }, [emailLeads]);

  const filteredEmailLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return emailLeads.filter((lead) => {
      if (nicheFilter !== 'all' && lead.niche !== nicheFilter) return false;
      if (!q) return true;
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        lead.phone.toLowerCase().includes(q) ||
        lead.subject.toLowerCase().includes(q)
      );
    });
  }, [emailLeads, searchQuery, nicheFilter]);

  const filteredFollowupLeads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return followupLeads.filter((lead) => {
      if (nicheFilter !== 'all' && lead.niche !== nicheFilter) return false;
      if (!q) return true;
      const phone = phoneByEmail.get(lead.id) ?? '';
      return (
        lead.name.toLowerCase().includes(q) ||
        lead.email.toLowerCase().includes(q) ||
        phone.toLowerCase().includes(q) ||
        lead.subject.toLowerCase().includes(q)
      );
    });
  }, [followupLeads, searchQuery, nicheFilter, phoneByEmail]);

  const handleExportCsv = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (activeTab === 'email') {
      const headers = [
        'Name',
        'Phone',
        'Email',
        'Niche',
        'Template',
        'Subject',
        'Follow-up Made',
        'Date',
        'Draft ID',
      ];
      const rows = filteredEmailLeads.map((lead) => [
        lead.name,
        lead.phone,
        lead.email,
        formatNicheLabel(lead.niche),
        templateMap.get(lead.templateId) ?? lead.templateId,
        lead.subject,
        followupSet.has(lead.id) ? 'Yes' : 'No',
        lead.createdAt ?? '',
        lead.draftId,
      ]);
      downloadCsv(`email-list-${dateStamp}.csv`, headers, rows);
      pushToast({
        variant: 'info',
        title: 'CSV exported',
        description: `Exported ${rows.length} row${rows.length === 1 ? '' : 's'} from Email List.`,
      });
    } else {
      const headers = [
        'Name',
        'Phone',
        'Email',
        'Niche',
        'Template',
        'Subject',
        'Date',
        'Draft ID',
      ];
      const rows = filteredFollowupLeads.map((lead) => [
        lead.name,
        phoneByEmail.get(lead.id) ?? '',
        lead.email,
        formatNicheLabel(lead.niche),
        templateMap.get(lead.templateId) ?? lead.templateId,
        lead.subject,
        lead.createdAt ?? '',
        lead.draftId,
      ]);
      downloadCsv(`followup-list-${dateStamp}.csv`, headers, rows);
      pushToast({
        variant: 'info',
        title: 'CSV exported',
        description: `Exported ${rows.length} row${rows.length === 1 ? '' : 's'} from Follow-up List.`,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      if (pendingDelete.tab === 'email') {
        await onDeleteMainLead(pendingDelete.email);
      } else {
        await onDeleteFollowupLead(pendingDelete.email);
      }
      pushToast({
        variant: 'success',
        title: 'Record deleted',
        description: `Removed ${pendingDelete.email} from your list (Gmail draft untouched).`,
      });
      setPendingDelete(null);
    } catch (err) {
      pushToast({
        variant: 'error',
        title: 'Delete failed',
        description: err instanceof Error ? err.message : 'Unable to delete record.',
      });
    } finally {
      setDeleting(false);
    }
  };

  const activeRowsCount =
    activeTab === 'email' ? filteredEmailLeads.length : filteredFollowupLeads.length;

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-white">
        {/* Tabs + Toolbar */}
        <div className="border-b border-slate-200 px-5 pt-4">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-6" role="tablist" aria-label="Lead lists">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'email'}
                onClick={() => setActiveTab('email')}
                className={`border-b-2 pb-3.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'email'
                    ? 'border-teal-600 text-teal-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Email List{' '}
                <span className="ml-1 font-mono text-xs font-medium text-slate-400 tabular-nums">
                  ({emailLeads.length})
                </span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'followup'}
                onClick={() => setActiveTab('followup')}
                className={`border-b-2 pb-3.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  activeTab === 'followup'
                    ? 'border-teal-600 text-teal-700'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Follow-up List{' '}
                <span className="ml-1 font-mono text-xs font-medium text-slate-400 tabular-nums">
                  ({followupLeads.length})
                </span>
              </button>
            </div>

            <div className="pb-3.5">
              <button
                type="button"
                disabled={activeRowsCount === 0}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
            </div>
          </div>
        </div>

        {/* Search + Niche Filter */}
        <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/50 px-5 py-3.5 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name, email, or phone..."
              className="block w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
            />
          </div>

          <div
            className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 self-start md:self-auto"
            role="group"
            aria-label="Filter by niche"
          >
            {(
              [
                { value: 'all', label: 'All' },
                { value: 'real_estate', label: 'Real Estate' },
                { value: 'fashion', label: 'Fashion' },
              ] as const
            ).map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setNicheFilter(option.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  nicheFilter === option.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="p-6 space-y-3">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="h-10 w-full animate-pulse rounded bg-slate-100" />
            ))}
          </div>
        ) : activeTab === 'email' ? (
          filteredEmailLeads.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-semibold text-slate-900">
                {emailLeads.length === 0 ? 'Email List is empty' : 'No matching leads found'}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {emailLeads.length === 0
                  ? 'Leads will appear here after you create your first main outreach draft.'
                  : 'Try adjusting your search query or niche filter.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Phone</th>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Niche</th>
                    <th className="px-5 py-3">Template</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Follow-up made</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredEmailLeads.map((lead) => {
                    const hasFollowup = followupSet.has(lead.id);
                    return (
                      <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                          {lead.name}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                          {lead.phone}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                          {lead.email}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                          {formatNicheLabel(lead.niche)}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                          {templateMap.get(lead.templateId) ?? lead.templateId}
                        </td>
                        <td className="px-5 py-3.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                          {formatDateShort(lead.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ${
                              hasFollowup
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                                : 'bg-slate-100 text-slate-600 border border-slate-200/80'
                            }`}
                          >
                            {hasFollowup ? 'Yes' : 'No'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-3">
                            <a
                              href={lead.composeUrl || GMAIL_DRAFTS_URL}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline underline-offset-2"
                            >
                              Open draft
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDelete({
                                  tab: 'email',
                                  email: lead.id,
                                  name: lead.name,
                                })
                              }
                              aria-label={`Delete ${lead.email}`}
                              className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredFollowupLeads.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-900">
              {followupLeads.length === 0 ? 'Follow-up List is empty' : 'No matching follow-ups found'}
            </p>
            <p className="mt-1 text-sm text-slate-500">
              {followupLeads.length === 0
                ? 'Follow-up records will appear here once you create follow-up drafts.'
                : 'Try adjusting your search query or niche filter.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Phone</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Niche</th>
                  <th className="px-5 py-3">Template</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredFollowupLeads.map((lead) => (
                  <tr key={lead.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-slate-900 whitespace-nowrap">
                      {lead.name}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {phoneByEmail.get(lead.id) ?? '—'}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-700 whitespace-nowrap">
                      {lead.email}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-700 whitespace-nowrap">
                      {formatNicheLabel(lead.niche)}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                      {templateMap.get(lead.templateId) ?? lead.templateId}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {formatDateShort(lead.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-3">
                        <a
                          href={lead.composeUrl || GMAIL_DRAFTS_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline underline-offset-2"
                        >
                          Open draft
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDelete({
                              tab: 'followup',
                              email: lead.id,
                              name: lead.name,
                            })
                          }
                          aria-label={`Delete follow-up for ${lead.email}`}
                          className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmModal
        open={Boolean(pendingDelete)}
        title="Delete record?"
        description={
          pendingDelete
            ? `Remove ${pendingDelete.name} (${pendingDelete.email}) from ${
                pendingDelete.tab === 'email' ? 'Email List' : 'Follow-up List'
              }? This only removes the saved list record and does not delete any Gmail draft.`
            : ''
        }
        confirmLabel="Delete record"
        variant="danger"
        loading={deleting}
        onConfirm={() => {
          void handleConfirmDelete();
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
