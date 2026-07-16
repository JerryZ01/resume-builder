import prisma from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function GET() {
  const resumes = await prisma.resume.findMany({
    orderBy: { updatedAt: 'desc' },
    include: { _count: { select: { sections: true } } },
  });
  return NextResponse.json(resumes);
}

export async function POST(request: Request) {
  const body = await request.json();
  const name = body.name || '未命名简历';
  const templateId = body.templateId || 'modern-simple';
  const theme = body.theme || JSON.stringify({ colorScheme: 'blue', spacing: 'standard', font: 'default' });
  const resume = await prisma.resume.create({
    data: {
      name,
      templateId,
      theme,
      sections: {
        create: [
          { type: 'personal', visible: true, order: 0, data: JSON.stringify({ name: '', phone: '', email: '', location: '', website: '', github: '', linkedin: '' }) },
          { type: 'education', visible: true, order: 1, data: JSON.stringify([]) },
          { type: 'work', visible: true, order: 2, data: JSON.stringify([]) },
          { type: 'skill', visible: true, order: 3, data: JSON.stringify({ categories: [] }) },
          { type: 'summary', visible: false, order: 4, data: JSON.stringify({ content: '' }) },
        ],
      },
    },
    include: { sections: true },
  });
  return NextResponse.json(resume, { status: 201 });
}
