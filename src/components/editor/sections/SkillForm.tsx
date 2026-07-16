'use client';

import { useResumeStore } from '@/store/resume-store';
import type { SkillData, SectionData } from '@/types/resume';
import { useState, useEffect, useRef } from 'react';

interface SkillFormProps {
  sectionId: string;
  data: SkillData;
}

function BlurInput({ value, onBlur, className, placeholder }: {
  value: string; onBlur: (v: string) => void; className?: string; placeholder?: string;
}) {
  const [local, setLocal] = useState(value);
  const focusedRef = useRef(false);

  useEffect(() => {
    if (!focusedRef.current) setLocal(value);
  }, [value]);

  return (
    <input
      className={className}
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      onFocus={() => { focusedRef.current = true; }}
      onBlur={(e) => { focusedRef.current = false; if (e.target.value !== value) onBlur(e.target.value); }}
      placeholder={placeholder}
    />
  );
}

export function SkillForm({ sectionId, data }: SkillFormProps) {
  const updateSection = useResumeStore((s) => s.updateSection);

  const updateCategoryName = (catIndex: number, name: string) => {
    const categories = [...data.categories];
    categories[catIndex] = { ...categories[catIndex], name };
    updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
  };

  const updateSkillItem = (catIndex: number, itemIndex: number, value: string) => {
    const categories = [...data.categories];
    const items = [...categories[catIndex].items];
    items[itemIndex] = value;
    categories[catIndex] = { ...categories[catIndex], items };
    updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
  };

  const addSkillItem = (catIndex: number) => {
    const categories = [...data.categories];
    categories[catIndex] = { ...categories[catIndex], items: [...categories[catIndex].items, ''] };
    updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
  };

  const removeSkillItem = (catIndex: number, itemIndex: number) => {
    const categories = [...data.categories];
    const items = categories[catIndex].items.filter((_, i) => i !== itemIndex);
    categories[catIndex] = { ...categories[catIndex], items };
    updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
  };

  const addCategory = () => {
    const categories = [...data.categories, { name: '', items: [''] }];
    updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
  };

  const removeCategory = (catIndex: number) => {
    const categories = data.categories.filter((_, i) => i !== catIndex);
    updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
  };

  return (
    <div>
      {data.categories.map((cat, catIndex) => (
        <div key={catIndex} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
          <div className="flex justify-between items-center mb-2">
            <BlurInput
              className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
              value={cat.name}
              onBlur={(v) => updateCategoryName(catIndex, v)}
              placeholder="分类名称（如：前端、后端、工具）"
            />
            <button className="text-xs text-red-400 hover:text-red-600 ml-2" onClick={() => removeCategory(catIndex)}>删除分类</button>
          </div>
          {cat.items.map((item, itemIndex) => (
            <div key={itemIndex} className="flex gap-1 mb-1 ml-2">
              <BlurInput
                className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                value={item}
                onBlur={(v) => updateSkillItem(catIndex, itemIndex, v)}
                placeholder="技能名称"
              />
              <button className="text-xs text-red-400 hover:text-red-600 px-1" onClick={() => removeSkillItem(catIndex, itemIndex)}>✕</button>
            </div>
          ))}
          <button className="text-xs text-blue-600 hover:text-blue-800 ml-2" onClick={() => addSkillItem(catIndex)}>+ 添加技能</button>
        </div>
      ))}
      <button
        className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
        onClick={addCategory}
      >
        + 添加技能分类
      </button>
    </div>
  );
}
