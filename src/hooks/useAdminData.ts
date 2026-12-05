import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_TEMPLATES, TEMPLATE_ORDER } from '../defaultTemplates';
import { useGmailAuth } from '../context/GmailAuthContext';
import {
  applyTemplateVariables,
  createGmailDraft,
  GMAIL_DRAFTS_URL,
  GmailApiError,
} from '../lib/gmail';
import {
  FIELD_LIMITS,
  isValidEmail,
  normalizeEmail,
  sanitizeSingleLine,
  sanitizeTemplateBody,
} from '../lib/validation';
import type { EmailLead, EmailTemplate, FollowupLead, TemplateId } from '../types';

const STORAGE_KEYS = {
  templates: 'eaa_templates_v1',
  emailLeads: 'eaa_email_list_v1',
  followupLeads: 'eaa_followup_list_v1',
} as const;

export type DraftActionResult =
  | {
      status: 'created';
      draftId: string;
      email: string;
      composeUrl: string;
      resolvedSubject: string;
      resolvedBody: string;
    }
  | { status: 'duplicate'; message: string }
  | { status: 'no_main_email'; message: string }
  | { status: 'auth_required'; message: string }
  | { status: 'auth_expired'; message: string }
  | { status: 'validation_error'; message: string }
  | { status: 'error'; message: string };

function buildInitialTemplates(): EmailTemplate[] {
  const now = new Date().toISOString();
  let storedMap: Record<string, Partial<EmailTemplate>> = {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.templates);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        parsed.forEach((item) => {
          if (item && typeof item.id === 'string') {
            storedMap[item.id] = item;
          }
        });
      }
    }
  } catch {
    storedMap = {};
  }

  let seededAny = false;
  const ordered: EmailTemplate[] = TEMPLATE_ORDER.map((id) => {
    const existing = storedMap[id];
    const def = DEFAULT_TEMPLATES[id];
    if (
      existing &&
      typeof existing.subject === 'string' &&
      typeof existing.body === 'string'
    ) {
      return {
        id,
        label: def.label,
        type: def.type,
        niche: def.niche,
        subject: existing.subject,
        body: existing.body,
        updatedAt: typeof existing.updatedAt === 'string' ? existing.updatedAt : now,
      };
    }
    seededAny = true;
    return {
      id,
      label: def.label,
      type: def.type,
      niche: def.niche,
      subject: def.subject,
      body: def.body,
      updatedAt: now,
    };
  });

  if (seededAny) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.templates, JSON.stringify(ordered));
    } catch {
      // Ignore storage quota errors
    }
  }

  return ordered;
}

