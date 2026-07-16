# 简历构建器 人工验收清单

**生成时间:** 2026-07-16 00:00
**关联计划:** spec/feature_20260714_F001_resume-builder/spec-plan.md
**关联设计:** spec/feature_20260714_F001_resume-builder/spec-design.md

---

## 验收前准备

### 环境要求
- [ ] [AUTO] 检查 Node.js 版本: `node -v | grep -oP '^v\K\d+'`
- [ ] [AUTO] 安装依赖: `npm install`
- [ ] [AUTO] 检查 Prisma 迁移状态: `npx prisma migrate status 2>&1 | grep -c "applied"`
- [ ] [AUTO] 执行数据库迁移（如有 pending）: `npx prisma migrate dev`
- [ ] [AUTO] 种子数据准备: `npx prisma db seed`
- [ ] [AUTO] 编译项目: `npm run build`
- [ ] [AUTO/SERVICE] 启动开发服务: `npm run dev` (port: 3000)
- [ ] [MANUAL] 确认 `.env.local` 中 ANTHROPIC_API_KEY 已配置（AI 功能验收需要）

### 测试数据准备
- [ ] 种子数据包含示例简历（name: "示例简历-前端开发"），含 personal/education/work/skill 四个模块

---

## 验收项目

### 场景 1：项目基础设施与数据模型

#### - [x] 1.1 依赖安装完整
- **来源:** spec-plan.md Task 1
- **目的:** 确认核心依赖齐全
- **操作步骤:**
  1. [A] `cat package.json | grep -c '"prisma\|@prisma/client\|better-sqlite3\|zustand\|@react-pdf/renderer\|@dnd-kit/core\|@anthropic-ai/sdk\|vitest"'` → 期望包含: ≥ 8

#### - [x] 1.2 数据库表结构正确
- **来源:** spec-plan.md Task 1
- **目的:** 确认三表模型就绪
- **操作步骤:**
  1. [A] `npx prisma db execute --stdin <<< "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;" 2>&1` → 期望包含: resumes, sections, applications

#### - [x] 1.3 种子数据存在
- **来源:** spec-plan.md Task 1
- **目的:** 确认示例数据可查询
- **操作步骤:**
  1. [A] `npx prisma db execute --stdin <<< "SELECT COUNT(*) FROM resumes;" 2>&1` → 期望包含: ≥ 1

#### - [x] 1.4 完整测试套件通过
- **来源:** spec-plan.md Task 11
- **目的:** 确认无回归
- **操作步骤:**
  1. [A] `npx vitest run 2>&1 | tail -3` → 期望包含: passed

---

### 场景 2：简历 CRUD API

#### - [x] 2.1 创建简历并返回默认模块
- **来源:** spec-plan.md Task 2
- **目的:** 确认 POST 创建含 5 个默认 sections
- **操作步骤:**
  1. [A] `curl -s http://localhost:3000/api/resumes -X POST -H "Content-Type: application/json" -d '{"name":"验收测试简历"}' | jq '.sections | length'` → 期望包含: 5

#### - [x] 2.2 获取简历列表
- **来源:** spec-plan.md Task 2
- **目的:** 确认 GET 返回简历数组
- **操作步骤:**
  1. [A] `curl -s http://localhost:3000/api/resumes | jq 'length'` → 期望包含: ≥ 1

#### - [x] 2.3 获取单个简历含 sections
- **来源:** spec-plan.md Task 2
- **目的:** 确认 GET by ID 返回完整数据
- **操作步骤:**
  1. [A] `RESUME_ID=$(curl -s http://localhost:3000/api/resumes -X POST -H "Content-Type: application/json" -d '{"name":"CRUD测试"}' | jq -r .id) && curl -s http://localhost:3000/api/resumes/$RESUME_ID | jq '.sections | length'` → 期望包含: 5

