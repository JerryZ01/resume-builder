'use client';

import { useResumeStore } from '@/store/resume-store';
import { useState, useRef, useEffect } from 'react';

interface ResumeContextMenuProps {
  resumeId: string;
  x: number;
  y: number;
  onClose: () => void;
}

export function ResumeContextMenu({ resumeId, x, y, onClose }: ResumeContextMenuProps) {
  const duplicateResume = useResumeStore((s) => s.duplicateResume);
  const deleteResume = useResumeStore((s) => s.deleteResume);
  const renameResume = useResumeStore((s) => s.renameResume);
  const resumes = useResumeStore((s) => s.resumes);

  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  const resume = resumes.find((r) => r.id === resumeId);

  useEffect(() => {
    if (isRenaming && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [isRenaming]);

  useEffect(() => {
    const handleClickOutside = () => onClose();
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [onClose]);

  const handleDuplicate = async () => {
    await duplicateResume(resumeId);
    onClose();
  };

  const handleDelete = async () => {
    const confirmed = window.confirm(`确定删除简历"${resume?.name}"吗？`);
    if (!confirmed) return;
    await deleteResume(resumeId);
    onClose();
  };

  const handleStartRename = () => {
    setRenameValue(resume?.name || '');
    setIsRenaming(true);
  };

  const handleFinishRename = async () => {
    const trimmed = renameValue.trim();
    if (trimmed && trimmed !== resume?.name) {
      await renameResume(resumeId, trimmed);
    }
    setIsRenaming(false);
    onClose();
  };

  const handleRenameKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') handleFinishRename();
    if (e.key === 'Escape') {
      setIsRenaming(false);
      onClose();
    }
  };

  if (isRenaming) {
    return (
      <div
        className="fixed z-50 bg-white border border-gray-200 rounded shadow-lg p-2"
        style={{ left: x, top: y }}
      >
        <input
          ref={renameInputRef}
          value={renameValue}
          onChange={(e) => setRenameValue(e.target.value)}
          onBlur={handleFinishRename}
          onKeyDown={handleRenameKeyDown}
          className="px-2 py-1 text-sm border border-blue-400 rounded outline-none w-40"
        />
      </div>
    );
  }

  return (
    <div
      className="fixed z-50 bg-white border border-gray-200 rounded shadow-lg py-1 min-w-[120px]"
      style={{ left: x, top: y }}
      onClick={(e) => e.stopPropagation()}
    >
      <button
        onClick={handleDuplicate}
        className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
      >
        复制
      </button>
      <button
        onClick={handleStartRename}
        className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
      >
        重命名
      </button>
      <div className="border-t border-gray-100 my-1" />
      <button
        onClick={handleDelete}
        className="w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
      >
        删除
      </button>
    </div>
  );
}
