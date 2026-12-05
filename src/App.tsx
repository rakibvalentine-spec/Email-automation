/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ExternalLink, Menu } from 'lucide-react';
import { AddLeadView } from './components/AddLeadView';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FollowupView } from './components/FollowupView';
import { GmailConnectionBar } from './components/GmailConnectionBar';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { ListsView } from './components/ListsView';
import { Sidebar } from './components/Sidebar';
import { TemplatesView } from './components/TemplatesView';
import { GmailAuthProvider, useGmailAuth } from './context/GmailAuthContext';
import { ToastProvider } from './context/ToastContext';
import { useAdminData } from './hooks/useAdminData';
import { GMAIL_DRAFTS_URL } from './lib/gmail';
import type { NavSection } from './types';

const SECTION_META: Record<NavSection, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard',
    subtitle: 'Overview of outreach leads, follow-ups, and recent Gmail drafts',
  },
  'add-lead': {
    title: 'Add Lead',
    subtitle: 'Create a main outreach Gmail draft with duplicate protection',
  },
  followup: {
    title: 'Follow-up',
    subtitle: 'Create a follow-up Gmail draft for an existing lead',
  },
  lists: {
    title: 'Lists',
    subtitle: 'Search, filter, export, and manage your outreach records',
  },
  templates: {
    title: 'Templates',
    subtitle: 'Edit plain-text email templates and preview exact formatting',
  },
};

function AdminShell() {
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const { isConnected, connectedEmail, connecting, connectGmail, disconnectGmail } = useGmailAuth();

  const {
    templates,
    emailLeads,
    followupLeads,
    templatesLoading,
    leadsLoading,
    dataError,
    createMainLead,
    createFollowupLead,
    deleteMainLead,
    deleteFollowupLead,
    saveTemplate,
    resetTemplateToDefault,
  } = useAdminData();

  const currentMeta = SECTION_META[activeSection];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 sm:px-6 lg:px-8 backdrop-blur-xs">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-bold tracking-tight text-slate-900">
                {currentMeta.title}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {isConnected ? (
              <div className="hidden sm:flex items-center gap-2 text-xs text-slate-600">
                <span className="font-mono text-slate-800 max-w-[200px] truncate">
                  {connectedEmail}
                </span>
                <span aria-hidden="true" className="text-slate-300">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void disconnectGmail();
                  }}
                  className="font-medium text-slate-500 hover:text-slate-900 underline underline-offset-2 whitespace-nowrap cursor-pointer"
                >
                  Disconnect
                </button>
              </div>
            ) : (
              <GoogleSignInButton
                compact
                loading={connecting}
                onClick={() => {
                  void connectGmail(false);
                }}
              />
            )}

            <a
              href={GMAIL_DRAFTS_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Open Gmail Drafts
              <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
            </a>
          </div>
        </header>

        {/* Main viewport */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mb-6">
            <p className="text-sm text-slate-600">{currentMeta.subtitle}</p>
          </div>

          <GmailConnectionBar />

          {dataError && (
            <div
              role="alert"
              className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {dataError}
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardView
              emailLeads={emailLeads}
              followupLeads={followupLeads}
              templates={templates}
              loading={leadsLoading || templatesLoading}
              onNavigate={setActiveSection}
            />
          )}

          {activeSection === 'add-lead' && (
            <AddLeadView
              templates={templates}
              emailLeads={emailLeads}
              templatesLoading={templatesLoading}
              onCreateMainLead={createMainLead}
            />
          )}

          {activeSection === 'followup' && (
            <FollowupView
              templates={templates}
              emailLeads={emailLeads}
              followupLeads={followupLeads}
              templatesLoading={templatesLoading}
              onCreateFollowupLead={createFollowupLead}
            />
          )}

          {activeSection === 'lists' && (
            <ListsView
              emailLeads={emailLeads}
              followupLeads={followupLeads}
              templates={templates}
              loading={leadsLoading}
              onDeleteMainLead={deleteMainLead}
              onDeleteFollowupLead={deleteFollowupLead}
            />
          )}

          {activeSection === 'templates' && (
            <TemplatesView
              templates={templates}
              loading={templatesLoading}
              onSaveTemplate={saveTemplate}
              onResetTemplate={resetTemplateToDefault}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ToastProvider>
        <GmailAuthProvider>
          <AdminShell />
        </GmailAuthProvider>
      </ToastProvider>
    </ErrorBoundary>
  );
}
