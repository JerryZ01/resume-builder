'use client';

import { FormField } from '../FormField';
import { useResumeStore } from '@/store/resume-store';
import type { PersonalData, SectionData } from '@/types/resume';

interface PersonalFormProps {
  sectionId: string;
  data: PersonalData;
}

export function PersonalForm({ sectionId, data }: PersonalFormProps) {
  const updateSection = useResumeStore((s) => s.updateSection);

  const update = (field: keyof PersonalData, value: string) => {
    updateSection(sectionId, { data: { ...data, [field]: value } } as Partial<SectionData>);
  };

  return (
    <div>
      <FormField label="姓名" value={data.name} onChange={(v) => update('name', v)} placeholder="张三" />
      <FormField label="电话" value={data.phone} onChange={(v) => update('phone', v)} placeholder="13800138000" />
      <FormField label="邮箱" value={data.email} onChange={(v) => update('email', v)} placeholder="zhangsan@example.com" />
      <FormField label="所在地" value={data.location} onChange={(v) => update('location', v)} placeholder="北京" />
      <FormField label="网站" value={data.website} onChange={(v) => update('website', v)} placeholder="https://example.com" />
      <FormField label="GitHub" value={data.github} onChange={(v) => update('github', v)} placeholder="github.com/username" />
      <FormField label="LinkedIn" value={data.linkedin} onChange={(v) => update('linkedin', v)} placeholder="linkedin.com/in/username" />
    </div>
  );
}
