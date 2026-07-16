import { Document, Page } from '@react-pdf/renderer';
import type { TemplateProps } from '../shared/types';
import { PersonalSection } from './PersonalSection';
import { EducationSection } from './EducationSection';
import { WorkSection } from './WorkSection';
import { ProjectSection } from './ProjectSection';
import { SkillSection } from './SkillSection';
import { CommonSection } from './CommonSection';
import type { SectionData } from '@/types/resume';

function SectionSwitch({ section, theme }: { section: SectionData; theme: import('@/types/resume').ThemeConfig }) {
  switch (section.type) {
    case 'personal': return <PersonalSection data={section} theme={theme} />;
    case 'education': return <EducationSection data={section} theme={theme} />;
    case 'work': return <WorkSection data={section} theme={theme} />;
    case 'project': return <ProjectSection data={section} theme={theme} />;
    case 'skill': return <SkillSection data={section} theme={theme} />;
    default: return <CommonSection data={section} theme={theme} />;
  }
}

export function ModernSimpleTemplate({ resume, theme }: TemplateProps) {
  return (
    <Document>
      <Page size="A4" style={{ padding: 40, fontFamily: 'NotoSansSC' }}>
        {resume.sections.filter(s => s.visible).map(section => (
          <SectionSwitch key={section.id} section={section} theme={theme} />
        ))}
      </Page>
    </Document>
  );
}
