'use client';

import { useResumeStore } from '@/store/resume-store';
import { useState, useCallback } from 'react';
import { ResumeContextMenu } from './ResumeContextMenu';
import { ImportExportButtons } from './ImportExportButtons';

export function ResumeListBar() {
  const resumes = useResumeStore((s) => s.resumes);
  const currentResumeId = useResumeStore((s) => s.currentResumeId);
  const loadResume = useResumeStore((s) => s.loadResume);
  const createResume = useResumeStore((s) => s.createResume);
  const toggleApplicationPanel = useResumeStore((s) => s.toggleApplicationPanel);

  const [contextMenu, setContextMenu] = useState<{
    resumeId: string;
    x: number;
    y: number;
  } | null>(null);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent, resumeId: string) => {
      e.preventDefault();
      setContextMenu({ resumeId, x: e.clientX, y: e.clientY });
    },
    []
  );

  const handleCloseContextMenu = useCallback(() => {
    setContextMenu(null);
  }, []);

  return (
    <div className="flex items-center h-10 bg-gray-50 border-t border-gray-200 px-2 gap-1">
      <div className="flex items-center gap-1 overflow-x-auto flex-1">
        {resumes.map((resume) => (
          <button
            key={resume.id}
            onClick={() => loadResume(resume.id)}
            onContextMenu={(e) => handleContextMenu(e, resume.id)}
            className={`px-3 py-1 text-sm rounded-t whitespace-nowrap ${
              resume.id === currentResumeId
                ? 'bg-white text-blue-600 border border-b-white border-gray-200 font-medium'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {resume.name}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-1 ml-2">
        <button
          onClick={() => createResume('未命名简历')}
          className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded"
          title="新建简历"
        >
          + 新建
        </button>
        <ImportExportButtons />
        <button
          onClick={toggleApplicationPanel}
          className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded"
          title="投递记录"
        >
          投递记录
        </button>
      </div>

      {contextMenu && (
        <ResumeContextMenu
          resumeId={contextMenu.resumeId}
          x={contextMenu.x}
          y={contextMenu.y}
          onClose={handleCloseContextMenu}
        />
      )}
    </div>
  );
}
