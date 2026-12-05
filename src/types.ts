export type TemplateId = 're_main' | 're_followup' | 'fashion_main' | 'fashion_followup';
export type TemplateType = 'main' | 'followup';
export type Niche = 'real_estate' | 'fashion';

export interface EmailTemplate {
  id: TemplateId;
  label: string;
  type: TemplateType;
  niche: Niche;
  subject: string;
  body: string;
  updatedAt?: string | null;
}

export interface EmailLead {
  id: string;
  name: string;
  phone: string;
  email: string;
  niche: Niche;
  templateId: 're_main' | 'fashion_main';
  subject: string;
  draftId: string;
  composeUrl?: string;
  createdAt?: string | null;
}

export interface FollowupLead {
  id: string;
  name: string;
  email: string;
  niche: Niche;
  templateId: 're_followup' | 'fashion_followup';
  subject: string;
  draftId: string;
  composeUrl?: string;
  createdAt?: string | null;
}

export type NavSection = 'dashboard' | 'add-lead' | 'followup' | 'lists' | 'templates';

export interface ToastMessage {
  id: string;
  variant: 'success' | 'warning' | 'error' | 'info';
  title: string;
  description?: string;
  actionLabel?: string;
  actionHref?: string;
}
