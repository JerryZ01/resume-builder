import { describe, it, expect, afterAll } from 'vitest';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { GET as getResumes, POST as createResume } from '@/app/api/resumes/route';
import { GET as getResume, PUT as updateResume, DELETE as deleteResume } from '@/app/api/resumes/[id]/route';
import { POST as duplicateResume } from '@/app/api/resumes/[id]/duplicate/route';
import { GET as exportResume } from '@/app/api/resumes/[id]/export/route';

const adapter = new PrismaBetterSqlite3({ url: 'file:./dev.db' });
const prisma = new PrismaClient({ adapter });

const createdIds: string[] = [];

afterAll(async () => {
  for (const id of createdIds) {
    await prisma.resume.delete({ where: { id } }).catch(() => {});
  }
});

describe('GET /api/resumes', () => {
  it('无数据时返回空数组', async () => {
    const response = await getResumes();
    const data = await response.json();
    expect(Array.isArray(data)).toBe(true);
  });

  it('创建简历后返回列表含 _count.sections', async () => {
    const r1 = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-list-1' }) }));
    const d1 = await r1.json();
    createdIds.push(d1.id);
    const r2 = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-list-2' }) }));
    const d2 = await r2.json();
    createdIds.push(d2.id);

    const response = await getResumes();
    const data = await response.json();
    expect(data.length).toBeGreaterThanOrEqual(2);
    expect(data[0]._count).toBeDefined();
    expect(data[0]._count.sections).toBeDefined();
  });
});

describe('POST /api/resumes', () => {
  it('不传 body 创建默认简历', async () => {
    const response = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({}) }));
    expect(response.status).toBe(201);
    const data = await response.json();
    createdIds.push(data.id);
    expect(data.name).toBe('未命名简历');
    expect(data.sections).toHaveLength(5);
    const types = data.sections.map((s: { type: string }) => s.type);
    expect(types).toEqual(['personal', 'education', 'work', 'skill', 'summary']);
  });

  it('传 name/templateId 创建自定义简历', async () => {
    const response = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: '自定义简历', templateId: 'elegant' }) }));
    const data = await response.json();
    createdIds.push(data.id);
    expect(data.name).toBe('自定义简历');
    expect(data.templateId).toBe('elegant');
  });
});

describe('GET /api/resumes/[id]', () => {
  it('传入存在的 id 返回简历含 sections', async () => {
    const created = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-get' }) }));
    const d = await created.json();
    createdIds.push(d.id);

    const response = await getResume(new Request('http://localhost'), { params: { id: d.id } });
    const data = await response.json();
    expect(data.sections).toBeDefined();
    expect(data.sections[0].order).toBeLessThanOrEqual(data.sections[data.sections.length - 1].order);
  });

  it('传入不存在的 id 返回 404', async () => {
    const response = await getResume(new Request('http://localhost'), { params: { id: 'non-existent-id' } });
    expect(response.status).toBe(404);
  });
});

describe('PUT /api/resumes/[id]', () => {
  it('更新 name', async () => {
    const created = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-put' }) }));
    const d = await created.json();
    createdIds.push(d.id);

    const response = await updateResume(new Request('http://localhost', { method: 'PUT', body: JSON.stringify({ name: 'updated-name' }) }), { params: { id: d.id } });
    const data = await response.json();
    expect(data.name).toBe('updated-name');
  });

  it('更新 theme（对象格式）', async () => {
    const created = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-theme' }) }));
    const d = await created.json();
    createdIds.push(d.id);

    const response = await updateResume(new Request('http://localhost', { method: 'PUT', body: JSON.stringify({ theme: { colorScheme: 'red' } }) }), { params: { id: d.id } });
    const data = await response.json();
    const parsed = JSON.parse(data.theme);
    expect(parsed.colorScheme).toBe('red');
  });
});

describe('DELETE /api/resumes/[id]', () => {
  it('删除后 GET 返回 404', async () => {
    const created = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-delete' }) }));
    const d = await created.json();

    await deleteResume(new Request('http://localhost'), { params: { id: d.id } });
    const response = await getResume(new Request('http://localhost'), { params: { id: d.id } });
    expect(response.status).toBe(404);
  });
});

describe('POST /api/resumes/[id]/duplicate', () => {
  it('复制后新简历 name 含"(副本)"', async () => {
    const created = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-dup' }) }));
    const d = await created.json();
    createdIds.push(d.id);

    const response = await duplicateResume(new Request('http://localhost'), { params: { id: d.id } });
    const data = await response.json();
    createdIds.push(data.id);
    expect(data.name).toContain('(副本)');
    expect(data.sections).toHaveLength(d.sections.length);
    expect(data.id).not.toBe(d.id);
  });
});

describe('GET /api/resumes/[id]/export', () => {
  it('返回解析后的 JSON 对象', async () => {
    const created = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name: 'test-export' }) }));
    const d = await created.json();
    createdIds.push(d.id);

    const response = await exportResume(new Request('http://localhost'), { params: { id: d.id } });
    const data = await response.json();
    expect(typeof data.theme).toBe('object');
    expect(typeof data.sections[0].data).toBe('object');
    expect(data.exportedAt).toBeDefined();
    expect(data.version).toBe(1);
  });
});
