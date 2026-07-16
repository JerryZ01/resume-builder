'use client';

import { FormField } from '../FormField';
import { useResumeStore } from '@/store/resume-store';
import type { CertificateItem, SectionData } from '@/types/resume';

interface CertificateFormProps {
  sectionId: string;
  data: CertificateItem[];
}

const EMPTY_CERTIFICATE: CertificateItem = { name: '', issuer: '', date: '' };

export function CertificateForm({ sectionId, data }: CertificateFormProps) {
  const updateSection = useResumeStore((s) => s.updateSection);

  const updateItem = (index: number, field: keyof CertificateItem, value: string) => {
    const items = [...data];
    items[index] = { ...items[index], [field]: value };
    updateSection(sectionId, { data: items } as Partial<SectionData>);
  };

  const addItem = () => {
    updateSection(sectionId, { data: [...data, { ...EMPTY_CERTIFICATE }] } as Partial<SectionData>);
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
            <span className="text-xs text-gray-500">证书 #{index + 1}</span>
            <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
          </div>
          <FormField label="证书名称" value={item.name} onChange={(v) => updateItem(index, 'name', v)} />
          <FormField label="颁发机构" value={item.issuer} onChange={(v) => updateItem(index, 'issuer', v)} />
          <FormField label="日期" value={item.date} onChange={(v) => updateItem(index, 'date', v)} placeholder="2023-06" />
        </div>
      ))}
      <button
        className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
        onClick={addItem}
      >
        + 添加证书
      </button>
    </div>
  );
}
