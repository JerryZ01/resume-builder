'use client';

import '@/components/templates/shared/fonts';
import type { ResumeData } from '@/types/resume';
import { ModernSimpleTemplate } from '@/components/templates/modern-simple';
import { ClassicBusinessTemplate } from '@/components/templates/classic-business';
import { CreativeAccentTemplate } from '@/components/templates/creative-accent';
import type { TemplateRegistry } from '@/components/templates/shared/types';

const TEMPLATES: TemplateRegistry = {
  'modern-simple': ModernSimpleTemplate,
  'classic-business': ClassicBusinessTemplate,
  'creative-accent': CreativeAccentTemplate,
};

interface TemplateRendererProps {
  resume: ResumeData;
}

export function TemplateRenderer({ resume }: TemplateRendererProps) {
  const Template = TEMPLATES[resume.templateId] || ModernSimpleTemplate;
  return <Template resume={resume} theme={resume.theme} />;
}
