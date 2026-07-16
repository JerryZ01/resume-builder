import { describe, it, expect, beforeEach } from 'vitest';
import { parseResumeApiResponse } from '@/types/resume';
import type { ResumeApiResponse } from '@/types/resume';
import { useResumeStore } from '@/store/resume-store';
import { getDefaultSectionData } from '@/store/resume-store';

describe('parseResumeApiResponse', () => {
  it('解析含 JSON 字符串的 API 响应', () => {
    const raw: ResumeApiResponse = {
      id: '1',
      name: '测试简历',
      templateId: 'modern-simple',
      theme: JSON.stringify({ colorScheme: 'blue', spacing: 'standard', font: 'default' }),
      sections: [
        { id: 's1', resumeId: '1', type: 'personal', visible: true, order: 1, data: JSON.stringify({ name: '张三' }) },
        { id: 's2', resumeId: '1', type: 'education', visible: true, order: 0, data: JSON.stringify([]) },
      ],
      createdAt: '2024-01-01',
      updatedAt: '2024-01-01',
    };
    const result = parseResumeApiResponse(raw);
    expect(result.theme).toEqual({ colorScheme: 'blue', spacing: 'standard', font: 'default' });
    expect(result.sections[0].data).toEqual([]);
    expect(result.sections[1].data).toEqual({ name: '张三' });
    expect(result.sections[0].order).toBeLessThanOrEqual(result.sections[1].order);
  });

  it('sections 为空数组时返回空 sections', () => {
    const raw: ResumeApiResponse = {
      id: '2', name: '空', templateId: 'modern-simple',
      theme: JSON.stringify({ colorScheme: 'blue', spacing: 'standard', font: 'default' }),
      sections: [], createdAt: '', updatedAt: '',
    };
    const result = parseResumeApiResponse(raw);
    expect(result.sections).toEqual([]);
  });
});

describe('useResumeStore 初始状态', () => {
  it('默认值正确', () => {
    const state = useResumeStore.getState();
    expect(state.resumes).toEqual([]);
    expect(state.currentResumeId).toBeNull();
    expect(state.currentResume).toBeNull();
    expect(state.collapsedSections).toEqual(new Set());
    expect(state.activeSectionId).toBeNull();
    expect(state.previewScale).toBe(0.75);
    expect(state.loading).toBe(false);
    expect(state.error).toBeNull();
  });
});

