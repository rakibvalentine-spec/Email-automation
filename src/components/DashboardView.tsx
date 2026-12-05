import React, { useMemo } from 'react';
import { ExternalLink, Reply, UserPlus } from 'lucide-react';
import { GMAIL_DRAFTS_URL } from '../lib/gmail';
import { formatDateTime, formatNicheLabel, isSameLocalDay, parseDateValue } from '../lib/validation';
import type { EmailLead, EmailTemplate, FollowupLead, NavSection } from '../types';

interface DashboardViewProps {
  emailLeads: EmailLead[];
  followupLeads: FollowupLead[];
  templates: EmailTemplate[];
  loading: boolean;
  onNavigate: (section: NavSection) => void;
}

interface ActivityEntry {
  key: string;
  kind: 'Main' | 'Follow-up';
  name: string;
  email: string;
  niche: string;
  templateLabel: string;
  createdAt: Date | null;
  draftId: string;
  composeUrl: string;
}

export function DashboardView({
  emailLeads,
  followupLeads,
  templates,
  loading,
  onNavigate,
}: DashboardViewProps) {
  const templateLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    templates.forEach((t) => map.set(t.id, t.label));
    return map;
  }, [templates]);

  const stats = useMemo(() => {
    const followupIds = new Set(followupLeads.map((f) => f.id));
    const pendingFollowups = emailLeads.filter((lead) => !followupIds.has(lead.id)).length;
    const today = new Date();

    const mainToday = emailLeads.filter((l) => {
      const d = parseDateValue(l.createdAt);
      return d ? isSameLocalDay(d, today) : false;
    }).length;

    const followupToday = followupLeads.filter((l) => {
      const d = parseDateValue(l.createdAt);
      return d ? isSameLocalDay(d, today) : false;
    }).length;

    return {
      totalLeads: emailLeads.length,
      totalFollowups: followupLeads.length,
      pendingFollowups,
      draftsToday: mainToday + followupToday,
    };
  }, [emailLeads, followupLeads]);

  const recentActivity = useMemo<ActivityEntry[]>(() => {
    const mainEntries: ActivityEntry[] = emailLeads.map((lead) => ({
      key: `main-${lead.id}`,
      kind: 'Main',
      name: lead.name,
      email: lead.email,
      niche: lead.niche,
      templateLabel: templateLabelMap.get(lead.templateId) ?? lead.templateId,
      createdAt: parseDateValue(lead.createdAt),
      draftId: lead.draftId,
      composeUrl: lead.composeUrl || GMAIL_DRAFTS_URL,
    }));

    const followupEntries: ActivityEntry[] = followupLeads.map((lead) => ({
      key: `followup-${lead.id}`,
      kind: 'Follow-up',
      name: lead.name,
      email: lead.email,
      niche: lead.niche,
      templateLabel: templateLabelMap.get(lead.templateId) ?? lead.templateId,
      createdAt: parseDateValue(lead.createdAt),
      draftId: lead.draftId,
      composeUrl: lead.composeUrl || GMAIL_DRAFTS_URL,
    }));

    return [...mainEntries, ...followupEntries]
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0))
      .slice(0, 10);
  }, [emailLeads, followupLeads, templateLabelMap]);

  const statItems = [
    {
      label: 'Total leads',
      value: stats.totalLeads,
      subtext: 'Main outreach drafts',
    },
    {
      label: 'Total follow-ups',
      value: stats.totalFollowups,
      subtext: 'Follow-up drafts logged',
    },
    {
      label: 'Awaiting follow-up',
      value: stats.pendingFollowups,
      subtext: 'No follow-up created yet',
    },
    {
      label: 'Drafts created today',
      value: stats.draftsToday,
      subtext: 'Main + follow-up today',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Stat cards */}
      <section aria-label="Overview metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statItems.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm font-medium text-slate-600">{item.label}</p>
            {loading ? (
              <div className="mt-3 h-9 w-20 animate-pulse rounded-md bg-slate-100" />
            ) : (
              <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {item.value}
              </p>
            )}
            <p className="mt-1.5 text-xs text-slate-500">{item.subtext}</p>
          </div>
        ))}
      </section>

      {/* Recent activity table */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Recent activity</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Latest 10 Gmail drafts recorded across main and follow-up lists
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('add-lead')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Add Lead
            </button>
            <button
              type="button"
              onClick={() => onNavigate('followup')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Reply className="h-3.5 w-3.5" />
              Follow-up
            </button>
          </div>
        </div>

        {loading ? (
          <div className="divide-y divide-slate-100 p-5 space-y-3">
            {[0, 1, 2, 3, 4].map((idx) => (
              <div key={idx} className="flex items-center justify-between gap-4 py-2">
                <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-48 animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : recentActivity.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-900">No drafts created yet</p>
            <p className="mt-1 text-sm text-slate-500">
              Add your first outreach lead to generate a Gmail draft and track follow-ups.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('add-lead')}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 transition-colors cursor-pointer"
            >
              <UserPlus className="h-4 w-4" />
              Add first lead
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Type</th>
                  <th className="px-5 py-3">Lead</th>
                  <th className="px-5 py-3">Niche &amp; Template</th>
                  <th className="px-5 py-3">Created</th>
                  <th className="px-5 py-3 text-right">Draft</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentActivity.map((item) => (
                  <tr key={item.key} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          item.kind === 'Main' ? 'text-teal-700' : 'text-slate-700'
                        }`}
                      >
                        {item.kind}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{item.name}</p>
                      <p className="font-mono text-xs text-slate-500">{item.email}</p>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <div className="text-xs text-slate-600">
                        <span className="font-medium text-slate-800">
                          {formatNicheLabel(item.niche)}
                        </span>
                        <span className="mx-1.5 text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span>{item.templateLabel}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap font-mono text-xs text-slate-500 tabular-nums">
                      {formatDateTime(item.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <a
                        href={item.composeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline underline-offset-2"
                      >
                        Open draft
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
