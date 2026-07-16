import prisma from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const body = await request.json();
  const application = await prisma.application.update({
    where: { id: params.id },
    data: {
      ...(body.company !== undefined && { company: body.company }),
      ...(body.position !== undefined && { position: body.position }),
      ...(body.date !== undefined && { date: new Date(body.date) }),
      ...(body.status !== undefined && { status: body.status }),
      ...(body.notes !== undefined && { notes: body.notes }),
    },
    include: { resume: { select: { id: true, name: true } } },
  });
  return NextResponse.json(application);
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  await prisma.application.delete({ where: { id: params.id } });
  return NextResponse.json({ success: true });
}
