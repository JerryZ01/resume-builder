import prisma from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const resume = await prisma.resume.findUnique({
    where: { id: params.id },
    include: { sections: { orderBy: { order: 'asc' } } },
  });
  if (!resume) return NextResponse.json({ error: '简历不存在' }, { status: 404 });
  const exported = {
    name: resume.name,
    templateId: resume.templateId,
    theme: JSON.parse(resume.theme),
    sections: resume.sections.map((s) => ({
      type: s.type,
      visible: s.visible,
      order: s.order,
      data: JSON.parse(s.data),
    })),
    exportedAt: new Date().toISOString(),
    version: 1,
  };
  return NextResponse.json(exported);
}
