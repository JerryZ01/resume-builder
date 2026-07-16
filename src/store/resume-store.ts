import { create } from 'zustand';
import type {
  ResumeData,
  SectionData,
  SectionType,
  ThemeConfig,
  ResumeApiResponse,
  SectionDataMap,
  ApplicationData,
} from '@/types/resume';
import { parseResumeApiResponse } from '@/types/resume';

// ===== State 类型 =====
interface ResumeState {
  resumes: ResumeData[];
  currentResumeId: string | null;
  currentResume: ResumeData | null;
  collapsedSections: Set<string>;
  activeSectionId: string | null;
  previewScale: number;
  aiPanelOpen: boolean;
  aiActiveTab: 'optimize' | 'jd-match' | 'suggest' | 'cover-letter';
  applications: ApplicationData[];
  applicationPanelOpen: boolean;
  loading: boolean;
  error: string | null;
}

// ===== Action 类型 =====
interface ResumeActions {
  loadResumes: () => Promise<void>;
  loadResume: (id: string) => Promise<void>;
  createResume: (name: string, templateId?: string) => Promise<void>;
  deleteResume: (id: string) => Promise<void>;
  duplicateResume: (id: string) => Promise<void>;
  updateSection: (sectionId: string, data: Partial<SectionData>) => void;
  addSection: (type: SectionType) => void;
  removeSection: (sectionId: string) => void;
  toggleSectionVisibility: (sectionId: string) => void;
  reorderSections: (sectionIds: string[]) => void;
  updateTheme: (theme: Partial<ThemeConfig>) => void;
  updateTemplateId: (templateId: string) => void;
  toggleCollapsed: (sectionId: string) => void;
  setActiveSection: (sectionId: string | null) => void;
  setPreviewScale: (scale: number) => void;
  toggleAIPanel: () => void;
  setAIActiveTab: (tab: 'optimize' | 'jd-match' | 'suggest' | 'cover-letter') => void;
  loadApplications: (resumeId?: string) => Promise<void>;
  createApplication: (data: Omit<ApplicationData, 'id'>) => Promise<void>;
  updateApplication: (id: string, data: Partial<ApplicationData>) => Promise<void>;
  deleteApplication: (id: string) => Promise<void>;
  renameResume: (id: string, name: string) => Promise<void>;
  toggleApplicationPanel: () => void;
  saveCurrentResume: () => Promise<void>;
}

type ResumeStore = ResumeState & ResumeActions;

// ===== API 辅助 =====
async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `API error: ${res.status}`);
  }
  return res.json();
}