#### - [x] 2.4 更新简历
- **来源:** spec-plan.md Task 2
- **目的:** 确认 PUT 部分更新生效
- **操作步骤:**
  1. [A] `RESUME_ID=$(curl -s http://localhost:3000/api/resumes | jq -r '.[0].id') && curl -s http://localhost:3000/api/resumes/$RESUME_ID -X PUT -H "Content-Type: application/json" -d '{"name":"更新后名称"}' | jq .name` → 期望包含: 更新后名称

#### - [x] 2.5 删除简历及级联删除
- **来源:** spec-plan.md Task 2
- **目的:** 确认 DELETE 后关联数据清除
- **操作步骤:**
  1. [A] `RESUME_ID=$(curl -s http://localhost:3000/api/resumes -X POST -H "Content-Type: application/json" -d '{"name":"待删除"}' | jq -r .id) && curl -s http://localhost:3000/api/resumes/$RESUME_ID -X DELETE | jq .success` → 期望包含: true

#### - [x] 2.6 简历复制
- **来源:** spec-plan.md Task 2
- **目的:** 确认复制含"(副本)"后缀
- **操作步骤:**
  1. [A] `RESUME_ID=$(curl -s http://localhost:3000/api/resumes | jq -r '.[0].id') && curl -s http://localhost:3000/api/resumes/$RESUME_ID/duplicate -X POST | jq .name` → 期望包含: (副本)

#### - [x] 2.7 简历导出 JSON
- **来源:** spec-plan.md Task 2
- **目的:** 确认导出 JSON 含解析后数据
- **操作步骤:**
  1. [A] `RESUME_ID=$(curl -s http://localhost:3000/api/resumes | jq -r '.[0].id') && curl -s http://localhost:3000/api/resumes/$RESUME_ID/export | jq '.version'` → 期望包含: 1

---

### 场景 3：编辑器页面与实时预览

#### - [x] 3.1 编辑器页面加载
- **来源:** spec-plan.md Task 4 / spec-design.md 页面与交互设计
- **目的:** 确认左栏表单+右栏PDF预览同时显示
- **操作步骤:**
  1. [H] 打开 http://localhost:3000，确认左栏显示表单模块、右栏显示 PDF 预览 → 是/否

#### - [x] 3.2 实时预览联动
- **来源:** spec-plan.md Task 5 / spec-design.md 验收标准
- **目的:** 确认编辑后 300ms 内预览更新
- **操作步骤:**
  1. [H] 在个人信息表单修改姓名，观察右栏 PDF 预览是否在短时间内更新 → 是/否

#### - [x] 3.3 模块折叠/展开
- **来源:** spec-plan.md Task 4
- **目的:** 确认模块可折叠展开
- **操作步骤:**
  1. [H] 点击某模块标题栏的折叠按钮，确认内容区域折叠；再次点击展开 → 是/否

#### - [x] 3.4 模块显隐切换
- **来源:** spec-plan.md Task 4 / spec-design.md 验收标准
- **目的:** 确认模块显隐控制正常
- **操作步骤:**
  1. [H] 点击某模块的显隐切换按钮，确认 PDF 预览中该模块消失/出现 → 是/否

#### - [x] 3.5 模块添加与删除
- **来源:** spec-plan.md Task 4
- **目的:** 确认可添加/删除模块
- **操作步骤:**
  1. [H] 点击"+ 添加模块"，选择"项目经历"，确认新模块出现；点击该模块的删除按钮，确认模块移除 → 是/否

#### - [x] 3.6 个人信息模块不可删除
- **来源:** spec-plan.md Task 4
- **目的:** 确认 personal 模块保护机制
- **操作步骤:**
  1. [H] 查看个人信息模块标题栏，确认无删除按钮 → 是/否

---

### 场景 4：拖拽排序

#### - [x] 4.1 模块间拖拽排序
- **来源:** spec-plan.md Task 6 / spec-design.md 验收标准
- **目的:** 确认拖拽可调整模块顺序
- **操作步骤:**
  1. [H] 拖拽"工作经历"模块的 ⠿ 手柄到"教育经历"上方，松手后确认顺序更新 → 是/否

