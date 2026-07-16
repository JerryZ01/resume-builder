import { describe, it, expect } from 'vitest';
import { resumeToText } from '../resume-to-text';
import type { ResumeData, PersonalData, WorkItem, ProjectItem, SkillData, EducationItem, SummaryData } from '@/types/resume';

const baseResume: ResumeData = {
  id: 'r1',
  name: '测试简历',
  templateId: 'modern-simple',
  theme: { colorScheme: 'blue', spacing: 'standard', font: 'default' },
  sections: [],
  createdAt: '2024-01-01',
  updatedAt: '2024-01-01',
};

describe('resumeToText', () => {
  it('仅 personal 模块返回姓名', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [{ id: 's1', resumeId: 'r1', type: 'personal', visible: true, order: 0, data: { name: '张三', phone: '', email: '', location: '', website: '', github: '', linkedin: '' } as PersonalData }],
    };
    expect(resumeToText(resume)).toBe('张三');
  });

  it('work 模块格式正确', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [{ id: 's1', resumeId: 'r1', type: 'work', visible: true, order: 0, data: [{ company: 'A公司', position: '工程师', startDate: '', endDate: '', descriptions: ['负责开发', '优化性能'] }] as WorkItem[] }],
    };
    const text = resumeToText(resume);
    expect(text).toContain('A公司 工程师');
    expect(text).toContain('负责开发');
    expect(text).toContain('优化性能');
  });

  it('project 模块格式正确', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [{ id: 's1', resumeId: 'r1', type: 'project', visible: true, order: 0, data: [{ name: '项目A', role: '负责人', startDate: '', endDate: '', descriptions: ['设计架构'], link: '' }] as ProjectItem[] }],
    };
    const text = resumeToText(resume);
    expect(text).toContain('项目A 负责人');
    expect(text).toContain('设计架构');
  });

  it('skill 模块格式正确', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [{ id: 's1', resumeId: 'r1', type: 'skill', visible: true, order: 0, data: { categories: [{ name: '前端', items: ['React', 'TypeScript'] }] } as SkillData }],
    };
    expect(resumeToText(resume)).toContain('前端: React, TypeScript');
  });

  it('education 模块格式正确', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [{ id: 's1', resumeId: 'r1', type: 'education', visible: true, order: 0, data: [{ school: '北大', major: '计算机', degree: '本科', startDate: '', endDate: '', gpa: '', description: '' }] as EducationItem[] }],
    };
    expect(resumeToText(resume)).toContain('北大 计算机 本科');
  });

  it('summary 模块返回 content', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [{ id: 's1', resumeId: 'r1', type: 'summary', visible: true, order: 0, data: { content: '自我介绍' } as SummaryData }],
    };
    expect(resumeToText(resume)).toBe('自我介绍');
  });

  it('多个可见模块以换行连接', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [
        { id: 's1', resumeId: 'r1', type: 'personal', visible: true, order: 0, data: { name: '张三', phone: '', email: '', location: '', website: '', github: '', linkedin: '' } as PersonalData },
        { id: 's2', resumeId: 'r1', type: 'summary', visible: true, order: 1, data: { content: '介绍' } as SummaryData },
      ],
    };
    const text = resumeToText(resume);
    expect(text).toContain('张三');
    expect(text).toContain('介绍');
  });

  it('隐藏模块不输出', () => {
    const resume: ResumeData = {
      ...baseResume,
      sections: [
        { id: 's1', resumeId: 'r1', type: 'personal', visible: true, order: 0, data: { name: '张三', phone: '', email: '', location: '', website: '', github: '', linkedin: '' } as PersonalData },
        { id: 's2', resumeId: 'r1', type: 'summary', visible: false, order: 1, data: { content: '隐藏内容' } as SummaryData },
      ],
    };
    const text = resumeToText(resume);
    expect(text).toBe('张三');
    expect(text).not.toContain('隐藏内容');
  });

  it('空简历返回空字符串', () => {
    const resume: ResumeData = { ...baseResume, sections: [] };
    expect(resumeToText(resume)).toBe('');
  });
});
