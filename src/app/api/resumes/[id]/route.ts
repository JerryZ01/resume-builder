import prisma from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const resume = await prisma.resume.findUnique({
    where: { id: params.id },
    include: { sections: { orderBy: { order: 'asc' } } },
  });
  if (!resume) return NextResponse.json({ error: '简历不存在' }, { status: 404 });
  return NextResponse.json(resume);
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json();
  const resume = await prisma.resume.update({
    where: { id: params.id },
    data: {
      ...(body.name !== undefined && { name: body.name }),
      ...(body.templateId !== undefined && { templateId: body.templateId }),
      ...(body.theme !== undefined && { theme: typeof body.theme === 'string' ? body.theme : JSON.stringify(body.theme) }),
    },
    include: { sections: { orderBy: { order: 'asc' } } },
  });
  return NextResponse.json(resume);
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  await prisma.resume.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