#### - [ ] 4.2 描述条目拖拽排序
- **来源:** spec-plan.md Task 6
- **目的:** 确认描述条目可拖拽排序
- **操作步骤:**
  1. [H] 在工作经历的描述条目中添加多条描述，拖拽 ⠿ 手柄调整顺序，确认排序更新 → 是/否

---

### 场景 5：模板系统与排版微调

#### - [ ] 5.1 modern-simple 模板渲染
- **来源:** spec-plan.md Task 5 / spec-design.md 模板系统设计
- **目的:** 确认现代简约模板布局
- **操作步骤:**
  1. [H] 切换到 modern-simple 模板，确认左对齐姓名、模块间细线分隔 → 是/否

#### - [ ] 5.2 classic-business 模板渲染
- **来源:** spec-plan.md Task 5 / spec-design.md 模板系统设计
- **目的:** 确认商务经典模板布局
- **操作步骤:**
  1. [H] 切换到 classic-business 模板，确认居中标题、粗下划线风格 → 是/否

#### - [ ] 5.3 creative-accent 模板渲染
- **来源:** spec-plan.md Task 5 / spec-design.md 模板系统设计
- **目的:** 确认创意强调模板双栏布局
- **操作步骤:**
  1. [H] 切换到 creative-accent 模板，确认左侧深色侧边栏+右侧主栏的双栏布局 → 是/否

#### - [ ] 5.4 配色切换实时生效
- **来源:** spec-plan.md Task 7 / spec-design.md 验收标准
- **目的:** 确认 6 种配色切换
- **操作步骤:**
  1. [H] 打开排版调整面板，选择绿色配色，确认 PDF 预览标题/分隔线颜色变化 → 是/否

#### - [ ] 5.5 间距切换实时生效
- **来源:** spec-plan.md Task 7 / spec-design.md 验收标准
- **目的:** 确认 3 档间距切换
- **操作步骤:**
  1. [H] 在排版面板选择"紧凑"间距，确认模块间距缩小；选择"宽松"间距，确认间距增大 → 是/否

#### - [ ] 5.6 字体切换实时生效
- **来源:** spec-plan.md Task 7 / spec-design.md 验收标准
- **目的:** 确认 3 种字体切换
- **操作步骤:**
  1. [H] 在排版面板选择"衬线"字体，确认 PDF 预览文字变为衬线体 → 是/否

---

### 场景 6：PDF 导出

#### - [ ] 6.1 PDF 导出下载
- **来源:** spec-plan.md Task 5 / spec-design.md 验收标准
- **目的:** 确认点击导出按钮可下载 PDF
- **操作步骤:**
  1. [H] 点击顶栏"导出 PDF"按钮，确认浏览器下载了 PDF 文件 → 是/否

#### - [ ] 6.2 PDF 文件名格式
- **来源:** spec-plan.md Task 5 / spec-design.md 验收标准
- **目的:** 确认文件名格式为 姓名_简历名.pdf
- **操作步骤:**
  1. [H] 填写个人信息姓名后导出，确认下载文件名包含姓名 → 是/否

#### - [ ] 6.3 PDF 内容与预览一致
- **来源:** spec-plan.md Task 5 / spec-design.md 验收标准
- **目的:** 确认所见即所得
- **操作步骤:**
  1. [H] 打开导出的 PDF，确认内容与右栏预览一致，A4 格式 → 是/否

---

### 场景 7：AI 功能 — 描述优化

#### - [ ] 7.1 描述优化 API 正常响应
- **来源:** spec-plan.md Task 8 / spec-design.md AI 功能设计
- **目的:** 确认优化 API 返回 STAR 格式描述
- **操作步骤:**
  1. [A] `curl -s http://localhost:3000/api/ai/optimize -X POST -H "Content-Type: application/json" -d '{"description":"做了前端开发","jobDirection":"前端"}' | jq .success` → 期望包含: true

