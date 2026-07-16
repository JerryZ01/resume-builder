// ===== 模块类型枚举 =====
export type SectionType =
  | 'personal'
  | 'education'
  | 'work'
  | 'project'
  | 'skill'
  | 'award'
  | 'certificate'
  | 'summary'
  | 'custom';

// ===== 主题配置 =====
export type ColorScheme = 'blue' | 'green' | 'gray' | 'red' | 'purple' | 'black';
export type Spacing = 'compact' | 'standard' | 'spacious';
export type FontFamily = 'default' | 'serif' | 'mono';

export interface ThemeConfig {
  colorScheme: ColorScheme;
  spacing: Spacing;
  font: FontFamily;
}

// ===== 各模块 data 结构 =====
export interface PersonalData {
  name: string;
  phone: string;
  email: string;
  location: string;
  website: string;
  github: string;
  linkedin: string;
}

export interface EducationItem {
  school: string;
  major: string;
  degree: string;
  startDate: string;
  endDate: string;
  gpa: string;
  description: string;
}

export interface WorkItem {
  company: string;
  position: string;
  startDate: string;
  endDate: string;
  descriptions: string[];
}

export interface ProjectItem {
  name: string;
  role: string;
  startDate: string;
  endDate: string;
  descriptions: string[];
  link: string;
}

export interface SkillCategory {
  name: string;
  items: string[];
}

export interface SkillData {
  categories: SkillCategory[];
}

export interface AwardItem {
  title: string;
  issuer: string;
  date: string;
  description: string;
}

export interface CertificateItem {
  name: string;
  issuer: string;
  date: string;
}

export interface SummaryData {
  content: string;
}

export interface CustomItem {
  subtitle: string;
  startDate: string;
  endDate: string;
  descriptions: string[];
}

export interface CustomData {
  title: string;
  items: CustomItem[];
}

// ===== 模块 data 联合类型映射 =====
export type SectionDataMap = {
  personal: PersonalData;
  education: EducationItem[];
  work: WorkItem[];
  project: ProjectItem[];
  skill: SkillData;
  award: AwardItem[];
  certificate: CertificateItem[];
  summary: SummaryData;
  custom: CustomData;
};

// ===== Section 与 Resume =====
export interface SectionData {
  id: string;
  resumeId: string;
  type: SectionType;
  visible: boolean;
  order: number;
  data: SectionDataMap[SectionType];
}

export interface ResumeData {
  id: string;
  name: string;
  templateId: string;
  theme: ThemeConfig;
  sections: SectionData[];
  createdAt: string;
  updatedAt: string;
}

// ===== 投递记录 =====
export type ApplicationStatus = 'pending' | 'interview' | 'offer' | 'rejected';

export interface ApplicationData {
  id: string;
  resumeId: string;
  company: string;
  position: string;
  date: string;
  status: ApplicationStatus;
  notes: string;
}

// ===== API 响应类型（Prisma 返回的 JSON 字符串版本） =====
export interface ResumeApiResponse {
  id: string;
  name: string;
  templateId: string;
  theme: string;
  sections: SectionApiResponse[];
  createdAt: string;
  updatedAt: string;
}

export interface SectionApiResponse {
  id: string;
  resumeId: string;
  type: string;
  visible: boolean;
  order: number;
  data: string;
}

// ===== 工具函数：API 响应 → 前端类型 =====
export function parseResumeApiResponse(raw: ResumeApiResponse): ResumeData {
  return {
    id: raw.id,
    name: raw.name,
    templateId: raw.templateId,
    theme: JSON.parse(raw.theme),
    sections: raw.sections
      .map((s) => ({
        id: s.id,
        resumeId: s.resumeId,
        type: s.type as SectionType,
        visible: s.visible,
        order: s.order,
        data: JSON.parse(s.data),
      }))
      .sort((a, b) => a.order - b.order),
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}
