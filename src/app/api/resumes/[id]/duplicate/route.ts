import prisma from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const source = await prisma.resume.findUnique({
    where: { id: params.id },
    include: { sections: { orderBy: { order: 'asc' } } },
  });
  if (!source) return NextResponse.json({ error: '简历不存在' }, { status: 404 });
  const duplicated = await prisma.resume.create({
    data: {
      name: `${source.name} (副本)`,
      templateId: source.templateId,
      theme: source.theme,
      sections: {
        create: source.sections.map((s) => ({
          type: s.type,
          visible: s.visible,
          order: s.order,
          data: s.data,
        })),
      },
    },
    include: { sections: { orderBy: { order: 'asc' } } },
  });
  return NextResponse.json(duplicated, { status: 201 });
}