#### - [ ] 7.2 描述优化前端面板
- **来源:** spec-plan.md Task 9 / spec-design.md AI 功能设计
- **目的:** 确认 AI 面板描述优化 Tab 可用
- **操作步骤:**
  1. [H] 点击顶栏"AI 助手"按钮，在"描述优化"Tab 输入描述文本，点击"AI 润色"，确认返回优化结果 → 是/否

#### - [ ] 7.3 优化结果应用
- **来源:** spec-plan.md Task 9
- **目的:** 确认可将优化结果应用到表单
- **操作步骤:**
  1. [H] 获取优化结果后点击"应用"，确认优化文本被添加到工作/项目经历的描述中 → 是/否

---

### 场景 8：AI 功能 — JD 匹配分析

#### - [ ] 8.1 JD 匹配 API 正常响应
- **来源:** spec-plan.md Task 8 / spec-design.md AI 功能设计
- **目的:** 确认匹配 API 返回评分和关键词
- **操作步骤:**
  1. [A] `curl -s http://localhost:3000/api/ai/jd-match -X POST -H "Content-Type: application/json" -d '{"jd":"熟练掌握React和TypeScript","resumeContent":"熟悉Vue和JavaScript"}' | jq '.data.score'` → 期望包含: 数字

#### - [ ] 8.2 JD 匹配前端面板
- **来源:** spec-plan.md Task 9 / spec-design.md AI 功能设计
- **目的:** 确认匹配结果可视化展示
- **操作步骤:**
  1. [H] 在"JD 匹配"Tab 粘贴 JD 文本，点击"分析匹配度"，确认显示评分进度条、缺失关键词标签、改进建议 → 是/否

---

### 场景 9：AI 功能 — 措辞建议

#### - [ ] 9.1 措辞建议 API 正常响应
- **来源:** spec-plan.md Task 8 / spec-design.md AI 功能设计
- **目的:** 确认建议 API 返回替代措辞数组
- **操作步骤:**
  1. [A] `curl -s http://localhost:3000/api/ai/suggest -X POST -H "Content-Type: application/json" -d '{"text":"做了前端开发"}' | jq '.data.suggestions | length'` → 期望包含: ≥ 3

#### - [ ] 9.2 措辞建议前端面板
- **来源:** spec-plan.md Task 9 / spec-design.md AI 功能设计
- **目的:** 确认可选择替代措辞并替换
- **操作步骤:**
  1. [H] 在"措辞建议"Tab 输入描述文本，点击"措辞建议"，确认显示 3-5 个替代选项；点击某个选项确认替换成功 → 是/否

---

### 场景 10：AI 功能 — 求职信生成

#### - [ ] 10.1 求职信 API 正常响应
- **来源:** spec-plan.md Task 8 / spec-design.md AI 功能设计
- **目的:** 确认求职信 API 返回文本
- **操作步骤:**
  1. [A] `curl -s http://localhost:3000/api/ai/cover-letter -X POST -H "Content-Type: application/json" -d '{"resumeContent":"张三，前端工程师","jd":"招聘前端工程师"}' | jq .success` → 期望包含: true

#### - [ ] 10.2 求职信前端面板
- **来源:** spec-plan.md Task 9 / spec-design.md AI 功能设计
- **目的:** 确认求职信可编辑和复制
- **操作步骤:**
  1. [H] 在"求职信"Tab 粘贴 JD，点击"生成求职信"，确认显示可编辑文本区域和"复制"按钮 → 是/否

---

### 场景 11：简历管理与投递记录

#### - [ ] 11.1 底栏简历标签页切换
- **来源:** spec-plan.md Task 10 / spec-design.md 页面与交互设计
- **目的:** 确认标签页切换编辑不同简历
- **操作步骤:**
  1. [H] 在底栏点击不同简历标签，确认左栏表单和右栏预览切换到对应简历 → 是/否

