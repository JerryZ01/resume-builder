'use client';

import { useState } from 'react';
import { useOptimize } from '@/hooks/useAI';
import { useResumeStore } from '@/store/resume-store';
import type { WorkItem, ProjectItem, SectionData } from '@/types/resume';

export function OptimizeTab() {
  const [description, setDescription] = useState('');
  const [jobDirection, setJobDirection] = useState('');
  const { data, loading, error, optimize, reset } = useOptimize();
  const currentResume = useResumeStore((s) => s.currentResume);
  const updateSection = useResumeStore((s) => s.updateSection);

  const handleOptimize = () => {
    if (!description.trim()) return;
    optimize(description, jobDirection || undefined);
  };

  const handleApply = () => {
    if (!data?.optimized || !currentResume) return;
    const activeSectionId = useResumeStore.getState().activeSectionId;
    if (!activeSectionId) return;
    const section = currentResume.sections.find((s) => s.id === activeSectionId);
    if (!section) return;
    if (section.type === 'work') {
      const items = [...(section.data as WorkItem[])];
      if (items.length > 0) {
        items[0] = { ...items[0], descriptions: [...items[0].descriptions, data.optimized] };
      }
      updateSection(activeSectionId, { data: items } as Partial<SectionData>);
    } else if (section.type === 'project') {
      const items = [...(section.data as ProjectItem[])];
      if (items.length > 0) {
        items[0] = { ...items[0], descriptions: [...items[0].descriptions, data.optimized] };
      }
      updateSection(activeSectionId, { data: items } as Partial<SectionData>);
    }
    reset();
    setDescription('');
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="block text-xs text-gray-500 mb-1">描述文本</label>
        <textarea
          className="w-full h-24 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
          placeholder="粘贴或输入需要优化的工作/项目描述..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500 mb-1">岗位方向（可选）</label>
        <input
          className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded focus:outline-none focus:border-purple-400"
          placeholder="如：前端工程师"
          value={jobDirection}
          onChange={(e) => setJobDirection(e.target.value)}
        />
      </div>
      <button
        className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
        onClick={handleOptimize}
        disabled={loading || !description.trim()}
      >
        {loading ? '优化中...' : 'AI 润色'}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {data?.optimized && (
        <div className="border border-gray-200 rounded p-3">
          <div className="text-xs text-gray-500 mb-1">优化结果</div>
          <p className="text-sm whitespace-pre-wrap">{data.optimized}</p>
          <div className="flex gap-2 mt-2">
            <button
              className="px-3 py-1 text-xs text-white bg-purple-600 rounded hover:bg-purple-700"
              onClick={handleApply}
            >
              应用
            </button>
            <button
              className="px-3 py-1 text-xs border border-gray-200 rounded hover:bg-gray-50"
              onClick={handleOptimize}
              disabled={loading}
            >
              重新生成
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
