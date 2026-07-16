'use client';

import { FormField } from '../FormField';
import { useResumeStore } from '@/store/resume-store';
import type { SummaryData, SectionData } from '@/types/resume';

interface SummaryFormProps {
  sectionId: string;
  data: SummaryData;
}

export function SummaryForm({ sectionId, data }: SummaryFormProps) {
  const updateSection = useResumeStore((s) => s.updateSection);

  const update = (value: string) => {
    updateSection(sectionId, { data: { content: value } } as Partial<SectionData>);
  };

  return (
    <div>
      <FormField
        label="个人摘要"
        value={data.content}
        onChange={update}
        type="textarea"
        placeholder="简要描述你的专业背景、核心优势和职业目标..."
      />
    </div>
  );
}
