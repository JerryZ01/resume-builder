'use client';

import { useResumeStore } from '@/store/resume-store';
import { DndContextWrapper } from './DndContextWrapper';
import { SortableSection } from './SortableSection';
import {
  PersonalForm, EducationForm, WorkForm, ProjectForm,
  SkillForm, AwardForm, CertificateForm, SummaryForm,
  CustomForm, AddSectionButton,
} from './sections';
import type { SectionData, PersonalData, EducationItem, WorkItem, ProjectItem, SkillData, AwardItem, CertificateItem, SummaryData, CustomData } from '@/types/resume';

function SectionForm({ section }: { section: SectionData }) {
  const { id, type, data } = section;
  switch (type) {
    case 'personal':
      return <PersonalForm sectionId={id} data={data as PersonalData} />;
    case 'education':
      return <EducationForm sectionId={id} data={data as EducationItem[]} />;
    case 'work':
      return <WorkForm sectionId={id} data={data as WorkItem[]} />;
    case 'project':
      return <ProjectForm sectionId={id} data={data as ProjectItem[]} />;
    case 'skill':
      return <SkillForm sectionId={id} data={data as SkillData} />;
    case 'award':
      return <AwardForm sectionId={id} data={data as AwardItem[]} />;
    case 'certificate':
      return <CertificateForm sectionId={id} data={data as CertificateItem[]} />;
    case 'summary':
      return <SummaryForm sectionId={id} data={data as SummaryData} />;
    case 'custom':
      return <CustomForm sectionId={id} data={data as CustomData} />;
    default:
      return null;
  }
}

export function EditorLeft() {
  const currentResume = useResumeStore((s) => s.currentResume);

  if (!currentResume) {
    return (
      <div className="flex items-center justify-center h-full text-gray-400 text-sm">
        请选择或创建一份简历
      </div>
    );
  }

  const sectionIds = currentResume.sections.map((s) => s.id);

  return (
    <DndContextWrapper sectionIds={sectionIds}>
      <div className="h-full overflow-y-auto px-4 py-4">
        {currentResume.sections.map((section) => (
          <SortableSection
            key={section.id}
            sectionId={section.id}
            sectionType={section.type}
            customTitle={section.type === 'custom' ? (section.data as CustomData).title : undefined}
            visible={section.visible}
          >
            <SectionForm section={section} />
          </SortableSection>
        ))}
        <AddSectionButton />
      </div>
    </DndContextWrapper>
  );
}
