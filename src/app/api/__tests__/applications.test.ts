import { describe, it, expect, afterAll } from 'vitest';
import { PrismaClient } from '@/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import { GET as getApplications, POST as createApplication } from '@/app/api/applications/route';
import { PUT as updateApplication, DELETE as deleteApplication } from '@/app/api/applications/[id]/route';
import { POST as createResume } from '@/app/api/resumes/route';

const adapter = new PrismaBetterSqlite3({ url: 'file:./dev.db' });
const prisma = new PrismaClient({ adapter });

const resumeIds: string[] = [];
const appIds: string[] = [];

afterAll(async () => {
  for (const id of appIds) {
    await prisma.application.delete({ where: { id } }).catch(() => {});
  }
  for (const id of resumeIds) {
    await prisma.resume.delete({ where: { id } }).catch(() => {});
  }
});

async function createTestResume(name: string) {
  const response = await createResume(new Request('http://localhost/api/resumes', { method: 'POST', body: JSON.stringify({ name }) }));
  const data = await response.json();
  resumeIds.push(data.id);
  return data;
}

describe('GET /api/applications', () => {
  it('无数据时返回空数组', async () => {
    const response = await getApplications(new Request('http://localhost/api/applications'));
    const data = await response.json();
    expect(Array.isArray(data)).toBe(true);
  });

  it('创建记录后返回列表含 resume.name', async () => {
    const resume = await createTestResume('test-app-list');
    await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume.id, company: '公司A', position: '前端' }) }));
    const r2 = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume.id, company: '公司B', position: '后端' }) }));
    const d2 = await r2.json();
    appIds.push(d2.id);

    const response = await getApplications(new Request('http://localhost/api/applications'));
    const data = await response.json();
    expect(data.length).toBeGreaterThanOrEqual(2);
    expect(data[0].resume).toBeDefined();
    expect(data[0].resume.name).toBeDefined();
  });
});

describe('GET /api/applications?resumeId=xxx', () => {
  it('仅返回指定 resumeId 的记录', async () => {
    const resume1 = await createTestResume('test-filter-1');
    const resume2 = await createTestResume('test-filter-2');
    const r1 = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume1.id, company: '过滤公司1', position: '前端' }) }));
    const d1 = await r1.json();
    appIds.push(d1.id);
    const r2 = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume2.id, company: '过滤公司2', position: '后端' }) }));
    const d2 = await r2.json();
    appIds.push(d2.id);

    const response = await getApplications(new Request(`http://localhost/api/applications?resumeId=${resume1.id}`));
    const data = await response.json();
    expect(data.every((a: { resumeId: string }) => a.resumeId === resume1.id)).toBe(true);
  });
});

describe('POST /api/applications', () => {
  it('创建完整记录', async () => {
    const resume = await createTestResume('test-app-create');
    const response = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume.id, company: '完整公司', position: '全栈', status: 'interview', notes: '备注' }) }));
    expect(response.status).toBe(201);
    const data = await response.json();
    appIds.push(data.id);
    expect(data.company).toBe('完整公司');
    expect(data.status).toBe('interview');
    expect(data.notes).toBe('备注');
  });

  it('仅传必填字段创建最小记录', async () => {
    const resume = await createTestResume('test-app-min');
    const response = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume.id, company: '最小公司', position: '实习' }) }));
    const data = await response.json();
    appIds.push(data.id);
    expect(data.status).toBe('pending');
    expect(data.notes).toBe('');
  });
});

describe('PUT /api/applications/[id]', () => {
  it('更新 status', async () => {
    const resume = await createTestResume('test-app-put');
    const created = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume.id, company: 'PUT公司', position: '前端' }) }));
    const d = await created.json();
    appIds.push(d.id);

    const response = await updateApplication(new Request('http://localhost', { method: 'PUT', body: JSON.stringify({ status: 'interview' }) }), { params: { id: d.id } });
    const data = await response.json();
    expect(data.status).toBe('interview');
  });

  it('更新 notes', async () => {
    const resume = await createTestResume('test-app-put-notes');
    const created = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume.id, company: 'Notes公司', position: '前端' }) }));
    const d = await created.json();
    appIds.push(d.id);

    const response = await updateApplication(new Request('http://localhost', { method: 'PUT', body: JSON.stringify({ notes: '更新备注' }) }), { params: { id: d.id } });
    const data = await response.json();
    expect(data.notes).toBe('更新备注');
  });
});

describe('DELETE /api/applications/[id]', () => {
  it('删除后列表不再包含该记录', async () => {
    const resume = await createTestResume('test-app-delete');
    const created = await createApplication(new Request('http://localhost/api/applications', { method: 'POST', body: JSON.stringify({ resumeId: resume.id, company: '删除公司', position: '前端' }) }));
    const d = await created.json();

    await deleteApplication(new Request('http://localhost'), { params: { id: d.id } });
    const response = await getApplications(new Request('http://localhost/api/applications'));
    const data = await response.json();
    expect(data.find((a: { id: string }) => a.id === d.id)).toBeUndefined();
  });
});
