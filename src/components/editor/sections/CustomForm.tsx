'use client';

import { FormField } from '../FormField';
import { useResumeStore } from '@/store/resume-store';
import type { CustomData, CustomItem, SectionData } from '@/types/resume';
import { useState, useEffect, useRef } from 'react';

interface CustomFormProps {
  sectionId: string;
  data: CustomData;
}

const EMPTY_CUSTOM_ITEM: CustomItem = {
  subtitle: '', startDate: '', endDate: '', descriptions: [''],
};

function DescInput({ value, onBlur }: { value: string; onBlur: (v: string) => void }) {
  const [local, setLocal] = useState(value);
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setLocal(value);
  }, [value]);

  return (
    <input
      className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      onFocus={() => { focusedRef.current = true; }}
      onBlur={(e) => { focusedRef.current = false; if (e.target.value !== value) onBlur(e.target.value); }}
      placeholder="描述..."
    />
  );
}

export function CustomForm({ sectionId, data }: CustomFormProps) {
  const updateSection = useResumeStore((s) => s.updateSection);

  const updateTitle = (title: string) => {
    updateSection(sectionId, { data: { ...data, title } } as Partial<SectionData>);
  };

  const updateItem = (index: number, field: keyof CustomItem, value: string | string[]) => {
    const items = [...data.items];
    items[index] = { ...items[index], [field]: value };
    updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
  };

  const updateDescription = (itemIndex: number, descIndex: number, value: string) => {
    const items = [...data.items];
    const descriptions = [...items[itemIndex].descriptions];
    descriptions[descIndex] = value;
    items[itemIndex] = { ...items[itemIndex], descriptions };
    updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
  };

  const addDescription = (itemIndex: number) => {
    const items = [...data.items];
    items[itemIndex] = { ...items[itemIndex], descriptions: [...items[itemIndex].descriptions, ''] };
    updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
  };

  const removeDescription = (itemIndex: number, descIndex: number) => {
    const items = [...data.items];
    const descriptions = items[itemIndex].descriptions.filter((_, i) => i !== descIndex);
    items[itemIndex] = { ...items[itemIndex], descriptions };
    updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
  };

  const addItem = () => {
    updateSection(sectionId, { data: { ...data, items: [...data.items, { ...EMPTY_CUSTOM_ITEM }] } } as Partial<SectionData>);
  };

  const removeItem = (index: number) => {
    const items = data.items.filter((_, i) => i !== index);
    updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
  };

  return (
    <div>
      <FormField label="模块标题" value={data.title} onChange={updateTitle} placeholder="自定义模块名称" />
      {data.items.map((item, index) => (
        <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
          <div className="flex justify-between items-center mb-2">
            <span className="text-xs text-gray-500">条目 #{index + 1}</span>
            <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
          </div>
          <FormField label="副标题" value={item.subtitle} onChange={(v) => updateItem(index, 'subtitle', v)} />
          <div className="grid grid-cols-2 gap-2">
            <FormField label="开始日期" value={item.startDate} onChange={(v) => updateItem(index, 'startDate', v)} />
            <FormField label="结束日期" value={item.endDate} onChange={(v) => updateItem(index, 'endDate', v)} />
          </div>
          <div className="mb-3">
            <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
            {item.descriptions.map((desc, descIndex) => (
              <div key={descIndex} className="flex gap-1 mb-1">
                <DescInput value={desc} onBlur={(v) => updateDescription(index, descIndex, v)} />
                <button
                  className="text-xs text-red-400 hover:text-red-600 px-1"
                  onClick={() => removeDescription(index, descIndex)}
                >
                  ✕
                </button>
              </div>
            ))}
            <button
              className="text-xs text-blue-600 hover:text-blue-800"
              onClick={() => addDescription(index)}
            >
              + 添加描述
            </button>
          </div>
        </div>
      ))}
      <button
        className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
        onClick={addItem}
      >
        + 添加条目
      </button>
    </div>
  );
}
