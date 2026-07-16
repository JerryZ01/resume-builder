# 简历构建器 执行计划

**目标:** 构建一个本地全栈简历工具，支持模块化编辑、AI 辅助优化、3 套模板、PDF 导出和投递记录跟踪

**技术栈:** Next.js 14 (App Router), Tailwind CSS, Zustand, @react-pdf/renderer, dnd-kit, Prisma, SQLite (better-sqlite3), Claude API

**设计文档:** spec/feature_20260714_F001_resume-builder/spec-design.md

## 改动总览

- 本次从零构建简历构建器全栈应用，涉及 ~90 个新建文件：项目基础设施（Task 1）、API 路由层（Task 2）、状态管理（Task 3）、编辑器左栏表单（Task 4）、PDF 预览与 3 套模板（Task 5）、拖拽排序（Task 6）、排版与模板切换（Task 7）、AI 后端 API（Task 8）、AI 前端面板（Task 9）、简历管理与投递记录（Task 10）
- 依赖链：Task 1（数据模型）→ Task 2（API）+ Task 3（Store）→ Task 4-10（UI 层）；Task 5（模板）被 Task 7（排版切换）依赖；Task 8（AI API）被 Task 9（AI 面板）依赖
- 关键设计决策：Section.data 用 JSON 字段存储避免多表；@react-pdf/renderer 统一预览与导出；Zustand 乐观更新策略减少 API 调用；Claude API 后端代理保护 Key 安全

---

### Task 0: 环境准备

**背景:**
确保开发环境具备 Node.js >= 18 和 npm，项目目录干净无冲突，为后续 Task 的项目初始化和构建做准备。

**执行步骤:**
- [x] 验证 Node.js 和 npm 版本
  - 执行: `node -v && npm -v`
  - 预期: Node.js >= 18，npm >= 9
  - 原因: Next.js 14 和 Prisma 要求 Node.js >= 18

- [x] 确认项目目录无冲突文件
  - 执行: `ls -la /mnt/e/code/resume-builder/ | grep -v ".git" | grep -v "spec" | grep -v "PRD"`
  - 预期: 无 package.json、src/ 等项目文件（全新项目）
  - 原因: create-next-app 要求目录为空或只有允许的文件

**检查步骤:**
- [x] Node.js 版本满足要求
  - `node -v | grep -oP '^v\K\d+' `
  - 预期: 输出 >= 18
- [x] 项目目录无冲突
  - `ls /mnt/e/code/resume-builder/package.json 2>&1`
  - 预期: 输出 "No such file" 或类似错误

---

### Task 1: 项目初始化与数据模型

**背景:**
本 Task 从零搭建项目基础设施 — Next.js 14 全栈项目、开发依赖、Prisma ORM + SQLite 数据库、三表数据模型（Resume / Section / Application），以及骨架页面和数据库客户端单例。当前项目目录下无任何代码或配置文件，需要完全从零初始化。Task 2 的 API 路由和 Task 3 的 Zustand Store 均依赖本 Task 产出的 prisma 客户端和数据模型。

**涉及文件:**
- 新建: `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`, `postcss.config.js`, `.env.local`, `prisma/schema.prisma`, `prisma/seed.ts`, `src/app/layout.tsx`, `src/app/page.tsx`, `src/lib/prisma.ts`, `vitest.config.ts`, `src/lib/__tests__/prisma.test.ts`

**执行步骤:**

- [x] 初始化 Next.js 14 项目并安装全部依赖
  - 在项目根目录执行: `npx create-next-app@14 . --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --no-git`
  - 此命令生成 `package.json`, `tsconfig.json`, `next.config.js`, `tailwind.config.ts`, `postcss.config.js`, `src/app/layout.tsx`, `src/app/page.tsx` 等基础文件
  - 安装运行时依赖: `npm install prisma @prisma/client better-sqlite3 zustand @react-pdf/renderer @dnd-kit/core @dnd-kit/sortable @dnd-kit/utilities uuid`
  - 安装开发依赖: `npm install -D @types/better-sqlite3 @types/uuid vitest @vitejs/plugin-react ts-node`
  - 原因: 一次性安装所有后续 Task 所需依赖，避免反复中断

- [x] 配置 `.env.local` 环境变量
  - 位置: 项目根目录 `.env.local`（新建）
  - 内容:
    ```
    DATABASE_URL="file:./dev.db"
    ANTHROPIC_API_KEY=""
    ```
  - 原因: Prisma SQLite 使用 file: 协议指向本地数据库文件；AI 功能的 API Key 占位

- [x] 初始化 Prisma 并定义数据模型
  - 执行: `npx prisma init --datasource-provider sqlite`
  - 位置: `prisma/schema.prisma`（覆盖生成的内容）
  - 写入完整 schema:
    ```prisma
    generator client {
      provider = "prisma-client-js"
    }

    datasource db {
      provider = "sqlite"
      url      = env("DATABASE_URL")
    }

    model Resume {
      id         String      @id @default(uuid())
      name       String
      templateId String      @default("modern-simple")
      theme      String      @default("{\"colorScheme\":\"blue\",\"spacing\":\"standard\",\"font\":\"default\"}")
      createdAt  DateTime    @default(now())
      updatedAt  DateTime    @updatedAt
      sections   Section[]
      applications Application[]

      @@map("resumes")
    }

    model Section {
      id       String  @id @default(uuid())
      resumeId String
      type     String
      visible  Boolean @default(true)
      order    Int
      data     String
      resume   Resume  @relation(fields: [resumeId], references: [id], onDelete: Cascade)

      @@map("sections")
    }

    model Application {
      id       String   @id @default(uuid())
      resumeId String
      company  String
      position String
      date     DateTime @default(now())
      status   String   @default("pending")
      notes    String   @default("")
      resume   Resume   @relation(fields: [resumeId], references: [id], onDelete: Cascade)

      @@map("applications")
    }
    ```
  - 说明: Section.data 和 Resume.theme 使用 String 类型（SQLite 下 JSON 为 String 别名），应用层负责 JSON.parse/stringify；Application.status 为 String 枚举值（pending/interview/offer/rejected）；onDelete: Cascade 确保删除 Resume 时级联删除关联 Section 和 Application

- [x] 执行 Prisma 迁移生成数据库
  - 执行: `npx prisma migrate dev --name init`
  - 预期: 生成 `prisma/migrations/` 目录和 `prisma/dev.db` 文件，输出 Client 已生成
  - 原因: 首次迁移创建数据库表结构，后续 Task 的 API 直接读写此数据库

- [x] 创建 Prisma 客户端单例
  - 位置: `src/lib/prisma.ts`（新建）
  - 内容:
    ```typescript
    import { PrismaClient } from '@prisma/client';

    const globalForPrisma = globalThis as unknown as {
      prisma: PrismaClient | undefined;
    };

    const prisma = globalForPrisma.prisma ?? new PrismaClient();

    if (process.env.NODE_ENV !== 'production') {
      globalForPrisma.prisma = prisma;
    }

    export default prisma;
    ```
  - 原因: Next.js 开发模式下热重载会多次实例化 PrismaClient，单例模式避免连接数耗尽

- [x] 编写数据库种子脚本
  - 位置: `prisma/seed.ts`（新建）
  - 内容:
    ```typescript
    import { PrismaClient } from '@prisma/client';

    const prisma = new PrismaClient();

    async function main() {
      const resume = await prisma.resume.create({
        data: {
          name: '示例简历-前端开发',
          templateId: 'modern-simple',
          theme: JSON.stringify({ colorScheme: 'blue', spacing: 'standard', font: 'default' }),
          sections: {
            create: [
              { type: 'personal', visible: true, order: 0, data: JSON.stringify({ name: '张三', phone: '13800138000', email: 'zhangsan@example.com', location: '北京', website: '', github: '', linkedin: '' }) },
              { type: 'education', visible: true, order: 1, data: JSON.stringify([{ school: '北京大学', major: '计算机科学', degree: '本科', startDate: '2018-09', endDate: '2022-06', gpa: '', description: '' }]) },
              { type: 'work', visible: true, order: 2, data: JSON.stringify([{ company: '示例科技', position: '前端工程师', startDate: '2022-07', endDate: '', descriptions: ['负责公司核心产品的前端开发'] }]) },
              { type: 'skill', visible: true, order: 3, data: JSON.stringify({ categories: [{ name: '前端', items: ['React', 'TypeScript', 'Next.js'] }] }) },
            ],
          },
        },
        include: { sections: true },
      });
      console.log('种子数据已创建，Resume ID:', resume.id);
    }

    main()
      .catch((e) => { console.error(e); process.exit(1); })
      .finally(async () => { await prisma.$disconnect(); });
    ```
  - 在 `package.json` 中添加 prisma seed 配置:
    ```json
    "prisma": {
      "seed": "npx ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seed.ts"
    }
    ```
  - 执行: `npx prisma db seed`
  - 原因: 提供示例数据，后续 Task 的 API 和 UI 可立即使用

- [x] 替换骨架页面内容
  - 位置: `src/app/page.tsx`（覆盖 create-next-app 生成的内容）
  - 内容:
    ```typescript
    export default function Home() {
      return (
        <main className="flex h-screen items-center justify-center">
          <h1 className="text-2xl font-bold">简历构建器</h1>
        </main>
      );
    }
    ```
  - 位置: `src/app/layout.tsx`（确认存在并保留 create-next-app 生成的标准布局，将 title 改为"简历构建器"）
  - 原因: 提供最小可运行页面，Task 4-5 将在此基础上构建编辑器 UI

- [x] 配置 Vitest 测试框架
  - 位置: `vitest.config.ts`（新建，项目根目录）
  - 内容:
    ```typescript
    import { defineConfig } from 'vitest/config';
    import react from '@vitejs/plugin-react';
    import path from 'path';

    export default defineConfig({
      plugins: [react()],
      test: {
        environment: 'node',
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, './src'),
        },
      },
    });
    ```
  - 在 `package.json` 的 scripts 中添加: `"test": "vitest run", "test:watch": "vitest"`
  - 原因: 后续 Task 均需要单元测试，Vitest 与 Next.js + TypeScript 兼容性好

- [x] 为 Prisma 客户端单例和数据模型编写单元测试
  - 测试文件: `src/lib/__tests__/prisma.test.ts`
  - 测试场景:
    - prisma 实例创建: `import prisma from '@/lib/prisma'` → prisma 非 undefined 且为 PrismaClient 实例
    - 单例模式: 连续两次 import 返回同一引用（`prisma === prisma2`）
    - Resume 表 CRUD: `prisma.resume.create()` → `prisma.resume.findUnique()` → `prisma.resume.update()` → `prisma.resume.delete()`，验证 name/templateId/theme 字段正确读写
    - Section 表级联创建: 通过 `prisma.resume.create({ data: { ..., sections: { create: [...] } } })` 创建含 Section 的 Resume，验证 Section 的 type/visible/order/data 字段正确
    - Section 级联删除: 删除 Resume 后 `prisma.section.findMany()` 返回空
    - Application 表 CRUD: `prisma.application.create()` → 查询 → 更新 status → 删除，验证 company/position/status 字段正确
    - Application 级联删除: 删除 Resume 后关联 Application 一并删除
    - Resume.theme JSON 序列化: 存入 `JSON.stringify({colorScheme:'blue',spacing:'standard',font:'default'})` → 取出后 `JSON.parse()` 还原为正确对象
    - Section.data JSON 序列化: 存入各类型模块的 JSON 字符串 → 取出 parse 后结构正确
  - 运行命令: `npx vitest run src/lib/__tests__/prisma.test.ts`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证项目依赖安装完整
  - `cat package.json | grep -c '"prisma\|@prisma/client\|better-sqlite3\|zustand\|@react-pdf/renderer\|@dnd-kit/core\|vitest"'`
  - 预期: 输出 ≥ 7

- [x] 验证 Prisma 迁移已应用
  - `npx prisma migrate status 2>&1 | grep -c "applied"`
  - 预期: 输出 ≥ 1，无 pending migrations

- [x] 验证数据库表结构正确
  - `npx prisma db execute --stdin <<< "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;" 2>&1`
  - 预期: 输出包含 resumes, sections, applications 三张表

- [x] 验证种子数据存在
  - `npx prisma db execute --stdin <<< "SELECT COUNT(*) FROM resumes;" 2>&1`
  - 预期: 输出包含计数 ≥ 1

- [x] 验证 Prisma 客户端单例文件存在且导出正确
  - `grep -c "export default prisma" src/lib/prisma.ts`
  - 预期: 输出 1

- [x] 验证 Next.js 项目可构建
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证单元测试全部通过
  - `npx vitest run src/lib/__tests__/prisma.test.ts`
  - 预期: 所有测试通过，无 fail

---

### Task 2: API 路由层 — 简历与投递记录 CRUD

**背景:**
本 Task 实现简历和投递记录的完整 RESTful API，为前端编辑器、简历管理、投递记录面板提供数据接口。当前项目仅有 Prisma 数据模型和客户端单例（Task 1 产出），尚无任何 API 路由。Task 3 的 Zustand Store 和 Task 10 的简历管理/投递记录 UI 均依赖本 Task 产出的 API 端点。

**涉及文件:**
- 新建: `src/app/api/resumes/route.ts`, `src/app/api/resumes/[id]/route.ts`, `src/app/api/resumes/[id]/duplicate/route.ts`, `src/app/api/resumes/[id]/export/route.ts`, `src/app/api/applications/route.ts`, `src/app/api/applications/[id]/route.ts`, `src/app/api/__tests__/resumes.test.ts`, `src/app/api/__tests__/applications.test.ts`

**执行步骤:**

- [x] 创建简历列表与创建 API — GET/POST /api/resumes
  - 位置: `src/app/api/resumes/route.ts`（新建）
  - GET handler:
    ```typescript
    import prisma from '@/lib/prisma';
    import { NextResponse } from 'next/server';

    export async function GET() {
      const resumes = await prisma.resume.findMany({
        orderBy: { updatedAt: 'desc' },
        include: { _count: { select: { sections: true } } },
      });
      return NextResponse.json(resumes);
    }
    ```
  - POST handler — 创建简历并附带默认 sections（personal/education/work/skill/summary）:
    ```typescript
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
    ```
  - 原因: GET 返回简历列表含 sections 数量（_count），POST 创建时自动生成 5 个默认模块，前端新建简历后可直接进入编辑

- [x] 创建单个简历的读取、更新、删除 API — GET/PUT/DELETE /api/resumes/[id]
  - 位置: `src/app/api/resumes/[id]/route.ts`（新建）
  - GET handler — 获取单个简历含所有 sections:
    ```typescript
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
    ```
  - PUT handler — 更新简历的 name/templateId/theme:
    ```typescript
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
    ```
  - DELETE handler — 删除简历（Prisma schema 的 onDelete: Cascade 确保级联删除 sections 和 applications）:
    ```typescript
    export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
      await prisma.resume.delete({ where: { id: params.id } });
      return NextResponse.json({ success: true });
    }
    ```
  - 原因: 单个简历的完整 CRUD，PUT 仅更新传入字段（部分更新语义），DELETE 依赖 schema 级联删除

- [x] 创建简历复制 API — POST /api/resumes/[id]/duplicate
  - 位置: `src/app/api/resumes/[id]/duplicate/route.ts`（新建）
  - 逻辑: 读取源简历及其 sections → 创建新简历（name 加" (副本)"后缀）→ 复制所有 sections（生成新 UUID）:
    ```typescript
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
    ```
  - 原因: 针对不同岗位调整简历的核心流程是复制已有简历再修改，需完整复制 sections 数据

- [x] 创建简历导出 JSON API — GET /api/resumes/[id]/export
  - 位置: `src/app/api/resumes/[id]/export/route.ts`（新建）
  - 逻辑: 读取简历含 sections → 将 theme 和 section.data 从 JSON 字符串解析为对象 → 返回完整 JSON:
    ```typescript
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
    ```
  - 原因: 导出时将 JSON 字符串字段解析为结构化对象，方便跨设备导入和备份；version 字段为后续格式升级预留

- [x] 创建投递记录列表与创建 API — GET/POST /api/applications
  - 位置: `src/app/api/applications/route.ts`（新建）
  - GET handler — 支持 resumeId 查询参数过滤:
    ```typescript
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
    ```
  - POST handler:
    ```typescript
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
    ```
  - 原因: GET 支持 resumeId 过滤以查看某份简历的投递情况，POST 创建时关联简历

- [x] 创建投递记录的更新与删除 API — PUT/DELETE /api/applications/[id]
  - 位置: `src/app/api/applications/[id]/route.ts`（新建）
  - PUT handler — 部分更新（仅更新传入字段）:
    ```typescript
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
    ```
  - DELETE handler:
    ```typescript
    export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
      await prisma.application.delete({ where: { id: params.id } });
      return NextResponse.json({ success: true });
    }
    ```
  - 原因: 投递记录的更新主要是 status 变更（pending→interview→offer/rejected），部分更新语义避免覆盖未传字段

- [x] 为简历 API 编写单元测试
  - 测试文件: `src/app/api/__tests__/resumes.test.ts`
  - 测试场景:
    - GET /api/resumes: 无数据时返回空数组 → 创建 2 份简历后返回 2 条记录且含 _count.sections
    - POST /api/resumes: 不传 body 创建默认简历 → 返回 201 且含 5 个默认 sections（personal/education/work/skill/summary）→ 传 name/templateId 创建自定义简历
    - GET /api/resumes/[id]: 传入存在的 id 返回简历含 sections（按 order 升序）→ 传入不存在的 id 返回 404
    - PUT /api/resumes/[id]: 更新 name → 更新 templateId → 更新 theme（对象和字符串两种格式）→ 不存在的 id 抛错
    - DELETE /api/resumes/[id]: 删除后 GET 返回 404 → 关联的 sections 和 applications 一并删除
    - POST /api/resumes/[id]/duplicate: 复制后新简历 name 含"(副本)" → sections 数量与源简历一致 → 新简历 id 与源简历不同
    - GET /api/resumes/[id]/export: 返回的 theme 为解析后的对象（非字符串）→ sections[].data 为解析后的对象 → 含 exportedAt 和 version 字段
  - 运行命令: `npx vitest run src/app/api/__tests__/resumes.test.ts`
  - 预期: 所有测试通过

- [x] 为投递记录 API 编写单元测试
  - 测试文件: `src/app/api/__tests__/applications.test.ts`
  - 测试场景:
    - GET /api/applications: 无数据时返回空数组 → 创建 2 条记录后返回 2 条且含 resume.name
    - GET /api/applications?resumeId=xxx: 仅返回指定 resumeId 的记录
    - POST /api/applications: 创建完整记录 → 仅传 resumeId/company/position 创建最小记录（date 默认 now, status 默认 pending, notes 默认空）
    - PUT /api/applications/[id]: 更新 status 为 interview → 更新 notes → 更新 date
    - DELETE /api/applications/[id]: 删除后 GET 列表不再包含该记录
  - 运行命令: `npx vitest run src/app/api/__tests__/applications.test.ts`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证所有 API 路由文件存在
  - `find src/app/api -name "route.ts" | sort`
  - 预期: 输出包含 resumes/route.ts, resumes/[id]/route.ts, resumes/[id]/duplicate/route.ts, resumes/[id]/export/route.ts, applications/route.ts, applications/[id]/route.ts

- [x] 验证所有路由文件导出正确的 HTTP 方法
  - `grep -rn "export async function" src/app/api/ | grep -v __tests__`
  - 预期: 输出包含 GET, POST (resumes/route.ts); GET, PUT, DELETE (resumes/[id]/route.ts); POST (duplicate/route.ts); GET (export/route.ts); GET, POST (applications/route.ts); PUT, DELETE (applications/[id]/route.ts)

- [x] 验证所有路由文件导入 prisma 客户端
  - `grep -rn "import prisma" src/app/api/ | grep -v __tests__ | wc -l`
  - 预期: 输出 6（6 个路由文件均导入 prisma）

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证简历 API 单元测试通过
  - `npx vitest run src/app/api/__tests__/resumes.test.ts`
  - 预期: 所有测试通过

- [x] 验证投递记录 API 单元测试通过
  - `npx vitest run src/app/api/__tests__/applications.test.ts`
  - 预期: 所有测试通过

---

### Task 3: Zustand 状态管理

**背景:**
本 Task 创建前端 TypeScript 类型定义和 Zustand Store，为编辑器 UI 提供统一的状态管理层。当前项目仅有后端 API（Task 1-2 产出），前端尚无类型定义和状态管理代码。Task 4（编辑器左栏表单）、Task 5（右栏 PDF 预览）、Task 6（拖拽排序）、Task 7（排版微调）、Task 9（AI 面板）、Task 10（简历管理）均依赖本 Task 产出的类型和 Store。

**涉及文件:**
- 新建: `src/types/resume.ts`, `src/store/resume-store.ts`, `src/store/__tests__/resume-store.test.ts`

**执行步骤:**

- [x] 定义简历数据 TypeScript 类型
  - 位置: `src/types/resume.ts`（新建）
  - 内容:
    ```typescript
    // ===== 模块类型枚举 =====
    export type SectionType =
      | 'personal'
      | 'education'
      | 'work'
      | 'project'
      | 'skill'
      | 'award'
      | 'certificate'
      | 'summary'
      | 'custom';

    // ===== 主题配置 =====
    export type ColorScheme = 'blue' | 'green' | 'gray' | 'red' | 'purple' | 'black';
    export type Spacing = 'compact' | 'standard' | 'spacious';
    export type FontFamily = 'default' | 'serif' | 'mono';

    export interface ThemeConfig {
      colorScheme: ColorScheme;
      spacing: Spacing;
      font: FontFamily;
    }

    // ===== 各模块 data 结构 =====
    export interface PersonalData {
      name: string;
      phone: string;
      email: string;
      location: string;
      website: string;
      github: string;
      linkedin: string;
    }

    export interface EducationItem {
      school: string;
      major: string;
      degree: string;
      startDate: string;
      endDate: string;
      gpa: string;
      description: string;
    }

    export interface WorkItem {
      company: string;
      position: string;
      startDate: string;
      endDate: string;
      descriptions: string[];
    }

    export interface ProjectItem {
      name: string;
      role: string;
      startDate: string;
      endDate: string;
      descriptions: string[];
      link: string;
    }

    export interface SkillCategory {
      name: string;
      items: string[];
    }

    export interface SkillData {
      categories: SkillCategory[];
    }

    export interface AwardItem {
      title: string;
      issuer: string;
      date: string;
      description: string;
    }

    export interface CertificateItem {
      name: string;
      issuer: string;
      date: string;
    }

    export interface SummaryData {
      content: string;
    }

    export interface CustomItem {
      subtitle: string;
      startDate: string;
      endDate: string;
      descriptions: string[];
    }

    export interface CustomData {
      title: string;
      items: CustomItem[];
    }

    // ===== 模块 data 联合类型映射 =====
    export type SectionDataMap = {
      personal: PersonalData;
      education: EducationItem[];
      work: WorkItem[];
      project: ProjectItem[];
      skill: SkillData;
      award: AwardItem[];
      certificate: CertificateItem[];
      summary: SummaryData;
      custom: CustomData;
    };

    // ===== Section 与 Resume =====
    export interface SectionData {
      id: string;
      resumeId: string;
      type: SectionType;
      visible: boolean;
      order: number;
      data: SectionDataMap[SectionType];
    }

    export interface ResumeData {
      id: string;
      name: string;
      templateId: string;
      theme: ThemeConfig;
      sections: SectionData[];
      createdAt: string;
      updatedAt: string;
    }

    // ===== 投递记录 =====
    export type ApplicationStatus = 'pending' | 'interview' | 'offer' | 'rejected';

    export interface ApplicationData {
      id: string;
      resumeId: string;
      company: string;
      position: string;
      date: string;
      status: ApplicationStatus;
      notes: string;
    }

    // ===== API 响应类型（Prisma 返回的 JSON 字符串版本） =====
    export interface ResumeApiResponse {
      id: string;
      name: string;
      templateId: string;
      theme: string; // JSON 字符串，需 parse
      sections: SectionApiResponse[];
      createdAt: string;
      updatedAt: string;
    }

    export interface SectionApiResponse {
      id: string;
      resumeId: string;
      type: string;
      visible: boolean;
      order: number;
      data: string; // JSON 字符串，需 parse
    }

    // ===== 工具函数：API 响应 → 前端类型 =====
    export function parseResumeApiResponse(raw: ResumeApiResponse): ResumeData {
      return {
        id: raw.id,
        name: raw.name,
        templateId: raw.templateId,
        theme: JSON.parse(raw.theme),
        sections: raw.sections
          .map((s) => ({
            id: s.id,
            resumeId: s.resumeId,
            type: s.type as SectionType,
            visible: s.visible,
            order: s.order,
            data: JSON.parse(s.data),
          }))
          .sort((a, b) => a.order - b.order),
        createdAt: raw.createdAt,
        updatedAt: raw.updatedAt,
      };
    }
    ```
  - 原因: 前端类型与 Prisma 模型对应但将 JSON 字符串字段解析为结构化对象，`SectionDataMap` 提供按 SectionType 索引的 data 类型映射，`parseResumeApiResponse` 统一处理 API 响应到前端类型的转换