// ===== Store 创建 =====
export const useResumeStore = create<ResumeStore>((set, get) => ({
  resumes: [],
  currentResumeId: null,
  currentResume: null,
  collapsedSections: new Set(),
  activeSectionId: null,
  previewScale: 0.75,
  aiPanelOpen: false,
  aiActiveTab: 'optimize',
  applications: [],
  applicationPanelOpen: false,
  loading: false,
  error: null,

  loadResumes: async () => {
    set({ loading: true, error: null });
    try {
      const rawList = await apiFetch<ResumeApiResponse[]>('/api/resumes');
      const resumes = rawList.map(parseResumeApiResponse);
      set({ resumes, loading: false });
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  loadResume: async (id: string) => {
    set({ loading: true, error: null });
    try {
      const raw = await apiFetch<ResumeApiResponse>(`/api/resumes/${id}`);
      const currentResume = parseResumeApiResponse(raw);
      set({
        currentResume,
        currentResumeId: id,
        collapsedSections: new Set(),
        activeSectionId: currentResume.sections[0]?.id ?? null,
        loading: false,
      });
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  createResume: async (name: string, templateId?: string) => {
    set({ loading: true, error: null });
    try {
      const body: Record<string, string> = { name };
      if (templateId) body.templateId = templateId;
      const raw = await apiFetch<ResumeApiResponse>('/api/resumes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const newResume = parseResumeApiResponse(raw);
      set((state) => ({
        resumes: [newResume, ...state.resumes],
        currentResume: newResume,
        currentResumeId: newResume.id,
        collapsedSections: new Set(),
        activeSectionId: newResume.sections[0]?.id ?? null,
        loading: false,
      }));
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  deleteResume: async (id: string) => {
    set({ loading: true, error: null });
    try {
      await apiFetch(`/api/resumes/${id}`, { method: 'DELETE' });
      set((state) => {
        const resumes = state.resumes.filter((r) => r.id !== id);
        const isCurrent = state.currentResumeId === id;
        return {
          resumes,
          currentResume: isCurrent ? null : state.currentResume,
          currentResumeId: isCurrent ? null : state.currentResumeId,
          activeSectionId: isCurrent ? null : state.activeSectionId,
          collapsedSections: isCurrent ? new Set() : state.collapsedSections,
          loading: false,
        };
      });
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  duplicateResume: async (id: string) => {
    set({ loading: true, error: null });
    try {
      const raw = await apiFetch<ResumeApiResponse>(`/api/resumes/${id}/duplicate`, {
        method: 'POST',
      });
      const duplicated = parseResumeApiResponse(raw);
      set((state) => ({
        resumes: [duplicated, ...state.resumes],
        loading: false,
      }));
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  updateSection: (sectionId: string, data: Partial<SectionData>) => {
    set((state) => {
      if (!state.currentResume) return state;
      const sections = state.currentResume.sections.map((s) =>
        s.id === sectionId ? { ...s, ...data } : s
      );
      return { currentResume: { ...state.currentResume, sections } };
    });
  },

  addSection: (type: SectionType) => {
    set((state) => {
      if (!state.currentResume) return state;
      const maxOrder = state.currentResume.sections.reduce(
        (max, s) => Math.max(max, s.order),
        -1
      );
      const newSection: SectionData = {
        id: crypto.randomUUID(),
        resumeId: state.currentResume.id,
        type,
        visible: true,
        order: maxOrder + 1,
        data: getDefaultSectionData(type),
      };
      return {
        currentResume: {
          ...state.currentResume,
          sections: [...state.currentResume.sections, newSection],
        },
        activeSectionId: newSection.id,
      };
    });
  },

  removeSection: (sectionId: string) => {
    set((state) => {
      if (!state.currentResume) return state;
      const sections = state.currentResume.sections
        .filter((s) => s.id !== sectionId)
        .map((s, i) => ({ ...s, order: i }));
      const collapsedSections = new Set(state.collapsedSections);
      collapsedSections.delete(sectionId);
      return {
        currentResume: { ...state.currentResume, sections },
        collapsedSections,
        activeSectionId:
          state.activeSectionId === sectionId
            ? sections[0]?.id ?? null
            : state.activeSectionId,
      };
    });
  },

  toggleSectionVisibility: (sectionId: string) => {
    set((state) => {
      if (!state.currentResume) return state;
      const sections = state.currentResume.sections.map((s) =>
        s.id === sectionId ? { ...s, visible: !s.visible } : s
      );
      return { currentResume: { ...state.currentResume, sections } };
    });
  },

  reorderSections: (sectionIds: string[]) => {
    set((state) => {
      if (!state.currentResume) return state;
      const sectionMap = new Map(state.currentResume.sections.map((s) => [s.id, s]));
      const sections = sectionIds
        .map((id, i) => {
          const s = sectionMap.get(id);
          return s ? { ...s, order: i } : null;
        })
        .filter((s): s is SectionData => s !== null);
      return { currentResume: { ...state.currentResume, sections } };
    });
  },

  updateTheme: (theme: Partial<ThemeConfig>) => {
    set((state) => {
      if (!state.currentResume) return state;
      return {
        currentResume: {
          ...state.currentResume,
          theme: { ...state.currentResume.theme, ...theme },
        },
      };
    });
  },

  updateTemplateId: (templateId: string) => {
    set((state) => {
      if (!state.currentResume) return state;
      return {
        currentResume: { ...state.currentResume, templateId },
      };
    });
  },

  toggleCollapsed: (sectionId: string) => {
    set((state) => {
      const next = new Set(state.collapsedSections);
      if (next.has(sectionId)) {
        next.delete(sectionId);
      } else {
        next.add(sectionId);
      }
      return { collapsedSections: next };
    });
  },

  setActiveSection: (sectionId: string | null) => {
    set({ activeSectionId: sectionId });
  },

  setPreviewScale: (scale: number) => {
    set({ previewScale: scale });
  },

  toggleAIPanel: () => {
    set((state) => ({ aiPanelOpen: !state.aiPanelOpen }));
  },

  setAIActiveTab: (tab) => {
    set({ aiActiveTab: tab });
  },

  loadApplications: async (resumeId?: string) => {
    set({ loading: true, error: null });
    try {
      const query = resumeId ? `?resumeId=${resumeId}` : '';
      const apps = await apiFetch<ApplicationData[]>(`/api/applications${query}`);
      set({ applications: apps, loading: false });
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  createApplication: async (data) => {
    set({ loading: true, error: null });
    try {
      const app = await apiFetch<ApplicationData>('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      set((state) => ({
        applications: [app, ...state.applications],
        loading: false,
      }));
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  updateApplication: async (id, data) => {
    set({ loading: true, error: null });
    try {
      const app = await apiFetch<ApplicationData>(`/api/applications/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      set((state) => ({
        applications: state.applications.map((a) => (a.id === id ? app : a)),
        loading: false,
      }));
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  deleteApplication: async (id) => {
    set({ loading: true, error: null });
    try {
      await apiFetch(`/api/applications/${id}`, { method: 'DELETE' });
      set((state) => ({
        applications: state.applications.filter((a) => a.id !== id),
        loading: false,
      }));
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  renameResume: async (id, name) => {
    set({ loading: true, error: null });
    try {
      await apiFetch(`/api/resumes/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name }),
      });
      set((state) => ({
        resumes: state.resumes.map((r) => (r.id === id ? { ...r, name } : r)),
        currentResume:
          state.currentResumeId === id && state.currentResume
            ? { ...state.currentResume, name }
            : state.currentResume,
        loading: false,
      }));
    } catch (e) {
      set({ error: (e as Error).message, loading: false });
    }
  },

  toggleApplicationPanel: () => {
    set((state) => ({ applicationPanelOpen: !state.applicationPanelOpen }));
  },

  saveCurrentResume: async () => {
    const { currentResume } = get();
    if (!currentResume) return;
    try {
      const body = {
        name: currentResume.name,
        templateId: currentResume.templateId,
        theme: JSON.stringify(currentResume.theme),
      };
      await apiFetch(`/api/resumes/${currentResume.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } catch (e) {
      set({ error: (e as Error).message });
    }
  },
}));

// ===== 默认 Section data 工厂 =====
export function getDefaultSectionData(type: SectionType): SectionDataMap[SectionType] {
  const defaults: Record<SectionType, unknown> = {
    personal: { name: '', phone: '', email: '', location: '', website: '', github: '', linkedin: '' },
    education: [],
    work: [],
    project: [],
    skill: { categories: [] },
    award: [],
    certificate: [],
    summary: { content: '' },
    custom: { title: '', items: [] },
  };
  return defaults[type] as SectionDataMap[SectionType];
}
