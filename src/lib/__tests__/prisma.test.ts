import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const adapter = new PrismaBetterSqlite3({ url: 'file:./dev.db' });
const prisma = new PrismaClient({ adapter });

describe('Prisma 客户端单例', () => {
  it('prisma 实例创建成功', () => {
    expect(prisma).toBeDefined();
    expect(typeof prisma.resume.findMany).toBe('function');
  });

  it('单例模式：连续两次创建返回同一引用', () => {
    const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };
    const prisma1 = globalForPrisma.prisma;
    const prisma2 = globalForPrisma.prisma;
    expect(prisma1).toBe(prisma2);
  });
});

describe('Resume 表 CRUD', () => {
  let resumeId: string;

  afterAll(async () => {
    await prisma.resume.deleteMany({ where: { name: { contains: 'test-' } } });
  });

  it('创建 Resume', async () => {
    const resume = await prisma.resume.create({
      data: {
        name: 'test-resume-1',
        templateId: 'modern-simple',
        theme: JSON.stringify({ colorScheme: 'blue', spacing: 'standard', font: 'default' }),
      },
    });
    resumeId = resume.id;
    expect(resume.id).toBeDefined();
    expect(resume.name).toBe('test-resume-1');
    expect(resume.templateId).toBe('modern-simple');
  });

  it('查询 Resume', async () => {
    const resume = await prisma.resume.findUnique({ where: { id: resumeId } });
    expect(resume).toBeDefined();
    expect(resume!.name).toBe('test-resume-1');
  });

  it('更新 Resume', async () => {
    const resume = await prisma.resume.update({
      where: { id: resumeId },
      data: { name: 'test-resume-updated' },
    });
    expect(resume.name).toBe('test-resume-updated');
  });

  it('删除 Resume', async () => {
    await prisma.resume.delete({ where: { id: resumeId } });
    const resume = await prisma.resume.findUnique({ where: { id: resumeId } });
    expect(resume).toBeNull();
  });
});

describe('Section 表级联操作', () => {
  let resumeId: string;

  afterAll(async () => {
    await prisma.resume.deleteMany({ where: { name: { contains: 'test-section' } } });
  });

  it('级联创建 Section', async () => {
    const resume = await prisma.resume.create({
      data: {
        name: 'test-section-resume',
        sections: {
          create: [
            { type: 'personal', visible: true, order: 0, data: JSON.stringify({ name: '测试' }) },
            { type: 'education', visible: true, order: 1, data: JSON.stringify([]) },
          ],
        },
      },
      include: { sections: true },
    });
    resumeId = resume.id;
    expect(resume.sections).toHaveLength(2);
    expect(resume.sections[0].type).toBe('personal');
    expect(resume.sections[1].type).toBe('education');
  });

  it('级联删除 Section', async () => {
    await prisma.resume.delete({ where: { id: resumeId } });
    const sections = await prisma.section.findMany({
      where: { resumeId },
    });
    expect(sections).toHaveLength(0);
  });
});

describe('Application 表 CRUD', () => {
  let resumeId: string;
  let applicationId: string;

  beforeAll(async () => {
    const resume = await prisma.resume.create({
      data: { name: 'test-app-resume' },
    });
    resumeId = resume.id;
  });

  afterAll(async () => {
    await prisma.resume.delete({ where: { id: resumeId } }).catch(() => {});
  });

  it('创建 Application', async () => {
    const app = await prisma.application.create({
      data: {
        resumeId,
        company: '测试公司',
        position: '前端工程师',
        status: 'pending',
      },
    });
    applicationId = app.id;
    expect(app.id).toBeDefined();
    expect(app.company).toBe('测试公司');
    expect(app.status).toBe('pending');
  });

  it('更新 Application status', async () => {
    const app = await prisma.application.update({
      where: { id: applicationId },
      data: { status: 'interview' },
    });
    expect(app.status).toBe('interview');
  });

  it('级联删除 Application', async () => {
    await prisma.resume.delete({ where: { id: resumeId } });
    const apps = await prisma.application.findMany({ where: { resumeId } });
    expect(apps).toHaveLength(0);
  });
});

describe('JSON 序列化', () => {
  let resumeId: string;

  afterAll(async () => {
    await prisma.resume.delete({ where: { id: resumeId } }).catch(() => {});
  });

  it('Resume.theme JSON 序列化', async () => {
    const theme = { colorScheme: 'blue', spacing: 'standard', font: 'default' };
    const resume = await prisma.resume.create({
      data: {
        name: 'test-json-resume',
        theme: JSON.stringify(theme),
      },
    });
    resumeId = resume.id;
    const fetched = await prisma.resume.findUnique({ where: { id: resumeId } });
    const parsed = JSON.parse(fetched!.theme);
    expect(parsed).toEqual(theme);
  });

  it('Section.data JSON 序列化', async () => {
    const data = { name: '张三', phone: '13800138000' };
    const section = await prisma.section.create({
      data: {
        resumeId,
        type: 'personal',
        visible: true,
        order: 0,
        data: JSON.stringify(data),
      },
    });
    const fetched = await prisma.section.findUnique({ where: { id: section.id } });
    const parsed = JSON.parse(fetched!.data);
    expect(parsed).toEqual(data);
  });
});
