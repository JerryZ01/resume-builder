'use client';

import { useResumeStore } from '@/store/resume-store';
import { useState, useEffect } from 'react';
import { ApplicationForm } from './ApplicationForm';
import type { ApplicationData } from '@/types/resume';

const STATUS_LABEL: Record<string, string> = {
  pending: '待回复',
  interview: '面试中',
  offer: '已录用',
  rejected: '已拒绝',
};

const STATUS_COLOR: Record<string, string> = {
  pending: 'bg-yellow-100 text-yellow-700',
  interview: 'bg-blue-100 text-blue-700',
  offer: 'bg-green-100 text-green-700',
  rejected: 'bg-red-100 text-red-700',
};

export function ApplicationPanel() {
  const applicationPanelOpen = useResumeStore((s) => s.applicationPanelOpen);
  const currentResumeId = useResumeStore((s) => s.currentResumeId);
  const applications = useResumeStore((s) => s.applications);
  const loadApplications = useResumeStore((s) => s.loadApplications);
  const createApplication = useResumeStore((s) => s.createApplication);
  const updateApplication = useResumeStore((s) => s.updateApplication);
  const deleteApplication = useResumeStore((s) => s.deleteApplication);
  const toggleApplicationPanel = useResumeStore((s) => s.toggleApplicationPanel);

  const [showForm, setShowForm] = useState(false);
  const [editingApp, setEditingApp] = useState<ApplicationData | null>(null);

  useEffect(() => {
    if (applicationPanelOpen && currentResumeId) {
      loadApplications(currentResumeId);
    }
  }, [applicationPanelOpen, currentResumeId, loadApplications]);

  if (!applicationPanelOpen) return null;

  const handleCreate = async (data: Omit<ApplicationData, 'id'>) => {
    await createApplication(data);
    setShowForm(false);
  };

  const handleUpdate = async (data: Omit<ApplicationData, 'id'>) => {
    if (!editingApp) return;
    await updateApplication(editingApp.id, data);
    setEditingApp(null);
  };

  const handleDelete = async (id: string) => {
    const confirmed = window.confirm('确定删除此投递记录吗？');
    if (!confirmed) return;
    await deleteApplication(id);
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div
        className="absolute inset-0 bg-black/30"
        onClick={toggleApplicationPanel}
      />
      <div className="relative w-96 bg-white shadow-xl flex flex-col h-full">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-base font-medium text-gray-800">投递记录</h2>
          <button
            onClick={toggleApplicationPanel}
            className="text-gray-400 hover:text-gray-600 text-lg"
          >
            ✕
          </button>
        </div>

        <div className="px-4 py-2 border-b border-gray-100">
          {showForm || editingApp ? null : (
            <button
              onClick={() => setShowForm(true)}
              className="w-full px-3 py-1.5 text-sm text-blue-600 border border-blue-200 rounded hover:bg-blue-50"
            >
              + 添加投递记录
            </button>
          )}
        </div>

        {showForm && (
          <div className="px-4 py-3 border-b border-gray-100">
            <ApplicationForm
              resumeId={currentResumeId!}
              onSubmit={handleCreate}
              onCancel={() => setShowForm(false)}
            />
          </div>
        )}
        {editingApp && (
          <div className="px-4 py-3 border-b border-gray-100">
            <ApplicationForm
              resumeId={currentResumeId!}
              initialData={editingApp}
              onSubmit={handleUpdate}
              onCancel={() => setEditingApp(null)}
            />
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-4 py-2">
          {applications.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-8">暂无投递记录</p>
          ) : (
            applications.map((app) => (
              <div
                key={app.id}
                className="py-2 border-b border-gray-50 last:border-0"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-800">
                    {app.company}
                  </span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLOR[app.status] || ''}`}
                  >
                    {STATUS_LABEL[app.status] || app.status}
                  </span>
                </div>
                <div className="text-xs text-gray-500 mt-0.5">
                  {app.position} · {app.date ? app.date.slice(0, 10) : '未设置日期'}
                </div>
                {app.notes && (
                  <div className="text-xs text-gray-400 mt-0.5 truncate">
                    {app.notes}
                  </div>
                )}
                <div className="flex gap-2 mt-1">
                  <button
                    onClick={() => setEditingApp(app)}
                    className="text-xs text-blue-500 hover:text-blue-700"
                  >
                    编辑
                  </button>
                  <button
                    onClick={() => handleDelete(app.id)}
                    className="text-xs text-red-500 hover:text-red-700"
                  >
                    删除
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