- [x] 创建 Zustand Store
  - 位置: `src/store/resume-store.ts`（新建）
  - 内容:
    ```typescript
    import { create } from 'zustand';
    import type {
      ResumeData,
      SectionData,
      SectionType,
      ThemeConfig,
      ResumeApiResponse,
      SectionDataMap,
    } from '@/types/resume';
    import { parseResumeApiResponse } from '@/types/resume';

    // ===== State 类型 =====
    interface ResumeState {
      resumes: ResumeData[];
      currentResumeId: string | null;
      currentResume: ResumeData | null;
      collapsedSections: Set<string>;
      activeSectionId: string | null;
      previewScale: number;
      loading: boolean;
      error: string | null;
    }

    // ===== Action 类型 =====
    interface ResumeActions {
      // 简历列表
      loadResumes: () => Promise<void>;
      // 单个简历
      loadResume: (id: string) => Promise<void>;
      createResume: (name: string, templateId?: string) => Promise<void>;
      deleteResume: (id: string) => Promise<void>;
      duplicateResume: (id: string) => Promise<void>;
      // Section 操作
      updateSection: (sectionId: string, data: Partial<SectionData>) => void;
      addSection: (type: SectionType) => void;
      removeSection: (sectionId: string) => void;
      toggleSectionVisibility: (sectionId: string) => void;
      reorderSections: (sectionIds: string[]) => void;
      // 主题与模板
      updateTheme: (theme: Partial<ThemeConfig>) => void;
      updateTemplateId: (templateId: string) => void;
      // UI 状态
      toggleCollapsed: (sectionId: string) => void;
      setActiveSection: (sectionId: string | null) => void;
      setPreviewScale: (scale: number) => void;
      // 同步到后端
      saveCurrentResume: () => Promise<void>;
    }

    type ResumeStore = ResumeState & ResumeActions;

    // ===== API 辅助 =====
    async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
      const res = await fetch(url, init);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `API error: ${res.status}`);
      }
      return res.json();
    }

    // ===== Store 创建 =====
    export const useResumeStore = create<ResumeStore>((set, get) => ({
      // --- 初始状态 ---
      resumes: [],
      currentResumeId: null,
      currentResume: null,
      collapsedSections: new Set(),
      activeSectionId: null,
      previewScale: 0.75,
      loading: false,
      error: null,

      // --- 简历列表 ---
      loadResumes: async () => {
        set({ loading: true, error: null });
        try {
          const rawList = await apiFetch<ResumeApiResponse[]>('/api/resumes');
          const resumes = rawList.map(parseResumeApiResponse);
          set({ resumes, loading: false });
        } catch (e) {
          set({ error: (e as Error).message, loading: false });
        }
      },

      // --- 单个简历 ---
      loadResume: async (id: string) => {
        set({ loading: true, error: null });
        try {
          const raw = await apiFetch<ResumeApiResponse>(`/api/resumes/${id}`);
          const currentResume = parseResumeApiResponse(raw);
          set({
            currentResume,
            currentResumeId: id,
            collapsedSections: new Set(),
            activeSectionId: currentResume.sections[0]?.id ?? null,
            loading: false,
          });
        } catch (e) {
          set({ error: (e as Error).message, loading: false });
        }
      },

      createResume: async (name: string, templateId?: string) => {
        set({ loading: true, error: null });
        try {
          const body: Record<string, string> = { name };
          if (templateId) body.templateId = templateId;
          const raw = await apiFetch<ResumeApiResponse>('/api/resumes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
          const newResume = parseResumeApiResponse(raw);
          set((state) => ({
            resumes: [newResume, ...state.resumes],
            currentResume: newResume,
            currentResumeId: newResume.id,
            collapsedSections: new Set(),
            activeSectionId: newResume.sections[0]?.id ?? null,
            loading: false,
          }));
        } catch (e) {
          set({ error: (e as Error).message, loading: false });
        }
      },

      deleteResume: async (id: string) => {
        set({ loading: true, error: null });
        try {
          await apiFetch(`/api/resumes/${id}`, { method: 'DELETE' });
          set((state) => {
            const resumes = state.resumes.filter((r) => r.id !== id);
            const isCurrent = state.currentResumeId === id;
            return {
              resumes,
              currentResume: isCurrent ? null : state.currentResume,
              currentResumeId: isCurrent ? null : state.currentResumeId,
              activeSectionId: isCurrent ? null : state.activeSectionId,
              collapsedSections: isCurrent ? new Set() : state.collapsedSections,
              loading: false,
            };
          });
        } catch (e) {
          set({ error: (e as Error).message, loading: false });
        }
      },

      duplicateResume: async (id: string) => {
        set({ loading: true, error: null });
        try {
          const raw = await apiFetch<ResumeApiResponse>(`/api/resumes/${id}/duplicate`, {
            method: 'POST',
          });
          const duplicated = parseResumeApiResponse(raw);
          set((state) => ({
            resumes: [duplicated, ...state.resumes],
            loading: false,
          }));
        } catch (e) {
          set({ error: (e as Error).message, loading: false });
        }
      },

      // --- Section 操作（乐观更新，不立即同步后端） ---
      updateSection: (sectionId: string, data: Partial<SectionData>) => {
        set((state) => {
          if (!state.currentResume) return state;
          const sections = state.currentResume.sections.map((s) =>
            s.id === sectionId ? { ...s, ...data } : s
          );
          return { currentResume: { ...state.currentResume, sections } };
        });
      },

      addSection: (type: SectionType) => {
        set((state) => {
          if (!state.currentResume) return state;
          const maxOrder = state.currentResume.sections.reduce(
            (max, s) => Math.max(max, s.order),
            -1
          );
          const newSection: SectionData = {
            id: crypto.randomUUID(),
            resumeId: state.currentResume.id,
            type,
            visible: true,
            order: maxOrder + 1,
            data: getDefaultSectionData(type),
          };
          return {
            currentResume: {
              ...state.currentResume,
              sections: [...state.currentResume.sections, newSection],
            },
            activeSectionId: newSection.id,
          };
        });
      },

      removeSection: (sectionId: string) => {
        set((state) => {
          if (!state.currentResume) return state;
          const sections = state.currentResume.sections
            .filter((s) => s.id !== sectionId)
            .map((s, i) => ({ ...s, order: i }));
          const collapsedSections = new Set(state.collapsedSections);
          collapsedSections.delete(sectionId);
          return {
            currentResume: { ...state.currentResume, sections },
            collapsedSections,
            activeSectionId:
              state.activeSectionId === sectionId
                ? sections[0]?.id ?? null
                : state.activeSectionId,
          };
        });
      },

      toggleSectionVisibility: (sectionId: string) => {
        set((state) => {
          if (!state.currentResume) return state;
          const sections = state.currentResume.sections.map((s) =>
            s.id === sectionId ? { ...s, visible: !s.visible } : s
          );
          return { currentResume: { ...state.currentResume, sections } };
        });
      },

      reorderSections: (sectionIds: string[]) => {
        set((state) => {
          if (!state.currentResume) return state;
          const sectionMap = new Map(state.currentResume.sections.map((s) => [s.id, s]));
          const sections = sectionIds
            .map((id, i) => {
              const s = sectionMap.get(id);
              return s ? { ...s, order: i } : null;
            })
            .filter((s): s is SectionData => s !== null);
          return { currentResume: { ...state.currentResume, sections } };
        });
      },

      // --- 主题与模板 ---
      updateTheme: (theme: Partial<ThemeConfig>) => {
        set((state) => {
          if (!state.currentResume) return state;
          return {
            currentResume: {
              ...state.currentResume,
              theme: { ...state.currentResume.theme, ...theme },
            },
          };
        });
      },

      updateTemplateId: (templateId: string) => {
        set((state) => {
          if (!state.currentResume) return state;
          return {
            currentResume: { ...state.currentResume, templateId },
          };
        });
      },

      // --- UI 状态 ---
      toggleCollapsed: (sectionId: string) => {
        set((state) => {
          const next = new Set(state.collapsedSections);
          if (next.has(sectionId)) {
            next.delete(sectionId);
          } else {
            next.add(sectionId);
          }
          return { collapsedSections: next };
        });
      },

      setActiveSection: (sectionId: string | null) => {
        set({ activeSectionId: sectionId });
      },

      setPreviewScale: (scale: number) => {
        set({ previewScale: scale });
      },

      // --- 同步到后端 ---
      saveCurrentResume: async () => {
        const { currentResume } = get();
        if (!currentResume) return;
        try {
          const body = {
            name: currentResume.name,
            templateId: currentResume.templateId,
            theme: JSON.stringify(currentResume.theme),
          };
          await apiFetch(`/api/resumes/${currentResume.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        } catch (e) {
          set({ error: (e as Error).message });
        }
      },
    }));

    // ===== 默认 Section data 工厂 =====
    function getDefaultSectionData(type: SectionType): SectionDataMap[SectionType] {
      const defaults: Record<SectionType, unknown> = {
        personal: { name: '', phone: '', email: '', location: '', website: '', github: '', linkedin: '' },
        education: [],
        work: [],
        project: [],
        skill: { categories: [] },
        award: [],
        certificate: [],
        summary: { content: '' },
        custom: { title: '', items: [] },
      };
      return defaults[type] as SectionDataMap[SectionType];
    }
    ```
  - 原因: Store 分为数据状态（resumes/currentResume）、UI 状态（collapsedSections/activeSectionId/previewScale）、加载状态（loading/error）三类；Section 操作采用乐观更新策略（先更新本地状态，saveCurrentResume 统一同步后端），避免每次编辑都触发 API 请求；addSection 使用 crypto.randomUUID() 生成临时 ID，removeSection 后自动重排 order；reorderSections 接收有序 ID 数组重建 sections

- [x] 为类型定义和 Store 编写单元测试
  - 测试文件: `src/store/__tests__/resume-store.test.ts`
  - 测试场景:
    - parseResumeApiResponse: 传入含 JSON 字符串 theme/data 的 API 响应 → 返回解析后的 ResumeData，theme 为 ThemeConfig 对象，sections[].data 为结构化对象，sections 按 order 升序排列
    - parseResumeApiResponse: sections 为空数组 → 返回空 sections
    - Store 初始状态: resumes 为空数组，currentResumeId 为 null，currentResume 为 null，collapsedSections 为空 Set，activeSectionId 为 null，previewScale 为 0.75，loading 为 false，error 为 null
    - updateSection: 修改已有 section 的 data → currentResume.sections 中对应 section 的 data 更新，其他 section 不变
    - updateSection: currentResume 为 null 时调用 → 状态不变
    - addSection: 添加 type='project' 的 section → currentResume.sections 末尾新增一个 section，type 为 'project'，order 为最大 order+1，data 为默认空结构，activeSectionId 切换到新 section
    - removeSection: 删除一个 section → 该 section 从 sections 中移除，剩余 sections 的 order 从 0 重新编号，collapsedSections 中移除该 id，若删除的是 activeSectionId 则切换到第一个 section
    - toggleSectionVisibility: 切换 visible → 该 section 的 visible 取反
    - reorderSections: 传入 [id3, id1, id2] → sections 按此顺序重排，order 分别为 0,1,2
    - updateTheme: 传入 { colorScheme: 'red' } → currentResume.theme.colorScheme 变为 'red'，其他 theme 字段不变
    - updateTemplateId: 传入 'classic-business' → currentResume.templateId 变为 'classic-business'
    - toggleCollapsed: 首次调用某 sectionId → collapsedSections 包含该 id；再次调用 → collapsedSections 不包含该 id
    - setActiveSection: 传入 sectionId → activeSectionId 更新；传入 null → activeSectionId 为 null
    - setPreviewScale: 传入 0.5 → previewScale 变为 0.5
    - getDefaultSectionData: 传入每种 SectionType → 返回对应类型的默认空数据结构（personal 为含空字符串字段的对象，education/work/project/award/certificate 为空数组，skill 为 {categories:[]}，summary 为 {content:''}，custom 为 {title:'',items:[]}）
  - 运行命令: `npx vitest run src/store/__tests__/resume-store.test.ts`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证类型定义文件存在且导出完整
  - `grep -c "export" src/types/resume.ts`
  - 预期: 输出 ≥ 15（含类型、接口、函数导出）

- [x] 验证 Store 文件存在且导出 useResumeStore
  - `grep -c "export const useResumeStore" src/store/resume-store.ts`
  - 预期: 输出 1

- [x] 验证 Store 包含所有必需 action 方法
  - `grep -c "loadResumes\|loadResume\|createResume\|deleteResume\|duplicateResume\|updateSection\|addSection\|removeSection\|toggleSectionVisibility\|reorderSections\|updateTheme\|updateTemplateId\|toggleCollapsed\|setActiveSection\|setPreviewScale\|saveCurrentResume" src/store/resume-store.ts`
  - 预期: 输出 ≥ 16（每个 action 至少出现一次定义）

- [x] 验证类型定义包含所有 SectionType
  - `grep -c "'personal'\|'education'\|'work'\|'project'\|'skill'\|'award'\|'certificate'\|'summary'\|'custom'" src/types/resume.ts`
  - 预期: 输出 ≥ 9

- [x] 验证 parseResumeApiResponse 函数存在
  - `grep -c "export function parseResumeApiResponse" src/types/resume.ts`
  - 预期: 输出 1

- [x] 验证 TypeScript 编译无错误
  - `npx tsc --noEmit --pretty 2>&1 | tail -5`
  - 预期: 无错误输出

- [x] 验证单元测试全部通过
  - `npx vitest run src/store/__tests__/resume-store.test.ts`
  - 预期: 所有测试通过

---

### Task 4: 编辑器左栏 — 模块表单组件

**背景:**
本 Task 实现编辑器左栏的全部表单编辑组件，用户通过这些表单填写和修改简历各模块内容（个人信息、教育经历、工作经历等），是编辑器的核心交互入口。当前项目仅有骨架页面（Task 1 产出）和 Zustand Store（Task 3 产出），尚无任何编辑器 UI 组件。Task 5（右栏 PDF 预览）依赖本 Task 产出的表单数据通过 Store 驱动预览更新，Task 6（拖拽排序）依赖本 Task 产出的 SectionContainer 组件进行拖拽集成。

**涉及文件:**
- 新建: `src/components/editor/EditorLeft.tsx`, `src/components/editor/SectionContainer.tsx`, `src/components/editor/FormField.tsx`, `src/hooks/useDebouncedCallback.ts`, `src/components/editor/sections/PersonalForm.tsx`, `src/components/editor/sections/EducationForm.tsx`, `src/components/editor/sections/WorkForm.tsx`, `src/components/editor/sections/ProjectForm.tsx`, `src/components/editor/sections/SkillForm.tsx`, `src/components/editor/sections/AwardForm.tsx`, `src/components/editor/sections/CertificateForm.tsx`, `src/components/editor/sections/SummaryForm.tsx`, `src/components/editor/sections/CustomForm.tsx`, `src/components/editor/sections/AddSectionButton.tsx`, `src/components/editor/sections/index.ts`, `src/components/editor/__tests__/SectionContainer.test.tsx`, `src/components/editor/__tests__/forms.test.tsx`
- 修改: `src/app/page.tsx`（替换骨架页面为编辑器布局）

**执行步骤:**

- [x] 创建通用表单输入组件
  - 位置: `src/components/editor/FormField.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useDebouncedCallback } from '@/hooks/useDebouncedCallback';

    interface FormFieldProps {
      label: string;
      value: string;
      onChange: (value: string) => void;
      type?: 'text' | 'textarea';
      placeholder?: string;
      debounceMs?: number;
    }

    export function FormField({
      label, value, onChange, type = 'text', placeholder, debounceMs = 300,
    }: FormFieldProps) {
      const debouncedOnChange = useDebouncedCallback(onChange, debounceMs);
      const handleChange = type === 'textarea'
        ? (e: React.ChangeEvent<HTMLTextAreaElement>) => debouncedOnChange(e.target.value)
        : (e: React.ChangeEvent<HTMLInputElement>) => debouncedOnChange(e.target.value);

      return (
        <div className="mb-3">
          <label className="block text-sm font-medium text-gray-700 mb-1">{label}</label>
          {type === 'textarea' ? (
            <textarea
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
              value={value}
              onChange={handleChange}
              placeholder={placeholder}
              rows={3}
            />
          ) : (
            <input
              className="w-full border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
              type="text"
              value={value}
              onChange={handleChange}
              placeholder={placeholder}
            />
          )}
        </div>
      );
    }
    ```
  - 原因: 所有表单组件共享相同的输入框样式和 debounce 逻辑，抽取公共组件避免重复代码

- [x] 创建 debounce Hook
  - 位置: `src/hooks/useDebouncedCallback.ts`（新建）
  - 内容:
    ```typescript
    import { useCallback, useRef } from 'react';

    export function useDebouncedCallback<T extends (...args: unknown[]) => void>(
      callback: T,
      delay: number,
    ): T {
      const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
      return useCallback(
        ((...args: unknown[]) => {
          if (timerRef.current) clearTimeout(timerRef.current);
          timerRef.current = setTimeout(() => callback(...args), delay);
        }) as T,
        [callback, delay],
      );
    }
    ```
  - 原因: spec-design.md 要求编辑后 300ms 内预览更新，debounce Hook 统一实现防抖逻辑，所有表单组件复用

- [x] 创建 SectionContainer 可折叠容器组件
  - 位置: `src/components/editor/SectionContainer.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    type SectionType = import('@/types/resume').SectionType;

    const SECTION_TITLES: Record<SectionType, string> = {
      personal: '个人信息',
      education: '教育经历',
      work: '工作经历',
      project: '项目经历',
      skill: '技能',
      award: '奖项',
      certificate: '证书',
      summary: '摘要',
      custom: '自定义',
    };

    interface SectionContainerProps {
      sectionId: string;
      sectionType: SectionType;
      customTitle?: string;
      visible: boolean;
      children: React.ReactNode;
    }

    export function SectionContainer({
      sectionId, sectionType, customTitle, visible, children,
    }: SectionContainerProps) {
      const collapsed = useResumeStore((s) => s.collapsedSections.has(sectionId));
      const toggleCollapsed = useResumeStore((s) => s.toggleCollapsed);
      const toggleVisibility = useResumeStore((s) => s.toggleSectionVisibility);
      const removeSection = useResumeStore((s) => s.removeSection);

      const isCollapsed = collapsed;
      const title = customTitle || SECTION_TITLES[sectionType];
      const canDelete = sectionType !== 'personal'; // personal 模块不可删除

      return (
        <div className={`border border-gray-200 rounded-lg mb-3 ${!visible ? 'opacity-50' : ''}`}>
          <div className="flex items-center justify-between px-3 py-2 bg-gray-50 rounded-t-lg">
            <button
              className="flex items-center gap-2 text-sm font-medium text-gray-800 hover:text-blue-600"
              onClick={() => toggleCollapsed(sectionId)}
            >
              <span className={`transition-transform ${isCollapsed ? '' : 'rotate-90'}`}>▶</span>
              {title}
            </button>
            <div className="flex items-center gap-2">
              <button
                className="text-xs text-gray-500 hover:text-gray-700"
                onClick={() => toggleVisibility(sectionId)}
                title={visible ? '隐藏此模块' : '显示此模块'}
              >
                {visible ? '👁' : '👁‍🗨'}
              </button>
              {canDelete && (
                <button
                  className="text-xs text-red-400 hover:text-red-600"
                  onClick={() => removeSection(sectionId)}
                  title="删除此模块"
                >
                  ✕
                </button>
              )}
            </div>
          </div>
          {!isCollapsed && visible && (
            <div className="px-3 py-3">
              {children}
            </div>
          )}
        </div>
      );
    }
    ```
  - 原因: SectionContainer 是所有模块表单的统一外壳，提供折叠/展开、显隐切换、删除功能；personal 模块不可删除（简历必须有个人信息）；折叠状态通过 Store 的 collapsedSections 管理

- [x] 创建 PersonalForm 个人信息表单
  - 位置: `src/components/editor/sections/PersonalForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { PersonalData, SectionData } from '@/types/resume';

    interface PersonalFormProps {
      sectionId: string;
      data: PersonalData;
    }

    export function PersonalForm({ sectionId, data }: PersonalFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const update = (field: keyof PersonalData, value: string) => {
        updateSection(sectionId, { data: { ...data, [field]: value } } as Partial<SectionData>);
      };

      return (
        <div>
          <FormField label="姓名" value={data.name} onChange={(v) => update('name', v)} placeholder="张三" />
          <FormField label="电话" value={data.phone} onChange={(v) => update('phone', v)} placeholder="13800138000" />
          <FormField label="邮箱" value={data.email} onChange={(v) => update('email', v)} placeholder="zhangsan@example.com" />
          <FormField label="所在地" value={data.location} onChange={(v) => update('location', v)} placeholder="北京" />
          <FormField label="网站" value={data.website} onChange={(v) => update('website', v)} placeholder="https://example.com" />
          <FormField label="GitHub" value={data.github} onChange={(v) => update('github', v)} placeholder="github.com/username" />
          <FormField label="LinkedIn" value={data.linkedin} onChange={(v) => update('linkedin', v)} placeholder="linkedin.com/in/username" />
        </div>
      );
    }
    ```
  - 原因: PersonalData 为单对象结构（非数组），7 个字段均为文本输入，通过 updateSection 更新整个 data 对象

- [x] 创建 EducationForm 教育经历表单
  - 位置: `src/components/editor/sections/EducationForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { EducationItem, SectionData } from '@/types/resume';

    interface EducationFormProps {
      sectionId: string;
      data: EducationItem[];
    }

    const EMPTY_EDUCATION: EducationItem = {
      school: '', major: '', degree: '', startDate: '', endDate: '', gpa: '', description: '',
    };

    export function EducationForm({ sectionId, data }: EducationFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const updateItem = (index: number, field: keyof EducationItem, value: string) => {
        const items = [...data];
        items[index] = { ...items[index], [field]: value };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const addItem = () => {
        updateSection(sectionId, { data: [...data, { ...EMPTY_EDUCATION }] } as Partial<SectionData>);
      };

      const removeItem = (index: number) => {
        const items = data.filter((_, i) => i !== index);
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      return (
        <div>
          {data.map((item, index) => (
            <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-500">教育经历 #{index + 1}</span>
                <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
              </div>
              <FormField label="学校" value={item.school} onChange={(v) => updateItem(index, 'school', v)} />
              <FormField label="专业" value={item.major} onChange={(v) => updateItem(index, 'major', v)} />
              <FormField label="学位" value={item.degree} onChange={(v) => updateItem(index, 'degree', v)} placeholder="本科/硕士/博士" />
              <div className="grid grid-cols-2 gap-2">
                <FormField label="开始日期" value={item.startDate} onChange={(v) => updateItem(index, 'startDate', v)} placeholder="2020-09" />
                <FormField label="结束日期" value={item.endDate} onChange={(v) => updateItem(index, 'endDate', v)} placeholder="2024-06" />
              </div>
              <FormField label="GPA" value={item.gpa} onChange={(v) => updateItem(index, 'gpa', v)} placeholder="3.8/4.0" />
              <FormField label="描述" value={item.description} onChange={(v) => updateItem(index, 'description', v)} type="textarea" />
            </div>
          ))}
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
            onClick={addItem}
          >
            + 添加教育经历
          </button>
        </div>
      );
    }
    ```
  - 原因: EducationItem 为数组结构，每项含 7 个字段，支持增删条目；日期字段使用双列布局节省空间

- [x] 创建 WorkForm 工作经历表单
  - 位置: `src/components/editor/sections/WorkForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { WorkItem, SectionData } from '@/types/resume';

    interface WorkFormProps {
      sectionId: string;
      data: WorkItem[];
    }

    const EMPTY_WORK: WorkItem = {
      company: '', position: '', startDate: '', endDate: '', descriptions: [''],
    };

    export function WorkForm({ sectionId, data }: WorkFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const updateItem = (index: number, field: keyof WorkItem, value: stringOrArray: string | string[]) => {
        const items = [...data];
        items[index] = { ...items[index], [field]: stringOrArray };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const updateDescription = (itemIndex: number, descIndex: number, value: string) => {
        const items = [...data];
        const descriptions = [...items[itemIndex].descriptions];
        descriptions[descIndex] = value;
        items[itemIndex] = { ...items[itemIndex], descriptions };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const addDescription = (itemIndex: number) => {
        const items = [...data];
        items[itemIndex] = { ...items[itemIndex], descriptions: [...items[itemIndex].descriptions, ''] };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const removeDescription = (itemIndex: number, descIndex: number) => {
        const items = [...data];
        const descriptions = items[itemIndex].descriptions.filter((_, i) => i !== descIndex);
        items[itemIndex] = { ...items[itemIndex], descriptions };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const addItem = () => {
        updateSection(sectionId, { data: [...data, { ...EMPTY_WORK }] } as Partial<SectionData>);
      };

      const removeItem = (index: number) => {
        const items = data.filter((_, i) => i !== index);
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      return (
        <div>
          {data.map((item, index) => (
            <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-500">工作经历 #{index + 1}</span>
                <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
              </div>
              <FormField label="公司" value={item.company} onChange={(v) => updateItem(index, 'company', v)} />
              <FormField label="职位" value={item.position} onChange={(v) => updateItem(index, 'position', v)} />
              <div className="grid grid-cols-2 gap-2">
                <FormField label="开始日期" value={item.startDate} onChange={(v) => updateItem(index, 'startDate', v)} placeholder="2022-07" />
                <FormField label="结束日期" value={item.endDate} onChange={(v) => updateItem(index, 'endDate', v)} placeholder="至今" />
              </div>
              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-700 mb-1">工作描述</label>
                {item.descriptions.map((desc, descIndex) => (
                  <div key={descIndex} className="flex gap-1 mb-1">
                    <input
                      className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={desc}
                      onChange={(e) => updateDescription(index, descIndex, e.target.value)}
                      placeholder="负责..."
                    />
                    <button
                      className="text-xs text-red-400 hover:text-red-600 px-1"
                      onClick={() => removeDescription(index, descIndex)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  className="text-xs text-blue-600 hover:text-blue-800"
                  onClick={() => addDescription(index)}
                >
                  + 添加描述
                </button>
              </div>
            </div>
          ))}
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
            onClick={addItem}
          >
            + 添加工作经历
          </button>
        </div>
      );
    }
    ```
  - 原因: WorkItem 的 descriptions 为 string[] 数组，需要支持增删描述条目；描述条目使用行内输入框+删除按钮布局，方便快速编辑

- [x] 创建 ProjectForm 项目经历表单
  - 位置: `src/components/editor/sections/ProjectForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { ProjectItem, SectionData } from '@/types/resume';

    interface ProjectFormProps {
      sectionId: string;
      data: ProjectItem[];
    }

    const EMPTY_PROJECT: ProjectItem = {
      name: '', role: '', startDate: '', endDate: '', descriptions: [''], link: '',
    };

    export function ProjectForm({ sectionId, data }: ProjectFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const updateItem = (index: number, field: keyof ProjectItem, stringOrArray: string | string[]) => {
        const items = [...data];
        items[index] = { ...items[index], [field]: stringOrArray };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const updateDescription = (itemIndex: number, descIndex: number, value: string) => {
        const items = [...data];
        const descriptions = [...items[itemIndex].descriptions];
        descriptions[descIndex] = value;
        items[itemIndex] = { ...items[itemIndex], descriptions };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const addDescription = (itemIndex: number) => {
        const items = [...data];
        items[itemIndex] = { ...items[itemIndex], descriptions: [...items[itemIndex].descriptions, ''] };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const removeDescription = (itemIndex: number, descIndex: number) => {
        const items = [...data];
        const descriptions = items[itemIndex].descriptions.filter((_, i) => i !== descIndex);
        items[itemIndex] = { ...items[itemIndex], descriptions };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const addItem = () => {
        updateSection(sectionId, { data: [...data, { ...EMPTY_PROJECT }] } as Partial<SectionData>);
      };

      const removeItem = (index: number) => {
        const items = data.filter((_, i) => i !== index);
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      return (
        <div>
          {data.map((item, index) => (
            <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-500">项目经历 #{index + 1}</span>
                <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
              </div>
              <FormField label="项目名称" value={item.name} onChange={(v) => updateItem(index, 'name', v)} />
              <FormField label="角色" value={item.role} onChange={(v) => updateItem(index, 'role', v)} placeholder="前端负责人" />
              <div className="grid grid-cols-2 gap-2">
                <FormField label="开始日期" value={item.startDate} onChange={(v) => updateItem(index, 'startDate', v)} />
                <FormField label="结束日期" value={item.endDate} onChange={(v) => updateItem(index, 'endDate', v)} />
              </div>
              <FormField label="项目链接" value={item.link} onChange={(v) => updateItem(index, 'link', v)} placeholder="https://github.com/..." />
              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-700 mb-1">项目描述</label>
                {item.descriptions.map((desc, descIndex) => (
                  <div key={descIndex} className="flex gap-1 mb-1">
                    <input
                      className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={desc}
                      onChange={(e) => updateDescription(index, descIndex, e.target.value)}
                      placeholder="负责..."
                    />
                    <button
                      className="text-xs text-red-400 hover:text-red-600 px-1"
                      onClick={() => removeDescription(index, descIndex)}
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  className="text-xs text-blue-600 hover:text-blue-800"
                  onClick={() => addDescription(index)}
                >
                  + 添加描述
                </button>
              </div>
            </div>
          ))}
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
            onClick={addItem}
          >
            + 添加项目经历
          </button>
        </div>
      );
    }
    ```
  - 原因: ProjectForm 结构类似 WorkForm，额外含 name（项目名）、role（角色）、link（链接）三个字段；descriptions 的增删逻辑与 WorkForm 一致

- [x] 创建 SkillForm 技能表单
  - 位置: `src/components/editor/sections/SkillForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import type { SkillData, SkillCategory, SectionData } from '@/types/resume';

    interface SkillFormProps {
      sectionId: string;
      data: SkillData;
    }

    export function SkillForm({ sectionId, data }: SkillFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const updateCategoryName = (catIndex: number, name: string) => {
        const categories = [...data.categories];
        categories[catIndex] = { ...categories[catIndex], name };
        updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
      };

      const updateSkillItem = (catIndex: number, itemIndex: number, value: string) => {
        const categories = [...data.categories];
        const items = [...categories[catIndex].items];
        items[itemIndex] = value;
        categories[catIndex] = { ...categories[catIndex], items };
        updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
      };

      const addSkillItem = (catIndex: number) => {
        const categories = [...data.categories];
        categories[catIndex] = { ...categories[catIndex], items: [...categories[catIndex].items, ''] };
        updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
      };

      const removeSkillItem = (catIndex: number, itemIndex: number) => {
        const categories = [...data.categories];
        const items = categories[catIndex].items.filter((_, i) => i !== itemIndex);
        categories[catIndex] = { ...categories[catIndex], items };
        updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
      };

      const addCategory = () => {
        const categories = [...data.categories, { name: '', items: [''] }];
        updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
      };

      const removeCategory = (catIndex: number) => {
        const categories = data.categories.filter((_, i) => i !== catIndex);
        updateSection(sectionId, { data: { categories } } as Partial<SectionData>);
      };

      return (
        <div>
          {data.categories.map((cat, catIndex) => (
            <div key={catIndex} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
              <div className="flex justify-between items-center mb-2">
                <input
                  className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm font-medium focus:outline-none focus:ring-1 focus:ring-blue-500"
                  value={cat.name}
                  onChange={(e) => updateCategoryName(catIndex, e.target.value)}
                  placeholder="分类名称（如：前端、后端、工具）"
                />
                <button className="text-xs text-red-400 hover:text-red-600 ml-2" onClick={() => removeCategory(catIndex)}>删除分类</button>
              </div>
              {cat.items.map((item, itemIndex) => (
                <div key={itemIndex} className="flex gap-1 mb-1 ml-2">
                  <input
                    className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                    value={item}
                    onChange={(e) => updateSkillItem(catIndex, itemIndex, e.target.value)}
                    placeholder="技能名称"
                  />
                  <button className="text-xs text-red-400 hover:text-red-600 px-1" onClick={() => removeSkillItem(catIndex, itemIndex)}>✕</button>
                </div>
              ))}
              <button className="text-xs text-blue-600 hover:text-blue-800 ml-2" onClick={() => addSkillItem(catIndex)}>+ 添加技能</button>
            </div>
          ))}
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
            onClick={addCategory}
          >
            + 添加技能分类
          </button>
        </div>
      );
    }
    ```
  - 原因: SkillData 为嵌套结构（categories 数组，每类含 items 数组），需要两级增删操作；分类名称使用行内输入框而非单独 FormField，节省空间

- [x] 创建 AwardForm 奖项表单
  - 位置: `src/components/editor/sections/AwardForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { AwardItem, SectionData } from '@/types/resume';

    interface AwardFormProps {
      sectionId: string;
      data: AwardItem[];
    }

    const EMPTY_AWARD: AwardItem = { title: '', issuer: '', date: '', description: '' };

    export function AwardForm({ sectionId, data }: AwardFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const updateItem = (index: number, field: keyof AwardItem, value: string) => {
        const items = [...data];
        items[index] = { ...items[index], [field]: value };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const addItem = () => {
        updateSection(sectionId, { data: [...data, { ...EMPTY_AWARD }] } as Partial<SectionData>);
      };

      const removeItem = (index: number) => {
        const items = data.filter((_, i) => i !== index);
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      return (
        <div>
          {data.map((item, index) => (
            <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-500">奖项 #{index + 1}</span>
                <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
              </div>
              <FormField label="奖项名称" value={item.title} onChange={(v) => updateItem(index, 'title', v)} />
              <FormField label="颁发机构" value={item.issuer} onChange={(v) => updateItem(index, 'issuer', v)} />
              <FormField label="日期" value={item.date} onChange={(v) => updateItem(index, 'date', v)} placeholder="2023-06" />
              <FormField label="描述" value={item.description} onChange={(v) => updateItem(index, 'description', v)} type="textarea" />
            </div>
          ))}
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
            onClick={addItem}
          >
            + 添加奖项
          </button>
        </div>
      );
    }
    ```
  - 原因: AwardItem 为数组结构，4 个字段，标准增删模式

- [x] 创建 CertificateForm 证书表单
  - 位置: `src/components/editor/sections/CertificateForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { CertificateItem, SectionData } from '@/types/resume';

    interface CertificateFormProps {
      sectionId: string;
      data: CertificateItem[];
    }

    const EMPTY_CERTIFICATE: CertificateItem = { name: '', issuer: '', date: '' };

    export function CertificateForm({ sectionId, data }: CertificateFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const updateItem = (index: number, field: keyof CertificateItem, value: string) => {
        const items = [...data];
        items[index] = { ...items[index], [field]: value };
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      const addItem = () => {
        updateSection(sectionId, { data: [...data, { ...EMPTY_CERTIFICATE }] } as Partial<SectionData>);
      };

      const removeItem = (index: number) => {
        const items = data.filter((_, i) => i !== index);
        updateSection(sectionId, { data: items } as Partial<SectionData>);
      };

      return (
        <div>
          {data.map((item, index) => (
            <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-500">证书 #{index + 1}</span>
                <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
              </div>
              <FormField label="证书名称" value={item.name} onChange={(v) => updateItem(index, 'name', v)} />
              <FormField label="颁发机构" value={item.issuer} onChange={(v) => updateItem(index, 'issuer', v)} />
              <FormField label="日期" value={item.date} onChange={(v) => updateItem(index, 'date', v)} placeholder="2023-06" />
            </div>
          ))}
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
            onClick={addItem}
          >
            + 添加证书
          </button>
        </div>
      );
    }
    ```
  - 原因: CertificateItem 为数组结构，3 个字段（最简模块），标准增删模式

- [x] 创建 SummaryForm 摘要表单
  - 位置: `src/components/editor/sections/SummaryForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { SummaryData, SectionData } from '@/types/resume';

    interface SummaryFormProps {
      sectionId: string;
      data: SummaryData;
    }

    export function SummaryForm({ sectionId, data }: SummaryFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const update = (value: string) => {
        updateSection(sectionId, { data: { content: value } } as Partial<SectionData>);
      };

      return (
        <div>
          <FormField
            label="个人摘要"
            value={data.content}
            onChange={update}
            type="textarea"
            placeholder="简要描述你的专业背景、核心优势和职业目标..."
          />
        </div>
      );
    }
    ```
  - 原因: SummaryData 为单对象结构，仅含 content 字段，使用 textarea 输入

- [x] 创建 CustomForm 自定义模块表单
  - 位置: `src/components/editor/sections/CustomForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { FormField } from '../FormField';
    import { useResumeStore } from '@/store/resume-store';
    import type { CustomData, CustomItem, SectionData } from '@/types/resume';

    interface CustomFormProps {
      sectionId: string;
      data: CustomData;
    }

    const EMPTY_CUSTOM_ITEM: CustomItem = {
      subtitle: '', startDate: '', endDate: '', descriptions: [''],
    };

    export function CustomForm({ sectionId, data }: CustomFormProps) {
      const updateSection = useResumeStore((s) => s.updateSection);

      const updateTitle = (title: string) => {
        updateSection(sectionId, { data: { ...data, title } } as Partial<SectionData>);
      };

      const updateItem = (index: number, field: keyof CustomItem, stringOrArray: string | string[]) => {
        const items = [...data.items];
        items[index] = { ...items[index], [field]: stringOrArray };
        updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
      };

      const updateDescription = (itemIndex: number, descIndex: number, value: string) => {
        const items = [...data.items];
        const descriptions = [...items[itemIndex].descriptions];
        descriptions[descIndex] = value;
        items[itemIndex] = { ...items[itemIndex], descriptions };
        updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
      };

      const addDescription = (itemIndex: number) => {
        const items = [...data.items];
        items[itemIndex] = { ...items[itemIndex], descriptions: [...items[itemIndex].descriptions, ''] };
        updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
      };

      const removeDescription = (itemIndex: number, descIndex: number) => {
        const items = [...data.items];
        const descriptions = items[itemIndex].descriptions.filter((_, i) => i !== descIndex);
        items[itemIndex] = { ...items[itemIndex], descriptions };
        updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
      };

      const addItem = () => {
        updateSection(sectionId, { data: { ...data, items: [...data.items, { ...EMPTY_CUSTOM_ITEM }] } } as Partial<SectionData>);
      };

      const removeItem = (index: number) => {
        const items = data.items.filter((_, i) => i !== index);
        updateSection(sectionId, { data: { ...data, items } } as Partial<SectionData>);
      };

      return (
        <div>
          <FormField label="模块标题" value={data.title} onChange={updateTitle} placeholder="自定义模块名称" />
          {data.items.map((item, index) => (
            <div key={index} className="mb-4 pb-4 border-b border-gray-100 last:border-b-0">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs text-gray-500">条目 #{index + 1}</span>
                <button className="text-xs text-red-400 hover:text-red-600" onClick={() => removeItem(index)}>删除</button>
              </div>
              <FormField label="标题" value={item.subtitle} onChange={(v) => updateItem(index, 'subtitle', v)} />
              <div className="grid grid-cols-2 gap-2">
                <FormField label="开始日期" value={item.startDate} onChange={(v) => updateItem(index, 'startDate', v)} />
                <FormField label="结束日期" value={item.endDate} onChange={(v) => updateItem(index, 'endDate', v)} />
              </div>
              <div className="mb-3">
                <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                {item.descriptions.map((desc, descIndex) => (
                  <div key={descIndex} className="flex gap-1 mb-1">
                    <input
                      className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={desc}
                      onChange={(e) => updateDescription(index, descIndex, e.target.value)}
                      placeholder="描述内容..."
                    />
                    <button className="text-xs text-red-400 hover:text-red-600 px-1" onClick={() => removeDescription(index, descIndex)}>✕</button>
                  </div>
                ))}
                <button className="text-xs text-blue-600 hover:text-blue-800" onClick={() => addDescription(index)}>+ 添加描述</button>
              </div>
            </div>
          ))}
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded hover:bg-blue-50"
            onClick={addItem}
          >
            + 添加条目
          </button>
        </div>
      );
    }
    ```
  - 原因: CustomData 含自定义 title + items 数组，items 结构类似 WorkItem（含 descriptions 数组），但标题由用户自定义；SectionContainer 的 customTitle 读取 data.title 显示

- [x] 创建 AddSectionButton 添加模块按钮
  - 位置: `src/components/editor/sections/AddSectionButton.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState } from 'react';
    import { useResumeStore } from '@/store/resume-store';
    import type { SectionType } from '@/types/resume';

    const ADDABLE_SECTIONS: { type: SectionType; label: string }[] = [
      { type: 'education', label: '教育经历' },
      { type: 'work', label: '工作经历' },
      { type: 'project', label: '项目经历' },
      { type: 'skill', label: '技能' },
      { type: 'award', label: '奖项' },
      { type: 'certificate', label: '证书' },
      { type: 'summary', label: '摘要' },
      { type: 'custom', label: '自定义模块' },
    ];

    export function AddSectionButton() {
      const [open, setOpen] = useState(false);
      const currentResume = useResumeStore((s) => s.currentResume);
      const addSection = useResumeStore((s) => s.addSection);

      const existingTypes = new Set(currentResume?.sections.map((s) => s.type) ?? []);
      const availableSections = ADDABLE_SECTIONS.filter((s) => !existingTypes.has(s.type));

      const handleAdd = (type: SectionType) => {
        addSection(type);
        setOpen(false);
      };

      if (availableSections.length === 0) return null;

      return (
        <div className="relative mb-3">
          <button
            className="w-full py-2 text-sm text-blue-600 border border-dashed border-blue-300 rounded-lg hover:bg-blue-50"
            onClick={() => setOpen(!open)}
          >
            + 添加模块
          </button>
          {open && (
            <div className="absolute left-0 right-0 mt-1 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
              {availableSections.map((s) => (
                <button
                  key={s.type}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-600"
                  onClick={() => handleAdd(s.type)}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }
    ```
  - 原因: personal 类型不可添加（每份简历有且仅有一个 personal 模块），已存在的类型从可选列表中排除；下拉菜单点击外部区域时关闭（后续 Task 6 可增强为 click-outside 检测）

- [x] 创建表单组件索引文件
  - 位置: `src/components/editor/sections/index.ts`（新建）
  - 内容:
    ```typescript
    export { PersonalForm } from './PersonalForm';
    export { EducationForm } from './EducationForm';
    export { WorkForm } from './WorkForm';
    export { ProjectForm } from './ProjectForm';
    export { SkillForm } from './SkillForm';
    export { AwardForm } from './AwardForm';
    export { CertificateForm } from './CertificateForm';
    export { SummaryForm } from './SummaryForm';
    export { CustomForm } from './CustomForm';
    export { AddSectionButton } from './AddSectionButton';
    ```
  - 原因: 统一导出入口，EditorLeft 通过此索引导入所有表单组件

- [x] 创建 EditorLeft 左栏主组件
  - 位置: `src/components/editor/EditorLeft.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import type { SectionType, SectionData, SectionDataMap } from '@/types/resume';
    import { SectionContainer } from './SectionContainer';
    import {
      PersonalForm, EducationForm, WorkForm, ProjectForm,
      SkillForm, AwardForm, CertificateForm, SummaryForm,
      CustomForm, AddSectionButton,
    } from './sections';

    // 根据 section type 渲染对应表单组件
    function SectionForm({ section }: { section: SectionData }) {
      const { id, type, data } = section;
      switch (type) {
        case 'personal':
          return <PersonalForm sectionId={id} data={data as PersonalData} />;
        case 'education':
          return <EducationForm sectionId={id} data={data as EducationItem[]} />;
        case 'work':
          return <WorkForm sectionId={id} data={data as WorkItem[]} />;
        case 'project':
          return <ProjectForm sectionId={id} data={data as ProjectItem[]} />;
        case 'skill':
          return <SkillForm sectionId={id} data={data as SkillData} />;
        case 'award':
          return <AwardForm sectionId={id} data={data as AwardItem[]} />;
        case 'certificate':
          return <CertificateForm sectionId={id} data={data as CertificateItem[]} />;
        case 'summary':
          return <SummaryForm sectionId={id} data={data as SummaryData} />;
        case 'custom':
          return <CustomForm sectionId={id} data={data as CustomData} />;
        default:
          return null;
      }
    }

    export function EditorLeft() {
      const currentResume = useResumeStore((s) => s.currentResume);

      if (!currentResume) {
        return (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            请选择或创建一份简历
          </div>
        );
      }

      return (
        <div className="h-full overflow-y-auto px-4 py-4">
          {currentResume.sections.map((section) => (
            <SectionContainer
              key={section.id}
              sectionId={section.id}
              sectionType={section.type}
              customTitle={section.type === 'custom' ? (section.data as CustomData).title : undefined}
              visible={section.visible}
            >
              <SectionForm section={section} />
            </SectionContainer>
          ))}
          <AddSectionButton />
        </div>
      );
    }
    ```
  - 原因: EditorLeft 是左栏入口组件，遍历 currentResume.sections 渲染 SectionContainer + 对应表单；custom 类型将 data.title 传入 SectionContainer 作为 customTitle；无简历时显示占位提示

- [x] 修改 page.tsx 替换骨架页面为编辑器布局
  - 位置: `src/app/page.tsx`（覆盖 Task 1 的骨架内容）
  - 内容:
    ```typescript
    'use client';

    import { useEffect } from 'react';
    import { useResumeStore } from '@/store/resume-store';
    import { EditorLeft } from '@/components/editor/EditorLeft';

    export default function Home() {
      const loadResumes = useResumeStore((s) => s.loadResumes);
      const resumes = useResumeStore((s) => s.resumes);
      const currentResumeId = useResumeStore((s) => s.currentResumeId);
      const loadResume = useResumeStore((s) => s.loadResume);
      const createResume = useResumeStore((s) => s.createResume);

      useEffect(() => {
        loadResumes();
      }, [loadResumes]);

      useEffect(() => {
        if (resumes.length > 0 && !currentResumeId) {
          loadResume(resumes[0].id);
        }
      }, [resumes, currentResumeId, loadResume]);

      return (
        <main className="flex h-screen">
          {/* 左栏：编辑器 */}
          <div className="w-2/5 border-r border-gray-200 bg-white">
            <EditorLeft />
          </div>
          {/* 右栏：PDF 预览占位（Task 5 实现） */}
          <div className="w-3/5 bg-gray-100 flex items-center justify-center text-gray-400 text-sm">
            PDF 预览区域（Task 5 实现）
          </div>
        </main>
      );
    }
    ```
  - 原因: 页面加载时自动加载简历列表并选中第一份简历，左栏渲染 EditorLeft，右栏为 Task 5 的 PDF 预览占位；使用 'use client' 因为组件使用 hooks

- [x] 为 SectionContainer 和表单组件编写单元测试
  - 测试文件: `src/components/editor/__tests__/SectionContainer.test.tsx`（新建）
  - 测试场景:
    - SectionContainer 渲染: 传入 sectionType='education' → 标题显示"教育经历"
    - SectionContainer 折叠: 点击标题按钮 → collapsedSections 包含该 sectionId，子内容不渲染
    - SectionContainer 展开: 再次点击标题按钮 → collapsedSections 不包含该 sectionId，子内容渲染
    - SectionContainer 显隐切换: 点击显隐按钮 → section 的 visible 取反
    - SectionContainer 删除: 点击删除按钮 → removeSection 被调用（sectionType 非 personal）
    - SectionContainer personal 不可删除: sectionType='personal' → 不渲染删除按钮
    - SectionContainer 不可见状态: visible=false → 容器添加 opacity-50 class
  - 运行命令: `npx vitest run src/components/editor/__tests__/SectionContainer.test.tsx`
  - 预期: 所有测试通过

- [x] 为各表单组件编写单元测试
  - 测试文件: `src/components/editor/__tests__/forms.test.tsx`（新建）
  - 测试场景:
    - PersonalForm: 渲染 7 个输入框（姓名/电话/邮箱/所在地/网站/GitHub/LinkedIn）→ 修改姓名输入值 → updateSection 被调用且 data.name 为新值
    - EducationForm: 渲染空数组 → 点击"添加教育经历" → updateSection 被调用且 data 包含 1 个空 EducationItem → 修改学校字段 → updateSection 被调用且 data[0].school 更新 → 点击删除 → updateSection 被调用且 data 为空数组
    - WorkForm: 渲染含 1 条工作经历的表单 → 修改公司字段 → updateSection 被调用 → 点击"添加描述" → descriptions 长度 +1 → 删除描述 → descriptions 长度 -1 → 删除工作经历 → data 为空数组
    - ProjectForm: 渲染含 1 条项目经历的表单 → 修改项目名称和链接 → updateSection 被调用 → 添加/删除描述条目
    - SkillForm: 渲染含 1 个分类的表单 → 修改分类名称 → updateSection 被调用 → 添加/删除技能项 → 添加/删除分类
    - AwardForm: 渲染空数组 → 添加奖项 → 修改标题 → 删除奖项
    - CertificateForm: 渲染空数组 → 添加证书 → 修改名称 → 删除证书
    - SummaryForm: 渲染含内容的摘要 → 修改内容 → updateSection 被调用且 data.content 更新
    - CustomForm: 渲染含标题和 1 个条目的表单 → 修改标题 → updateSection 被调用 → 添加/删除描述 → 添加/删除条目
    - AddSectionButton: 渲染时已存在 personal/education/work/skill → 下拉菜单不包含"个人信息"选项 → 点击"项目经历" → addSection 被调用且 type='project'
  - 运行命令: `npx vitest run src/components/editor/__tests__/forms.test.tsx`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证所有新建组件文件存在
  - `find src/components/editor -name "*.tsx" -o -name "*.ts" | sort`
  - 预期: 输出包含 EditorLeft.tsx, SectionContainer.tsx, FormField.tsx, sections/PersonalForm.tsx, sections/EducationForm.tsx, sections/WorkForm.tsx, sections/ProjectForm.tsx, sections/SkillForm.tsx, sections/AwardForm.tsx, sections/CertificateForm.tsx, sections/SummaryForm.tsx, sections/CustomForm.tsx, sections/AddSectionButton.tsx, sections/index.ts

- [x] 验证 debounce Hook 文件存在
  - `grep -c "useDebouncedCallback" src/hooks/useDebouncedCallback.ts`
  - 预期: 输出 ≥ 1

- [x] 验证所有表单组件导入 useResumeStore
  - `grep -rl "useResumeStore" src/components/editor/sections/ | wc -l`
  - 预期: 输出 10（9 个表单组件 + AddSectionButton）

- [x] 验证 SectionContainer 导出正确
  - `grep -c "export function SectionContainer" src/components/editor/SectionContainer.tsx`
  - 预期: 输出 1

- [x] 验证 EditorLeft 导出正确
  - `grep -c "export function EditorLeft" src/components/editor/EditorLeft.tsx`
  - 预期: 输出 1

- [x] 验证 page.tsx 使用 EditorLeft 组件
  - `grep -c "EditorLeft" src/app/page.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证 SectionContainer 单元测试通过
  - `npx vitest run src/components/editor/__tests__/SectionContainer.test.tsx`
  - 预期: 所有测试通过

- [x] 验证表单组件单元测试通过
  - `npx vitest run src/components/editor/__tests__/forms.test.tsx`
  - 预期: 所有测试通过

---

### Task 5: 编辑器右栏 — PDF 预览与模板系统

**背景:**
本 Task 实现编辑器右栏的实时 PDF 预览和导出功能，以及 3 套 @react-pdf/renderer 模板组件（modern-simple、classic-business、creative-accent），是简历"所见即所得"体验的核心。当前项目已有 Zustand Store（Task 3 产出，提供 currentResume/theme/templateId 数据）和编辑器左栏（Task 4 产出，通过 Store 驱动数据更新），右栏仅有占位文本。Task 7（排版微调与模板切换）依赖本 Task 产出的模板组件和 ThemeConfig 映射逻辑，Task 8-9（AI 功能）依赖本 Task 产出的 PDF 导出能力。

**涉及文件:**
- 新建: `src/components/preview/EditorRight.tsx`, `src/components/preview/PDFPreview.tsx`, `src/components/preview/TemplateRenderer.tsx`, `src/components/preview/ExportButton.tsx`, `src/components/templates/shared/types.ts`, `src/components/templates/shared/styles.ts`, `src/components/templates/modern-simple/index.tsx`, `src/components/templates/modern-simple/PersonalSection.tsx`, `src/components/templates/modern-simple/EducationSection.tsx`, `src/components/templates/modern-simple/WorkSection.tsx`, `src/components/templates/modern-simple/ProjectSection.tsx`, `src/components/templates/modern-simple/SkillSection.tsx`, `src/components/templates/modern-simple/CommonSection.tsx`, `src/components/templates/classic-business/index.tsx`, `src/components/templates/classic-business/PersonalSection.tsx`, `src/components/templates/classic-business/EducationSection.tsx`, `src/components/templates/classic-business/WorkSection.tsx`, `src/components/templates/classic-business/ProjectSection.tsx`, `src/components/templates/classic-business/SkillSection.tsx`, `src/components/templates/classic-business/CommonSection.tsx`, `src/components/templates/creative-accent/index.tsx`, `src/components/templates/creative-accent/SidebarSection.tsx`, `src/components/templates/creative-accent/MainSection.tsx`, `src/components/preview/__tests__/TemplateRenderer.test.tsx`, `src/components/preview/__tests__/ExportButton.test.tsx`, `src/components/templates/__tests__/template-styles.test.ts`
- 修改: `src/app/page.tsx`（替换右栏占位为 EditorRight 组件）

**执行步骤:**

- [x] 创建模板共享类型定义
  - 位置: `src/components/templates/shared/types.ts`（新建）
  - 内容:
    ```typescript
    import type { ResumeData, ThemeConfig, SectionData, SectionType } from '@/types/resume';

    // 模板组件统一 props
    export interface TemplateProps {
      resume: ResumeData;
      theme: ThemeConfig;
    }

    // 各 Section 组件统一 props
    export interface SectionProps {
      data: SectionData;
      theme: ThemeConfig;
    }

    // 模板注册表类型
    export interface TemplateRegistry {
      [templateId: string]: React.ComponentType<TemplateProps>;
    }

    // 颜色映射表（colorScheme → 具体色值）
    export const COLOR_MAP: Record<ThemeConfig['colorScheme'], { primary: string; light: string; text: string }> = {
      blue:   { primary: '#2563EB', light: '#DBEAFE', text: '#1E40AF' },
      green:  { primary: '#16A34A', light: '#DCFCE7', text: '#166534' },
      gray:   { primary: '#4B5563', light: '#F3F4F6', text: '#1F2937' },
      red:    { primary: '#DC2626', light: '#FEE2E2', text: '#991B1B' },
      purple: { primary: '#9333EA', light: '#F3E8FF', text: '#6B21A8' },
      black:  { primary: '#18181B', light: '#F4F4F5', text: '#09090B' },
    };

    // 间距映射表（spacing → 具体数值，单位 pt）
    export const SPACING_MAP: Record<ThemeConfig['spacing'], { sectionGap: number; lineHeight: number; itemGap: number }> = {
      compact:   { sectionGap: 8,  lineHeight: 1.3, itemGap: 4 },
      standard:  { sectionGap: 12, lineHeight: 1.5, itemGap: 6 },
      spacious:  { sectionGap: 18, lineHeight: 1.7, itemGap: 10 },
    };

    // 字体映射表（font → react-pdf Font 注册名）
    export const FONT_MAP: Record<ThemeConfig['font'], { heading: string; body: string }> = {
      default: { heading: 'Helvetica-Bold', body: 'Helvetica' },
      serif:   { heading: 'Times-Bold',     body: 'Times-Roman' },
      mono:    { heading: 'Courier-Bold',    body: 'Courier' },
    };

    // 模块标题中文映射
    export const SECTION_TITLES: Record<SectionType, string> = {
      personal: '个人信息',
      education: '教育经历',
      work: '工作经历',
      project: '项目经历',
      skill: '技能',
      award: '奖项',
      certificate: '证书',
      summary: '个人摘要',
      custom: '自定义',
    };
    ```
  - 原因: 所有模板共享统一的 props 类型、颜色/间距/字体映射表和模块标题映射，避免各模板重复定义；映射表将 ThemeConfig 的枚举值转换为 react-pdf 可用的具体样式值

- [x] 创建模板共享样式工具
  - 位置: `src/components/templates/shared/styles.ts`（新建）
  - 内容:
    ```typescript
    import { StyleSheet } from '@react-pdf/renderer';
    import { COLOR_MAP, SPACING_MAP, FONT_MAP } from './types';
    import type { ThemeConfig } from '@/types/resume';

    // 根据 theme 生成基础样式变量对象
    export function createThemeStyles(theme: ThemeConfig) {
      const colors = COLOR_MAP[theme.colorScheme];
      const spacing = SPACING_MAP[theme.spacing];
      const fonts = FONT_MAP[theme.font];
      return { colors, spacing, fonts };
    }

    // 生成通用 Section 样式（所有模板复用的基础样式片段）
    export function createBaseSectionStyles(theme: ThemeConfig) {
      const { colors, spacing, fonts } = createThemeStyles(theme);
      return StyleSheet.create({
        section: { marginBottom: spacing.sectionGap },
        sectionTitle: {
          fontFamily: fonts.heading,
          fontSize: 13,
          color: colors.primary,
          marginBottom: spacing.itemGap,
          paddingBottom: 3,
        },
        itemRow: { marginBottom: spacing.itemGap },
        itemTitle: {
          fontFamily: fonts.heading,
          fontSize: 11,
          color: '#1F2937',
        },
        itemSubtitle: {
          fontFamily: fonts.body,
          fontSize: 10,
          color: '#4B5563',
        },
        itemDate: {
          fontFamily: fonts.body,
          fontSize: 9,
          color: '#6B7280',
        },
        itemDescription: {
          fontFamily: fonts.body,
          fontSize: 9,
          color: '#374151',
          lineHeight: spacing.lineHeight,
        },
        bodyText: {
          fontFamily: fonts.body,
          fontSize: 10,
          color: '#374151',
          lineHeight: spacing.lineHeight,
        },
      });
    }

    // 格式化日期范围
    export function formatDateRange(start: string, end: string): string {
      const s = start || '';
      const e = end || '至今';
      return s && e ? `${s} - ${e}` : s || e;
    }
    ```
  - 原因: createThemeStyles 将 ThemeConfig 转换为 react-pdf 可用的样式变量对象，createBaseSectionStyles 生成各模板复用的基础 Section 样式（标题/副标题/日期/描述），formatDateRange 统一日期范围格式化逻辑

- [x] 创建 modern-simple 模板 — PersonalSection
  - 位置: `src/components/templates/modern-simple/PersonalSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text, Link } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createThemeStyles, formatDateRange } from '../shared/styles';
    import type { PersonalData } from '@/types/resume';

    export function PersonalSection({ data, theme }: SectionProps) {
      const personal = data.data as PersonalData;
      const { colors, fonts } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        container: { marginBottom: 12 },
        name: {
          fontFamily: fonts.heading,
          fontSize: 22,
          color: colors.primary,
          marginBottom: 4,
        },
        contactRow: {
          flexDirection: 'row' as const,
          flexWrap: 'wrap' as const,
          gap: 8,
          fontFamily: fonts.body,
          fontSize: 9,
          color: '#4B5563',
        },
        contactItem: { marginRight: 8 },
        link: {
          fontFamily: fonts.body,
          fontSize: 9,
          color: colors.primary,
          textDecoration: 'none' as const,
        },
      });

      const contactItems: string[] = [];
      if (personal.phone) contactItems.push(personal.phone);
      if (personal.email) contactItems.push(personal.email);
      if (personal.location) contactItems.push(personal.location);

      return (
        <View style={styles.container}>
          <Text style={styles.name}>{personal.name || '姓名'}</Text>
          <View style={styles.contactRow}>
            {contactItems.map((item, i) => (
              <Text key={i} style={styles.contactItem}>{item}</Text>
            ))}
            {personal.website && <Link src={personal.website} style={styles.link}>{personal.website}</Link>}
            {personal.github && <Link src={`https://${personal.github}`} style={styles.link}>{personal.github}</Link>}
            {personal.linkedin && <Link src={`https://${personal.linkedin}`} style={styles.link}>{personal.linkedin}</Link>}
          </View>
        </View>
      );
    }
    ```
  - 原因: modern-simple 的个人信息区域为左对齐大号姓名 + 联系方式行内排列，姓名使用主题色，联系方式使用灰色小字；Link 组件用于可点击的网站/GitHub/LinkedIn

- [x] 创建 modern-simple 模板 — EducationSection
  - 位置: `src/components/templates/modern-simple/EducationSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { EducationItem } from '@/types/resume';

    export function EducationSection({ data, theme }: SectionProps) {
      const items = data.data as EducationItem[];
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleLine: {
          borderBottomWidth: 1,
          borderBottomColor: colors.primary,
          marginBottom: 6,
          paddingBottom: 3,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
          alignItems: 'center' as const,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleLine}>
            <Text style={base.sectionTitle}>{SECTION_TITLES.education}</Text>
          </View>
          {items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row}>
                <Text style={base.itemTitle}>{item.school}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              <Text style={base.itemSubtitle}>{[item.major, item.degree].filter(Boolean).join(' · ')}</Text>
              {item.gpa && <Text style={base.itemDescription}>GPA: {item.gpa}</Text>}
              {item.description && <Text style={base.itemDescription}>{item.description}</Text>}
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: modern-simple 的教育经历使用标题下划线分隔，学校名与日期左右对齐，专业和学位用中点连接

- [x] 创建 modern-simple 模板 — WorkSection
  - 位置: `src/components/templates/modern-simple/WorkSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { WorkItem } from '@/types/resume';

    export function WorkSection({ data, theme }: SectionProps) {
      const items = data.data as WorkItem[];
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleLine: {
          borderBottomWidth: 1,
          borderBottomColor: colors.primary,
          marginBottom: 6,
          paddingBottom: 3,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
          alignItems: 'center' as const,
        },
        bulletItem: {
          flexDirection: 'row' as const,
          paddingLeft: 8,
          marginBottom: 2,
        },
        bullet: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: base.itemDescription.fontSize,
          color: '#6B7280',
          marginRight: 4,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleLine}>
            <Text style={base.sectionTitle}>{SECTION_TITLES.work}</Text>
          </View>
          {items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row}>
                <Text style={base.itemTitle}>{item.company}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              <Text style={base.itemSubtitle}>{item.position}</Text>
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: modern-simple 的工作经历使用圆点列表渲染 descriptions，公司与日期左右对齐

- [x] 创建 modern-simple 模板 — ProjectSection
  - 位置: `src/components/templates/modern-simple/ProjectSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text, Link } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { ProjectItem } from '@/types/resume';

    export function ProjectSection({ data, theme }: SectionProps) {
      const items = data.data as ProjectItem[];
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleLine: {
          borderBottomWidth: 1,
          borderBottomColor: colors.primary,
          marginBottom: 6,
          paddingBottom: 3,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
          alignItems: 'center' as const,
        },
        nameRow: {
          flexDirection: 'row' as const,
          alignItems: 'center' as const,
        },
        link: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: 8,
          color: colors.primary,
          marginLeft: 6,
          textDecoration: 'none' as const,
        },
        bulletItem: {
          flexDirection: 'row' as const,
          paddingLeft: 8,
          marginBottom: 2,
        },
        bullet: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: base.itemDescription.fontSize,
          color: '#6B7280',
          marginRight: 4,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleLine}>
            <Text style={base.sectionTitle}>{SECTION_TITLES.project}</Text>
          </View>
          {items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row}>
                <View style={styles.nameRow}>
                  <Text style={base.itemTitle}>{item.name}</Text>
                  {item.link && <Link src={item.link} style={styles.link}>链接</Link>}
                </View>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              {item.role && <Text style={base.itemSubtitle}>{item.role}</Text>}
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: ProjectSection 在项目名旁显示链接，结构与 WorkSection 类似

- [x] 创建 modern-simple 模板 — SkillSection
  - 位置: `src/components/templates/modern-simple/SkillSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { SkillData } from '@/types/resume';

    export function SkillSection({ data, theme }: SectionProps) {
      const skillData = data.data as SkillData;
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleLine: {
          borderBottomWidth: 1,
          borderBottomColor: colors.primary,
          marginBottom: 6,
          paddingBottom: 3,
        },
        categoryRow: {
          flexDirection: 'row' as const,
          marginBottom: 3,
        },
        categoryName: {
          fontFamily: base.itemTitle.fontFamily,
          fontSize: base.itemTitle.fontSize,
          color: '#1F2937',
          width: 60,
        },
        skillItems: {
          fontFamily: base.bodyText.fontFamily,
          fontSize: base.bodyText.fontSize,
          color: '#374151',
          flex: 1,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleLine}>
            <Text style={base.sectionTitle}>{SECTION_TITLES.skill}</Text>
          </View>
          {skillData.categories.map((cat, i) => (
            <View key={i} style={styles.categoryRow}>
              <Text style={styles.categoryName}>{cat.name}：</Text>
              <Text style={styles.skillItems}>{cat.items.join('  ·  ')}</Text>
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: modern-simple 的技能使用分类名+技能列表的行内布局，技能项用中点分隔

- [x] 创建 modern-simple 模板 — CommonSection（处理 award/certificate/summary/custom）
  - 位置: `src/components/templates/modern-simple/CommonSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { AwardItem, CertificateItem, SummaryData, CustomData } from '@/types/resume';

    export function CommonSection({ data, theme }: SectionProps) {
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleLine: {
          borderBottomWidth: 1,
          borderBottomColor: colors.primary,
          marginBottom: 6,
          paddingBottom: 3,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
          alignItems: 'center' as const,
        },
        bulletItem: {
          flexDirection: 'row' as const,
          paddingLeft: 8,
          marginBottom: 2,
        },
        bullet: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: base.itemDescription.fontSize,
          color: '#6B7280',
          marginRight: 4,
        },
      });

      const title = data.type === 'custom'
        ? (data.data as CustomData).title || SECTION_TITLES.custom
        : SECTION_TITLES[data.type];

      return (
        <View style={base.section}>
          <View style={styles.titleLine}>
            <Text style={base.sectionTitle}>{title}</Text>
          </View>
          {renderContent(data.type, data.data, base, styles)}
        </View>
      );
    }

    function renderContent(type: string, sectionData: unknown, base: ReturnType<typeof createBaseSectionStyles>, styles: Record<string, unknown>) {
      switch (type) {
        case 'award': {
          const items = sectionData as AwardItem[];
          return items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.title}</Text>
                <Text style={base.itemDate}>{item.date}</Text>
              </View>
              {item.issuer && <Text style={base.itemSubtitle}>{item.issuer}</Text>}
              {item.description && <Text style={base.itemDescription}>{item.description}</Text>}
            </View>
          ));
        }
        case 'certificate': {
          const items = sectionData as CertificateItem[];
          return items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.name}</Text>
                <Text style={base.itemDate}>{item.date}</Text>
              </View>
              {item.issuer && <Text style={base.itemSubtitle}>{item.issuer}</Text>}
            </View>
          ));
        }
        case 'summary': {
          const summaryData = sectionData as SummaryData;
          return <Text style={base.bodyText}>{summaryData.content}</Text>;
        }
        case 'custom': {
          const customData = sectionData as CustomData;
          return customData.items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.subtitle}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem as object}>
                  <Text style={styles.bullet as object}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ));
        }
        default:
          return null;
      }
    }
    ```
  - 原因: award/certificate/summary/custom 四种模块结构各异但渲染逻辑简单，合并为一个 CommonSection 组件通过 switch 分支渲染，避免为每种类型创建独立文件；custom 类型使用 data.title 作为模块标题

- [x] 创建 modern-simple 模板 — index.tsx 入口
  - 位置: `src/components/templates/modern-simple/index.tsx`（新建）
  - 内容:
    ```typescript
    import { Document, Page, View } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { TemplateProps } from '../shared/types';
    import { createThemeStyles } from '../shared/styles';
    import { PersonalSection } from './PersonalSection';
    import { EducationSection } from './EducationSection';
    import { WorkSection } from './WorkSection';
    import { ProjectSection } from './ProjectSection';
    import { SkillSection } from './SkillSection';
    import { CommonSection } from './CommonSection';

    const COMMON_TYPES = ['award', 'certificate', 'summary', 'custom'] as const;

    export function ModernSimpleTemplate({ resume, theme }: TemplateProps) {
      const { spacing } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        page: {
          padding: 40,
          paddingTop: 36,
          paddingBottom: 36,
          fontSize: 10,
        },
        content: { flex: 1 },
      });

      // 按 order 排序的可见 sections
      const visibleSections = resume.sections
        .filter((s) => s.visible)
        .sort((a, b) => a.order - b.order);

      return (
        <Document>
          <Page size="A4" style={styles.page}>
            <View style={styles.content}>
              {visibleSections.map((section) => {
                switch (section.type) {
                  case 'personal':
                    return <PersonalSection key={section.id} data={section} theme={theme} />;
                  case 'education':
                    return <EducationSection key={section.id} data={section} theme={theme} />;
                  case 'work':
                    return <WorkSection key={section.id} data={section} theme={theme} />;
                  case 'project':
                    return <ProjectSection key={section.id} data={section} theme={theme} />;
                  case 'skill':
                    return <SkillSection key={section.id} data={section} theme={theme} />;
                  default:
                    if (COMMON_TYPES.includes(section.type as typeof COMMON_TYPES[number])) {
                      return <CommonSection key={section.id} data={section} theme={theme} />;
                    }
                    return null;
                }
              })}
            </View>
          </Page>
        </Document>
      );
    }
    ```
  - 原因: modern-simple 模板为单栏布局，A4 页面 40pt 内边距，按 order 排序渲染可见 sections；personal/education/work/project/skill 各有独立 Section 组件，其余类型由 CommonSection 统一处理

- [x] 创建 classic-business 模板 — PersonalSection
  - 位置: `src/components/templates/classic-business/PersonalSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text, Link } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createThemeStyles } from '../shared/styles';
    import type { PersonalData } from '@/types/resume';

    export function PersonalSection({ data, theme }: SectionProps) {
      const personal = data.data as PersonalData;
      const { colors, fonts } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        container: { marginBottom: 12, alignItems: 'center' as const },
        name: {
          fontFamily: fonts.heading,
          fontSize: 24,
          color: '#1F2937',
          marginBottom: 4,
          textAlign: 'center' as const,
        },
        divider: {
          width: 60,
          height: 2,
          backgroundColor: colors.primary,
          marginBottom: 6,
          alignSelf: 'center' as const,
        },
        contactRow: {
          flexDirection: 'row' as const,
          flexWrap: 'wrap' as const,
          justifyContent: 'center' as const,
          gap: 6,
          fontFamily: fonts.body,
          fontSize: 9,
          color: '#4B5563',
        },
        contactItem: { marginRight: 6 },
        separator: { marginRight: 6, color: '#9CA3AF' },
        link: {
          fontFamily: fonts.body,
          fontSize: 9,
          color: colors.primary,
          textDecoration: 'none' as const,
        },
      });

      return (
        <View style={styles.container}>
          <Text style={styles.name}>{personal.name || '姓名'}</Text>
          <View style={styles.divider} />
          <View style={styles.contactRow}>
            {personal.phone && <Text style={styles.contactItem}>{personal.phone}</Text>}
            {personal.phone && personal.email && <Text style={styles.separator}>|</Text>}
            {personal.email && <Text style={styles.contactItem}>{personal.email}</Text>}
            {personal.email && personal.location && <Text style={styles.separator}>|</Text>}
            {personal.location && <Text style={styles.contactItem}>{personal.location}</Text>}
            {personal.website && <>
              <Text style={styles.separator}>|</Text>
              <Link src={personal.website} style={styles.link}>{personal.website}</Link>
            </>}
            {personal.github && <>
              <Text style={styles.separator}>|</Text>
              <Link src={`https://${personal.github}`} style={styles.link}>{personal.github}</Link>
            </>}
          </View>
        </View>
      );
    }
    ```
  - 原因: classic-business 的个人信息为居中布局，姓名使用深色大号字体，下方有主题色装饰线，联系方式居中排列用竖线分隔

- [x] 创建 classic-business 模板 — EducationSection
  - 位置: `src/components/templates/classic-business/EducationSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { EducationItem } from '@/types/resume';

    export function EducationSection({ data, theme }: SectionProps) {
      const items = data.data as EducationItem[];
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleUnderline: {
          borderBottomWidth: 2,
          borderBottomColor: colors.primary,
          marginBottom: 8,
          paddingBottom: 4,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleUnderline}>
            <Text style={{ ...base.sectionTitle, textAlign: 'center' as const, fontSize: 14 }}>
              {SECTION_TITLES.education}
            </Text>
          </View>
          {items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row}>
                <Text style={base.itemTitle}>{item.school}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              <Text style={base.itemSubtitle}>{[item.major, item.degree].filter(Boolean).join(' · ')}</Text>
              {item.gpa && <Text style={base.itemDescription}>GPA: {item.gpa}</Text>}
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: classic-business 的 Section 标题居中、2pt 粗下划线，整体风格更正式

- [x] 创建 classic-business 模板 — WorkSection
  - 位置: `src/components/templates/classic-business/WorkSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { WorkItem } from '@/types/resume';

    export function WorkSection({ data, theme }: SectionProps) {
      const items = data.data as WorkItem[];
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleUnderline: {
          borderBottomWidth: 2,
          borderBottomColor: colors.primary,
          marginBottom: 8,
          paddingBottom: 4,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
        },
        bulletItem: {
          flexDirection: 'row' as const,
          paddingLeft: 10,
          marginBottom: 2,
        },
        bullet: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: base.itemDescription.fontSize,
          color: '#6B7280',
          marginRight: 4,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleUnderline}>
            <Text style={{ ...base.sectionTitle, textAlign: 'center' as const, fontSize: 14 }}>
              {SECTION_TITLES.work}
            </Text>
          </View>
          {items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row}>
                <Text style={base.itemTitle}>{item.company}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              <Text style={base.itemSubtitle}>{item.position}</Text>
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: classic-business 的 WorkSection 与 modern-simple 结构类似，但标题居中+粗下划线风格

- [x] 创建 classic-business 模板 — ProjectSection
  - 位置: `src/components/templates/classic-business/ProjectSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text, Link } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { ProjectItem } from '@/types/resume';

    export function ProjectSection({ data, theme }: SectionProps) {
      const items = data.data as ProjectItem[];
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleUnderline: {
          borderBottomWidth: 2,
          borderBottomColor: colors.primary,
          marginBottom: 8,
          paddingBottom: 4,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
        },
        nameRow: {
          flexDirection: 'row' as const,
          alignItems: 'center' as const,
        },
        link: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: 8,
          color: colors.primary,
          marginLeft: 6,
          textDecoration: 'none' as const,
        },
        bulletItem: {
          flexDirection: 'row' as const,
          paddingLeft: 10,
          marginBottom: 2,
        },
        bullet: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: base.itemDescription.fontSize,
          color: '#6B7280',
          marginRight: 4,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleUnderline}>
            <Text style={{ ...base.sectionTitle, textAlign: 'center' as const, fontSize: 14 }}>
              {SECTION_TITLES.project}
            </Text>
          </View>
          {items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row}>
                <View style={styles.nameRow}>
                  <Text style={base.itemTitle}>{item.name}</Text>
                  {item.link && <Link src={item.link} style={styles.link}>链接</Link>}
                </View>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              {item.role && <Text style={base.itemSubtitle}>{item.role}</Text>}
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: classic-business 的 ProjectSection 标题居中+粗下划线，其余结构与 modern-simple 一致

- [x] 创建 classic-business 模板 — SkillSection
  - 位置: `src/components/templates/classic-business/SkillSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { SkillData } from '@/types/resume';

    export function SkillSection({ data, theme }: SectionProps) {
      const skillData = data.data as SkillData;
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleUnderline: {
          borderBottomWidth: 2,
          borderBottomColor: colors.primary,
          marginBottom: 8,
          paddingBottom: 4,
        },
        categoryRow: {
          flexDirection: 'row' as const,
          marginBottom: 3,
        },
        categoryName: {
          fontFamily: base.itemTitle.fontFamily,
          fontSize: base.itemTitle.fontSize,
          color: '#1F2937',
          width: 60,
        },
        skillItems: {
          fontFamily: base.bodyText.fontFamily,
          fontSize: base.bodyText.fontSize,
          color: '#374151',
          flex: 1,
        },
      });

      return (
        <View style={base.section}>
          <View style={styles.titleUnderline}>
            <Text style={{ ...base.sectionTitle, textAlign: 'center' as const, fontSize: 14 }}>
              {SECTION_TITLES.skill}
            </Text>
          </View>
          {skillData.categories.map((cat, i) => (
            <View key={i} style={styles.categoryRow}>
              <Text style={styles.categoryName}>{cat.name}：</Text>
              <Text style={styles.skillItems}>{cat.items.join('  ·  ')}</Text>
            </View>
          ))}
        </View>
      );
    }
    ```
  - 原因: classic-business 的 SkillSection 标题居中+粗下划线，技能列表布局与 modern-simple 一致

- [x] 创建 classic-business 模板 — CommonSection
  - 位置: `src/components/templates/classic-business/CommonSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { AwardItem, CertificateItem, SummaryData, CustomData } from '@/types/resume';

    export function CommonSection({ data, theme }: SectionProps) {
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        titleUnderline: {
          borderBottomWidth: 2,
          borderBottomColor: colors.primary,
          marginBottom: 8,
          paddingBottom: 4,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
        },
        bulletItem: {
          flexDirection: 'row' as const,
          paddingLeft: 10,
          marginBottom: 2,
        },
        bullet: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: base.itemDescription.fontSize,
          color: '#6B7280',
          marginRight: 4,
        },
      });

      const title = data.type === 'custom'
        ? (data.data as CustomData).title || SECTION_TITLES.custom
        : SECTION_TITLES[data.type];

      return (
        <View style={base.section}>
          <View style={styles.titleUnderline}>
            <Text style={{ ...base.sectionTitle, textAlign: 'center' as const, fontSize: 14 }}>
              {title}
            </Text>
          </View>
          {renderContent(data.type, data.data, base, styles)}
        </View>
      );
    }

    function renderContent(type: string, sectionData: unknown, base: ReturnType<typeof createBaseSectionStyles>, styles: Record<string, unknown>) {
      switch (type) {
        case 'award': {
          const items = sectionData as AwardItem[];
          return items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.title}</Text>
                <Text style={base.itemDate}>{item.date}</Text>
              </View>
              {item.issuer && <Text style={base.itemSubtitle}>{item.issuer}</Text>}
              {item.description && <Text style={base.itemDescription}>{item.description}</Text>}
            </View>
          ));
        }
        case 'certificate': {
          const items = sectionData as CertificateItem[];
          return items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.name}</Text>
                <Text style={base.itemDate}>{item.date}</Text>
              </View>
              {item.issuer && <Text style={base.itemSubtitle}>{item.issuer}</Text>}
            </View>
          ));
        }
        case 'summary': {
          const summaryData = sectionData as SummaryData;
          return <Text style={base.bodyText}>{summaryData.content}</Text>;
        }
        case 'custom': {
          const customData = sectionData as CustomData;
          return customData.items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.subtitle}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem as object}>
                  <Text style={styles.bullet as object}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ));
        }
        default:
          return null;
      }
    }
    ```
  - 原因: classic-business 的 CommonSection 与 modern-simple 逻辑一致，仅标题样式不同（居中+粗下划线）

- [x] 创建 classic-business 模板 — index.tsx 入口
  - 位置: `src/components/templates/classic-business/index.tsx`（新建）
  - 内容:
    ```typescript
    import { Document, Page, View } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { TemplateProps } from '../shared/types';
    import { createThemeStyles } from '../shared/styles';
    import { PersonalSection } from './PersonalSection';
    import { EducationSection } from './EducationSection';
    import { WorkSection } from './WorkSection';
    import { ProjectSection } from './ProjectSection';
    import { SkillSection } from './SkillSection';
    import { CommonSection } from './CommonSection';

    const COMMON_TYPES = ['award', 'certificate', 'summary', 'custom'] as const;

    export function ClassicBusinessTemplate({ resume, theme }: TemplateProps) {
      const { spacing } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        page: {
          padding: 50,
          paddingTop: 40,
          paddingBottom: 40,
          fontSize: 10,
        },
        content: { flex: 1 },
      });

      const visibleSections = resume.sections
        .filter((s) => s.visible)
        .sort((a, b) => a.order - b.order);

      return (
        <Document>
          <Page size="A4" style={styles.page}>
            <View style={styles.content}>
              {visibleSections.map((section) => {
                switch (section.type) {
                  case 'personal':
                    return <PersonalSection key={section.id} data={section} theme={theme} />;
                  case 'education':
                    return <EducationSection key={section.id} data={section} theme={theme} />;
                  case 'work':
                    return <WorkSection key={section.id} data={section} theme={theme} />;
                  case 'project':
                    return <ProjectSection key={section.id} data={section} theme={theme} />;
                  case 'skill':
                    return <SkillSection key={section.id} data={section} theme={theme} />;
                  default:
                    if (COMMON_TYPES.includes(section.type as typeof COMMON_TYPES[number])) {
                      return <CommonSection key={section.id} data={section} theme={theme} />;
                    }
                    return null;
                }
              })}
            </View>
          </Page>
        </Document>
      );
    }
    ```
  - 原因: classic-business 为单栏布局，内边距比 modern-simple 略大（50pt 左右），整体风格更正式

- [x] 创建 creative-accent 模板 — SidebarSection（侧边栏内容：personal + skill + award + certificate）
  - 位置: `src/components/templates/creative-accent/SidebarSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text, Link } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { PersonalData, SkillData, AwardItem, CertificateItem, SectionData, ThemeConfig } from '@/types/resume';

    interface SidebarProps {
      sections: SectionData[];
      theme: ThemeConfig;
    }

    export function SidebarSection({ sections, theme }: SidebarProps) {
      const { colors, fonts, spacing } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        sidebar: {
          backgroundColor: colors.primary,
          color: '#FFFFFF',
          padding: 20,
          paddingTop: 30,
          height: '100%' as const,
        },
        sidebarTitle: {
          fontFamily: fonts.heading,
          fontSize: 11,
          color: '#FFFFFF',
          opacity: 0.8,
          marginBottom: 6,
          paddingBottom: 3,
          borderBottomWidth: 1,
          borderBottomColor: 'rgba(255,255,255,0.3)',
        },
        name: {
          fontFamily: fonts.heading,
          fontSize: 20,
          color: '#FFFFFF',
          marginBottom: 8,
        },
        contactItem: {
          fontFamily: fonts.body,
          fontSize: 8,
          color: 'rgba(255,255,255,0.85)',
          marginBottom: 3,
        },
        link: {
          fontFamily: fonts.body,
          fontSize: 8,
          color: 'rgba(255,255,255,0.85)',
          textDecoration: 'none' as const,
          marginBottom: 3,
        },
        sectionGap: { marginBottom: spacing.sectionGap },
        categoryLabel: {
          fontFamily: fonts.heading,
          fontSize: 9,
          color: 'rgba(255,255,255,0.9)',
          marginBottom: 3,
        },
        skillText: {
          fontFamily: fonts.body,
          fontSize: 8,
          color: 'rgba(255,255,255,0.85)',
          lineHeight: spacing.lineHeight,
          marginBottom: 2,
        },
        awardTitle: {
          fontFamily: fonts.heading,
          fontSize: 9,
          color: '#FFFFFF',
        },
        awardDetail: {
          fontFamily: fonts.body,
          fontSize: 8,
          color: 'rgba(255,255,255,0.85)',
          marginBottom: 4,
        },
      });

      const personalSection = sections.find((s) => s.type === 'personal');
      const skillSection = sections.find((s) => s.type === 'skill');
      const awardSection = sections.find((s) => s.type === 'award');
      const certSection = sections.find((s) => s.type === 'certificate');

      return (
        <View style={styles.sidebar}>
          {/* 个人信息 */}
          {personalSection && personalSection.visible && (() => {
            const p = personalSection.data as PersonalData;
            return (
              <View style={styles.sectionGap}>
                <Text style={styles.name}>{p.name || '姓名'}</Text>
                {p.phone && <Text style={styles.contactItem}>{p.phone}</Text>}
                {p.email && <Text style={styles.contactItem}>{p.email}</Text>}
                {p.location && <Text style={styles.contactItem}>{p.location}</Text>}
                {p.website && <Link src={p.website} style={styles.link}>{p.website}</Link>}
                {p.github && <Link src={`https://${p.github}`} style={styles.link}>{p.github}</Link>}
                {p.linkedin && <Link src={`https://${p.linkedin}`} style={styles.link}>{p.linkedin}</Link>}
              </View>
            );
          })()}

          {/* 技能 */}
          {skillSection && skillSection.visible && (() => {
            const skillData = skillSection.data as SkillData;
            return (
              <View style={styles.sectionGap}>
                <Text style={styles.sidebarTitle}>{SECTION_TITLES.skill}</Text>
                {skillData.categories.map((cat, i) => (
                  <View key={i} style={{ marginBottom: 4 }}>
                    <Text style={styles.categoryLabel}>{cat.name}</Text>
                    <Text style={styles.skillText}>{cat.items.join('  ·  ')}</Text>
                  </View>
                ))}
              </View>
            );
          })()}

          {/* 奖项 */}
          {awardSection && awardSection.visible && (() => {
            const items = awardSection.data as AwardItem[];
            return (
              <View style={styles.sectionGap}>
                <Text style={styles.sidebarTitle}>{SECTION_TITLES.award}</Text>
                {items.map((item, i) => (
                  <View key={i} style={{ marginBottom: 4 }}>
                    <Text style={styles.awardTitle}>{item.title}</Text>
                    <Text style={styles.awardDetail}>{item.issuer} {item.date}</Text>
                  </View>
                ))}
              </View>
            );
          })()}

          {/* 证书 */}
          {certSection && certSection.visible && (() => {
            const items = certSection.data as CertificateItem[];
            return (
              <View style={styles.sectionGap}>
                <Text style={styles.sidebarTitle}>{SECTION_TITLES.certificate}</Text>
                {items.map((item, i) => (
                  <View key={i} style={{ marginBottom: 3 }}>
                    <Text style={styles.awardTitle}>{item.name}</Text>
                    <Text style={styles.awardDetail}>{item.issuer} {item.date}</Text>
                  </View>
                ))}
              </View>
            );
          })()}
        </View>
      );
    }
    ```
  - 原因: creative-accent 为双栏布局，侧边栏（左侧 30% 宽度）使用主题色深色背景，渲染 personal/skill/award/certificate 四种模块；所有文字为白色/半透明白色，与深色背景形成对比

- [x] 创建 creative-accent 模板 — MainSection（主栏内容：education + work + project + summary + custom）
  - 位置: `src/components/templates/creative-accent/MainSection.tsx`（新建）
  - 内容:
    ```typescript
    import { View, Text, Link } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { SectionProps } from '../shared/types';
    import { createBaseSectionStyles, createThemeStyles, formatDateRange } from '../shared/styles';
    import { SECTION_TITLES } from '../shared/types';
    import type { EducationItem, WorkItem, ProjectItem, SummaryData, CustomData, SectionData, ThemeConfig } from '@/types/resume';

    interface MainProps {
      sections: SectionData[];
      theme: ThemeConfig;
    }

    export function MainSection({ sections, theme }: MainProps) {
      const base = createBaseSectionStyles(theme);
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        ...base,
        sectionTitleAccent: {
          ...base.sectionTitle,
          borderLeftWidth: 3,
          borderLeftColor: colors.primary,
          paddingLeft: 8,
          marginBottom: 8,
        },
        row: {
          flexDirection: 'row' as const,
          justifyContent: 'space-between' as const,
        },
        bulletItem: {
          flexDirection: 'row' as const,
          paddingLeft: 8,
          marginBottom: 2,
        },
        bullet: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: base.itemDescription.fontSize,
          color: '#6B7280',
          marginRight: 4,
        },
        nameRow: {
          flexDirection: 'row' as const,
          alignItems: 'center' as const,
        },
        link: {
          fontFamily: base.itemDescription.fontFamily,
          fontSize: 8,
          color: colors.primary,
          marginLeft: 6,
          textDecoration: 'none' as const,
        },
      });

      const mainTypes = ['education', 'work', 'project', 'summary', 'custom'] as const;
      const mainSections = sections.filter((s) => s.visible && mainTypes.includes(s.type as typeof mainTypes[number]));

      return (
        <View style={{ padding: 24, paddingTop: 30 }}>
          {mainSections.map((section) => {
            const title = section.type === 'custom'
              ? (section.data as CustomData).title || SECTION_TITLES.custom
              : SECTION_TITLES[section.type];

            return (
              <View key={section.id} style={base.section}>
                <Text style={styles.sectionTitleAccent}>{title}</Text>
                {renderMainContent(section.type, section.data, base, styles)}
              </View>
            );
          })}
        </View>
      );
    }

    function renderMainContent(type: string, data: unknown, base: ReturnType<typeof createBaseSectionStyles>, styles: Record<string, unknown>) {
      switch (type) {
        case 'education': {
          const items = data as EducationItem[];
          return items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.school}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              <Text style={base.itemSubtitle}>{[item.major, item.degree].filter(Boolean).join(' · ')}</Text>
              {item.gpa && <Text style={base.itemDescription}>GPA: {item.gpa}</Text>}
            </View>
          ));
        }
        case 'work': {
          const items = data as WorkItem[];
          return items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.company}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              <Text style={base.itemSubtitle}>{item.position}</Text>
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem as object}>
                  <Text style={styles.bullet as object}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ));
        }
        case 'project': {
          const items = data as ProjectItem[];
          return items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <View style={styles.nameRow as object}>
                  <Text style={base.itemTitle}>{item.name}</Text>
                  {item.link && <Link src={item.link} style={styles.link as object}>链接</Link>}
                </View>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              {item.role && <Text style={base.itemSubtitle}>{item.role}</Text>}
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem as object}>
                  <Text style={styles.bullet as object}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ));
        }
        case 'summary': {
          const summaryData = data as SummaryData;
          return <Text style={base.bodyText}>{summaryData.content}</Text>;
        }
        case 'custom': {
          const customData = data as CustomData;
          return customData.items.map((item, i) => (
            <View key={i} style={base.itemRow}>
              <View style={styles.row as object}>
                <Text style={base.itemTitle}>{item.subtitle}</Text>
                <Text style={base.itemDate}>{formatDateRange(item.startDate, item.endDate)}</Text>
              </View>
              {item.descriptions.filter(Boolean).map((desc, di) => (
                <View key={di} style={styles.bulletItem as object}>
                  <Text style={styles.bullet as object}>•</Text>
                  <Text style={base.itemDescription}>{desc}</Text>
                </View>
              ))}
            </View>
          ));
        }
        default:
          return null;
      }
    }
    ```
  - 原因: creative-accent 的主栏（右侧 70% 宽度）渲染 education/work/project/summary/custom 五种模块，Section 标题使用左侧 3pt 主题色竖线装饰（borderLeft），与侧边栏深色背景形成视觉呼应

- [x] 创建 creative-accent 模板 — index.tsx 入口
  - 位置: `src/components/templates/creative-accent/index.tsx`（新建）
  - 内容:
    ```typescript
    import { Document, Page, View } from '@react-pdf/renderer';
    import { StyleSheet } from '@react-pdf/renderer';
    import type { TemplateProps } from '../shared/types';
    import { createThemeStyles } from '../shared/styles';
    import { SidebarSection } from './SidebarSection';
    import { MainSection } from './MainSection';

    export function CreativeAccentTemplate({ resume, theme }: TemplateProps) {
      const { colors } = createThemeStyles(theme);

      const styles = StyleSheet.create({
        page: {
          flexDirection: 'row' as const,
          fontSize: 10,
        },
        sidebar: {
          width: '30%' as const,
          backgroundColor: colors.primary,
        },
        main: {
          width: '70%' as const,
        },
      });

      const visibleSections = resume.sections
        .filter((s) => s.visible)
        .sort((a, b) => a.order - b.order);

      return (
        <Document>
          <Page size="A4" style={styles.page}>
            <View style={styles.sidebar}>
              <SidebarSection sections={visibleSections} theme={theme} />
            </View>
            <View style={styles.main}>
              <MainSection sections={visibleSections} theme={theme} />
            </View>
          </Page>
        </Document>
      );
    }
    ```
  - 原因: creative-accent 为双栏布局，Page 使用 flexDirection: 'row' 实现左右分栏，侧边栏 30% 宽度使用主题色背景，主栏 70% 宽度；SidebarSection 和 MainSection 分别接收全部 visibleSections，内部按类型筛选渲染

- [x] 创建 TemplateRenderer 模板路由组件
  - 位置: `src/components/preview/TemplateRenderer.tsx`（新建）
  - 内容:
    ```typescript
    import type { ResumeData, ThemeConfig } from '@/types/resume';
    import type { TemplateRegistry } from '@/components/templates/shared/types';
    import { ModernSimpleTemplate } from '@/components/templates/modern-simple';
    import { ClassicBusinessTemplate } from '@/components/templates/classic-business';
    import { CreativeAccentTemplate } from '@/components/templates/creative-accent';

    // 模板注册表
    const TEMPLATE_REGISTRY: TemplateRegistry = {
      'modern-simple': ModernSimpleTemplate,
      'classic-business': ClassicBusinessTemplate,
      'creative-accent': CreativeAccentTemplate,
    };

    // 根据 templateId 获取模板组件
    export function getTemplateComponent(templateId: string): React.ComponentType<{ resume: ResumeData; theme: ThemeConfig }> {
      return TEMPLATE_REGISTRY[templateId] || ModernSimpleTemplate;
    }

    // 渲染模板组件（供 PDFPreview 和 ExportButton 使用）
    export function TemplateRenderer({
      resume,
      theme,
      templateId,
    }: {
      resume: ResumeData;
      theme: ThemeConfig;
      templateId: string;
    }) {
      const TemplateComponent = getTemplateComponent(templateId);
      return <TemplateComponent resume={resume} theme={theme} />;
    }
    ```
  - 原因: TemplateRenderer 是模板路由层，维护模板注册表（templateId → 组件映射），提供 getTemplateComponent 函数供 PDFPreview 和 ExportButton 使用；templateId 不存在时回退到 modern-simple

- [x] 创建 PDFPreview 实时预览组件
  - 位置: `src/components/preview/PDFPreview.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useMemo, useState, useEffect } from 'react';
    import { pdf } from '@react-pdf/renderer';
    import { useResumeStore } from '@/store/resume-store';
    import { TemplateRenderer } from './TemplateRenderer';

    export function PDFPreview() {
      const currentResume = useResumeStore((s) => s.currentResume);
      const previewScale = useResumeStore((s) => s.previewScale);
      const [blobUrl, setBlobUrl] = useState<string | null>(null);
      const [generating, setGenerating] = useState(false);

      // 使用 useMemo 缓存模板组件实例，依赖 resume 数据和 theme
      const templateElement = useMemo(() => {
        if (!currentResume) return null;
        return (
          <TemplateRenderer
            resume={currentResume}
            theme={currentResume.theme}
            templateId={currentResume.templateId}
          />
        );
      }, [currentResume]);

      // 生成 PDF blob URL，带 debounce 300ms
      useEffect(() => {
        if (!templateElement) {
          setBlobUrl(null);
          return;
        }

        setGenerating(true);
        const timer = setTimeout(() => {
          const generatePdf = async () => {
            try {
              const blob = await pdf(templateElement).toBlob();
              const url = URL.createObjectURL(blob);
              setBlobUrl((prev) => {
                if (prev) URL.revokeObjectURL(prev);
                return url;
              });
            } catch (err) {
              console.error('PDF 生成失败:', err);
            } finally {
              setGenerating(false);
            }
          };
          generatePdf();
        }, 300);

        return () => clearTimeout(timer);
      }, [templateElement]);

      if (!currentResume) {
        return (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            请选择或创建一份简历
          </div>
        );
      }

      return (
        <div className="h-full flex flex-col items-center bg-gray-100 overflow-auto p-4">
          {generating && (
            <div className="absolute top-2 right-2 text-xs text-gray-400">生成中...</div>
          )}
          {blobUrl && (
            <iframe
              src={blobUrl}
              style={{
                width: `${210 * previewScale * 3.78}px`,
                height: `${297 * previewScale * 3.78}px`,
                border: '1px solid #d1d5db',
                borderRadius: '4px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              }}
              title="PDF 预览"
            />
          )}
        </div>
      );
    }
    ```
  - 原因: PDFPreview 使用 pdf().toBlob() 生成 PDF blob 并通过 iframe 显示，实现预览与导出完全一致；useMemo 缓存模板组件实例避免不必要的重渲染，useEffect 内 300ms setTimeout 实现 debounce；每次生成新 blob 前释放旧 blob 的 ObjectURL 防止内存泄漏；iframe 尺寸根据 A4 (210x297mm) 和 previewScale 计算

- [x] 创建 ExportButton PDF 导出按钮
  - 位置: `src/components/preview/ExportButton.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState } from 'react';
    import { pdf } from '@react-pdf/renderer';
    import { useResumeStore } from '@/store/resume-store';
    import { TemplateRenderer } from './TemplateRenderer';
    import type { PersonalData } from '@/types/resume';

    export function ExportButton() {
      const currentResume = useResumeStore((s) => s.currentResume);
      const [exporting, setExporting] = useState(false);

      const handleExport = async () => {
        if (!currentResume) return;
        setExporting(true);
        try {
          const templateElement = (
            <TemplateRenderer
              resume={currentResume}
              theme={currentResume.theme}
              templateId={currentResume.templateId}
            />
          );
          const blob = await pdf(templateElement).toBlob();
          const personalSection = currentResume.sections.find((s) => s.type === 'personal');
          const personal = personalSection?.data as PersonalData | undefined;

          // 文件名格式: 姓名_岗位_公司.pdf
          const name = personal?.name || '未命名';
          const position = currentResume.name || '简历';
          const filename = `${name}_${position}.pdf`;

          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = filename;
          link.click();
          URL.revokeObjectURL(url);
        } catch (err) {
          console.error('PDF 导出失败:', err);
        } finally {
          setExporting(false);
        }
      };

      return (
        <button
          className="px-4 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
          onClick={handleExport}
          disabled={!currentResume || exporting}
        >
          {exporting ? '导出中...' : '导出 PDF'}
        </button>
      );
    }
    ```
  - 原因: ExportButton 调用 pdf().toBlob() 生成与预览完全一致的 PDF，通过创建临时 <a> 标签触发下载；文件名格式为"姓名_简历名称.pdf"（spec 要求"姓名_岗位_公司.pdf"，当前数据模型中简历 name 可作为岗位/公司标识）；导出完成后释放 ObjectURL

- [x] 创建 EditorRight 右栏主组件
  - 位置: `src/components/preview/EditorRight.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import { PDFPreview } from './PDFPreview';
    import { ExportButton } from './ExportButton';

    export function EditorRight() {
      const currentResume = useResumeStore((s) => s.currentResume);
      const previewScale = useResumeStore((s) => s.previewScale);
      const setPreviewScale = useResumeStore((s) => s.setPreviewScale);

      return (
        <div className="h-full flex flex-col">
          {/* 顶栏：缩放控制 + 导出按钮 */}
          <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-white">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">缩放:</span>
              {[0.5, 0.75, 1.0].map((scale) => (
                <button
                  key={scale}
                  className={`px-2 py-1 text-xs rounded ${
                    previewScale === scale
                      ? 'bg-blue-100 text-blue-700'
                      : 'text-gray-600 hover:bg-gray-100'
                  }`}
                  onClick={() => setPreviewScale(scale)}
                >
                  {Math.round(scale * 100)}%
                </button>
              ))}
            </div>
            <ExportButton />
          </div>
          {/* PDF 预览区域 */}
          <div className="flex-1 overflow-hidden">
            <PDFPreview />
          </div>
        </div>
      );
    }
    ```
  - 原因: EditorRight 是右栏入口组件，顶栏提供缩放控制（50%/75%/100%）和导出按钮，主体区域渲染 PDFPreview；缩放比例通过 Store 的 previewScale 管理

- [x] 修改 page.tsx 替换右栏占位为 EditorRight
  - 位置: `src/app/page.tsx`（修改 Task 4 的右栏占位区域）
  - 将右栏占位 `<div className="w-3/5 bg-gray-100 flex items-center justify-center text-gray-400 text-sm">PDF 预览区域（Task 5 实现）</div>` 替换为:
    ```typescript
    import { EditorRight } from '@/components/preview/EditorRight';
    // ...
    <div className="w-3/5 bg-gray-100">
      <EditorRight />
    </div>
    ```
  - 原因: 集成右栏 PDF 预览组件，替换 Task 4 的占位文本

- [x] 为模板样式映射和 TemplateRenderer 编写单元测试
  - 测试文件: `src/components/templates/__tests__/template-styles.test.ts`（新建）
  - 测试场景:
    - COLOR_MAP: 每种 colorScheme（blue/green/gray/red/purple/black）均包含 primary/light/text 三个色值字符串 → primary 以 # 开头
    - SPACING_MAP: 每种 spacing（compact/standard/spacious）均包含 sectionGap/lineHeight/itemGap → compact 值 < standard 值 < spacious 值
    - FONT_MAP: 每种 font（default/serif/mono）均包含 heading/body → 值为 react-pdf 内置字体名
    - createThemeStyles: 传入 { colorScheme: 'blue', spacing: 'compact', font: 'serif' } → 返回 colors.primary 为 '#2563EB'，spacing.sectionGap 为 8，fonts.heading 为 'Times-Bold'
    - createBaseSectionStyles: 传入 theme → 返回包含 section/sectionTitle/itemRow/itemTitle/itemSubtitle/itemDate/itemDescription/bodyText 键的 StyleSheet 对象
    - formatDateRange: 传入 ('2020-09', '2024-06') → 返回 '2020-09 - 2024-06'；传入 ('2020-09', '') → 返回 '2020-09 - 至今'；传入 ('', '') → 返回 '至今'
    - SECTION_TITLES: 每种 SectionType 均有对应中文标题字符串
  - 运行命令: `npx vitest run src/components/templates/__tests__/template-styles.test.ts`
  - 预期: 所有测试通过

- [x] 为 TemplateRenderer 编写单元测试
  - 测试文件: `src/components/preview/__tests__/TemplateRenderer.test.tsx`（新建）
  - 测试场景:
    - getTemplateComponent: 传入 'modern-simple' → 返回 ModernSimpleTemplate 组件
    - getTemplateComponent: 传入 'classic-business' → 返回 ClassicBusinessTemplate 组件
    - getTemplateComponent: 传入 'creative-accent' → 返回 CreativeAccentTemplate 组件
    - getTemplateComponent: 传入 'unknown-template' → 返回 ModernSimpleTemplate（回退默认）
    - TemplateRenderer: 传入 templateId='classic-business' + mock resume/theme → 渲染 ClassicBusinessTemplate 组件
  - 运行命令: `npx vitest run src/components/preview/__tests__/TemplateRenderer.test.tsx`
  - 预期: 所有测试通过

- [x] 为 ExportButton 编写单元测试
  - 测试文件: `src/components/preview/__tests__/ExportButton.test.tsx`（新建）
  - 测试场景:
    - ExportButton: currentResume 为 null → 按钮显示"导出 PDF"且 disabled
    - ExportButton: currentResume 存在 → 按钮显示"导出 PDF"且可点击
    - ExportButton: 点击后 → 调用 pdf().toBlob() → 创建下载链接且 download 属性包含姓名
  - 运行命令: `npx vitest run src/components/preview/__tests__/ExportButton.test.tsx`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证所有模板组件文件存在
  - `find src/components/templates -name "*.tsx" -o -name "*.ts" | sort`
  - 预期: 输出包含 shared/types.ts, shared/styles.ts, modern-simple/index.tsx, modern-simple/PersonalSection.tsx, modern-simple/EducationSection.tsx, modern-simple/WorkSection.tsx, modern-simple/ProjectSection.tsx, modern-simple/SkillSection.tsx, modern-simple/CommonSection.tsx, classic-business/index.tsx, classic-business/PersonalSection.tsx, classic-business/EducationSection.tsx, classic-business/WorkSection.tsx, classic-business/ProjectSection.tsx, classic-business/SkillSection.tsx, classic-business/CommonSection.tsx, creative-accent/index.tsx, creative-accent/SidebarSection.tsx, creative-accent/MainSection.tsx

- [x] 验证所有预览组件文件存在
  - `find src/components/preview -name "*.tsx" | sort`
  - 预期: 输出包含 EditorRight.tsx, PDFPreview.tsx, TemplateRenderer.tsx, ExportButton.tsx

- [x] 验证模板注册表包含 3 套模板
  - `grep -c "modern-simple\|classic-business\|creative-accent" src/components/preview/TemplateRenderer.tsx`
  - 预期: 输出 ≥ 3

- [x] 验证 PDFPreview 使用 debounce 300ms
  - `grep -c "300" src/components/preview/PDFPreview.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 ExportButton 文件名格式包含姓名
  - `grep -c "filename" src/components/preview/ExportButton.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 page.tsx 使用 EditorRight 组件
  - `grep -c "EditorRight" src/app/page.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 creative-accent 使用双栏布局
  - `grep -c "flexDirection.*row\|width.*30%\|width.*70%" src/components/templates/creative-accent/index.tsx`
  - 预期: 输出 ≥ 2

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证模板样式映射单元测试通过
  - `npx vitest run src/components/templates/__tests__/template-styles.test.ts`
  - 预期: 所有测试通过

- [x] 验证 TemplateRenderer 单元测试通过
  - `npx vitest run src/components/preview/__tests__/TemplateRenderer.test.tsx`
  - 预期: 所有测试通过

- [x] 验证 ExportButton 单元测试通过
  - `npx vitest run src/components/preview/__tests__/ExportButton.test.tsx`
  - 预期: 所有测试通过

---

### Task 6: 拖拽排序与模块管理

**背景:**
本 Task 实现编辑器左栏的模块间拖拽排序、工作/项目经历描述条目间拖拽排序，以及模块的添加/删除/显示隐藏功能集成。当前 EditorLeft（Task 4 产出）以静态顺序渲染 SectionContainer，用户无法通过拖拽调整模块顺序；WorkForm 和 ProjectForm 的描述条目以静态列表渲染，无法拖拽排序。本 Task 引入 @dnd-kit/core + @dnd-kit/sortable 实现拖拽交互，拖拽结束后调用 Store 的 reorderSections action 更新模块顺序，或更新 Section 的 data 字段重排描述条目。Task 7（排版微调）依赖本 Task 产出的模块顺序正确性，Task 9（AI 面板）依赖描述条目的可定位性。

**涉及文件:**
- 新建: `src/components/editor/SortableSection.tsx`, `src/components/editor/SortableItem.tsx`, `src/components/editor/DndContextWrapper.tsx`, `src/components/editor/DragOverlay.tsx`, `src/components/editor/__tests__/dnd.test.tsx`
- 修改: `src/components/editor/EditorLeft.tsx`（集成 DndContextWrapper 包裹，替换静态 SectionContainer 列表为 SortableSection）, `src/components/editor/sections/WorkForm.tsx`（描述条目拖拽排序）, `src/components/editor/sections/ProjectForm.tsx`（描述条目拖拽排序）

**执行步骤:**

- [x] 创建 SortableSection 组件 — 包裹 SectionContainer 使其可拖拽排序
  - 位置: `src/components/editor/SortableSection.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useSortable } from '@dnd-kit/sortable';
    import { CSS } from '@dnd-kit/utilities';
    import { SectionContainer } from './SectionContainer';
    type SectionType = import('@/types/resume').SectionType;

    interface SortableSectionProps {
      sectionId: string;
      sectionType: SectionType;
      customTitle?: string;
      visible: boolean;
      children: React.ReactNode;
    }

    export function SortableSection({
      sectionId, sectionType, customTitle, visible, children,
    }: SortableSectionProps) {
      const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
      } = useSortable({ id: sectionId });

      const style: React.CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      };

      return (
        <div ref={setNodeRef} style={style} {...attributes}>
          <SectionContainer
            sectionId={sectionId}
            sectionType={sectionType}
            customTitle={customTitle}
            visible={visible}
            dragHandleProps={listeners}
          >
            {children}
          </SectionContainer>
        </div>
      );
    }
    ```
  - 原因: useSortable 为 SectionContainer 提供拖拽能力（transform/transition/opacity），dragHandleProps 传递给 SectionContainer 的标题栏作为拖拽手柄，拖拽中降低透明度提供视觉反馈

- [x] 修改 SectionContainer — 接收 dragHandleProps 并绑定到标题栏拖拽手柄
  - 位置: `src/components/editor/SectionContainer.tsx`
  - 修改 SectionContainerProps 接口，新增 `dragHandleProps?: Record<string, unknown>` 属性
  - 在标题栏的折叠按钮旁新增拖拽手柄元素:
    ```tsx
    <span
      className="cursor-grab text-gray-400 hover:text-gray-600 active:cursor-grabbing text-sm"
      {...dragHandleProps}
    >
      ⠿
    </span>
    ```
  - 将拖拽手柄放在标题栏 flex 容器的最左侧（折叠按钮之前），使整个标题栏布局为: `[⠿] [▶] [标题] ... [显隐] [删除]`
  - 原因: 拖拽手柄限定在标题栏的 ⠿ 图标上，避免拖拽与表单输入、按钮点击冲突；dragHandleProps 由 SortableSection 的 useSortable.listeners 传入

- [x] 创建 SortableItem 组件 — 包裹描述条目使其可拖拽排序
  - 位置: `src/components/editor/SortableItem.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useSortable } from '@dnd-kit/sortable';
    import { CSS } from '@dnd-kit/utilities';

    interface SortableItemProps {
      id: string;
      children: React.ReactNode;
    }

    export function SortableItem({ id, children }: SortableItemProps) {
      const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
      } = useSortable({ id });

      const style: React.CSSProperties = {
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.5 : 1,
      };

      return (
        <div ref={setNodeRef} style={style} {...attributes}>
          {typeof children === 'function'
            ? (children as (props: { dragHandleProps: Record<string, unknown> }) => React.ReactNode)({ dragHandleProps: listeners })
            : children}
          </div>
      );
    }
    ```
  - 原因: SortableItem 是通用的可排序条目包装器，支持 render children 模式将 dragHandleProps 传递给子组件，使描述条目的拖拽手柄可精确绑定到 ⠿ 图标而非整个输入框

- [x] 创建 DragOverlay 组件 — 拖拽过程中的视觉反馈层
  - 位置: `src/components/editor/DragOverlay.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { DragOverlay as DndDragOverlay } from '@dnd-kit/core';
    type SectionType = import('@/types/resume').SectionType;

    const SECTION_TITLES: Record<SectionType, string> = {
      personal: '个人信息',
      education: '教育经历',
      work: '工作经历',
      project: '项目经历',
      skill: '技能',
      award: '奖项',
      certificate: '证书',
      summary: '摘要',
      custom: '自定义',
    };

    interface DragOverlayProps {
      activeSection: { id: string; type: SectionType; customTitle?: string } | null;
      activeDescription: { id: string; text: string } | null;
    }

    export function DragOverlay({ activeSection, activeDescription }: DragOverlayProps) {
      return (
        <DndDragOverlay dropAnimation={null}>
          {activeSection && (
            <div className="bg-white border border-blue-300 rounded-lg px-4 py-2 shadow-lg text-sm font-medium text-blue-700">
              {activeSection.customTitle || SECTION_TITLES[activeSection.type]}
            </div>
          )}
          {activeDescription && (
            <div className="bg-white border border-blue-300 rounded px-3 py-1 shadow text-sm text-gray-700">
              {activeDescription.text || '空描述'}
            </div>
          )}
        </DndDragOverlay>
      );
    }
    ```
  - 原因: DragOverlay 在拖拽过程中显示半透明的拖拽预览，模块拖拽显示模块标题，描述条目拖拽显示描述文本；dropAnimation 设为 null 避免动画延迟

- [x] 创建 DndContextWrapper 组件 — 拖拽上下文容器
  - 位置: `src/components/editor/DndContextWrapper.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState, useCallback } from 'react';
    import {
      DndContext,
      closestCenter,
      KeyboardSensor,
      PointerSensor,
      useSensor,
      useSensors,
      DragStartEvent,
      DragEndEvent,
    } from '@dnd-kit/core';
    import {
      SortableContext,
      sortableKeyboardCoordinates,
      verticalListSortingStrategy,
    } from '@dnd-kit/sortable';
    import { useResumeStore } from '@/store/resume-store';
    import type { SectionType } from '@/types/resume';
    import { DragOverlay } from './DragOverlay';

    type ActiveSection = { id: string; type: SectionType; customTitle?: string };
    type ActiveDescription = { id: string; text: string };

    // 区分拖拽类型：模块排序 vs 描述条目排序
    // 模块 ID 格式: section-{uuid}
    // 描述条目 ID 格式: desc-{sectionId}-{itemIndex}-{descIndex}
    function isDescriptionId(id: string): boolean {
      return id.startsWith('desc-');
    }

    interface DndContextWrapperProps {
      sectionIds: string[];
      children: React.ReactNode;
    }

    export function DndContextWrapper({ sectionIds, children }: DndContextWrapperProps) {
      const [activeSection, setActiveSection] = useState<ActiveSection | null>(null);
      const [activeDescription, setActiveDescription] = useState<ActiveDescription | null>(null);
      const reorderSections = useResumeStore((s) => s.reorderSections);
      const currentResume = useResumeStore((s) => s.currentResume);

      const sensors = useSensors(
        useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
        useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
      );

      const handleDragStart = useCallback((event: DragStartEvent) => {
        const { active } = event;
        const id = String(active.id);
        if (isDescriptionId(id)) {
          // 描述条目拖拽 — 从 active.data.current 获取文本
          const text = (active.data.current as { text?: string })?.text ?? '';
          setActiveDescription({ id, text });
        } else {
          // 模块拖拽 — 从 currentResume 查找模块信息
          const section = currentResume?.sections.find((s) => s.id === id);
          if (section) {
            setActiveSection({
              id,
              type: section.type,
              customTitle: section.type === 'custom'
                ? (section.data as { title: string }).title
                : undefined,
            });
          }
        }
      }, [currentResume]);

      const handleDragEnd = useCallback((event: DragEndEvent) => {
        const { active, over } = event;
        setActiveSection(null);
        setActiveDescription(null);

        if (!over || active.id === over.id) return;

        const activeId = String(active.id);
        const overId = String(over.id);

        if (!isDescriptionId(activeId)) {
          // 模块间排序
          const oldIndex = sectionIds.indexOf(activeId);
          const newIndex = sectionIds.indexOf(overId);
          if (oldIndex !== -1 && newIndex !== -1 && oldIndex !== newIndex) {
            const newOrder = [...sectionIds];
            newOrder.splice(oldIndex, 1);
            newOrder.splice(newIndex, 0, activeId);
            reorderSections(newOrder);
          }
        }
        // 描述条目排序的 onDragEnd 由各表单组件内部处理
        // （通过 SortableContext 的 onDragEnd 回调）
      }, [sectionIds, reorderSections]);

      return (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext items={sectionIds} strategy={verticalListSortingStrategy}>
            {children}
          </SortableContext>
          <DragOverlay activeSection={activeSection} activeDescription={activeDescription} />
        </DndContext>
      );
    }
    ```
  - 原因: DndContextWrapper 是唯一的 DndContext 提供者，统一管理模块间拖拽和描述条目拖拽；通过 ID 前缀（desc-）区分两种拖拽类型；模块拖拽的 onDragEnd 调用 reorderSections 更新顺序；PointerSensor 设置 5px 激活距离避免误触；描述条目拖拽的排序逻辑由各表单组件内部的嵌套 SortableContext 处理

- [x] 修改 EditorLeft — 集成 DndContextWrapper，替换静态列表为 SortableSection
  - 位置: `src/components/editor/EditorLeft.tsx`
  - 修改导入: 新增 `import { DndContextWrapper } from './DndContextWrapper';` 和 `import { SortableSection } from './SortableSection';`，移除 `SectionContainer` 直接导入（改为通过 SortableSection 间接使用）
  - 修改 EditorLeft 组件渲染逻辑:
    ```tsx
    export function EditorLeft() {
      const currentResume = useResumeStore((s) => s.currentResume);

      if (!currentResume) {
        return (
          <div className="flex items-center justify-center h-full text-gray-400 text-sm">
            请选择或创建一份简历
          </div>
        );
      }

      const sectionIds = currentResume.sections.map((s) => s.id);

      return (
        <DndContextWrapper sectionIds={sectionIds}>
          <div className="h-full overflow-y-auto px-4 py-4">
            {currentResume.sections.map((section) => (
              <SortableSection
                key={section.id}
                sectionId={section.id}
                sectionType={section.type}
                customTitle={section.type === 'custom' ? (section.data as CustomData).title : undefined}
                visible={section.visible}
              >
                <SectionForm section={section} />
              </SortableSection>
            ))}
            <AddSectionButton />
          </div>
        </DndContextWrapper>
      );
    }
    ```
  - 原因: DndContextWrapper 包裹整个模块列表提供拖拽上下文，sectionIds 传入 SortableContext 用于排序计算；每个 SectionContainer 替换为 SortableSection 包裹，使其可拖拽；AddSectionButton 不参与拖拽排序，放在 SortableContext 外部

- [x] 修改 WorkForm — 描述条目拖拽排序
  - 位置: `src/components/editor/sections/WorkForm.tsx`
  - 新增导入:
    ```typescript
    import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
    import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core';
    import { SortableItem } from '../SortableItem';
    ```
  - 在 WorkForm 组件内部新增拖拽排序逻辑:
    ```typescript
    // 在 WorkForm 函数体内部，updateSection 声明之后
    const sensors = useSensors(
      useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    );

    const handleDescriptionDragEnd = (itemIndex: number) => (event: DragEndEvent) => {
      const { active, over } = event;
      if (!over || active.id === over.id) return;

      const descIds = data[itemIndex].descriptions.map((_, di) => `desc-${sectionId}-${itemIndex}-${di}`);
      const oldIndex = descIds.indexOf(String(active.id));
      const newIndex = descIds.indexOf(String(over.id));
      if (oldIndex === -1 || newIndex === -1) return;

      const descriptions = [...data[itemIndex].descriptions];
      const [moved] = descriptions.splice(oldIndex, 1);
      descriptions.splice(newIndex, 0, moved);
      const items = [...data];
      items[itemIndex] = { ...items[itemIndex], descriptions };
      updateSection(sectionId, { data: items } as Partial<SectionData>);
    };
    ```
  - 替换描述条目渲染部分，将每个描述条目包裹在 SortableItem 中:
    ```tsx
    <div className="mb-3">
      <label className="block text-sm font-medium text-gray-700 mb-1">工作描述</label>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDescriptionDragEnd(index)}>
        <SortableContext
          items={data[index].descriptions.map((_, di) => `desc-${sectionId}-${index}-${di}`)}
          strategy={verticalListSortingStrategy}
        >
          {item.descriptions.map((desc, descIndex) => {
            const descId = `desc-${sectionId}-${index}-${descIndex}`;
            return (
              <SortableItem key={descId} id={descId}>
                {({ dragHandleProps }) => (
                  <div className="flex gap-1 mb-1 items-center">
                    <span
                      className="cursor-grab text-gray-400 hover:text-gray-600 active:cursor-grabbing text-xs"
                      {...dragHandleProps}
                    >
                      ⠿
                    </span>
                    <input
                      className="flex-1 border border-gray-300 rounded px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                      value={desc}
                      onChange={(e) => updateDescription(index, descIndex, e.target.value)}
                      placeholder="负责..."
                    />
                    <button
                      className="text-xs text-red-400 hover:text-red-600 px-1"
                      onClick={() => removeDescription(index, descIndex)}
                    >
                      ✕
                    </button>
                  </div>
                )}
              </SortableItem>
            );
          })}
        </SortableContext>
      </DndContext>
      <button
        className="text-xs text-blue-600 hover:text-blue-800"
        onClick={() => addDescription(index)}
      >
        + 添加描述
      </button>
    </div>
    ```
  - 原因: 每个工作经历条目的描述列表独立排序，使用嵌套的 DndContext + SortableContext 隔离各条目的拖拽范围；描述条目 ID 格式 `desc-{sectionId}-{itemIndex}-{descIndex}` 确保全局唯一；拖拽手柄 ⠿ 绑定到 dragHandleProps，避免与输入框交互冲突

- [x] 修改 ProjectForm — 描述条目拖拽排序
  - 位置: `src/components/editor/sections/ProjectForm.tsx`
  - 新增导入: 与 WorkForm 相同的 dnd-kit 导入 + SortableItem
  - 在 ProjectForm 组件内部新增与 WorkForm 相同结构的拖拽排序逻辑（handleDescriptionDragEnd、sensors）
  - 替换描述条目渲染部分，结构与 WorkForm 完全一致，仅标签文本从"工作描述"改为"项目描述"
  - 原因: ProjectItem 的 descriptions 结构与 WorkItem 相同，拖拽排序实现逻辑完全一致

- [x] 确认模块管理功能与 Store action 集成
  - 位置: `src/components/editor/SectionContainer.tsx`（已在 Task 4 中实现）
  - 验证以下调用链完整:
    - 删除按钮 → `removeSection(sectionId)` — Task 4 已实现，无需修改
    - 显隐按钮 → `toggleSectionVisibility(sectionId)` — Task 4 已实现，无需修改
  - 位置: `src/components/editor/sections/AddSectionButton.tsx`（已在 Task 4 中实现）
  - 验证: 点击添加 → `addSection(type)` — Task 4 已实现，无需修改
  - 原因: Task 4 已实现 addSection/removeSection/toggleSectionVisibility 的调用，本 Task 仅确认集成正确，无需额外修改

- [x] 为拖拽排序组件编写单元测试
  - 测试文件: `src/components/editor/__tests__/dnd.test.tsx`（新建）
  - 测试场景:
    - SortableSection: 渲染时传入 sectionId/sectionType/visible → 包裹的 SectionContainer 正确渲染标题和子内容
    - SortableSection: isDragging=true → 容器 opacity 为 0.5
    - SortableItem: 渲染时传入 id → 子组件接收 dragHandleProps 且 dragHandleProps 为对象
    - DragOverlay: activeSection 有值 → 渲染模块标题文本（如"工作经历"）
    - DragOverlay: activeSection 为 null 且 activeDescription 有值 → 渲染描述文本
    - DragOverlay: 两者均为 null → 不渲染任何内容
    - DndContextWrapper: 传入 sectionIds=['a','b','c'] → 内部 SortableContext 的 items 为 ['a','b','c']
    - isDescriptionId: 传入 'desc-xxx' → 返回 true；传入 'section-uuid' → 返回 false
    - WorkForm 描述拖拽: 渲染含 2 条描述的工作经历 → 拖拽第 1 条到第 2 条位置 → updateSection 被调用且 descriptions 顺序反转
    - ProjectForm 描述拖拽: 渲染含 3 条描述的项目经历 → 拖拽第 3 条到第 1 条位置 → updateSection 被调用且 descriptions[0] 为原第 3 条内容
  - 运行命令: `npx vitest run src/components/editor/__tests__/dnd.test.tsx`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证拖拽排序组件文件存在
  - `find src/components/editor -name "SortableSection.tsx" -o -name "SortableItem.tsx" -o -name "DndContextWrapper.tsx" -o -name "DragOverlay.tsx" | sort`
  - 预期: 输出包含 DndContextWrapper.tsx, DragOverlay.tsx, SortableItem.tsx, SortableSection.tsx

- [x] 验证 EditorLeft 使用 DndContextWrapper 和 SortableSection
  - `grep -c "DndContextWrapper\|SortableSection" src/components/editor/EditorLeft.tsx`
  - 预期: 输出 ≥ 2

- [x] 验证 SectionContainer 接收 dragHandleProps
  - `grep -c "dragHandleProps" src/components/editor/SectionContainer.tsx`
  - 预期: 输出 ≥ 2（接口定义 + 使用处）

- [x] 验证 SectionContainer 标题栏包含拖拽手柄
  - `grep -c "cursor-grab" src/components/editor/SectionContainer.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 WorkForm 使用 SortableItem 包裹描述条目
  - `grep -c "SortableItem\|SortableContext\|DndContext" src/components/editor/sections/WorkForm.tsx`
  - 预期: 输出 ≥ 3

- [x] 验证 ProjectForm 使用 SortableItem 包裹描述条目
  - `grep -c "SortableItem\|SortableContext\|DndContext" src/components/editor/sections/ProjectForm.tsx`
  - 预期: 输出 ≥ 3

- [x] 验证 DndContextWrapper 调用 reorderSections
  - `grep -c "reorderSections" src/components/editor/DndContextWrapper.tsx`
  - 预期: 输出 ≥ 2（声明 + 调用）

- [x] 验证描述条目 ID 格式为 desc- 前缀
  - `grep -c "desc-" src/components/editor/sections/WorkForm.tsx`
  - 预期: 输出 ≥ 2

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证拖拽排序单元测试通过
  - `npx vitest run src/components/editor/__tests__/dnd.test.tsx`
  - 预期: 所有测试通过


---

### Task 7: 排版微调与模板切换

**背景:**
本 Task 实现顶栏排版调整面板（配色 6 种、间距 3 档、字体 3 种）和模板切换下拉选择，用户可实时预览排版效果和模板切换结果。当前项目已有 Zustand Store（Task 3 产出，提供 updateTheme/updateTemplateId actions 和 currentResume 数据）和模板系统（Task 5 产出，3 套模板组件 + ThemeConfig 映射逻辑），但顶栏尚未实现，排版调整和模板切换无 UI 入口。Task 9（AI 面板）依赖本 Task 产出的 AIButton 按钮和 aiPanelOpen Store 状态，Task 10（简历管理）依赖本 Task 产出的顶栏布局。

**涉及文件:**
- 新建: `src/components/toolbar/Toolbar.tsx`, `src/components/toolbar/ThemePanel.tsx`, `src/components/toolbar/TemplateSelector.tsx`, `src/components/toolbar/AIButton.tsx`, `src/components/toolbar/ExportPDFButton.tsx`, `src/components/toolbar/__tests__/toolbar.test.tsx`
- 修改: `src/store/resume-store.ts`（新增 aiPanelOpen 状态和 toggleAIPanel action）, `src/app/page.tsx`（集成顶栏）

**执行步骤:**

- [x] 在 Zustand Store 中新增 aiPanelOpen 状态和 toggleAIPanel action
  - 位置: `src/store/resume-store.ts`
  - 在 ResumeState 接口中新增字段: `aiPanelOpen: boolean`
  - 在 ResumeActions 接口中新增方法: `toggleAIPanel: () => void`
  - 在 Store 初始状态中新增: `aiPanelOpen: false`
  - 在 Store 实现中新增:
    ```typescript
    toggleAIPanel: () => {
      set((state) => ({ aiPanelOpen: !state.aiPanelOpen }));
    },
    ```
  - 原因: AIButton 需要一个全局状态控制 AI 面板的显隐，Task 9 的 AI 面板组件将读取此状态决定是否渲染；将此状态放在 Store 而非组件内部，是因为 AI 面板的开关由顶栏 AIButton 触发但面板渲染在独立区域，需要跨组件共享状态

- [x] 创建 ThemePanel 排版调整面板组件
  - 位置: `src/components/toolbar/ThemePanel.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import type { ColorScheme, Spacing, FontFamily } from '@/types/resume';

    const COLOR_OPTIONS: { value: ColorScheme; label: string; className: string }[] = [
      { value: 'blue',   label: '蓝色', className: 'bg-blue-600' },
      { value: 'green',  label: '绿色', className: 'bg-green-600' },
      { value: 'gray',   label: '灰色', className: 'bg-gray-600' },
      { value: 'red',    label: '红色', className: 'bg-red-600' },
      { value: 'purple', label: '紫色', className: 'bg-purple-600' },
      { value: 'black',  label: '黑色', className: 'bg-black' },
    ];

    const SPACING_OPTIONS: { value: Spacing; label: string }[] = [
      { value: 'compact',  label: '紧凑' },
      { value: 'standard', label: '标准' },
      { value: 'spacious', label: '宽松' },
    ];

    const FONT_OPTIONS: { value: FontFamily; label: string }[] = [
      { value: 'default', label: '默认' },
      { value: 'serif',   label: '衬线' },
      { value: 'mono',    label: '等宽' },
    ];

    interface ThemePanelProps {
      open: boolean;
      onClose: () => void;
    }

    export function ThemePanel({ open, onClose }: ThemePanelProps) {
      const theme = useResumeStore((s) => s.currentResume?.theme);
      const updateTheme = useResumeStore((s) => s.updateTheme);

      if (!open || !theme) return null;

      return (
        <div className="absolute top-full left-0 mt-1 w-64 bg-white border border-gray-200 rounded-lg shadow-lg p-4 z-50">
          {/* 配色选择 */}
          <div className="mb-4">
            <div className="text-xs text-gray-500 mb-2">配色</div>
            <div className="flex gap-2">
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`w-8 h-8 rounded-full ${opt.className} ${
                    theme.colorScheme === opt.value
                      ? 'ring-2 ring-offset-2 ring-blue-500'
                      : 'hover:ring-2 hover:ring-offset-1 hover:ring-gray-300'
                  }`}
                  title={opt.label}
                  onClick={() => updateTheme({ colorScheme: opt.value })}
                />
              ))}
            </div>
          </div>

          {/* 间距选择 */}
          <div className="mb-4">
            <div className="text-xs text-gray-500 mb-2">间距</div>
            <div className="flex gap-2">
              {SPACING_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`px-3 py-1.5 text-xs rounded border ${
                    theme.spacing === opt.value
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                  onClick={() => updateTheme({ spacing: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* 字体选择 */}
          <div>
            <div className="text-xs text-gray-500 mb-2">字体</div>
            <div className="flex gap-2">
              {FONT_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`px-3 py-1.5 text-xs rounded border ${
                    theme.font === opt.value
                      ? 'bg-blue-50 border-blue-300 text-blue-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                  onClick={() => updateTheme({ font: opt.value })}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }
    ```
  - 原因: ThemePanel 以浮层形式展示配色/间距/字体三个维度的选择控件，选中项通过 Store 的 updateTheme 实时更新 currentResume.theme，右栏 PDF 预览自动响应 theme 变化实时刷新；配色使用圆形色块按钮直观展示颜色，间距和字体使用文字按钮组；选中态通过 ring/border 高亮区分

- [x] 创建 TemplateSelector 模板切换下拉组件
  - 位置: `src/components/toolbar/TemplateSelector.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState, useRef, useEffect } from 'react';
    import { useResumeStore } from '@/store/resume-store';

    const TEMPLATE_OPTIONS = [
      { value: 'modern-simple',    label: '现代简约' },
      { value: 'classic-business', label: '商务经典' },
      { value: 'creative-accent',  label: '创意强调' },
    ] as const;

    export function TemplateSelector() {
      const templateId = useResumeStore((s) => s.currentResume?.templateId);
      const updateTemplateId = useResumeStore((s) => s.updateTemplateId);
      const [open, setOpen] = useState(false);
      const ref = useRef<HTMLDivElement>(null);

      useEffect(() => {
        function handleClickOutside(e: MouseEvent) {
          if (ref.current && !ref.current.contains(e.target as Node)) {
            setOpen(false);
          }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
      }, []);

      const current = TEMPLATE_OPTIONS.find((t) => t.value === templateId);

      return (
        <div className="relative" ref={ref}>
          <button
            className="flex items-center gap-1 px-3 py-1.5 text-sm border border-gray-200 rounded hover:bg-gray-50"
            onClick={() => setOpen(!open)}
          >
            {current?.label ?? '选择模板'}
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </button>
          {open && (
            <div className="absolute top-full left-0 mt-1 w-36 bg-white border border-gray-200 rounded shadow-lg z-50">
              {TEMPLATE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  className={`w-full text-left px-3 py-2 text-sm ${
                    templateId === opt.value
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-gray-700 hover:bg-gray-50'
                  }`}
                  onClick={() => {
                    updateTemplateId(opt.value);
                    setOpen(false);
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }
    ```
  - 原因: TemplateSelector 为下拉选择框，3 个选项对应 Task 5 的 3 套模板；选中后调用 Store 的 updateTemplateId 实时切换模板，右栏 PDF 预览自动响应 templateId 变化渲染对应模板；点击外部区域自动关闭下拉

- [x] 创建 AIButton 组件
  - 位置: `src/components/toolbar/AIButton.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';

    export function AIButton() {
      const aiPanelOpen = useResumeStore((s) => s.aiPanelOpen);
      const toggleAIPanel = useResumeStore((s) => s.toggleAIPanel);

      return (
        <button
          className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded ${
            aiPanelOpen
              ? 'bg-purple-100 text-purple-700 border border-purple-300'
              : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
          }`}
          onClick={toggleAIPanel}
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          AI 助手
        </button>
      );
    }
    ```
  - 原因: AIButton 为顶栏快捷按钮，点击切换 aiPanelOpen 状态；激活态（aiPanelOpen=true）使用紫色高亮样式区分；具体 AI 面板内容由 Task 9 实现，本 Task 仅提供按钮和状态切换

- [x] 创建 ExportPDFButton 顶栏快捷导出按钮
  - 位置: `src/components/toolbar/ExportPDFButton.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import { ExportButton } from '@/components/preview/ExportButton';

    export function ExportPDFButton() {
      return <ExportButton />;
    }
    ```
  - 原因: ExportPDFButton 作为顶栏的 PDF 导出入口，复用 Task 5 已实现的 ExportButton 组件逻辑（pdf().toBlob() 生成 + 下载）；此处仅做一层薄封装，保持顶栏组件接口统一，后续如需在顶栏按钮上添加额外样式或行为可在此扩展

- [x] 创建 Toolbar 顶栏主组件
  - 位置: `src/components/toolbar/Toolbar.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState } from 'react';
    import { TemplateSelector } from './TemplateSelector';
    import { ThemePanel } from './ThemePanel';
    import { AIButton } from './AIButton';
    import { ExportPDFButton } from './ExportPDFButton';

    export function Toolbar() {
      const [themePanelOpen, setThemePanelOpen] = useState(false);

      return (
        <div className="flex items-center justify-between px-4 py-2 border-b border-gray-200 bg-white">
          {/* 左侧：Logo + 模板切换 */}
          <div className="flex items-center gap-4">
            <span className="text-lg font-bold text-gray-800">简历构建器</span>
            <TemplateSelector />
          </div>

          {/* 右侧：排版调整 + AI助手 + 导出PDF */}
          <div className="flex items-center gap-3">
            <div className="relative">
              <button
                className={`flex items-center gap-1 px-3 py-1.5 text-sm rounded ${
                  themePanelOpen
                    ? 'bg-blue-50 text-blue-700 border border-blue-300'
                    : 'border border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
                onClick={() => setThemePanelOpen(!themePanelOpen)}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
                </svg>
                排版调整
              </button>
              <ThemePanel open={themePanelOpen} onClose={() => setThemePanelOpen(false)} />
            </div>
            <AIButton />
            <ExportPDFButton />
          </div>
        </div>
      );
    }
    ```
  - 原因: Toolbar 为顶栏入口组件，按 spec-design.md 布局排列 Logo | 模板切换 | 排版调整 | AI助手 | 导出PDF；ThemePanel 以浮层形式从"排版调整"按钮下方弹出，由 Toolbar 管理 themePanelOpen 状态控制显隐；TemplateSelector/AIButton/ExportPDFButton 各自管理内部状态

- [x] 修改 page.tsx 集成顶栏
  - 位置: `src/app/page.tsx`
  - 在文件顶部 import 区域新增: `import { Toolbar } from '@/components/toolbar/Toolbar';`
  - 将 `<main className="flex h-screen">` 内部结构修改为:
    ```typescript
    <main className="flex h-screen flex-col">
      <Toolbar />
      <div className="flex flex-1 overflow-hidden">
        {/* 左栏：编辑器 */}
        <div className="w-2/5 border-r border-gray-200 bg-white">
          <EditorLeft />
        </div>
        {/* 右栏：PDF 预览 */}
        <div className="w-3/5 bg-gray-100">
          <EditorRight />
        </div>
      </div>
    </main>
    ```
  - 原因: 顶栏固定在页面顶部，下方左右两栏并排填充剩余空间；flex-col 布局确保顶栏不随内容滚动，flex-1 + overflow-hidden 确保编辑区域占满剩余高度且内部可滚动

- [x] 为顶栏组件编写单元测试
  - 测试文件: `src/components/toolbar/__tests__/toolbar.test.tsx`（新建）
  - 测试场景:
    - ThemePanel: open=false → 不渲染任何内容
    - ThemePanel: open=true + theme 存在 → 渲染配色/间距/字体三个分组，配色组包含 6 个色块按钮，间距组包含 3 个按钮，字体组包含 3 个按钮
    - ThemePanel: 点击配色色块 → updateTheme 被调用且参数包含对应 colorScheme
    - ThemePanel: 点击间距按钮 → updateTheme 被调用且参数包含对应 spacing
    - ThemePanel: 点击字体按钮 → updateTheme 被调用且参数包含对应 font
    - TemplateSelector: 渲染时显示当前模板名称（如"现代简约"）
    - TemplateSelector: 点击按钮 → 下拉菜单展开，显示 3 个模板选项
    - TemplateSelector: 点击某个模板选项 → updateTemplateId 被调用且参数为对应 templateId，下拉菜单关闭
    - AIButton: 渲染时显示"AI 助手"文本
    - AIButton: 点击 → toggleAIPanel 被调用
    - AIButton: aiPanelOpen=true → 按钮包含紫色高亮样式（bg-purple-100）
    - ExportPDFButton: 渲染 ExportButton 组件
    - Toolbar: 渲染 Logo 文本"简历构建器"
    - Toolbar: 渲染 TemplateSelector、排版调整按钮、AIButton、ExportPDFButton
    - Toolbar: 点击"排版调整"按钮 → ThemePanel 显示；再次点击 → ThemePanel 隐藏
  - 运行命令: `npx vitest run src/components/toolbar/__tests__/toolbar.test.tsx`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证顶栏组件文件存在
  - `find src/components/toolbar -name "*.tsx" | sort`
  - 预期: 输出包含 Toolbar.tsx, ThemePanel.tsx, TemplateSelector.tsx, AIButton.tsx, ExportPDFButton.tsx

- [x] 验证 Store 新增 aiPanelOpen 状态和 toggleAIPanel action
  - `grep -c "aiPanelOpen\|toggleAIPanel" src/store/resume-store.ts`
  - 预期: 输出 ≥ 4（接口定义 2 处 + 初始值 1 处 + 实现 1 处）

- [x] 验证 ThemePanel 使用 updateTheme
  - `grep -c "updateTheme" src/components/toolbar/ThemePanel.tsx`
  - 预期: 输出 ≥ 2（声明 + 调用）

- [x] 验证 TemplateSelector 使用 updateTemplateId
  - `grep -c "updateTemplateId" src/components/toolbar/TemplateSelector.tsx`
  - 预期: 输出 ≥ 2（声明 + 调用）

- [x] 验证 AIButton 使用 toggleAIPanel
  - `grep -c "toggleAIPanel" src/components/toolbar/AIButton.tsx`
  - 预期: 输出 ≥ 2（声明 + 调用）

- [x] 验证 ExportPDFButton 导入 ExportButton
  - `grep -c "ExportButton" src/components/toolbar/ExportPDFButton.tsx`
  - 预期: 输出 ≥ 2（import + 使用）

- [x] 验证 Toolbar 导入所有子组件
  - `grep -c "TemplateSelector\|ThemePanel\|AIButton\|ExportPDFButton" src/components/toolbar/Toolbar.tsx`
  - 预期: 输出 ≥ 8（4 个 import + 4 个 JSX 使用）

- [x] 验证 page.tsx 使用 Toolbar 组件
  - `grep -c "Toolbar" src/app/page.tsx`
  - 预期: 输出 ≥ 2（import + JSX 使用）

- [x] 验证 page.tsx 使用 flex-col 布局
  - `grep -c "flex-col" src/app/page.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证顶栏组件单元测试通过
  - `npx vitest run src/components/toolbar/__tests__/toolbar.test.tsx`
  - 预期: 所有测试通过

---

### Task 8: AI 功能 — 后端 API

**背景:**
本 Task 实现 4 个 AI API 路由（工作描述优化、JD 匹配分析、措辞建议、求职信生成），通过 Next.js API Routes 代理调用 Claude API，为 Task 9 的前端 AI 面板提供后端接口。当前项目无任何 AI 相关代码，需从零创建 AI 客户端封装、Prompt 模板和 4 个 API 路由。Task 9 的 AI 面板组件将直接调用本 Task 产出的 4 个 API 端点。本 Task 依赖 Task 1 产出的 `.env.local`（ANTHROPIC_API_KEY 配置）和 npm 依赖（需安装 @anthropic-ai/sdk）。

**涉及文件:**
- 新建: `src/lib/ai/client.ts`, `src/lib/ai/prompts.ts`, `src/app/api/ai/optimize/route.ts`, `src/app/api/ai/jd-match/route.ts`, `src/app/api/ai/suggest/route.ts`, `src/app/api/ai/cover-letter/route.ts`, `src/lib/ai/__tests__/client.test.ts`, `src/lib/ai/__tests__/prompts.test.ts`, `src/app/api/ai/__tests__/routes.test.ts`

**执行步骤:**

- [x] 安装 @anthropic-ai/sdk 依赖
  - 执行: `npm install @anthropic-ai/sdk`
  - 原因: Claude API 官方 SDK，用于后端代理调用，前端不直接暴露 API Key

- [x] 创建 AI 客户端封装模块
  - 位置: `src/lib/ai/client.ts`（新建）
  - 内容:
    ```typescript
    import Anthropic from '@anthropic-ai/sdk';

    const getClient = (): Anthropic => {
      const apiKey = process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        throw new Error('ANTHROPIC_API_KEY 未配置，请在 .env.local 中设置');
      }
      return new Anthropic({ apiKey });
    };

    export interface AIResult<T> {
      success: boolean;
      data?: T;
      error?: string;
    }

    export async function callClaude<T>(
      systemPrompt: string,
      userMessage: string,
      parseResponse: (text: string) => T,
    ): Promise<AIResult<T>> {
      try {
        const client = getClient();
        const response = await client.messages.create({
          model: 'claude-sonnet-4-20250514',
          max_tokens: 4096,
          system: systemPrompt,
          messages: [{ role: 'user', content: userMessage }],
        });
        const text = response.content
          .filter((block): block is Anthropic.TextBlock => block.type === 'text')
          .map((block) => block.text)
          .join('');
        const data = parseResponse(text);
        return { success: true, data };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'AI 调用失败';
        return { success: false, error: message };
      }
    }
    ```
  - 原因: 统一封装 Claude API 调用逻辑 — API Key 校验、客户端创建、请求发送、响应解析、错误处理；所有 4 个 AI 路由复用此模块，避免重复代码；parseResponse 参数让每个路由自定义 JSON 解析逻辑

- [x] 创建 Prompt 模板模块
  - 位置: `src/lib/ai/prompts.ts`（新建）
  - 内容:
    ```typescript
    export const OPTIMIZE_SYSTEM_PROMPT = `你是一位专业的简历优化顾问。你的任务是将用户提供的粗略工作描述转化为专业的简历条目。

    输出规则：
    1. 每条描述以强动词开头（如：主导、设计、优化、推动、实现）
    2. 包含具体成果和量化数据（如：提升 XX%、减少 XX 小时、服务 XX 万用户）
    3. 采用 STAR 格式（情境-任务-行动-结果）组织内容
    4. 如果用户提供的信息不足以量化，合理补充占位符（如：[具体数据]）供用户替换
    5. 输出 1-3 条优化后的描述，每条一行，不要编号

    只输出优化后的描述文本，不要解释。`;

    export function buildOptimizeUserPrompt(description: string, jobDirection?: string): string {
      const direction = jobDirection ? `\n目标岗位方向：${jobDirection}` : '';
      return `请优化以下工作描述：\n${description}${direction}`;
    }

    export const JD_MATCH_SYSTEM_PROMPT = `你是一位专业的简历匹配分析师。你的任务是将用户简历与目标职位描述（JD）进行匹配分析。

    输出规则：
    1. 严格以 JSON 格式输出，不要输出任何其他内容
    2. JSON 结构：{"score": number, "missingKeywords": string[], "suggestions": string[]}
    3. score 为 0-100 的匹配度评分
    4. missingKeywords 为 JD 中要求但简历中缺失的关键技能/关键词列表
    5. suggestions 为具体的改进建议列表（3-5 条），每条建议说明应补充什么内容
    6. 评分标准：关键词匹配度 40% + 经验相关度 30% + 技能覆盖度 30%`;

    export function buildJdMatchUserPrompt(jd: string, resumeContent: string): string {
      return `目标职位描述（JD）：\n${jd}\n\n当前简历内容：\n${resumeContent}`;
    }

    export const SUGGEST_SYSTEM_PROMPT = `你是一位专业的简历措辞优化顾问。你的任务是为用户提供更好的措辞替代方案。

    输出规则：
    1. 严格以 JSON 格式输出，不要输出任何其他内容
    2. JSON 结构：{"suggestions": string[]}
    3. 输出 3-5 个替代措辞选项
    4. 保持原意不变，升级动词（如"做了"→"主导"、"负责"→"推动"）
    5. 补充专业术语，使表达更精准
    6. 每个建议应比原文更专业、更有冲击力`;

    export function buildSuggestUserPrompt(text: string): string {
      return `请为以下描述提供更好的措辞建议：\n${text}`;
    }

    export const COVER_LETTER_SYSTEM_PROMPT = `你是一位专业的求职信撰写顾问。你的任务是根据用户简历和目标职位描述生成一封有针对性的求职信。

    输出规则：
    1. 输出完整的求职信文本，不要输出 JSON
    2. 开头称呼使用"尊敬的招聘负责人"
    3. 第一段：说明应聘岗位和获取渠道
    4. 主体 2-3 段：从简历中选取与 JD 最匹配的经历展开，用具体成果证明能力
    5. 结尾段：表达面试意愿和联系方式
    6. 语气专业但不生硬，展现个人特色
    7. 篇幅控制在 300-500 字`;

    export function buildCoverLetterUserPrompt(resumeContent: string, jd: string): string {
      return `我的简历内容：\n${resumeContent}\n\n目标职位描述：\n${jd}`;
    }
    ```
  - 原因: 将 Prompt 文本与 API 路由逻辑分离，便于独立维护和测试；每个 AI 功能的 system prompt 和 user prompt 构建函数成对定义，user prompt 函数接收参数动态拼接

- [x] 创建工作描述优化 API — POST /api/ai/optimize
  - 位置: `src/app/api/ai/optimize/route.ts`（新建）
  - 内容:
    ```typescript
    import { NextResponse } from 'next/server';
    import { callClaude } from '@/lib/ai/client';
    import { OPTIMIZE_SYSTEM_PROMPT, buildOptimizeUserPrompt } from '@/lib/ai/prompts';

    export async function POST(request: Request) {
      const body = await request.json();
      const { description, jobDirection } = body;

      if (!description || typeof description !== 'string') {
        return NextResponse.json(
          { success: false, error: 'description 参数必填且为字符串' },
          { status: 400 },
        );
      }

      const result = await callClaude<string>(
        OPTIMIZE_SYSTEM_PROMPT,
        buildOptimizeUserPrompt(description, jobDirection),
        (text) => text,
      );

      if (!result.success) {
        return NextResponse.json(result, { status: 500 });
      }

      return NextResponse.json({ success: true, data: { optimized: result.data } });
    }
    ```
  - 原因: optimize 路由接收 description + 可选 jobDirection，调用 Claude 将粗略描述转为 STAR 格式；parseResponse 直接返回文本（非 JSON），因为 optimize 的 prompt 输出纯文本

- [x] 创建 JD 匹配分析 API — POST /api/ai/jd-match
  - 位置: `src/app/api/ai/jd-match/route.ts`（新建）
  - 内容:
    ```typescript
    import { NextResponse } from 'next/server';
    import { callClaude } from '@/lib/ai/client';
    import { JD_MATCH_SYSTEM_PROMPT, buildJdMatchUserPrompt } from '@/lib/ai/prompts';

    interface JdMatchResult {
      score: number;
      missingKeywords: string[];
      suggestions: string[];
    }

    export async function POST(request: Request) {
      const body = await request.json();
      const { jd, resumeContent } = body;

      if (!jd || typeof jd !== 'string') {
        return NextResponse.json(
          { success: false, error: 'jd 参数必填且为字符串' },
          { status: 400 },
        );
      }
      if (!resumeContent || typeof resumeContent !== 'string') {
        return NextResponse.json(
          { success: false, error: 'resumeContent 参数必填且为字符串' },
          { status: 400 },
        );
      }

      const result = await callClaude<JdMatchResult>(
        JD_MATCH_SYSTEM_PROMPT,
        buildJdMatchUserPrompt(jd, resumeContent),
        (text) => {
          const jsonMatch = text.match(/\{[\s\S]*\}/);
          if (!jsonMatch) throw new Error('AI 返回格式异常，无法解析 JSON');
          return JSON.parse(jsonMatch[0]);
        },
      );

      if (!result.success) {
        return NextResponse.json(result, { status: 500 });
      }

      return NextResponse.json({ success: true, data: result.data });
    }
    ```
  - 原因: jd-match 路由接收 jd + resumeContent，调用 Claude 分析匹配度；parseResponse 使用正则提取 JSON（容错处理 AI 可能输出额外文本的情况），解析为 { score, missingKeywords, suggestions }

- [x] 创建措辞建议 API — POST /api/ai/suggest
  - 位置: `src/app/api/ai/suggest/route.ts`（新建）
  - 内容:
    ```typescript
    import { NextResponse } from 'next/server';
    import { callClaude } from '@/lib/ai/client';
    import { SUGGEST_SYSTEM_PROMPT, buildSuggestUserPrompt } from '@/lib/ai/prompts';

    interface SuggestResult {
      suggestions: string[];
    }

    export async function POST(request: Request) {
      const body = await request.json();
      const { text } = body;

      if (!text || typeof text !== 'string') {
        return NextResponse.json(
          { success: false, error: 'text 参数必填且为字符串' },
          { status: 400 },
        );
      }

      const result = await callClaude<SuggestResult>(
        SUGGEST_SYSTEM_PROMPT,
        buildSuggestUserPrompt(text),
        (responseText) => {
          const jsonMatch = responseText.match(/\{[\s\S]*\}/);
          if (!jsonMatch) throw new Error('AI 返回格式异常，无法解析 JSON');
          return JSON.parse(jsonMatch[0]);
        },
      );

      if (!result.success) {
        return NextResponse.json(result, { status: 500 });
      }

      return NextResponse.json({ success: true, data: result.data });
    }
    ```
  - 原因: suggest 路由接收 text，调用 Claude 生成 3-5 个替代措辞；JSON 解析逻辑与 jd-match 一致

- [x] 创建求职信生成 API — POST /api/ai/cover-letter
  - 位置: `src/app/api/ai/cover-letter/route.ts`（新建）
  - 内容:
    ```typescript
    import { NextResponse } from 'next/server';
    import { callClaude } from '@/lib/ai/client';
    import { COVER_LETTER_SYSTEM_PROMPT, buildCoverLetterUserPrompt } from '@/lib/ai/prompts';

    export async function POST(request: Request) {
      const body = await request.json();
      const { resumeContent, jd } = body;

      if (!resumeContent || typeof resumeContent !== 'string') {
        return NextResponse.json(
          { success: false, error: 'resumeContent 参数必填且为字符串' },
          { status: 400 },
        );
      }
      if (!jd || typeof jd !== 'string') {
        return NextResponse.json(
          { success: false, error: 'jd 参数必填且为字符串' },
          { status: 400 },
        );
      }

      const result = await callClaude<string>(
        COVER_LETTER_SYSTEM_PROMPT,
        buildCoverLetterUserPrompt(resumeContent, jd),
        (text) => text,
      );

      if (!result.success) {
        return NextResponse.json(result, { status: 500 });
      }

      return NextResponse.json({ success: true, data: { coverLetter: result.data } });
    }
    ```
  - 原因: cover-letter 路由接收 resumeContent + jd，调用 Claude 生成求职信；与 optimize 一样输出纯文本，parseResponse 直接返回

- [x] 为 AI 客户端模块编写单元测试
  - 测试文件: `src/lib/ai/__tests__/client.test.ts`（新建）
  - 测试场景:
    - 使用 vitest mock 模拟 `@anthropic-ai/sdk`，避免真实 API 调用
    - mock `process.env.ANTHROPIC_API_KEY` 为测试值
    - callClaude 正常调用: mock Anthropic.messages.create 返回 `{ content: [{ type: 'text', text: '{"score":85,"missingKeywords":[],"suggestions":[]}' }] }` → callClaude 返回 `{ success: true, data: { score: 85, missingKeywords: [], suggestions: [] } }`
    - callClaude API Key 缺失: 删除 process.env.ANTHROPIC_API_KEY → callClaude 返回 `{ success: false, error: 'ANTHROPIC_API_KEY 未配置...' }`
    - callClaude API 调用失败: mock Anthropic.messages.create 抛出 Error → callClaude 返回 `{ success: false, error: 'API error message' }`
    - callClaude parseResponse 抛出异常: mock 返回非法 JSON 文本，parseResponse 中 JSON.parse 抛错 → callClaude 返回 `{ success: false, error: 包含解析错误信息 }`
    - getClient 无 API Key 时抛出 Error: 删除 process.env.ANTHROPIC_API_KEY → getClient() 抛出 'ANTHROPIC_API_KEY 未配置'
    - getClient 有 API Key 时返回 Anthropic 实例: 设置 process.env.ANTHROPIC_API_KEY → getClient() 返回 Anthropic 实例
  - 运行命令: `npx vitest run src/lib/ai/__tests__/client.test.ts`
  - 预期: 所有测试通过

- [x] 为 Prompt 模板模块编写单元测试
  - 测试文件: `src/lib/ai/__tests__/prompts.test.ts`（新建）
  - 测试场景:
    - buildOptimizeUserPrompt 无 jobDirection: `buildOptimizeUserPrompt('负责前端开发')` → 返回字符串包含 "负责前端开发" 且不包含 "目标岗位方向"
    - buildOptimizeUserPrompt 有 jobDirection: `buildOptimizeUserPrompt('负责前端开发', '前端工程师')` → 返回字符串包含 "负责前端开发" 且包含 "目标岗位方向：前端工程师"
    - buildJdMatchUserPrompt: `buildJdMatchUserPrompt('JD内容', '简历内容')` → 返回字符串包含 "JD内容" 和 "简历内容"
    - buildSuggestUserPrompt: `buildSuggestUserPrompt('做了项目')` → 返回字符串包含 "做了项目"
    - buildCoverLetterUserPrompt: `buildCoverLetterUserPrompt('简历', 'JD')` → 返回字符串包含 "简历" 和 "JD"
    - OPTIMIZE_SYSTEM_PROMPT 包含关键指令: 包含 "STAR" 和 "动词开头"
    - JD_MATCH_SYSTEM_PROMPT 包含 JSON 输出指令: 包含 "JSON" 和 "score"
    - SUGGEST_SYSTEM_PROMPT 包含 JSON 输出指令: 包含 "JSON" 和 "suggestions"
    - COVER_LETTER_SYSTEM_PROMPT 包含求职信格式指令: 包含 "尊敬的招聘负责人"
  - 运行命令: `npx vitest run src/lib/ai/__tests__/prompts.test.ts`
  - 预期: 所有测试通过

- [x] 为 4 个 AI API 路由编写单元测试
  - 测试文件: `src/app/api/ai/__tests__/routes.test.ts`（新建）
  - 测试:
    - mock `@/lib/ai/client` 的 callClaude 函数，避免真实 API 调用
    - optimize 路由:
      - 正常请求: POST { description: '负责前端开发' } → callClaude mock 返回 `{ success: true, data: '主导前端架构设计，实现组件化开发体系' }` → 响应 `{ success: true, data: { optimized: '...' } }`
      - 缺少 description: POST {} → 响应 status 400，body 包含 error
      - description 非字符串: POST { description: 123 } → 响应 status 400
      - AI 调用失败: callClaude mock 返回 `{ success: false, error: 'API error' }` → 响应 status 500
    - jd-match 路由:
      - 正常请求: POST { jd: '...', resumeContent: '...' } → callClaude mock 返回 `{ success: true, data: { score: 75, missingKeywords: ['React'], suggestions: ['补充 React 项目经验'] } }` → 响应包含 score/missingKeywords/suggestions
      - 缺少 jd: POST { resumeContent: '...' } → 响应 status 400
      - 缺少 resumeContent: POST { jd: '...' } → 响应 status 400
    - suggest 路由:
      - 正常请求: POST { text: '做了项目' } → callClaude mock 返回 `{ success: true, data: { suggestions: ['主导项目开发', '推动项目落地'] } }` → 响应包含 suggestions 数组
      - 缺少 text: POST {} → 响应 status 400
    - cover-letter 路由:
      - 正常请求: POST { resumeContent: '...', jd: '...' } → callClaude mock 返回 `{ success: true, data: '尊敬的招聘负责人...' }` → 响应 `{ success: true, data: { coverLetter: '...' } }`
      - 缺少 resumeContent: POST { jd: '...' } → 响应 status 400
      - 缺少 jd: POST { resumeContent: '...' } → 响应 status 400
  - 运行命令: `npx vitest run src/app/api/ai/__tests__/routes.test.ts`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证 @anthropic-ai/sdk 已安装
  - `cat package.json | grep -c "@anthropic-ai/sdk"`
  - 预期: 输出 ≥ 1

- [x] 验证 AI 客户端模块存在且导出正确
  - `grep -c "export async function callClaude" src/lib/ai/client.ts`
  - 预期: 输出 1

- [x] 验证 AIResult 接口导出
  - `grep -c "export interface AIResult" src/lib/ai/client.ts`
  - 预期: 输出 1

- [x] 验证 getClient 函数检查 API Key
  - `grep -c "ANTHROPIC_API_KEY" src/lib/ai/client.ts`
  - 预期: 输出 ≥ 2（读取 env + 错误消息）

- [x] 验证 Prompt 模块导出所有 prompt 常量和构建函数
  - `grep -c "export const\|export function" src/lib/ai/prompts.ts`
  - 预期: 输出 8（4 个 SYSTEM_PROMPT 常量 + 4 个 build 函数）

- [x] 验证 4 个 AI API 路由文件存在
  - `find src/app/api/ai -name "route.ts" | sort`
  - 预期: 输出包含 optimize/route.ts, jd-match/route.ts, suggest/route.ts, cover-letter/route.ts

- [x] 验证每个路由使用 callClaude
  - `grep -c "callClaude" src/app/api/ai/optimize/route.ts src/app/api/ai/jd-match/route.ts src/app/api/ai/suggest/route.ts src/app/api/ai/cover-letter/route.ts`
  - 预期: 每个文件输出 ≥ 1

- [x] 验证每个路由有参数校验（400 错误处理）
  - `grep -c "status: 400" src/app/api/ai/optimize/route.ts src/app/api/ai/jd-match/route.ts src/app/api/ai/suggest/route.ts src/app/api/ai/cover-letter/route.ts`
  - 预期: 每个文件输出 ≥ 1

- [x] 验证每个路由有 AI 调用失败处理（500 错误处理）
  - `grep -c "status: 500" src/app/api/ai/optimize/route.ts src/app/api/ai/jd-match/route.ts src/app/api/ai/suggest/route.ts src/app/api/ai/cover-letter/route.ts`
  - 预期: 每个文件输出 ≥ 1

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证 AI 客户端单元测试通过
  - `npx vitest run src/lib/ai/__tests__/client.test.ts`
  - 预期: 所有测试通过

- [x] 验证 Prompt 模板单元测试通过
  - `npx vitest run src/lib/ai/__tests__/prompts.test.ts`
  - 预期: 所有测试通过

- [x] 验证 AI API 路由单元测试通过
  - `npx vitest run src/app/api/ai/__tests__/routes.test.ts`
  - 预期: 所有测试通过

---

### Task 9: AI 功能 — 前端面板

**背景:**
本 Task 实现 AI 助手侧面板 UI，包含描述优化、JD 匹配、措辞建议三个 Tab 以及求职信生成功能，与 Task 8 产出的 4 个 AI API 端点对接。当前项目已有 Task 7 产出的 AIButton 按钮（toggle aiPanelOpen 状态）和 Task 8 产出的 4 个 AI API 路由（/api/ai/optimize、/api/ai/jd-match、/api/ai/suggest、/api/ai/cover-letter），但前端尚无 AI 面板 UI 组件和 API 调用封装。本 Task 产出的 AIPanel 组件将嵌入编辑器页面，由 aiPanelOpen 状态控制显隐；useAI Hook 封装 4 个 AI API 的调用逻辑，供各 Tab 组件复用。

**涉及文件:**
- 新建: `src/hooks/useAI.ts`, `src/lib/utils/resume-to-text.ts`, `src/components/ai/AIPanel.tsx`, `src/components/ai/OptimizeTab.tsx`, `src/components/ai/JDMatchTab.tsx`, `src/components/ai/SuggestTab.tsx`, `src/components/ai/CoverLetterTab.tsx`, `src/hooks/__tests__/useAI.test.ts`, `src/lib/utils/__tests__/resume-to-text.test.ts`, `src/components/ai/__tests__/AIPanel.test.tsx`
- 修改: `src/store/resume-store.ts`（新增 aiActiveTab 状态和 setAIActiveTab action）, `src/app/page.tsx`（集成 AIPanel 组件）

**执行步骤:**

- [x] 在 Zustand Store 中新增 aiActiveTab 状态和 setAIActiveTab action
  - 位置: `src/store/resume-store.ts`
  - 在 ResumeState 接口中新增字段: `aiActiveTab: 'optimize' | 'jd-match' | 'suggest' | 'cover-letter'`
  - 在 ResumeActions 接口中新增方法: `setAIActiveTab: (tab: 'optimize' | 'jd-match' | 'suggest' | 'cover-letter') => void`
  - 在 Store 初始状态中新增: `aiActiveTab: 'optimize'`
  - 在 Store 实现中新增:
    ```typescript
    setAIActiveTab: (tab) => {
      set({ aiActiveTab: tab });
    },
    ```
  - 原因: AI 面板的 Tab 切换状态需跨组件共享 — AIPanel 管理 Tab 切换，各 Tab 组件可能从编辑器表单侧触发跳转到指定 Tab（如点击"AI 润色"按钮跳转到描述优化 Tab），将此状态放在 Store 而非 AIPanel 组件内部，支持从外部触发 Tab 切换

- [x] 创建 useAI Hook — 封装 AI API 调用逻辑
  - 位置: `src/hooks/useAI.ts`（新建）
  - 内容:
    ```typescript
    import { useState, useCallback } from 'react';

    interface AIState<T> {
      data: T | null;
      loading: boolean;
      error: string | null;
    }

    export function useAI<T>() {
      const [state, setState] = useState<AIState<T>>({
        data: null,
        loading: false,
        error: null,
      });

      const execute = useCallback(async (url: string, body: Record<string, unknown>): Promise<T | null> => {
        setState({ data: null, loading: true, error: null });
        try {
          const res = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
          const json = await res.json();
          if (!res.ok) {
            setState({ data: null, loading: false, error: json.error || `请求失败: ${res.status}` });
            return null;
          }
          if (!json.success) {
            setState({ data: null, loading: false, error: json.error || 'AI 调用失败' });
            return null;
          }
          setState({ data: json.data, loading: false, error: null });
          return json.data as T;
        } catch (e) {
          const message = e instanceof Error ? e.message : '网络错误';
          setState({ data: null, loading: false, error: message });
          return null;
        }
      }, []);

      const reset = useCallback(() => {
        setState({ data: null, loading: false, error: null });
      }, []);

      return { ...state, execute, reset };
    }

    // ===== 各 AI 功能的专用 Hook =====

    interface OptimizeResult {
      optimized: string;
    }

    export function useOptimize() {
      const ai = useAI<OptimizeResult>();
      const optimize = useCallback(
        (description: string, jobDirection?: string) =>
          ai.execute('/api/ai/optimize', { description, jobDirection }),
        [ai.execute],
      );
      return { ...ai, optimize };
    }

    interface JdMatchResult {
      score: number;
      missingKeywords: string[];
      suggestions: string[];
    }

    export function useJdMatch() {
      const ai = useAI<JdMatchResult>();
      const analyze = useCallback(
        (jd: string, resumeContent: string) =>
          ai.execute('/api/ai/jd-match', { jd, resumeContent }),
        [ai.execute],
      );
      return { ...ai, analyze };
    }

    interface SuggestResult {
      suggestions: string[];
    }

    export function useSuggest() {
      const ai = useAI<SuggestResult>();
      const suggest = useCallback(
        (text: string) => ai.execute('/api/ai/suggest', { text }),
        [ai.execute],
      );
      return { ...ai, suggest };
    }

    interface CoverLetterResult {
      coverLetter: string;
    }

    export function useCoverLetter() {
      const ai = useAI<CoverLetterResult>();
      const generate = useCallback(
        (resumeContent: string, jd: string) =>
          ai.execute('/api/ai/cover-letter', { resumeContent, jd }),
        [ai.execute],
      );
      return { ...ai, generate };
    }
    ```
  - 原因: useAI 为通用 AI 调用 Hook，管理 loading/error/data 三态，execute 函数统一处理 fetch + 响应解析 + 错误处理；4 个专用 Hook（useOptimize/useJdMatch/useSuggest/useCoverLetter）封装各自的 API 端点和参数，各 Tab 组件直接使用专用 Hook 无需关心 URL 和参数构造；reset 函数用于 Tab 切换时清除上次结果

- [x] 创建 resumeToText 共享工具函数
  - 位置: `src/lib/utils/resume-to-text.ts`（新建）
  - 内容:
    ```typescript
    import type { ResumeData, PersonalData, WorkItem, ProjectItem, SkillData, EducationItem, SummaryData } from '@/types/resume';

    export function resumeToText(resume: ResumeData): string {
      return resume.sections
        .filter((s) => s.visible)
        .map((s) => {
          const data = s.data;
          switch (s.type) {
            case 'personal':
              return `${(data as PersonalData).name}`;
            case 'work':
              return (data as WorkItem[])
                .map((w) => `${w.company} ${w.position}\n${w.descriptions.join('\n')}`)
                .join('\n');
            case 'project':
              return (data as ProjectItem[])
                .map((p) => `${p.name} ${p.role}\n${p.descriptions.join('\n')}`)
                .join('\n');
            case 'skill':
              return (data as SkillData).categories
                .map((c) => `${c.name}: ${c.items.join(', ')}`)
                .join('\n');
            case 'education':
              return (data as EducationItem[])
                .map((e) => `${e.school} ${e.major} ${e.degree}`)
                .join('\n');
            case 'summary':
              return (data as SummaryData).content;
            default:
              return '';
          }
        })
        .join('\n');
    }
    ```
  - 原因: resumeToText 将 ResumeData 转为纯文本，供 JD 匹配和求职信生成的 API 调用使用；JDMatchTab 和 CoverLetterTab 均需要此函数，提取到共享模块避免重复代码

- [x] 创建 OptimizeTab 描述优化 Tab 组件
  - 位置: `src/components/ai/OptimizeTab.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState } from 'react';
    import { useOptimize } from '@/hooks/useAI';
    import { useResumeStore } from '@/store/resume-store';

    export function OptimizeTab() {
      const [description, setDescription] = useState('');
      const [jobDirection, setJobDirection] = useState('');
      const { data, loading, error, optimize, reset } = useOptimize();
      const currentResume = useResumeStore((s) => s.currentResume);
      const updateSection = useResumeStore((s) => s.updateSection);

      const handleOptimize = () => {
        if (!description.trim()) return;
        optimize(description, jobDirection || undefined);
      };

      const handleApply = () => {
        if (!data?.optimized || !currentResume) return;
        const activeSectionId = useResumeStore.getState().activeSectionId;
        if (!activeSectionId) return;
        const section = currentResume.sections.find((s) => s.id === activeSectionId);
        if (!section) return;
        if (section.type === 'work') {
          const items = [...(section.data as import('@/types/resume').WorkItem[])];
          // 将优化结果追加到第一个工作经历的 descriptions 数组末尾
          if (items.length > 0) {
            items[0] = { ...items[0], descriptions: [...items[0].descriptions, data.optimized] };
          }
          updateSection(activeSectionId, { data: items } as Partial<import('@/types/resume').SectionData>);
        } else if (section.type === 'project') {
          const items = [...(section.data as import('@/types/resume').ProjectItem[])];
          if (items.length > 0) {
            items[0] = { ...items[0], descriptions: [...items[0].descriptions, data.optimized] };
          }
          updateSection(activeSectionId, { data: items } as Partial<import('@/types/resume').SectionData>);
        }
        reset();
        setDescription('');
      };

      return (
        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">描述文本</label>
            <textarea
              className="w-full h-24 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
              placeholder="粘贴或输入需要优化的工作/项目描述..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">岗位方向（可选）</label>
            <input
              className="w-full px-3 py-1.5 text-sm border border-gray-200 rounded focus:outline-none focus:border-purple-400"
              placeholder="如：前端工程师"
              value={jobDirection}
              onChange={(e) => setJobDirection(e.target.value)}
            />
          </div>
          <button
            className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleOptimize}
            disabled={loading || !description.trim()}
          >
            {loading ? '优化中...' : 'AI 润色'}
          </button>
          {error && <p className="text-xs text-red-500">{error}</p>}
          {data?.optimized && (
            <div className="border border-gray-200 rounded p-3">
              <div className="text-xs text-gray-500 mb-1">优化结果</div>
              <p className="text-sm whitespace-pre-wrap">{data.optimized}</p>
              <div className="flex gap-2 mt-2">
                <button
                  className="px-3 py-1 text-xs text-white bg-purple-600 rounded hover:bg-purple-700"
                  onClick={handleApply}
                >
                  应用
                </button>
                <button
                  className="px-3 py-1 text-xs border border-gray-200 rounded hover:bg-gray-50"
                  onClick={handleOptimize}
                  disabled={loading}
                >
                  重新生成
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }
    ```
  - 原因: OptimizeTab 提供描述文本输入 + 可选岗位方向输入，调用 useOptimize Hook 发起优化请求；优化结果展示后提供"应用"按钮（将优化文本追加到当前 active Section 的 descriptions 数组）和"重新生成"按钮（再次调用 optimize）；"应用"逻辑读取 Store 的 activeSectionId 定位目标 Section，仅对 work/project 类型生效

- [x] 创建 JDMatchTab JD 匹配分析 Tab 组件
  - 位置: `src/components/ai/JDMatchTab.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState } from 'react';
    import { useJdMatch } from '@/hooks/useAI';
    import { useResumeStore } from '@/store/resume-store';
    import { resumeToText } from '@/lib/utils/resume-to-text';

    export function JDMatchTab() {
      const [jd, setJd] = useState('');
      const { data, loading, error, analyze } = useJdMatch();
      const currentResume = useResumeStore((s) => s.currentResume);

      const handleAnalyze = () => {
        if (!jd.trim() || !currentResume) return;
        const resumeContent = resumeToText(currentResume);
        analyze(jd, resumeContent);
      };

      const scoreColor = (score: number) => {
        if (score >= 80) return 'text-green-600';
        if (score >= 60) return 'text-yellow-600';
        return 'text-red-600';
      };

      const barColor = (score: number) => {
        if (score >= 80) return 'bg-green-500';
        if (score >= 60) return 'bg-yellow-500';
        return 'bg-red-500';
      };

      return (
        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">目标职位描述（JD）</label>
            <textarea
              className="w-full h-32 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
              placeholder="粘贴目标岗位的职位描述..."
              value={jd}
              onChange={(e) => setJd(e.target.value)}
            />
          </div>
          <button
            className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleAnalyze}
            disabled={loading || !jd.trim() || !currentResume}
          >
            {loading ? '分析中...' : '分析匹配度'}
          </button>
          {error && <p className="text-xs text-red-500">{error}</p>}
          {data && (
            <div className="border border-gray-200 rounded p-3 space-y-3">
              {/* 匹配度评分 */}
              <div>
                <div className="text-xs text-gray-500 mb-1">匹配度评分</div>
                <div className="flex items-center gap-2">
                  <span className={`text-2xl font-bold ${scoreColor(data.score)}`}>
                    {data.score}
                  </span>
                  <span className="text-xs text-gray-400">/100</span>
                </div>
                <div className="w-full h-2 bg-gray-100 rounded mt-1">
                  <div
                    className={`h-2 rounded ${barColor(data.score)}`}
                    style={{ width: `${data.score}%` }}
                  />
                </div>
              </div>
              {/* 缺失关键词 */}
              {data.missingKeywords.length > 0 && (
                <div>
                  <div className="text-xs text-gray-500 mb-1">缺失关键词</div>
                  <div className="flex flex-wrap gap-1">
                    {data.missingKeywords.map((kw) => (
                      <span
                        key={kw}
                        className="px-2 py-0.5 text-xs bg-red-50 text-red-600 rounded"
                      >
                        {kw}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {/* 改进建议 */}
              {data.suggestions.length > 0 && (
                <div>
                  <div className="text-xs text-gray-500 mb-1">改进建议</div>
                  <ul className="space-y-1">
                    {data.suggestions.map((s, i) => (
                      <li key={i} className="text-xs text-gray-700 flex gap-1">
                        <span className="text-purple-500 shrink-0">•</span>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }
    ```
  - 原因: JDMatchTab 提供大文本框粘贴 JD，点击"分析匹配度"后调用 useJdMatch Hook；resumeToText 辅助函数将当前简历数据转为纯文本供 API 使用；匹配结果可视化展示 — 评分数字 + 进度条（按分数段着色：>=80 绿色、>=60 黄色、<60 红色）、缺失关键词标签列表、改进建议列表

- [x] 创建 SuggestTab 措辞建议 Tab 组件
  - 位置: `src/components/ai/SuggestTab.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState } from 'react';
    import { useSuggest } from '@/hooks/useAI';
    import { useResumeStore } from '@/store/resume-store';

    export function SuggestTab() {
      const [text, setText] = useState('');
      const { data, loading, error, suggest, reset } = useSuggest();
      const currentResume = useResumeStore((s) => s.currentResume);
      const updateSection = useResumeStore((s) => s.updateSection);

      const handleSuggest = () => {
        if (!text.trim()) return;
        suggest(text);
      };

      const handleSelect = (suggestion: string) => {
        if (!currentResume) return;
        const activeSectionId = useResumeStore.getState().activeSectionId;
        if (!activeSectionId) return;
        const section = currentResume.sections.find((s) => s.id === activeSectionId);
        if (!section) return;
        if (section.type === 'work') {
          const items = (section.data as import('@/types/resume').WorkItem[]).map((item) => ({
            ...item,
            descriptions: item.descriptions.map((d) => (d === text ? suggestion : d)),
          }));
          updateSection(activeSectionId, { data: items } as Partial<import('@/types/resume').SectionData>);
        } else if (section.type === 'project') {
          const items = (section.data as import('@/types/resume').ProjectItem[]).map((item) => ({
            ...item,
            descriptions: item.descriptions.map((d) => (d === text ? suggestion : d)),
          }));
          updateSection(activeSectionId, { data: items } as Partial<import('@/types/resume').SectionData>);
        }
        reset();
        setText('');
      };

      return (
        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">描述文本</label>
            <textarea
              className="w-full h-20 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
              placeholder="输入需要改进措辞的描述..."
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <button
            className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleSuggest}
            disabled={loading || !text.trim()}
          >
            {loading ? '生成中...' : '措辞建议'}
          </button>
          {error && <p className="text-xs text-red-500">{error}</p>}
          {data?.suggestions && data.suggestions.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs text-gray-500">选择一个替代措辞：</div>
              {data.suggestions.map((s, i) => (
                <button
                  key={i}
                  className="w-full text-left px-3 py-2 text-sm border border-gray-200 rounded hover:border-purple-400 hover:bg-purple-50 transition-colors"
                  onClick={() => handleSelect(s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }
    ```
  - 原因: SuggestTab 提供文本输入，调用 useSuggest Hook 生成 3-5 个替代措辞；每个建议以可点击按钮展示，点击后替换当前 active Section 中与输入文本匹配的 description 条目；替换逻辑在 descriptions 数组中查找与输入 text 完全匹配的条目并替换为选中的建议

- [x] 创建 CoverLetterTab 求职信生成 Tab 组件
  - 位置: `src/components/ai/CoverLetterTab.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState } from 'react';
    import { useCoverLetter } from '@/hooks/useAI';
    import { useResumeStore } from '@/store/resume-store';
    import { resumeToText } from '@/lib/utils/resume-to-text';

    export function CoverLetterTab() {
      const [jd, setJd] = useState('');
      const [editableLetter, setEditableLetter] = useState('');
      const { data, loading, error, generate } = useCoverLetter();
      const currentResume = useResumeStore((s) => s.currentResume);

      const handleGenerate = () => {
        if (!jd.trim() || !currentResume) return;
        const resumeContent = resumeToText(currentResume);
        generate(resumeContent, jd);
      };

      // 当 AI 返回新数据时，同步到可编辑区域
      const handleGenerateClick = () => {
        setEditableLetter('');
        handleGenerate();
      };

      const handleCopy = () => {
        const content = editableLetter || data?.coverLetter || '';
        if (!content) return;
        navigator.clipboard.writeText(content);
      };

      const letterContent = editableLetter || data?.coverLetter || '';

      return (
        <div className="flex flex-col gap-3">
          <div>
            <label className="block text-xs text-gray-500 mb-1">目标职位描述（JD）</label>
            <textarea
              className="w-full h-24 px-3 py-2 text-sm border border-gray-200 rounded resize-none focus:outline-none focus:border-purple-400"
              placeholder="粘贴目标岗位的职位描述..."
              value={jd}
              onChange={(e) => setJd(e.target.value)}
            />
          </div>
          <button
            className="w-full py-2 text-sm text-white bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed"
            onClick={handleGenerateClick}
            disabled={loading || !jd.trim() || !currentResume}
          >
            {loading ? '生成中...' : '生成求职信'}
          </button>
          {error && <p className="text-xs text-red-500">{error}</p>}
          {letterContent && (
            <div className="border border-gray-200 rounded p-3">
              <div className="text-xs text-gray-500 mb-1">求职信初稿（可编辑）</div>
              <textarea
                className="w-full h-48 px-2 py-1 text-sm border border-gray-100 rounded resize-none focus:outline-none focus:border-purple-400"
                value={editableLetter || data?.coverLetter || ''}
                onChange={(e) => setEditableLetter(e.target.value)}
              />
              <div className="flex gap-2 mt-2">
                <button
                  className="px-3 py-1 text-xs text-white bg-purple-600 rounded hover:bg-purple-700"
                  onClick={handleCopy}
                >
                  复制
                </button>
                <button
                  className="px-3 py-1 text-xs border border-gray-200 rounded hover:bg-gray-50"
                  onClick={handleGenerateClick}
                  disabled={loading}
                >
                  重新生成
                </button>
              </div>
            </div>
          )}
        </div>
      );
    }
    ```
  - 原因: CoverLetterTab 提供目标 JD 输入，调用 useCoverLetter Hook 生成求职信；生成的求职信以可编辑 textarea 展示，用户可修改后点击"复制"按钮复制到剪贴板；editableLetter 状态允许用户编辑而不影响 AI 原始返回数据，重新生成时清空 editableLetter 让新数据直接展示

- [x] 创建 AIPanel AI 助手侧面板主组件
  - 位置: `src/components/ai/AIPanel.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import { OptimizeTab } from './OptimizeTab';
    import { JDMatchTab } from './JDMatchTab';
    import { SuggestTab } from './SuggestTab';
    import { CoverLetterTab } from './CoverLetterTab';

    type AITab = 'optimize' | 'jd-match' | 'suggest' | 'cover-letter';

    const TABS: { key: AITab; label: string }[] = [
      { key: 'optimize', label: '描述优化' },
      { key: 'jd-match', label: 'JD 匹配' },
      { key: 'suggest', label: '措辞建议' },
      { key: 'cover-letter', label: '求职信' },
    ];

    export function AIPanel() {
      const aiPanelOpen = useResumeStore((s) => s.aiPanelOpen);
      const aiActiveTab = useResumeStore((s) => s.aiActiveTab);
      const setAIActiveTab = useResumeStore((s) => s.setAIActiveTab);
      const toggleAIPanel = useResumeStore((s) => s.toggleAIPanel);

      if (!aiPanelOpen) return null;

      return (
        <div className="w-80 border-l border-gray-200 bg-white flex flex-col h-full">
          {/* 头部 */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
            <h2 className="text-sm font-medium text-gray-800">AI 助手</h2>
            <button
              className="text-gray-400 hover:text-gray-600"
              onClick={toggleAIPanel}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
          {/* Tab 栏 */}
          <div className="flex border-b border-gray-200">
            {TABS.map((tab) => (
              <button
                key={tab.key}
                className={`flex-1 px-2 py-2 text-xs transition-colors ${
                  aiActiveTab === tab.key
                    ? 'text-purple-700 border-b-2 border-purple-600 font-medium'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
                onClick={() => setAIActiveTab(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {/* Tab 内容 */}
          <div className="flex-1 overflow-y-auto p-4">
            {aiActiveTab === 'optimize' && <OptimizeTab />}
            {aiActiveTab === 'jd-match' && <JDMatchTab />}
            {aiActiveTab === 'suggest' && <SuggestTab />}
            {aiActiveTab === 'cover-letter' && <CoverLetterTab />}
          </div>
        </div>
      );
    }
    ```
  - 原因: AIPanel 为 AI 助手侧面板主组件，由 aiPanelOpen 状态控制显隐（Task 7 的 AIButton 触发 toggleAIPanel）；面板宽度 320px（w-80），固定在编辑器右侧；Tab 栏使用 4 个 Tab 按钮（描述优化/JD 匹配/措辞建议/求职信），激活 Tab 使用紫色下划线高亮；Tab 内容区域可滚动，按 aiActiveTab 条件渲染对应 Tab 组件

- [x] 在编辑器页面集成 AIPanel 组件
  - 位置: `src/app/page.tsx`
  - 在编辑器主布局中，将 AIPanel 放置在右栏 PDF 预览的右侧
  - 修改编辑器主布局结构:
    ```typescript
    import { AIPanel } from '@/components/ai/AIPanel';
    // 在编辑器主布局 JSX 中，将:
    // <div className="flex h-[calc(100vh-顶栏高-底栏高)]">
    //   <左栏 />
    //   <右栏PDF预览 />
    // </div>
    // 改为:
    // <div className="flex h-[calc(100vh-顶栏高-底栏高)]">
    //   <左栏 />
    //   <右栏PDF预览 />
    //   <AIPanel />
    // </div>
    ```
  - 原因: AIPanel 需要嵌入编辑器主布局，与左栏编辑器和右栏 PDF 预览并排；AIPanel 内部通过 aiPanelOpen 状态控制自身显隐，关闭时返回 null 不占空间，打开时以 w-80 宽度显示在右侧

- [x] 为 useAI Hook 编写单元测试
  - 测试文件: `src/hooks/__tests__/useAI.test.ts`（新建）
  - 测试场景:
    - 使用 vitest mock 模拟 global.fetch，避免真实 API 调用
    - useAI execute 正常调用: mock fetch 返回 `{ ok: true, json: () => Promise.resolve({ success: true, data: { optimized: '优化结果' } }) }` → execute 返回 `{ optimized: '优化结果' }`，state.data 为 `{ optimized: '优化结果' }`，state.loading 为 false，state.error 为 null
    - useAI execute HTTP 错误: mock fetch 返回 `{ ok: false, status: 500, json: () => Promise.resolve({ error: 'AI 调用失败' }) }` → execute 返回 null，state.error 为 'AI 调用失败'
    - useAI execute 网络异常: mock fetch 抛出 TypeError('Failed to fetch') → execute 返回 null，state.error 为 'Failed to fetch'
    - useAI execute API 返回 success=false: mock fetch 返回 `{ ok: true, json: () => Promise.resolve({ success: false, error: 'API Key 未配置' }) }` → execute 返回 null，state.error 为 'API Key 未配置'
    - useAI reset: 先 execute 成功设置 data，再调用 reset → state.data 为 null，state.loading 为 false，state.error 为 null
    - useOptimize: 调用 optimize('描述文本', '前端') → fetch 被调用时 URL 为 '/api/ai/optimize'，body 包含 description 和 jobDirection
    - useJdMatch: 调用 analyze('JD', '简历') → fetch URL 为 '/api/ai/jd-match'，body 包含 jd 和 resumeContent
    - useSuggest: 调用 suggest('文本') → fetch URL 为 '/api/ai/suggest'，body 包含 text
    - useCoverLetter: 调用 generate('简历', 'JD') → fetch URL 为 '/api/ai/cover-letter'，body 包含 resumeContent 和 jd
  - 运行命令: `npx vitest run src/hooks/__tests__/useAI.test.ts`
  - 预期: 所有测试通过

- [x] 为 resumeToText 工具函数编写单元测试
  - 测试文件: `src/lib/utils/__tests__/resume-to-text.test.ts`（新建）
  - 测试场景:
    - 仅 personal 模块: 传入含 PersonalData 的 ResumeData → 返回姓名字符串
    - work 模块: 传入含 WorkItem 的 ResumeData → 返回格式为 "公司 职位\n描述1\n描述2" 的字符串
    - project 模块: 传入含 ProjectItem 的 ResumeData → 返回格式为 "项目名 角色\n描述" 的字符串
    - skill 模块: 传入含 SkillData 的 ResumeData → 返回格式为 "分类名: 技能1, 技能2" 的字符串
    - education 模块: 传入含 EducationItem 的 ResumeData → 返回格式为 "学校 专业 学位" 的字符串
    - summary 模块: 传入含 SummaryData 的 ResumeData → 返回 content 字符串
    - 多个可见模块: 传入含多个 visible=true 的 sections → 各模块文本以换行符连接
    - 隐藏模块不输出: 传入含 visible=false 的 section → 返回文本不包含该模块内容
    - 空简历: 传入 sections 为空数组的 ResumeData → 返回空字符串
  - 运行命令: `npx vitest run src/lib/utils/__tests__/resume-to-text.test.ts`
  - 预期: 所有测试通过

- [x] 为 AIPanel 组件编写单元测试
  - 测试文件: `src/components/ai/__tests__/AIPanel.test.tsx`（新建）
  - 测试场景:
    - 使用 vitest + @testing-library/react 渲染组件
    - mock `@/store/resume-store` 的 useResumeStore
    - AIPanel 关闭状态: aiPanelOpen=false → 组件返回 null，不渲染任何内容
    - AIPanel 打开状态: aiPanelOpen=true → 渲染"AI 助手"标题、4 个 Tab 按钮（描述优化/JD 匹配/措辞建议/求职信）、关闭按钮
    - Tab 切换: 点击"JD 匹配"Tab → setAIActiveTab 被调用，参数为 'jd-match'
    - 关闭按钮: 点击关闭按钮 → toggleAIPanel 被调用
    - 默认 Tab: aiActiveTab='optimize' → 渲染 OptimizeTab 内容（包含"AI 润色"按钮）
    - 切换到求职信 Tab: aiActiveTab='cover-letter' → 渲染 CoverLetterTab 内容（包含"生成求职信"按钮）
  - 运行命令: `npx vitest run src/components/ai/__tests__/AIPanel.test.tsx`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证 useAI Hook 文件存在且导出正确
  - `grep -c "export function useAI\|export function useOptimize\|export function useJdMatch\|export function useSuggest\|export function useCoverLetter" src/hooks/useAI.ts`
  - 预期: 输出 5

- [x] 验证 AIPanel 组件文件存在
  - `ls src/components/ai/AIPanel.tsx src/components/ai/OptimizeTab.tsx src/components/ai/JDMatchTab.tsx src/components/ai/SuggestTab.tsx src/components/ai/CoverLetterTab.tsx 2>&1 | grep -c ".tsx"`
  - 预期: 输出 5

- [x] 验证 AIPanel 导入 4 个 Tab 组件
  - `grep -c "OptimizeTab\|JDMatchTab\|SuggestTab\|CoverLetterTab" src/components/ai/AIPanel.tsx`
  - 预期: 输出 ≥ 4（import + 渲染引用）

- [x] 验证 AIPanel 使用 aiPanelOpen 和 aiActiveTab 状态
  - `grep -c "aiPanelOpen\|aiActiveTab\|setAIActiveTab\|toggleAIPanel" src/components/ai/AIPanel.tsx`
  - 预期: 输出 ≥ 4

- [x] 验证 Store 新增 aiActiveTab 状态和 setAIActiveTab action
  - `grep -c "aiActiveTab\|setAIActiveTab" src/store/resume-store.ts`
  - 预期: 输出 ≥ 4（接口定义 + 初始值 + 实现）

- [x] 验证 page.tsx 导入 AIPanel
  - `grep -c "AIPanel" src/app/page.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 OptimizeTab 使用 useOptimize Hook
  - `grep -c "useOptimize" src/components/ai/OptimizeTab.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 JDMatchTab 使用 useJdMatch Hook
  - `grep -c "useJdMatch" src/components/ai/JDMatchTab.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 SuggestTab 使用 useSuggest Hook
  - `grep -c "useSuggest" src/components/ai/SuggestTab.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 CoverLetterTab 使用 useCoverLetter Hook
  - `grep -c "useCoverLetter" src/components/ai/CoverLetterTab.tsx`
  - 预期: 输出 ≥ 1

- [x] 验证 resumeToText 共享工具函数存在
  - `grep -c "export function resumeToText" src/lib/utils/resume-to-text.ts`
  - 预期: 输出 1

- [x] 验证 JDMatchTab 和 CoverLetterTab 使用共享 resumeToText
  - `grep -c "resumeToText" src/components/ai/JDMatchTab.tsx src/components/ai/CoverLetterTab.tsx`
  - 预期: 每个文件输出 ≥ 1

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证 useAI Hook 单元测试通过
  - `npx vitest run src/hooks/__tests__/useAI.test.ts`
  - 预期: 所有测试通过

- [x] 验证 AIPanel 组件单元测试通过
  - `npx vitest run src/components/ai/__tests__/AIPanel.test.tsx`
  - 预期: 所有测试通过

---

### Task 10: 简历管理与投递记录 UI

**背景:**
本 Task 实现底栏简历管理 UI（标签页切换、右键菜单复制/删除/重命名、导入导出 JSON）和投递记录独立面板（列表、新增、编辑、删除），完成求职流程闭环。当前项目已有 Task 2 产出的简历 CRUD + 投递记录 CRUD API 端点、Task 3 产出的 Zustand Store（含 loadResumes/createResume/deleteResume/duplicateResume 等 actions），但前端尚无底栏组件和投递记录面板。本 Task 产出的 ResumeListBar 组件将嵌入编辑器页面底栏，ApplicationPanel 组件作为独立弹窗面板由底栏按钮触发。

**涉及文件:**
- 新建: `src/components/manager/ResumeListBar.tsx`, `src/components/manager/ResumeContextMenu.tsx`, `src/components/manager/ImportExportButtons.tsx`, `src/components/manager/ApplicationPanel.tsx`, `src/components/manager/ApplicationForm.tsx`, `src/components/manager/__tests__/ResumeListBar.test.tsx`, `src/components/manager/__tests__/ResumeContextMenu.test.tsx`, `src/components/manager/__tests__/ImportExportButtons.test.tsx`, `src/components/manager/__tests__/ApplicationPanel.test.tsx`, `src/components/manager/__tests__/ApplicationForm.test.tsx`
- 修改: `src/store/resume-store.ts`（新增投递记录状态和 actions、新增 renameResume action、新增 applicationPanelOpen 状态）, `src/app/page.tsx`（集成底栏 ResumeListBar + ApplicationPanel）

**执行步骤:**

- [x] 在 Zustand Store 中新增投递记录状态和 actions
  - 位置: `src/store/resume-store.ts`
  - 在 ResumeState 接口中新增字段:
    ```typescript
    applications: ApplicationData[];
    applicationPanelOpen: boolean;
    ```
  - 在 ResumeActions 接口中新增方法:
    ```typescript
    loadApplications: (resumeId?: string) => Promise<void>;
    createApplication: (data: Omit<ApplicationData, 'id'>) => Promise<void>;
    updateApplication: (id: string, data: Partial<ApplicationData>) => Promise<void>;
    deleteApplication: (id: string) => Promise<void>;
    renameResume: (id: string, name: string) => Promise<void>;
    toggleApplicationPanel: () => void;
    ```
  - 在 Store 初始状态中新增: `applications: []`, `applicationPanelOpen: false`
  - 在 Store 实现中新增:
    ```typescript
    loadApplications: async (resumeId?: string) => {
      set({ loading: true, error: null });
      try {
        const query = resumeId ? `?resumeId=${resumeId}` : '';
        const apps = await apiFetch<ApplicationData[]>(`/api/applications${query}`);
        set({ applications: apps, loading: false });
      } catch (e) {
        set({ error: (e as Error).message, loading: false });
      }
    },

    createApplication: async (data) => {
      set({ loading: true, error: null });
      try {
        const app = await apiFetch<ApplicationData>('/api/applications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        set((state) => ({
          applications: [app, ...state.applications],
          loading: false,
        }));
      } catch (e) {
        set({ error: (e as Error).message, loading: false });
      }
    },

    updateApplication: async (id, data) => {
      set({ loading: true, error: null });
      try {
        const app = await apiFetch<ApplicationData>(`/api/applications/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        set((state) => ({
          applications: state.applications.map((a) => (a.id === id ? app : a)),
          loading: false,
        }));
      } catch (e) {
        set({ error: (e as Error).message, loading: false });
      }
    },

    deleteApplication: async (id) => {
      set({ loading: true, error: null });
      try {
        await apiFetch(`/api/applications/${id}`, { method: 'DELETE' });
        set((state) => ({
          applications: state.applications.filter((a) => a.id !== id),
          loading: false,
        }));
      } catch (e) {
        set({ error: (e as Error).message, loading: false });
      }
    },

    renameResume: async (id, name) => {
      set({ loading: true, error: null });
      try {
        await apiFetch(`/api/resumes/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        });
        set((state) => ({
          resumes: state.resumes.map((r) => (r.id === id ? { ...r, name } : r)),
          currentResume:
            state.currentResumeId === id && state.currentResume
              ? { ...state.currentResume, name }
              : state.currentResume,
          loading: false,
        }));
      } catch (e) {
        set({ error: (e as Error).message, loading: false });
      }
    },

    toggleApplicationPanel: () => {
      set((state) => ({ applicationPanelOpen: !state.applicationPanelOpen }));
    },
    ```
  - 原因: 投递记录 CRUD actions 封装 API 调用并更新本地状态，避免 ApplicationPanel 组件直接操作 fetch；renameResume 封装重命名 API 调用并同步更新 resumes 列表和 currentResume；applicationPanelOpen 状态控制投递记录面板显隐

- [x] 创建 ResumeListBar 组件 — 底栏简历标签页列表
  - 位置: `src/components/manager/ResumeListBar.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import { useState, useRef, useCallback } from 'react';
    import { ResumeContextMenu } from './ResumeContextMenu';

    export function ResumeListBar() {
      const resumes = useResumeStore((s) => s.resumes);
      const currentResumeId = useResumeStore((s) => s.currentResumeId);
      const loadResume = useResumeStore((s) => s.loadResume);
      const createResume = useResumeStore((s) => s.createResume);
      const toggleApplicationPanel = useResumeStore((s) => s.toggleApplicationPanel);

      const [contextMenu, setContextMenu] = useState<{
        resumeId: string;
        x: number;
        y: number;
      } | null>(null);

      const handleContextMenu = useCallback(
        (e: React.MouseEvent, resumeId: string) => {
          e.preventDefault();
          setContextMenu({ resumeId, x: e.clientX, y: e.clientY });
        },
        []
      );

      const handleCloseContextMenu = useCallback(() => {
        setContextMenu(null);
      }, []);

      return (
        <div className="flex items-center h-10 bg-gray-50 border-t border-gray-200 px-2 gap-1">
          {/* 简历标签页 */}
          <div className="flex items-center gap-1 overflow-x-auto flex-1">
            {resumes.map((resume) => (
              <button
                key={resume.id}
                onClick={() => loadResume(resume.id)}
                onContextMenu={(e) => handleContextMenu(e, resume.id)}
                className={`px-3 py-1 text-sm rounded-t whitespace-nowrap ${
                  resume.id === currentResumeId
                    ? 'bg-white text-blue-600 border border-b-white border-gray-200 font-medium'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {resume.name}
              </button>
            ))}
          </div>

          {/* 操作按钮 */}
          <div className="flex items-center gap-1 ml-2">
            <button
              onClick={() => createResume('未命名简历')}
              className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded"
              title="新建简历"
            >
              + 新建
            </button>
            <button
              onClick={toggleApplicationPanel}
              className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded"
              title="投递记录"
            >
              投递记录
            </button>
          </div>

          {/* 右键菜单 */}
          {contextMenu && (
            <ResumeContextMenu
              resumeId={contextMenu.resumeId}
              x={contextMenu.x}
              y={contextMenu.y}
              onClose={handleCloseContextMenu}
            />
          )}
        </div>
      );
    }
    ```
  - 原因: ResumeListBar 为底栏主组件，标签页形式展示所有简历，点击切换当前编辑简历（调用 loadResume），当前选中标签高亮（白色背景 + 蓝色文字 + 底部白色边框模拟标签页选中效果），右键触发 ResumeContextMenu

- [x] 创建 ResumeContextMenu 组件 — 右键菜单（复制/删除/重命名）
  - 位置: `src/components/manager/ResumeContextMenu.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import { useState, useEffect, useRef } from 'react';

    interface ResumeContextMenuProps {
      resumeId: string;
      x: number;
      y: number;
      onClose: () => void;
    }

    export function ResumeContextMenu({ resumeId, x, y, onClose }: ResumeContextMenuProps) {
      const duplicateResume = useResumeStore((s) => s.duplicateResume);
      const deleteResume = useResumeStore((s) => s.deleteResume);
      const renameResume = useResumeStore((s) => s.renameResume);
      const resumes = useResumeStore((s) => s.resumes);

      const [isRenaming, setIsRenaming] = useState(false);
      const [renameValue, setRenameValue] = useState('');
      const renameInputRef = useRef<HTMLInputElement>(null);

      const resume = resumes.find((r) => r.id === resumeId);

      useEffect(() => {
        if (isRenaming && renameInputRef.current) {
          renameInputRef.current.focus();
          renameInputRef.current.select();
        }
      }, [isRenaming]);

      useEffect(() => {
        const handleClickOutside = () => onClose();
        document.addEventListener('click', handleClickOutside);
        return () => document.removeEventListener('click', handleClickOutside);
      }, [onClose]);

      const handleDuplicate = async () => {
        await duplicateResume(resumeId);
        onClose();
      };

      const handleDelete = async () => {
        const confirmed = window.confirm(`确定删除简历"${resume?.name}"吗？`);
        if (!confirmed) return;
        await deleteResume(resumeId);
        onClose();
      };

      const handleStartRename = () => {
        setRenameValue(resume?.name || '');
        setIsRenaming(true);
      };

      const handleFinishRename = async () => {
        const trimmed = renameValue.trim();
        if (trimmed && trimmed !== resume?.name) {
          await renameResume(resumeId, trimmed);
        }
        setIsRenaming(false);
        onClose();
      };

      const handleRenameKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') handleFinishRename();
        if (e.key === 'Escape') {
          setIsRenaming(false);
          onClose();
        }
      };

      if (isRenaming) {
        return (
          <div
            className="fixed z-50 bg-white border border-gray-200 rounded shadow-lg p-2"
            style={{ left: x, top: y }}
          >
            <input
              ref={renameInputRef}
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onBlur={handleFinishRename}
              onKeyDown={handleRenameKeyDown}
              className="px-2 py-1 text-sm border border-blue-400 rounded outline-none w-40"
            />
          </div>
        );
      }

      return (
        <div
          className="fixed z-50 bg-white border border-gray-200 rounded shadow-lg py-1 min-w-[120px]"
          style={{ left: x, top: y }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={handleDuplicate}
            className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
          >
            复制
          </button>
          <button
            onClick={handleStartRename}
            className="w-full text-left px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-100"
          >
            重命名
          </button>
          <div className="border-t border-gray-100 my-1" />
          <button
            onClick={handleDelete}
            className="w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50"
          >
            删除
          </button>
        </div>
      );
    }
    ```
  - 原因: ResumeContextMenu 为右键弹出菜单，定位在鼠标点击位置（fixed + left/top），点击外部区域关闭（document click listener）；复制调用 duplicateResume action（对应 POST /api/resumes/[id]/duplicate）；删除先 window.confirm 确认再调用 deleteResume action；重命名切换为内联 input 编辑模式，Enter 确认调用 renameResume action，Escape 取消

- [x] 创建 ImportExportButtons 组件 — 导入导出 JSON
  - 位置: `src/components/manager/ImportExportButtons.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import { useRef } from 'react';

    export function ImportExportButtons() {
      const currentResumeId = useResumeStore((s) => s.currentResumeId);
      const createResume = useResumeStore((s) => s.createResume);
      const loadResumes = useResumeStore((s) => s.loadResumes);
      const fileInputRef = useRef<HTMLInputElement>(null);

      const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const text = await file.text();
        try {
          const data = JSON.parse(text);
          // 验证导入数据包含必要字段
          if (!data.name || !data.sections || !Array.isArray(data.sections)) {
            alert('无效的简历 JSON 文件：缺少 name 或 sections 字段');
            return;
          }
          // 调用创建 API，传入导入数据
          const body = {
            name: data.name,
            templateId: data.templateId || 'modern-simple',
            theme: data.theme
              ? JSON.stringify(data.theme)
              : undefined,
            sections: data.sections.map((s: { type: string; visible: boolean; order: number; data: unknown }, i: number) => ({
              type: s.type,
              visible: s.visible ?? true,
              order: s.order ?? i,
              data: JSON.stringify(s.data),
            })),
          };
          const res = await fetch('/api/resumes', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
          if (!res.ok) throw new Error('导入失败');
          await loadResumes();
        } catch (err) {
          alert(`导入失败: ${(err as Error).message}`);
        }

        // 重置 file input 以允许重复选择同一文件
        if (fileInputRef.current) fileInputRef.current.value = '';
      };

      const handleExport = async () => {
        if (!currentResumeId) return;
        try {
          const res = await fetch(`/api/resumes/${currentResumeId}/export`);
          if (!res.ok) throw new Error('导出失败');
          const data = await res.json();
          const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${data.name || 'resume'}.json`;
          document.body.appendChild(a);
          a.click();
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
        } catch (err) {
          alert(`导出失败: ${(err as Error).message}`);
        }
      };

      return (
        <>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded"
            title="导入 JSON"
          >
            导入
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleImport}
            className="hidden"
          />
          <button
            onClick={handleExport}
            disabled={!currentResumeId}
            className="px-2 py-1 text-sm text-gray-500 hover:text-blue-600 hover:bg-gray-100 rounded disabled:opacity-40 disabled:cursor-not-allowed"
            title="导出 JSON"
          >
            导出
          </button>
        </>
      );
    }
    ```
  - 原因: 导入使用隐藏 file input（accept=.json），读取文件后解析 JSON 验证必要字段（name/sections），调用 POST /api/resumes 创建简历并刷新列表；导出调用 GET /api/resumes/[id]/export 获取结构化 JSON，通过 Blob + createObjectURL + 动态 a 标签触发下载，文件名为简历名称.json

- [x] 创建 ApplicationForm 组件 — 投递记录表单
  - 位置: `src/components/manager/ApplicationForm.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useState, useEffect } from 'react';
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
    ```
  - 原因: ApplicationForm 为投递记录表单，支持新增和编辑两种模式（通过 initialData 区分）；表单字段包含公司（必填）、岗位（必填）、日期（默认今天）、状态（4 种选项下拉）、备注；提交时调用 onSubmit 回调，由 ApplicationPanel 决定调用 createApplication 或 updateApplication

- [x] 创建 ApplicationPanel 组件 — 投递记录独立面板
  - 位置: `src/components/manager/ApplicationPanel.tsx`（新建）
  - 内容:
    ```typescript
    'use client';

    import { useResumeStore } from '@/store/resume-store';
    import { useState, useEffect } from 'react';
    import { ApplicationForm } from './ApplicationForm';
    import type { ApplicationData } from '@/types/resume';

    const STATUS_LABEL: Record<string, string> = {
      pending: '待回复',
      interview: '面试中',
      offer: '已录用',
      rejected: '已拒绝',
    };

    const STATUS_COLOR: Record<string, string> = {
      pending: 'bg-yellow-100 text-yellow-700',
      interview: 'bg-blue-100 text-blue-700',
      offer: 'bg-green-100 text-green-700',
      rejected: 'bg-red-100 text-red-700',
    };

    export function ApplicationPanel() {
      const applicationPanelOpen = useResumeStore((s) => s.applicationPanelOpen);
      const currentResumeId = useResumeStore((s) => s.currentResumeId);
      const applications = useResumeStore((s) => s.applications);
      const loadApplications = useResumeStore((s) => s.loadApplications);
      const createApplication = useResumeStore((s) => s.createApplication);
      const updateApplication = useResumeStore((s) => s.updateApplication);
      const deleteApplication = useResumeStore((s) => s.deleteApplication);
      const toggleApplicationPanel = useResumeStore((s) => s.toggleApplicationPanel);

      const [showForm, setShowForm] = useState(false);
      const [editingApp, setEditingApp] = useState<ApplicationData | null>(null);

      useEffect(() => {
        if (applicationPanelOpen && currentResumeId) {
          loadApplications(currentResumeId);
        }
      }, [applicationPanelOpen, currentResumeId, loadApplications]);

      if (!applicationPanelOpen) return null;

      const handleCreate = async (data: Omit<ApplicationData, 'id'>) => {
        await createApplication(data);
        setShowForm(false);
      };

      const handleUpdate = async (data: Omit<ApplicationData, 'id'>) => {
        if (!editingApp) return;
        await updateApplication(editingApp.id, data);
        setEditingApp(null);
      };

      const handleDelete = async (id: string) => {
        const confirmed = window.confirm('确定删除此投递记录吗？');
        if (!confirmed) return;
        await deleteApplication(id);
      };

      return (
        <div className="fixed inset-0 z-40 flex justify-end">
          {/* 遮罩层 */}
          <div
            className="absolute inset-0 bg-black/30"
            onClick={toggleApplicationPanel}
          />
          {/* 面板 */}
          <div className="relative w-96 bg-white shadow-xl flex flex-col h-full">
            {/* 头部 */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
              <h2 className="text-base font-medium text-gray-800">投递记录</h2>
              <button
                onClick={toggleApplicationPanel}
                className="text-gray-400 hover:text-gray-600 text-lg"
              >
                ✕
              </button>
            </div>

            {/* 新增按钮 */}
            <div className="px-4 py-2 border-b border-gray-100">
              {showForm || editingApp ? null : (
                <button
                  onClick={() => setShowForm(true)}
                  className="w-full px-3 py-1.5 text-sm text-blue-600 border border-blue-200 rounded hover:bg-blue-50"
                >
                  + 添加投递记录
                </button>
              )}
            </div>

            {/* 表单区域 */}
            {showForm && (
              <div className="px-4 py-3 border-b border-gray-100">
                <ApplicationForm
                  resumeId={currentResumeId!}
                  onSubmit={handleCreate}
                  onCancel={() => setShowForm(false)}
                />
              </div>
            )}
            {editingApp && (
              <div className="px-4 py-3 border-b border-gray-100">
                <ApplicationForm
                  resumeId={currentResumeId!}
                  initialData={editingApp}
                  onSubmit={handleUpdate}
                  onCancel={() => setEditingApp(null)}
                />
              </div>
            )}

            {/* 列表区域 */}
            <div className="flex-1 overflow-y-auto px-4 py-2">
              {applications.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">暂无投递投记录</p>
              ) : (
                applications.map((app) => (
                  <div
                    key={app.id}
                    className="py-2 border-b border-gray-50 last:border-0"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-800">
                        {app.company}
                      </span>
                      <span
                        className={`text-xs px-1.5 py-0.5 rounded ${STATUS_COLOR[app.status] || ''}`}
                      >
                        {STATUS_LABEL[app.status] || app.status}
                      </span>
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      {app.position} · {app.date ? app.date.slice(0, 10) : '未设置日期'}
                    </div>
                    {app.notes && (
                      <div className="text-xs text-gray-400 mt-0.5 truncate">
                        {app.notes}
                      </div>
                    )}
                    <div className="flex gap-2 mt-1">
                      <button
                        onClick={() => setEditingApp(app)}
                        className="text-xs text-blue-500 hover:text-blue-700"
                      >
                        编辑
                      </button>
                      <button
                        onClick={() => handleDelete(app.id)}
                        className="text-xs text-red-500 hover:text-red-700"
                      >
                        删除
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      );
    }
    ```
  - 原因: ApplicationPanel 为右侧滑出面板（fixed 定位 + w-96 宽度），由 applicationPanelOpen 状态控制显隐；打开时自动加载当前简历的投递记录（loadApplications(currentResumeId)）；列表按时间倒序展示，每条记录显示公司、岗位、日期、状态标签（颜色区分）、备注；支持新增（showForm 状态切换显示 ApplicationForm）、编辑（editingApp 状态传入 initialData）、删除（confirm 确认后调用 deleteApplication）

- [x] 在编辑器页面集成底栏和投递记录面板
  - 位置: `src/app/page.tsx`
  - 在编辑器主布局底部新增 ResumeListBar 组件，在根层级新增 ApplicationPanel 组件
  - 修改编辑器主布局结构:
    ```typescript
    import { ResumeListBar } from '@/components/manager/ResumeListBar';
    import { ImportExportButtons } from '@/components/manager/ImportExportButtons';
    import { ApplicationPanel } from '@/components/manager/ApplicationPanel';

    // 在编辑器主布局 JSX 中，将:
    // <div className="flex flex-col h-screen">
    //   <顶栏 />
    //   <div className="flex h-[calc(100vh-顶栏高)]">
    //     <左栏 />
    //     <右栏PDF预览 />
    //     <AIPanel />
    //   </div>
    // </div>
    // 改为:
    // <div className="flex flex-col h-screen">
    //   <顶栏 />
    //   <div className="flex h-[calc(100vh-顶栏高-底栏高)]">
    //     <左栏 />
    //     <右栏PDF预览 />
    //     <AIPanel />
    //   </div>
    //   <ResumeListBar />
    //   <ApplicationPanel />
    // </div>
    ```
  - 在 ResumeListBar 组件内部集成 ImportExportButtons — 修改 ResumeListBar.tsx，在操作按钮区域（"+ 新建"按钮和"投递记录"按钮之间）插入 ImportExportButtons:
    ```typescript
    import { ImportExportButtons } from './ImportExportButtons';
    // 在 ResumeListBar 的操作按钮 div 中:
    // <div className="flex items-center gap-1 ml-2">
    //   <button onClick={() => createResume('未命名简历')}>+ 新建</button>
    //   <ImportExportButtons />
    //   <button onClick={toggleApplicationPanel}>投递记录</button>
    // </div>
    ```
  - 原因: 底栏固定在编辑器底部，ResumeListBar 占满宽度显示标签页和操作按钮；ApplicationPanel 为 fixed 定位面板不影响布局流；编辑器主内容区高度需减去底栏高度（h-10）

- [x] 为 ResumeListBar 组件编写单元测试
  - 测试文件: `src/components/manager/__tests__/ResumeListBar.test.tsx`（新建）
  - 测试场景:
    - 使用 vitest + @testing-library/react 渲染组件
    - mock `@/store/resume-store` 的 useResumeStore
    - 空简历列表: resumes=[] → 渲染"+ 新建"按钮和"投递记录"按钮，无标签页
    - 多份简历: resumes 含 2 份简历 → 渲染 2 个标签页按钮，显示简历名称
    - 当前选中高亮: currentResumeId=resumes[0].id → 第一个标签页有 bg-white + text-blue-600 样式
    - 点击标签页: 点击第二个标签页 → loadResume 被调用，参数为 resumes[1].id
    - 点击新建按钮: 点击"+ 新建" → createResume 被调用，参数为 '未命名简历'
    - 点击投递记录按钮: 点击"投递记录" → toggleApplicationPanel 被调用
    - 右键标签页: 对标签页触发 contextmenu 事件 → 出现 ResumeContextMenu 组件
  - 运行命令: `npx vitest run src/components/manager/__tests__/ResumeListBar.test.tsx`
  - 预期: 所有测试通过

- [x] 为 ResumeContextMenu 组件编写单元测试
  - 测试文件: `src/components/manager/__tests__/ResumeContextMenu.test.tsx`（新建）
  - 测试场景:
    - 使用 vitest + @testing-library/react 渲染组件
    - mock `@/store/resume-store` 的 useResumeStore
    - 渲染菜单: 传入 resumeId/x/y/onClose → 渲染"复制""重命名""删除"三个按钮
    - 点击复制: 点击"复制"按钮 → duplicateResume 被调用，参数为 resumeId → onClose 被调用
    - 点击删除: 点击"删除"按钮 → window.confirm 被调用 → 确认后 deleteResume 被调用 → onClose 被调用
    - 点击删除取消: 点击"删除"按钮 → window.confirm 返回 false → deleteResume 未被调用
    - 点击重命名: 点击"重命名"按钮 → 出现 input 输入框，值为当前简历名称
    - 重命名确认: 在 input 中输入新名称 → 按 Enter → renameResume 被调用 → onClose 被调用
    - 重命名取消: 在 input 中按 Escape → renameResume 未被调用 → onClose 被调用
    - 点击外部关闭: 触发 document click 事件 → onClose 被调用
  - 运行命令: `npx vitest run src/components/manager/__tests__/ResumeContextMenu.test.tsx`
  - 预期: 所有测试通过

- [x] 为 ImportExportButtons 组件编写单元测试
  - 测试文件: `src/components/manager/__tests__/ImportExportButtons.test.tsx`（新建）
  - 测试场景:
    - 使用 vitest + @testing-library/react 渲染组件
    - mock `@/store/resume-store` 的 useResumeStore
    - mock global.fetch
    - 渲染按钮: currentResumeId 有值 → 渲染"导入"和"导出"两个按钮，导出按钮可点击
    - 无当前简历: currentResumeId=null → 导出按钮 disabled
    - 导出操作: 点击"导出" → fetch 被调用，URL 为 /api/resumes/[id]/export → 创建 Blob 下载
    - 导入操作: 模拟文件选择（创建 File 对象，内容为有效 JSON）→ fetch 被调用，URL 为 /api/resumes，method 为 POST → loadResumes 被调用
    - 导入无效文件: 模拟文件选择，内容为不含 name/sections 的 JSON → alert 被调用，提示"无效的简历 JSON 文件"
  - 运行命令: `npx vitest run src/components/manager/__tests__/ImportExportButtons.test.tsx`
  - 预期: 所有测试通过

- [x] 为 ApplicationPanel 组件编写单元测试
  - 测试文件: `src/components/manager/__tests__/ApplicationPanel.test.tsx`（新建）
  - 测试场景:
    - 使用 vitest + @testing-library/react 渲染组件
    - mock `@/store/resume-store` 的 useResumeStore
    - 关闭状态: applicationPanelOpen=false → 组件返回 null
    - 打开状态: applicationPanelOpen=true → 渲染"投递记录"标题、关闭按钮、"+ 添加投递记录"按钮
    - 打开时加载记录: applicationPanelOpen=true + currentResumeId 有值 → loadApplications 被调用
    - 空列表: applications=[] → 显示"暂无投递记录"
    - 有记录列表: applications 含 2 条记录 → 渲染 2 条记录，显示公司名、岗位、状态标签
    - 点击新增: 点击"+ 添加投递记录" → 显示 ApplicationForm 表单
    - 点击编辑: 点击记录的"编辑"按钮 → 显示 ApplicationForm 表单，含初始数据
    - 点击删除: 点击记录的"删除"按钮 → window.confirm 被调用
    - 点击关闭: 点击关闭按钮 → toggleApplicationPanel 被调用
  - 运行命令: `npx vitest run src/components/manager/__tests__/ApplicationPanel.test.tsx`
  - 预期: 所有测试通过

- [x] 为 ApplicationForm 组件编写单元测试
  - 测试文件: `src/components/manager/__tests__/ApplicationForm.test.tsx`（新建）
  - 测试场景:
    - 使用 vitest + @testing-library/react 渲染组件
    - 新增模式: initialData=null → 渲染空表单，提交按钮文字为"添加"
    - 编辑模式: initialData 含完整数据 → 表单字段预填充，提交按钮文字为"保存"
    - 提交新增: 填写公司/岗位 → 点击"添加" → onSubmit 被调用，参数含 resumeId/company/position/date/status/notes
    - 提交编辑: 修改公司名称 → 点击"保存" → onSubmit 被调用，参数含修改后的数据
    - 取消: 点击"取消" → onCancel 被调用
    - 必填验证: 不填公司直接提交 → 表单不提交（HTML required 验证）
    - 状态选择: 选择"面试中" → status 值为 'interview'
  - 运行命令: `npx vitest run src/components/manager/__tests__/ApplicationForm.test.tsx`
  - 预期: 所有测试通过

**检查步骤:**

- [x] 验证所有 manager 组件文件存在
  - `ls src/components/manager/ResumeListBar.tsx src/components/manager/ResumeContextMenu.tsx src/components/manager/ImportExportButtons.tsx src/components/manager/ApplicationPanel.tsx src/components/manager/ApplicationForm.tsx 2>&1 | grep -c ".tsx"`
  - 预期: 输出 5

- [x] 验证 Store 新增投递记录相关状态和 actions
  - `grep -c "applications\|applicationPanelOpen\|loadApplications\|createApplication\|updateApplication\|deleteApplication\|renameResume\|toggleApplicationPanel" src/store/resume-store.ts`
  - 预期: 输出 ≥ 16（接口定义 + 初始值 + 实现各出现多次）

- [x] 验证 ResumeListBar 导入 ResumeContextMenu 和 ImportExportButtons
  - `grep -c "ResumeContextMenu\|ImportExportButtons" src/components/manager/ResumeListBar.tsx`
  - 预期: 输出 ≥ 2

- [x] 验证 ResumeContextMenu 使用 duplicateResume/deleteResume/renameResume
  - `grep -c "duplicateResume\|deleteResume\|renameResume" src/components/manager/ResumeContextMenu.tsx`
  - 预期: 输出 ≥ 3

- [x] 验证 ImportExportButtons 使用 createResume 和 loadResumes
  - `grep -c "createResume\|loadResumes" src/components/manager/ImportExportButtons.tsx`
  - 预期: 输出 ≥ 2

- [x] 验证 ApplicationPanel 导入 ApplicationForm
  - `grep -c "ApplicationForm" src/components/manager/ApplicationPanel.tsx`
  - 预期: 输出 ≥ 2（import + 渲染引用）

- [x] 验证 ApplicationPanel 使用 loadApplications/createApplication/updateApplication/deleteApplication
  - `grep -c "loadApplications\|createApplication\|updateApplication\|deleteApplication" src/components/manager/ApplicationPanel.tsx`
  - 预期: 输出 ≥ 4

- [x] 验证 page.tsx 导入 ResumeListBar 和 ApplicationPanel
  - `grep -c "ResumeListBar\|ApplicationPanel" src/app/page.tsx`
  - 预期: 输出 ≥ 2

- [x] 验证 Next.js 构建无错误
  - `npm run build 2>&1 | tail -5`
  - 预期: 输出包含 "Build" 且无 error

- [x] 验证 ResumeListBar 单元测试通过
  - `npx vitest run src/components/manager/__tests__/ResumeListBar.test.tsx`
  - 预期: 所有测试通过

- [x] 验证 ResumeContextMenu 单元测试通过
  - `npx vitest run src/components/manager/__tests__/ResumeContextMenu.test.tsx`
  - 预期: 所有测试通过

- [x] 验证 ImportExportButtons 单元测试通过
  - `npx vitest run src/components/manager/__tests__/ImportExportButtons.test.tsx`
  - 预期: 所有测试通过

- [x] 验证 ApplicationPanel 单元测试通过
  - `npx vitest run src/components/manager/__tests__/ApplicationPanel.test.tsx`
  - 预期: 所有测试通过

- [x] 验证 ApplicationForm 单元测试通过
  - `npx vitest run src/components/manager/__tests__/ApplicationForm.test.tsx`
  - 预期: 所有测试通过

---

### Task 11: 简历构建器 验收

**前置条件:**
- 启动命令: `npm run dev`
- 测试数据准备: `npx prisma db seed`
- 环境变量: `.env.local` 中 ANTHROPIC_API_KEY 已配置（AI 功能验收需要）

**端到端验证:**

1. 运行完整测试套件确保无回归
   - `npx vitest run`
   - 预期: 全部测试通过
   - 失败排查: 检查各 Task 的测试步骤，按 Task 编号逐个定位

2. 简历 CRUD 全流程
   - `curl -s http://localhost:3000/api/resumes -X POST -H "Content-Type: application/json" -d '{"name":"验收测试简历"}' | jq .id`
   - 用返回的 id 执行: `curl -s http://localhost:3000/api/resumes/{id} | jq .name`
   - 预期: 返回 "验收测试简历"
   - 失败排查: 检查 Task 1（Prisma 迁移）和 Task 2（API 路由）

3. 编辑器页面加载与实时预览
   - 浏览器访问 `http://localhost:3000`，确认左栏表单 + 右栏 PDF 预览同时显示
   - 在个人信息表单修改姓名，300ms 内右栏预览更新
   - 预期: 左右栏联动，预览实时更新
   - 失败排查: 检查 Task 4（表单组件）和 Task 5（PDF 预览）

4. 模板切换与排版微调
   - 顶栏模板下拉切换为 classic-business，右栏预览布局变为居中标题
   - 切换为 creative-accent，右栏预览变为双栏布局
   - 排版面板选择配色 green，预览标题/分隔线颜色变化
   - 预期: 模板和排版切换实时生效
   - 失败排查: 检查 Task 5（模板系统）和 Task 7（排版切换）

5. 模块拖拽排序与显隐
   - 拖拽"工作经历"模块到"教育经历"上方，松手后顺序更新
   - 点击某模块的显隐切换，预览中该模块消失/出现
   - 预期: 拖拽排序和显隐控制正常
   - 失败排查: 检查 Task 6（拖拽排序）

6. AI 描述优化
   - `curl -s http://localhost:3000/api/ai/optimize -X POST -H "Content-Type: application/json" -d '{"description":"做了前端开发","jobDirection":"前端"}' | jq .data.optimized`
   - 预期: 返回 STAR 格式的优化描述
   - 失败排查: 检查 Task 8（AI API）和 .env.local 中 ANTHROPIC_API_KEY

7. AI JD 匹配分析
   - `curl -s http://localhost:3000/api/ai/jd-match -X POST -H "Content-Type: application/json" -d '{"jd":"熟练掌握React和TypeScript","resumeContent":"熟悉Vue和JavaScript"}' | jq .data`
   - 预期: 返回 score + missingKeywords + suggestions
   - 失败排查: 检查 Task 8（AI API）

8. PDF 导出
   - 点击顶栏"导出 PDF"按钮，浏览器下载 PDF 文件
   - 文件名格式为 `姓名_简历名.pdf`
   - 预期: PDF 内容与预览一致，A4 格式
   - 失败排查: 检查 Task 5（PDF 导出）

9. AI 措辞建议
   - `curl -s http://localhost:3000/api/ai/suggest -X POST -H "Content-Type: application/json" -d '{"text":"做了前端开发"}' | jq .data.suggestions`
   - 预期: 返回 3-5 个替代措辞的数组
   - 失败排查: 检查 Task 8（AI API）和 .env.local 中 ANTHROPIC_API_KEY

10. AI 求职信生成
    - `curl -s http://localhost:3000/api/ai/cover-letter -X POST -H "Content-Type: application/json" -d '{"resumeContent":"张三，前端工程师，3年经验","jd":"招聘前端工程师，要求React经验"}' | jq .data.coverLetter`
    - 预期: 返回求职信文本，包含"尊敬的招聘负责人"
    - 失败排查: 检查 Task 8（AI API）和 .env.local 中 ANTHROPIC_API_KEY

11. 投递记录 CRUD
   - `curl -s http://localhost:3000/api/applications -X POST -H "Content-Type: application/json" -d '{"resumeId":"{id}","company":"测试公司","position":"前端开发"}' | jq .id`
   - 预期: 返回新建投递记录 id
   - 失败排查: 检查 Task 2（Application API）和 Task 10（投递记录 UI）

12. 简历复制
   - `curl -s http://localhost:3000/api/resumes/{id}/duplicate -X POST | jq .name`
   - 预期: 返回名称包含"(副本)"
   - 失败排查: 检查 Task 2（duplicate API）

13. 简历导入导出 JSON
    - `curl -s http://localhost:3000/api/resumes/{id}/export | jq .name`
    - 预期: 返回简历名称，JSON 包含完整 sections 数据
    - 失败排查: 检查 Task 2（导出 API）
