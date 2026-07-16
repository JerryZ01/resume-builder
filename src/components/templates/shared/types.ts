import type { ResumeData, ThemeConfig, SectionData, SectionType } from '@/types/resume';

export interface TemplateProps {
  resume: ResumeData;
  theme: ThemeConfig;
}

export interface SectionProps {
  data: SectionData;
  theme: ThemeConfig;
}

export interface TemplateRegistry {
  [templateId: string]: React.ComponentType<TemplateProps>;
}

export const COLOR_MAP: Record<ThemeConfig['colorScheme'], { primary: string; light: string; text: string }> = {
  blue:   { primary: '#2563EB', light: '#DBEAFE', text: '#1E40AF' },
  green:  { primary: '#16A34A', light: '#DCFCE7', text: '#166534' },
  gray:   { primary: '#4B5563', light: '#F3F4F6', text: '#1F2937' },
  red:    { primary: '#DC2626', light: '#FEE2E2', text: '#991B1B' },
  purple: { primary: '#9333EA', light: '#F3E8FF', text: '#6B21A8' },
  black:  { primary: '#18181B', light: '#F4F4F5', text: '#09090B' },
};

export const SPACING_MAP: Record<ThemeConfig['spacing'], { sectionGap: number; lineHeight: number; itemGap: number }> = {
  compact:   { sectionGap: 8,  lineHeight: 1.3, itemGap: 4 },
  standard:  { sectionGap: 12, lineHeight: 1.5, itemGap: 6 },
  spacious:  { sectionGap: 18, lineHeight: 1.7, itemGap: 10 },
};

export const FONT_MAP: Record<ThemeConfig['font'], { heading: string; body: string }> = {
  default: { heading: 'NotoSansSC', body: 'NotoSansSC' },
  serif:   { heading: 'NotoSansSC', body: 'NotoSansSC' },
  mono:    { heading: 'NotoSansSC', body: 'NotoSansSC' },
};

export const SECTION_TITLES: Record<SectionType, string> = {
  personal: '个人信息',
  education: '教育经历',
  work: '工作经历',
  project: '项目经历',
  skill: '技能',
  award: '奖项',
  certificate: '证书',
  summary: '个人摘要',
  custom: '自定义',
};
