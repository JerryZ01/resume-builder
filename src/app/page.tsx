'use client';

import { useEffect } from 'react';
import { useResumeStore } from '@/store/resume-store';
import { EditorLeft } from '@/components/editor/EditorLeft';
import { EditorRight } from '@/components/preview/EditorRight';
import { Toolbar } from '@/components/toolbar/Toolbar';
import { AIPanel } from '@/components/ai/AIPanel';
import { ResumeListBar } from '@/components/manager/ResumeListBar';
import { ApplicationPanel } from '@/components/manager/ApplicationPanel';

export default function Home() {
  const loadResumes = useResumeStore((s) => s.loadResumes);
  const resumes = useResumeStore((s) => s.resumes);
  const currentResumeId = useResumeStore((s) => s.currentResumeId);
  const loadResume = useResumeStore((s) => s.loadResume);

  useEffect(() => {
    loadResumes();
  }, [loadResumes]);

  useEffect(() => {
    if (resumes.length > 0 && !currentResumeId) {
      loadResume(resumes[0].id);
    }
  }, [resumes, currentResumeId, loadResume]);

  return (
    <main className="flex h-screen flex-col">
      <Toolbar />
      <div className="flex flex-1 overflow-hidden">
        {/* 左栏：编辑器 */}
        <div className="w-2/5 border-r border-gray-200 bg-white">
          <EditorLeft />
        </div>
        {/* 右栏：PDF 预览 */}
        <div className="w-3/5 bg-gray-100">
          <EditorRight />
        </div>
        <AIPanel />
      </div>
      <ResumeListBar />
      <ApplicationPanel />
    </main>
  );
}
