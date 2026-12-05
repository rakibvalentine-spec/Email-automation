import type { Niche, TemplateId, TemplateType } from './types';

export interface DefaultTemplateData {
  label: string;
  type: TemplateType;
  niche: Niche;
  subject: string;
  body: string;
}

export declare const DEFAULT_TEMPLATES: Record<TemplateId, DefaultTemplateData>;
export declare const TEMPLATE_ORDER: readonly TemplateId[];