#### - [ ] 11.2 右键菜单复制简历
- **来源:** spec-plan.md Task 10 / spec-design.md 核心流程
- **目的:** 确认右键复制功能
- **操作步骤:**
  1. [H] 右键点击简历标签页，选择"复制"，确认新简历出现且名称含"(副本)" → 是/否

#### - [ ] 11.3 右键菜单重命名简历
- **来源:** spec-plan.md Task 10
- **目的:** 确认重命名功能
- **操作步骤:**
  1. [H] 右键点击简历标签页，选择"重命名"，输入新名称按 Enter，确认标签名称更新 → 是/否

#### - [ ] 11.4 右键菜单删除简历
- **来源:** spec-plan.md Task 10
- **目的:** 确认删除需确认
- **操作步骤:**
  1. [H] 右键点击简历标签页，选择"删除"，确认弹出确认对话框；确认后简历移除 → 是/否

#### - [ ] 11.5 导入导出 JSON
- **来源:** spec-plan.md Task 10 / spec-design.md 验收标准
- **目的:** 确认 JSON 导入导出功能
- **操作步骤:**
  1. [H] 点击底栏"导出"按钮，确认下载 JSON 文件；点击"导入"选择该 JSON 文件，确认简历被导入 → 是/否

#### - [ ] 11.6 投递记录面板
- **来源:** spec-plan.md Task 10 / spec-design.md 验收标准
- **目的:** 确认投递记录 CRUD
- **操作步骤:**
  1. [H] 点击底栏"投递记录"按钮，在面板中添加一条投递记录，确认列表显示；编辑该记录修改状态，确认更新；删除该记录，确认移除 → 是/否

---

### 场景 12：边界与回归

#### - [ ] 12.1 空简历列表状态
- **来源:** spec-design.md 页面与交互设计
- **目的:** 确认无数据时友好提示
- **操作步骤:**
  1. [H] 删除所有简历，确认左栏显示"请选择或创建一份简历"占位提示 → 是/否

#### - [ ] 12.2 AI API Key 未配置时的错误提示
- **来源:** spec-plan.md Task 8
- **目的:** 确认缺少 API Key 时优雅降级
- **操作步骤:**
  1. [A] `curl -s http://localhost:3000/api/ai/optimize -X POST -H "Content-Type: application/json" -d '{"description":"测试"}' | jq .error` → 期望包含: ANTHROPIC_API_KEY 或 未配置

#### - [ ] 12.3 Next.js 构建无错误
- **来源:** spec-plan.md Task 11
- **目的:** 确认生产构建成功
- **操作步骤:**
  1. [A] `npm run build 2>&1 | tail -5` → 期望包含: Build（且无 error）

#### - [ ] 12.4 缺少必填参数时 API 返回 400
- **来源:** spec-plan.md Task 8
- **目的:** 确认参数校验
- **操作步骤:**
  1. [A] `curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/api/ai/optimize -X POST -H "Content-Type: application/json" -d '{}'` → 期望包含: 400

---

## 验收后清理

- [ ] [AUTO] 终止后台服务 Next.js dev server: `kill $(lsof -t -i:3000) 2>/dev/null || true`

---

## 验收结果汇总