describe('Store actions', () => {
  const mockResume: import('@/types/resume').ResumeData = {
    id: 'r1',
    name: '测试',
    templateId: 'modern-simple',
    theme: { colorScheme: 'blue', spacing: 'standard', font: 'default' },
    sections: [
      { id: 's1', resumeId: 'r1', type: 'personal', visible: true, order: 0, data: { name: '张三', phone: '', email: '', location: '', website: '', github: '', linkedin: '' } },
      { id: 's2', resumeId: 'r1', type: 'education', visible: true, order: 1, data: [] },
      { id: 's3', resumeId: 'r1', type: 'work', visible: true, order: 2, data: [] },
    ],
    createdAt: '',
    updatedAt: '',
  };

  beforeEach(() => {
    useResumeStore.setState({
      resumes: [],
      currentResumeId: null,
      currentResume: null,
      collapsedSections: new Set(),
      activeSectionId: null,
      previewScale: 0.75,
      loading: false,
      error: null,
    });
  });

  it('updateSection 修改已有 section', () => {
    useResumeStore.setState({ currentResume: { ...mockResume } });
    useResumeStore.getState().updateSection('s1', { data: { name: '李四', phone: '', email: '', location: '', website: '', github: '', linkedin: '' } });
    const section = useResumeStore.getState().currentResume!.sections.find((s) => s.id === 's1');
    expect((section!.data as import('@/types/resume').PersonalData).name).toBe('李四');
  });

  it('updateSection currentResume 为 null 时状态不变', () => {
    useResumeStore.getState().updateSection('s1', { data: { name: '李四', phone: '', email: '', location: '', website: '', github: '', linkedin: '' } });
    expect(useResumeStore.getState().currentResume).toBeNull();
  });

  it('addSection 添加新 section', () => {
    useResumeStore.setState({ currentResume: { ...mockResume } });
    useResumeStore.getState().addSection('summary');
    const sections = useResumeStore.getState().currentResume!.sections;
    const added = sections[sections.length - 1];
    expect(added.type).toBe('summary');
    expect(added.order).toBe(3);
    expect(added.data).toEqual({ content: '' });
    expect(useResumeStore.getState().activeSectionId).toBe(added.id);
  });

  it('removeSection 删除 section', () => {
    useResumeStore.setState({ currentResume: { ...mockResume }, activeSectionId: 's2' });
    useResumeStore.getState().removeSection('s2');
    const sections = useResumeStore.getState().currentResume!.sections;
    expect(sections.find((s) => s.id === 's2')).toBeUndefined();
    expect(sections.map((s) => s.order)).toEqual([0, 1]);
  });

  it('removeSection 删除 activeSection 时切换到第一个', () => {
    useResumeStore.setState({ currentResume: { ...mockResume }, activeSectionId: 's1' });
    useResumeStore.getState().removeSection('s1');
    expect(useResumeStore.getState().activeSectionId).toBe('s2');
  });

  it('toggleSectionVisibility 切换 visible', () => {
    useResumeStore.setState({ currentResume: { ...mockResume } });
    useResumeStore.getState().toggleSectionVisibility('s1');
    const section = useResumeStore.getState().currentResume!.sections.find((s) => s.id === 's1');
    expect(section!.visible).toBe(false);
  });

  it('reorderSections 重排顺序', () => {
    useResumeStore.setState({ currentResume: { ...mockResume } });
    useResumeStore.getState().reorderSections(['s3', 's1', 's2']);
    const sections = useResumeStore.getState().currentResume!.sections;
    expect(sections[0].id).toBe('s3');
    expect(sections[0].order).toBe(0);
    expect(sections[1].id).toBe('s1');
    expect(sections[1].order).toBe(1);
    expect(sections[2].id).toBe('s2');
    expect(sections[2].order).toBe(2);
  });

  it('updateTheme 部分更新', () => {
    useResumeStore.setState({ currentResume: { ...mockResume } });
    useResumeStore.getState().updateTheme({ colorScheme: 'red' });
    const theme = useResumeStore.getState().currentResume!.theme;
    expect(theme.colorScheme).toBe('red');
    expect(theme.spacing).toBe('standard');
  });

  it('updateTemplateId 更新模板', () => {
    useResumeStore.setState({ currentResume: { ...mockResume } });
    useResumeStore.getState().updateTemplateId('classic-business');
    expect(useResumeStore.getState().currentResume!.templateId).toBe('classic-business');
  });

  it('toggleCollapsed 切换折叠状态', () => {
    useResumeStore.getState().toggleCollapsed('s1');
    expect(useResumeStore.getState().collapsedSections.has('s1')).toBe(true);
    useResumeStore.getState().toggleCollapsed('s1');
    expect(useResumeStore.getState().collapsedSections.has('s1')).toBe(false);
  });

  it('setActiveSection 更新 activeSectionId', () => {
    useResumeStore.getState().setActiveSection('s2');
    expect(useResumeStore.getState().activeSectionId).toBe('s2');
    useResumeStore.getState().setActiveSection(null);
    expect(useResumeStore.getState().activeSectionId).toBeNull();
  });

  it('setPreviewScale 更新缩放', () => {
    useResumeStore.getState().setPreviewScale(0.5);
    expect(useResumeStore.getState().previewScale).toBe(0.5);
  });
});

describe('getDefaultSectionData', () => {
  it('返回各类型的默认空数据结构', () => {
    expect(getDefaultSectionData('personal')).toEqual({ name: '', phone: '', email: '', location: '', website: '', github: '', linkedin: '' });
    expect(getDefaultSectionData('education')).toEqual([]);
    expect(getDefaultSectionData('work')).toEqual([]);
    expect(getDefaultSectionData('project')).toEqual([]);
    expect(getDefaultSectionData('skill')).toEqual({ categories: [] });
    expect(getDefaultSectionData('award')).toEqual([]);
    expect(getDefaultSectionData('certificate')).toEqual([]);
    expect(getDefaultSectionData('summary')).toEqual({ content: '' });
    expect(getDefaultSectionData('custom')).toEqual({ title: '', items: [] });
  });
});
