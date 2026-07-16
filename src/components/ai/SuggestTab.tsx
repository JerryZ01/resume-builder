'use client';

import { useState } from 'react';
import { useSuggest } from '@/hooks/useAI';
import { useResumeStore } from '@/store/resume-store';
import type { WorkItem, ProjectItem, SectionData } from '@/types/resume';

export function SuggestTab() {
  const [text, setText] = useState('');
  const { data, loading, error, suggest, reset } = useSuggest();
  const currentResume = useResumeStore((s) => s.currentResume);
  const updateSection = useResumeStore((s) => s.updateSection);

  const handleSuggest = () => {
    if (!text.trim()) return;
    suggest(text);
  };

  const handleSelect = (suggestion: string) => {
    if (!currentResume) return;
    const activeSectionId = useResumeStore.getState().activeSectionId;
    if (!activeSectionId) return;
    const section = currentResume.sections.find((s) => s.id === activeSectionId);
    if (!section) return;
    if (section.type === 'work') {
      const items = (section.data as WorkItem[]).map((item) => ({
        ...item,
        descriptions: item.descriptions.map((d) => (d === text ? suggestion : d)),
      }));
      updateSection(activeSectionId, { data: items } as Partial<SectionData>);
    } else if (section.type === 'project') {
      const items = (section.data as ProjectItem[]).map((item) => ({
        ...item,
        descriptions: item.descriptions.map((d) => (d === text ? suggestion : d)),
      }));
      updateSection(activeSectionId, { data: items } as Partial<SectionData>);
    }
    reset();
    setText('');
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="block text-xs text-gray-500 mb-1">描述文本</label>
        <textarea
          className="w-full h-20 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
          placeholder="输入需要改进措辞的描述..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <button
        className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
        onClick={handleSuggest}
        disabled={loading || !text.trim()}
      >
        {loading ? '生成中...' : '措辞建议'}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {data?.suggestions && data.suggestions.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs text-gray-500">选择一个替代措辞：</div>
          {data.suggestions.map((s, i) => (
            <button
              key={i}
              className="w-full text-left px-3 py-2 text-sm border border-gray-200 rounded hover:border-purple-400 hover:bg-purple-50 transition-colors"
              onClick={() => handleSelect(s)}
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
