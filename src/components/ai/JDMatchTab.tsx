'use client';

import { useState } from 'react';
import { useJdMatch } from '@/hooks/useAI';
import { useResumeStore } from '@/store/resume-store';
import { resumeToText } from '@/lib/utils/resume-to-text';

export function JDMatchTab() {
  const [jd, setJd] = useState('');
  const { data, loading, error, analyze } = useJdMatch();
  const currentResume = useResumeStore((s) => s.currentResume);

  const handleAnalyze = () => {
    if (!jd.trim() || !currentResume) return;
    const resumeContent = resumeToText(currentResume);
    analyze(jd, resumeContent);
  };

  const scoreColor = (score: number) => {
    if (score >= 80) return 'text-green-600';
    if (score >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const barColor = (score: number) => {
    if (score >= 80) return 'bg-green-500';
    if (score >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="block text-xs text-gray-500 mb-1">目标职位描述（JD）</label>
        <textarea
          className="w-full h-32 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
          placeholder="粘贴目标岗位的职位描述..."
          value={jd}
          onChange={(e) => setJd(e.target.value)}
        />
      </div>
      <button
        className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
        onClick={handleAnalyze}
        disabled={loading || !jd.trim() || !currentResume}
      >
        {loading ? '分析中...' : '分析匹配度'}
      </button>
      {error && <p className="text-xs text-red-500">{error}</p>}
      {data && (
        <div className="border border-gray-200 rounded p-3 space-y-3">
          <div>
            <div className="text-xs text-gray-500 mb-1">匹配度评分</div>
            <div className="flex items-center gap-2">
              <span className={`text-2xl font-bold ${scoreColor(data.score)}`}>
                {data.score}
              </span>
              <span className="text-xs text-gray-400">/100</span>
            </div>
            <div className="w-full h-2 bg-gray-100 rounded mt-1">
              <div
                className={`h-2 rounded ${barColor(data.score)}`}
                style={{ width: `${data.score}%` }}
              />
            </div>
          </div>
          {data.missingKeywords.length > 0 && (
            <div>
              <div className="text-xs text-gray-500 mb-1">缺失关键词</div>
              <div className="flex flex-wrap gap-1">
                {data.missingKeywords.map((kw) => (
                  <span
                    key={kw}
                    className="px-2 py-0.5 text-xs bg-red-50 text-red-600 rounded"
                  >
                    {kw}
                  </span>
                ))}
              </div>
            </div>
          )}
          {data.suggestions.length > 0 && (
            <div>
              <div className="text-xs text-gray-500 mb-1">改进建议</div>
              <ul className="space-y-1">
                {data.suggestions.map((s, i) => (
                  <li key={i} className="text-xs text-gray-700 flex gap-1">
                    <span className="text-purple-500 shrink-0">•</span>
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