| 场景 | 序号 | 验收项 | [A] | [H] | 结果 |
|------|------|--------|-----|-----|------|
| 场景 1 | 1.1 | 依赖安装完整 | 1 | 0 | ⬜ |
| 场景 1 | 1.2 | 数据库表结构正确 | 1 | 0 | ⬜ |
| 场景 1 | 1.3 | 种子数据存在 | 1 | 0 | ⬜ |
| 场景 1 | 1.4 | 完整测试套件通过 | 1 | 0 | ⬜ |
| 场景 2 | 2.1 | 创建简历含默认模块 | 1 | 0 | ⬜ |
| 场景 2 | 2.2 | 获取简历列表 | 1 | 0 | ⬜ |
| 场景 2 | 2.3 | 获取单个简历含 sections | 1 | 0 | ⬜ |
| 场景 2 | 2.4 | 更新简历 | 1 | 0 | ⬜ |
| 场景 2 | 2.5 | 删除简历级联清除 | 1 | 0 | ⬜ |
| 场景 2 | 2.6 | 简历复制 | 1 | 0 | ⬜ |
| 场景 2 | 2.7 | 简历导出 JSON | 1 | 0 | ⬜ |
| 场景 3 | 3.1 | 编辑器页面加载 | 0 | 1 | ⬜ |
| 场景 3 | 3.2 | 实时预览联动 | 0 | 1 | ⬜ |
| 场景 3 | 3.3 | 模块折叠展开 | 0 | 1 | ⬜ |
| 场景 3 | 3.4 | 模块显隐切换 | 0 | 1 | ⬜ |
| 场景 3 | 3.5 | 模块添加与删除 | 0 | 1 | ⬜ |
| 场景 3 | 3.6 | 个人信息不可删除 | 0 | 1 | ⬜ |
| 场景 4 | 4.1 | 模块间拖拽排序 | 0 | 1 | ⬜ |
| 场景 4 | 4.2 | 描述条目拖拽排序 | 0 | 1 | ⬜ |
| 场景 5 | 5.1 | modern-simple 模板 | 0 | 1 | ⬜ |
| 场景 5 | 5.2 | classic-business 模板 | 0 | 1 | ⬜ |
| 场景 5 | 5.3 | creative-accent 模板 | 0 | 1 | ⬜ |
| 场景 5 | 5.4 | 配色切换 | 0 | 1 | ⬜ |
| 场景 5 | 5.5 | 间距切换 | 0 | 1 | ⬜ |
| 场景 5 | 5.6 | 字体切换 | 0 | 1 | ⬜ |
| 场景 6 | 6.1 | PDF 导出下载 | 0 | 1 | ⬜ |
| 场景 6 | 6.2 | PDF 文件名格式 | 0 | 1 | ⬜ |
| 场景 6 | 6.3 | PDF 内容与预览一致 | 0 | 1 | ⬜ |
| 场景 7 | 7.1 | 描述优化 API | 1 | 0 | ⬜ |
| 场景 7 | 7.2 | 描述优化前端面板 | 0 | 1 | ⬜ |
| 场景 7 | 7.3 | 优化结果应用 | 0 | 1 | ⬜ |
| 场景 8 | 8.1 | JD 匹配 API | 1 | 0 | ⬜ |
| 场景 8 | 8.2 | JD 匹配前端面板 | 0 | 1 | ⬜ |
| 场景 9 | 9.1 | 措辞建议 API | 1 | 0 | ⬜ |
| 场景 9 | 9.2 | 措辞建议前端面板 | 0 | 1 | ⬜ |
| 场景 10 | 10.1 | 求职信 API | 1 | 0 | ⬜ |
| 场景 10 | 10.2 | 求职信前端面板 | 0 | 1 | ⬜ |
| 场景 11 | 11.1 | 标签页切换 | 0 | 1 | ⬜ |
| 场景 11 | 11.2 | 右键复制简历 | 0 | 1 | ⬜ |
| 场景 11 | 11.3 | 右键重命名简历 | 0 | 1 | ⬜ |
| 场景 11 | 11.4 | 右键删除简历 | 0 | 1 | ⬜ |
| 场景 11 | 11.5 | 导入导出 JSON | 0 | 1 | ⬜ |
| 场景 11 | 11.6 | 投递记录 CRUD | 0 | 1 | ⬜ |
| 场景 12 | 12.1 | 空简历列表状态 | 0 | 1 | ⬜ |
| 场景 12 | 12.2 | API Key 未配置错误提示 | 1 | 0 | ⬜ |
| 场景 12 | 12.3 | Next.js 构建无错误 | 1 | 0 | ⬜ |
| 场景 12 | 12.4 | API 参数校验 400 | 1 | 0 | ⬜ |

**验收结论:** ⬜ 全部通过 / ⬜ 存在问题
