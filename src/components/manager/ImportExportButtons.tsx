'use client';

import { useResumeStore } from '@/store/resume-store';
import { useRef } from 'react';

export function ImportExportButtons() {
  const currentResumeId = useResumeStore((s) => s.currentResumeId);
  const loadResumes = useResumeStore((s) => s.loadResumes);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    try {
      const data = JSON.parse(text);
      if (!data.name || !data.sections || !Array.isArray(data.sections)) {
        alert('无效的简历 JSON 文件：缺少 name 或 sections 字段');
        return;
      }
      const body = {
        name: data.name,
        templateId: data.templateId || 'modern-simple',
        theme: data.theme ? JSON.stringify(data.theme) : undefined,
        sections: data.sections.map((s: { type: string; visible: boolean; order: number; data: unknown }, i: number) => ({
          type: s.type,
          visible: s.visible ?? true,
          order: s.order ?? i,
          data: JSON.stringify(s.data),
        })),
      };
      const res = await fetch('/api/resumes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error('导入失败');
      await loadResumes();
    } catch (err) {
      alert(`导入失败: ${(err as Error).message}`);
    }

    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleExport = async () => {
    if (!currentResumeId) return;
    try {
      const res = await fetch(`/api/resumes/${currentResumeId}/export`);
      if (!res.ok) throw new Error('导出失败');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${data.name || 'resume'}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(`导出失败: ${(err as Error).message}`);
    }
  };

  return (
    <>
      <button
        onClick={() => fileInputRef.current?.click()}
        className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded"
        title="导入 JSON"
      >
        导入
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".json"
        onChange={handleImport}
        className="hidden"
      />
      <button
        onClick={handleExport}
        disabled={!currentResumeId}
        className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
        title="导出 JSON"
      >
        导出
      </button>
    </>
  );
}
