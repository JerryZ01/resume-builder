'use client';

import { useState } from 'react';
import type { ApplicationData, ApplicationStatus } from '@/types/resume';

interface ApplicationFormProps {
  resumeId: string;
  initialData?: ApplicationData | null;
  onSubmit: (data: Omit<ApplicationData, 'id'>) => void;
  onCancel: () => void;
}

const STATUS_OPTIONS: { value: ApplicationStatus; label: string }[] = [
  { value: 'pending', label: '待回复' },
  { value: 'interview', label: '面试中' },
  { value: 'offer', label: '已录用' },
  { value: 'rejected', label: '已拒绝' },
];

export function ApplicationForm({ resumeId, initialData, onSubmit, onCancel }: ApplicationFormProps) {
  const [company, setCompany] = useState(initialData?.company || '');
  const [position, setPosition] = useState(initialData?.position || '');
  const [date, setDate] = useState(initialData?.date ? initialData.date.slice(0, 10) : new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<ApplicationStatus>(initialData?.status || 'pending');
  const [notes, setNotes] = useState(initialData?.notes || '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      resumeId,
      company: company.trim(),
      position: position.trim(),
      date,
      status,
      notes: notes.trim(),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div>
        <label className="block text-xs text-gray-500 mb-1">公司 *</label>
        <input
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          required
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:border-blue-400 focus:outline-none"
        />
      </div>
      <div>
        <label className="block text-xs text-gray-500 mb-1">岗位 *</label>
        <input
          value={position}
          onChange={(e) => setPosition(e.target.value)}
          required
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:border-blue-400 focus:outline-none"
        />
      </div>
      <div className="flex gap-2">
        <div className="flex-1">
          <label className="block text-xs text-gray-500 mb-1">日期</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:border-blue-400 focus:outline-none"
          />
        </div>
        <div className="flex-1">
          <label className="block text-xs text-gray-500 mb-1">状态</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as ApplicationStatus)}
            className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:border-blue-400 focus:outline-none"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="block text-xs text-gray-500 mb-1">备注</label>
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:border-blue-400 focus:outline-none resize-none"
        />
      </div>
      <div className="flex gap-2 justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="px-3 py-1 text-sm text-gray-600 hover:bg-gray-100 rounded"
        >
          取消
        </button>
        <button
          type="submit"
          className="px-3 py-1 text-sm text-white bg-blue-600 hover:bg-blue-700 rounded"
        >
          {initialData ? '保存' : '添加'}
        </button>
      </div>
    </form>
  );
}
