import type { ResumeData, PersonalData, WorkItem, ProjectItem, SkillData, EducationItem, SummaryData } from '@/types/resume';

export function resumeToText(resume: ResumeData): string {
  return resume.sections
    .filter((s) => s.visible)
    .map((s) => {
      const data = s.data;
      switch (s.type) {
        case 'personal':
          return `${(data as PersonalData).name}`;
        case 'work':
          return (data as WorkItem[])
            .map((w) => `${w.company} ${w.position}\n${w.descriptions.join('\n')}`)
            .join('\n');
        case 'project':
          return (data as ProjectItem[])
            .map((p) => `${p.name} ${p.role}\n${p.descriptions.join('\n')}`)
            .join('\n');
        case 'skill':
          return (data as SkillData).categories
            .map((c) => `${c.name}: ${c.items.join(', ')}`)
            .join('\n');
        case 'education':
          return (data as EducationItem[])
            .map((e) => `${e.school} ${e.major} ${e.degree}`)
            .join('\n');
        case 'summary':
          return (data as SummaryData).content;
        default:
          return '';
      }
    })
    .join('\n');
}
