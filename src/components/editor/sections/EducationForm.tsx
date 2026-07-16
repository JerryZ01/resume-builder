'use client';

import { FormField } from '../FormField';
import { useResumeStore } from '@/store/resume-store';
import type { EducationItem, SectionData } from '@/types/resume';

interface EducationFormProps {
  sectionId: string;
  data: EducationItem[];
}

const EMPTY_EDUCATION: EducationItem = {
  school: '', major: '', degree: '', startDate: '', endDate: '', gpa: '', description: '',
};

export function EducationForm({ sectionId, data }: EducationFormProps) {
  const updateSection = useResumeStore((s) => s.updateSection);

  const updateItem = (index: number, field: keyof EducationItem, value: string) => {
    const items = [...data];
    items[index] = { ...items[index], [field]: value };
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  const addItem = () => {
    updateSection(sectionId, { data: [...data, { ...EMPTY_EDUCATION }] } as Partial<SectionData>);
  };

  const removeItem = (index: number) => {
    const items = data.filter((_, i) => i !== index);
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  return (
    <div>
      {data.map((item, index) => (
        <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs text-gray-500">教育经历 #{index + 1}</span>
            <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
          </div>
          <FormField label="学校" value={item.school} onChange={(v) => updateItem(index, 'school', v)} />
          <FormField label="专业" value={item.major} onChange={(v) => updateItem(index, 'major', v)} />
          <FormField label="学位" value={item.degree} onChange={(v) => updateItem(index, 'degree', v)} placeholder="本科/硕士/博士" />
          <div className="grid grid-cols-2 gap-2">
            <FormField label="开始日期" value={item.startDate} onChange={(v) => updateItem(index, 'startDate', v)} placeholder="2020-09" />
            <FormField label="结束日期" value={item.endDate} onChange={(v) => updateItem(index, 'endDate', v)} placeholder="2024-06" />
          </div>
          <FormField label="GPA" value={item.gpa} onChange={(v) => updateItem(index, 'gpa', v)} placeholder="3.8/4.0" />
          <FormField label="描述" value={item.description} onChange={(v) => updateItem(index, 'description', v)} type="textarea" />
        </div>
      ))}
      <button
        className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
        onClick={addItem}
      >
        + 添加教育经历
      </button>
    </div>
  );
}