function readStoredList<T>(key: string): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeStoredList<T>(key: string, items: T[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function useAdminData() {
  const { accessToken, markSessionExpired } = useGmailAuth();

  const [templates, setTemplates] = useState<EmailTemplate[]>(() => buildInitialTemplates());
  const [emailLeads, setEmailLeads] = useState<EmailLead[]>(() =>
    readStoredList<EmailLead>(STORAGE_KEYS.emailLeads),
  );
  const [followupLeads, setFollowupLeads] = useState<FollowupLead[]>(() =>
    readStoredList<FollowupLead>(STORAGE_KEYS.followupLeads),
  );

  // Keep tabs in sync if opened side-by-side
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.templates) {
        setTemplates(buildInitialTemplates());
      } else if (e.key === STORAGE_KEYS.emailLeads) {
        setEmailLeads(readStoredList<EmailLead>(STORAGE_KEYS.emailLeads));
      } else if (e.key === STORAGE_KEYS.followupLeads) {
        setFollowupLeads(readStoredList<FollowupLead>(STORAGE_KEYS.followupLeads));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const createMainLead = useCallback(
    async (params: {
      name: string;
      phone: string;
      email: string;
      templateId: 're_main' | 'fashion_main';
    }): Promise<DraftActionResult> => {
      const cleanName = sanitizeSingleLine(params.name, FIELD_LIMITS.name);
      const cleanPhone = sanitizeSingleLine(params.phone, FIELD_LIMITS.phone);
      const normalizedEmail = normalizeEmail(params.email);

      if (!cleanName) {
        return { status: 'validation_error', message: 'Name is required.' };
      }
      if (!cleanPhone) {
        return { status: 'validation_error', message: 'Phone is required.' };
      }
      if (!isValidEmail(normalizedEmail)) {
        return { status: 'validation_error', message: 'Please enter a valid email address.' };
      }

      const template = templates.find((t) => t.id === params.templateId && t.type === 'main');
      if (!template) {
        return { status: 'validation_error', message: 'Please select a valid main email template.' };
      }

      // Check duplicate before calling Gmail API
      const currentLeads = readStoredList<EmailLead>(STORAGE_KEYS.emailLeads);
      if (currentLeads.some((lead) => lead.id === normalizedEmail)) {
        return { status: 'duplicate', message: 'Already listed, no draft created' };
      }

      if (!accessToken) {
        return {
          status: 'auth_required',
          message: 'Connect your Gmail account first to create drafts directly in Gmail.',
        };
      }

      const resolvedSubject = sanitizeSingleLine(
        applyTemplateVariables(template.subject, cleanName),
        FIELD_LIMITS.subject,
      );
      const resolvedBody = sanitizeTemplateBody(
        applyTemplateVariables(template.body, cleanName),
        FIELD_LIMITS.body,
      );

      // Create real Gmail draft via Gmail API; if it fails, save NOTHING
      let draftId: string;
      try {
        draftId = await createGmailDraft({
          to: normalizedEmail,
          subject: resolvedSubject,
          body: resolvedBody,
          accessToken,
        });
      } catch (error) {
        if (error instanceof GmailApiError && error.isAuthExpired) {
          markSessionExpired();
          return { status: 'auth_expired', message: 'Session expired, please sign in again' };
        }
        return {
          status: 'error',
          message: error instanceof Error ? error.message : 'Failed to create Gmail draft.',
        };
      }

      const newLead: EmailLead = {
        id: normalizedEmail,
        name: cleanName,
        phone: cleanPhone,
        email: normalizedEmail,
        niche: template.niche,
        templateId: template.id as 're_main' | 'fashion_main',
        subject: resolvedSubject,
        draftId,
        composeUrl: GMAIL_DRAFTS_URL,
        createdAt: new Date().toISOString(),
      };

      const nextLeads = [newLead, ...currentLeads];
      writeStoredList(STORAGE_KEYS.emailLeads, nextLeads);
      setEmailLeads(nextLeads);

      return {
        status: 'created',
        draftId,
        email: normalizedEmail,
        composeUrl: GMAIL_DRAFTS_URL,
        resolvedSubject,
        resolvedBody,
      };
    },
    [templates, accessToken, markSessionExpired],
  );

  const createFollowupLead = useCallback(
    async (params: {
      name: string;
      email: string;
      templateId: 're_followup' | 'fashion_followup';
    }): Promise<DraftActionResult> => {
      const cleanName = sanitizeSingleLine(params.name, FIELD_LIMITS.name);
      const normalizedEmail = normalizeEmail(params.email);

      if (!isValidEmail(normalizedEmail)) {
        return { status: 'validation_error', message: 'Please enter a valid email address.' };
      }
      if (!cleanName) {
        return { status: 'validation_error', message: 'Name is required.' };
      }

      const template = templates.find((t) => t.id === params.templateId && t.type === 'followup');
      if (!template) {
        return { status: 'validation_error', message: 'Please select a valid follow-up template.' };
      }

      const currentMain = readStoredList<EmailLead>(STORAGE_KEYS.emailLeads);
      if (!currentMain.some((lead) => lead.id === normalizedEmail)) {
        return {
          status: 'no_main_email',
          message: 'This lead has not received a main email yet',
        };
      }

      const currentFollowups = readStoredList<FollowupLead>(STORAGE_KEYS.followupLeads);
      if (currentFollowups.some((lead) => lead.id === normalizedEmail)) {
        return { status: 'duplicate', message: 'Follow-up already made' };
      }

      if (!accessToken) {
        return {
          status: 'auth_required',
          message: 'Connect your Gmail account first to create follow-up drafts directly in Gmail.',
        };
      }

      const resolvedSubject = sanitizeSingleLine(
        applyTemplateVariables(template.subject, cleanName),
        FIELD_LIMITS.subject,
      );
      const resolvedBody = sanitizeTemplateBody(
        applyTemplateVariables(template.body, cleanName),
        FIELD_LIMITS.body,
      );

      // Create real Gmail draft via Gmail API; if it fails, save NOTHING
      let draftId: string;
      try {
        draftId = await createGmailDraft({
          to: normalizedEmail,
          subject: resolvedSubject,
          body: resolvedBody,
          accessToken,
        });
      } catch (error) {
        if (error instanceof GmailApiError && error.isAuthExpired) {
          markSessionExpired();
          return { status: 'auth_expired', message: 'Session expired, please sign in again' };
        }
        return {
          status: 'error',
          message: error instanceof Error ? error.message : 'Failed to create Gmail draft.',
        };
      }

      const newFollowup: FollowupLead = {
        id: normalizedEmail,
        name: cleanName,
        email: normalizedEmail,
        niche: template.niche,
        templateId: template.id as 're_followup' | 'fashion_followup',
        subject: resolvedSubject,
        draftId,
        composeUrl: GMAIL_DRAFTS_URL,
        createdAt: new Date().toISOString(),
      };

      const nextFollowups = [newFollowup, ...currentFollowups];
      writeStoredList(STORAGE_KEYS.followupLeads, nextFollowups);
      setFollowupLeads(nextFollowups);

      return {
        status: 'created',
        draftId,
        email: normalizedEmail,
        composeUrl: GMAIL_DRAFTS_URL,
        resolvedSubject,
        resolvedBody,
      };
    },
    [templates, accessToken, markSessionExpired],
  );

  const deleteMainLead = useCallback(async (emailId: string) => {
    const normalized = normalizeEmail(emailId);
    const next = readStoredList<EmailLead>(STORAGE_KEYS.emailLeads).filter(
      (lead) => lead.id !== normalized,
    );
    writeStoredList(STORAGE_KEYS.emailLeads, next);
    setEmailLeads(next);
  }, []);

  const deleteFollowupLead = useCallback(async (emailId: string) => {
    const normalized = normalizeEmail(emailId);
    const next = readStoredList<FollowupLead>(STORAGE_KEYS.followupLeads).filter(
      (lead) => lead.id !== normalized,
    );
    writeStoredList(STORAGE_KEYS.followupLeads, next);
    setFollowupLeads(next);
  }, []);

  const saveTemplate = useCallback(
    async (templateId: TemplateId, subject: string, body: string) => {
      const cleanSubject = sanitizeSingleLine(subject, FIELD_LIMITS.subject);
      const cleanBody = sanitizeTemplateBody(body, FIELD_LIMITS.body);

      if (!cleanSubject) {
        throw new Error('Subject cannot be empty.');
      }
      if (!cleanBody.trim()) {
        throw new Error('Body cannot be empty.');
      }

      const now = new Date().toISOString();
      setTemplates((prev) => {
        const next = prev.map((tpl) =>
          tpl.id === templateId
            ? { ...tpl, subject: cleanSubject, body: cleanBody, updatedAt: now }
            : tpl,
        );
        writeStoredList(STORAGE_KEYS.templates, next);
        return next;
      });
    },
    [],
  );

  const resetTemplateToDefault = useCallback(async (templateId: TemplateId) => {
    const def = DEFAULT_TEMPLATES[templateId];
    const now = new Date().toISOString();
    setTemplates((prev) => {
      const next = prev.map((tpl) =>
        tpl.id === templateId
          ? { ...tpl, subject: def.subject, body: def.body, updatedAt: now }
          : tpl,
      );
      writeStoredList(STORAGE_KEYS.templates, next);
      return next;
    });
  }, []);

  return {
    templates,
    emailLeads,
    followupLeads,
    templatesLoading: false,
    leadsLoading: false,
    dataError: null as string | null,
    createMainLead,
    createFollowupLead,
    deleteMainLead,
    deleteFollowupLead,
    saveTemplate,
    resetTemplateToDefault,
  };
}
