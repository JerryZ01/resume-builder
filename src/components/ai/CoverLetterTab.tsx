'use client';

import { useState } from 'react';
import { useCoverLetter } from '@/hooks/useAI';
import { useResumeStore } from '@/store/resume-store';
import { resumeToText } from '@/lib/utils/resume-to-text';

export function CoverLetterTab() {
  const [jd, setJd] = useState('');
  const [editableLetter, setEditableLetter] = useState('');
  const { data, loading, error, generate } = useCoverLetter();
  const currentResume = useResumeStore((s) => s.currentResume);

  const handleGenerate = () => {
    if (!jd.trim() || !currentResume) return;
    const resumeContent = resumeToText(currentResume);
    generate(resumeContent, jd);
  };

  const handleGenerateClick = () => {
    setEditableLetter('');
    handleGenerate();
  };

  const handleCopy = () => {
    const content = editableLetter || data?.coverLetter || '';
    if (!content) return;
    navigator.clipboard.writeText(content);
  };

  const letterContent = editableLetter || data?.coverLetter || '';

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="block text-xs text-gray-500 mb-1">目标职位描述（JD）</label>
        <textarea
          className="w-full h-24 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
          placeholder="粘贴目标岗位的职位描述..."
          value={jd}
          onChange={(e) => setJd(e.target.value)}
        />
      </div>
      <button
        className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
        onClick={handleGenerateClick}
        disabled={loading || !jd.trim() || !currentResume}
      >
        {loading ? '生成中...' : '生成求职信'}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {letterContent && (
        <div className="border border-gray-200 rounded p-3">
          <div className="text-xs text-gray-500 mb-1">求职信初稿（可编辑）</div>
          <textarea
            className="w-full h-48 px-2 py-1 text-sm border border-gray-100 rounded resize-none focus:outline-none focus:border-purple-400"
            value={editableLetter || data?.coverLetter || ''}
            onChange={(e) => setEditableLetter(e.target.value)}
          />
          <div className="flex gap-2 mt-2">
            <button
              className="px-3 py-1 text-xs text-white bg-purple-600 rounded hover:bg-purple-700"
              onClick={handleCopy}
            >
              复制
            </button>
            <button
              className="px-3 py-1 text-xs border border-gray-200 rounded hover:bg-gray-50"
              onClick={handleGenerateClick}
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
