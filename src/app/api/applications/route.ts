import prisma from '@/lib/prisma';
import { NextResponse } from 'next/server';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const resumeId = searchParams.get('resumeId');
  const where = resumeId ? { resumeId } : {};
  const applications = await prisma.application.findMany({
    where,
    orderBy: { date: 'desc' },
    include: { resume: { select: { id: true, name: true } } },
  });
  return NextResponse.json(applications);
}

export async function POST(request: Request) {
  const body = await request.json();
  const application = await prisma.application.create({
    data: {
      resumeId: body.resumeId,
      company: body.company,
      position: body.position,
      date: body.date ? new Date(body.date) : new Date(),
      status: body.status || 'pending',
      notes: body.notes || '',
    },
    include: { resume: { select: { id: true, name: true } } },
  });
  return NextResponse.json(application, { status: 201 });
}
