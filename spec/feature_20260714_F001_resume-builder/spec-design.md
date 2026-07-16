# Feature: 20260714_F001 - resume-builder

## 需求背景

求职期间需要针对不同岗位快速产出专业简历，市面上的简历工具大多收费且功能受限。核心痛点：

1. **写不好** — 经历描述不够专业，缺乏量化成果
2. **排不快** — 手动调格式耗时，模板切换麻烦
3. **导不出** — PDF 质量差，ATS 不兼容
4. **改不动** — 针对不同 JD 调整内容需要从头来

需要一款个人使用的本地简历工具，免费、高效、AI 辅助，解决以上痛点。

## 目标

- 模块化编辑 + 实时预览，快速产出专业简历
- AI 辅助优化内容（描述润色、JD 匹配、措辞建议）
- 3 套模板 + 排版微调，覆盖主流求职场景
- 所见即所得 PDF 导出，ATS 兼容
- 多简历管理，针对不同岗位快速调整
- 投递记录跟踪，求职流程闭环

## 方案设计

### 架构设计

Next.js 全栈应用，前后端一体：

```
┌─────────────────────────────────────────┐
│  浏览器                                  │
│  ┌──────────────┬───────────────────┐   │
│  │  左栏：编辑器  │  右栏：react-pdf   │   │
│  │  (React表单)  │  实时预览          │   │
│  └──────────────┴───────────────────┘   │
│         │                    │           │
│    Zustand Store        PDF预览组件       │
└─────────┬──────────────────────────────┘
          │ API Calls
┌─────────▼──────────────────────────────┐
│  Next.js API Routes                     │
│  ├─ /api/resumes    — 简历 CRUD         │
│  ├─ /api/applications — 投递记录        │
│  ├─ /api/ai/optimize — 工作描述优化      │
│  ├─ /api/ai/jd-match — JD匹配分析       │
│  ├─ /api/ai/cover-letter — 求职信生成   │
│  └─ /api/ai/suggest — 措辞建议          │
│         │           │                    │
│    Prisma ORM    Claude API              │
│         │           │                    │
└─────────▼───────────▼───────────────────┘
    SQLite 文件      Anthropic Cloud
```

**技术栈**：

| 层级 | 选型 | 理由 |
|------|------|------|
| 框架 | Next.js 14 (App Router) | 全栈一体，API Routes 代理 AI |
| 样式 | Tailwind CSS | 快速开发，模板样式灵活 |
| 状态管理 | Zustand | 轻量，编辑器场景适合 |
| PDF | @react-pdf/renderer | 预览与导出统一，所见即所得 |
| 拖拽 | dnd-kit | 模块排序、描述排序 |
| ORM | Prisma | 类型安全，SQLite 开发体验好 |
| 数据库 | SQLite (better-sqlite3) | 嵌入式，零配置，个人工具足够 |
| AI | Claude API (后端代理) | Key 存 .env，前端不暴露 |

### 数据模型

```
┌──────────────┐       ┌──────────────┐       ┌──────────────┐
│    Resume     │1    N│    Section    │       │  Application  │
│──────────────│───────│──────────────│       │──────────────│
│ id (PK)      │       │ id (PK)      │       │ id (PK)      │
│ name         │       │ resumeId(FK) │       │ resumeId(FK) │
│ templateId   │       │ type         │       │ company      │
│ theme (JSON) │       │ visible      │       │ position     │
│ createdAt    │       │ order        │       │ date         │
│ updatedAt    │       │ data (JSON)  │       │ status       │
└──────────────┘       └──────────────┘       │ notes        │
       │                      │               └──────────────┘
       │1                     │
       │                      │ data 内嵌结构（按 type 不同）
       │N                     │
└──────────────┘       personal: {name,phone,email,...}
                       education: [{school,major,...}]
                       work: [{company,position,descriptions:[]}]
                       project: [{name,role,descriptions:[]}]
                       skill: {categories:[{name,items:[]}]}
                       award: [{title,issuer,...}]
                       certificate: [{name,issuer,...}]
                       summary: {content}
                       custom: {title,items:[...]}
```

**Resume 表**：

| 字段 | 类型 | 说明 |
|------|------|------|
| id | String (UUID) | 主键 |
| name | String | 简历名称，如"前端开发-互联网" |
| templateId | String | 使用的模板 ID |
| theme | JSON | `{ colorScheme, spacing, font }` |
| createdAt | DateTime | 创建时间 |
| updatedAt | DateTime | 更新时间 |

**Section 表**：

| 字段 | 类型 | 说明 |
|------|------|------|
| id | String (UUID) | 主键 |
| resumeId | String (UUID) | 外键 → Resume |
| type | String | 模块类型：personal/education/work/project/skill/award/certificate/summary/custom |
| visible | Boolean | 是否显示 |
| order | Int | 排序序号 |
| data | JSON | 各类型模块的数据，结构见下表 |

**模块类型与 data 结构**：

| type | data 结构 |
|------|-----------|
| personal | `{ name, phone, email, location, website, github, linkedin }` |
| education | `[{ school, major, degree, startDate, endDate, gpa, description }]` |
| work | `[{ company, position, startDate, endDate, descriptions: string[] }]` |
| project | `[{ name, role, startDate, endDate, descriptions: string[], link }]` |
| skill | `{ categories: [{ name, items: string[] }] }` |
| award | `[{ title, issuer, date, description }]` |
| certificate | `[{ name, issuer, date }]` |
| summary | `{ content: string }` |
| custom | `{ title: string, items: [{ subtitle, startDate, endDate, descriptions: string[] }] }` |

**Application 表**（投递记录）：

| 字段 | 类型 | 说明 |
|------|------|------|
| id | String (UUID) | 主键 |
| resumeId | String (UUID) | 外键 → Resume |
| company | String | 投递公司 |
| position | String | 投递岗位 |
| date | DateTime | 投递日期 |
| status | String | 状态：pending/interview/offer/rejected |
| notes | String | 备注 |

**设计要点**：
- Section 的 data 字段用 JSON 存储，避免为每种模块建表，灵活扩展新模块类型
- Resume 的 theme 用 JSON 存储，结构简单且不频繁查询
- Application 与 Resume 关联，支持查看某份简历的投递情况

### 页面与交互设计

单页应用，一个核心编辑器页面：

```
┌─────────────────────────────────────────────────┐
│  顶栏：Logo | 模板切换 | 排版调整 | AI助手 | 导出PDF │
├──────────────────┬──────────────────────────────┤
│                  │                              │
│  左栏 (40%)      │  右栏 (60%)                  │
│  ┌────────────┐  │  ┌────────────────────────┐  │
│  │ 个人信息    │  │  │                        │  │
│  │ [表单编辑]  │  │  │   react-pdf 实时预览    │  │
│  ├────────────┤  │  │   A4 纸面效果           │  │
│  │ 教育经历    │  │  │   缩放: 50% 75% 100%   │  │
│  │ [可折叠]    │  │  │                        │  │
│  ├────────────┤  │  └────────────────────────┘  │
│  │ 工作经历    │  │                              │
│  │ [拖拽排序]  │  │                              │
│  ├────────────┤  │                              │
│  │ ...        │  │                              │
│  └────────────┘  │                              │
│  [+ 添加模块]    │                              │
├──────────────────┴──────────────────────────────┤
│  底栏：简历列表(标签页) | + 新建 | 导入 | 导出JSON │
└─────────────────────────────────────────────────┘
```

**关键交互**：

1. **模块编辑**：每个模块可折叠/展开，展开时显示表单，折叠时显示标题
2. **拖拽排序**：模块间拖拽调整顺序，工作描述条目间拖拽排序
3. **AI 助手面板**：点击顶栏 AI 按钮弹出侧面板，包含三个 Tab（描述优化 / JD 匹配 / 措辞建议）
4. **模板切换**：顶栏下拉选择模板，右栏预览实时更新
5. **排版调整**：顶栏弹出面板，配色/间距/字体选择，实时预览
6. **简历管理**：底栏标签页切换，右键菜单复制/删除/重命名
7. **投递记录**：底栏右侧入口，弹出独立面板

### 核心流程

**写简历流程**：
```
┌─────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│ 打开应用  │───→│选择/新建  │───→│ 选择模板  │───→│填写模块  │
│         │    │  简历     │    │         │    │  内容     │
└─────────┘    └──────────┘    └──────────┘    └────┬─────┘
                                                   │
┌─────────┐    ┌──────────┐    ┌──────────┐       │
│ 导出PDF  │←───│ 调整排版  │←───│AI优化描述 │←──────┘
│         │    │         │    │         │
└─────────┘    └──────────┘    └──────────┘
```

**针对不同岗位调整流程**：
```
┌──────────┐    ┌──────────┐    ┌──────────┐    ┌──────────┐
│复制已有   │───→│粘贴目标   │───→│AI分析    │───→│调整内容   │
│简历      │    │  JD      │    │ 匹配度   │    │         │
└──────────┘    └──────────┘    └──────────┘    └────┬─────┘
                                                   │
                                            ┌──────▼─────┐
                                            │  导出PDF    │
                                            └────────────┘
```

### AI 功能设计

4 个 AI 功能，均通过 Next.js API Routes 代理调用 Claude API：

**1. 工作描述优化**
- 触发：工作/项目经历描述条目旁的"AI 润色"按钮
- 输入：当前描述文本 + 岗位方向（可选）
- 输出：优化后的描述（STAR 格式，突出量化成果），支持重新生成
- Prompt 策略：将粗略描述转为"动词开头 + 具体成果 + 量化数据"格式

**2. JD 匹配分析**
- 触发：AI 面板中粘贴 JD 文本，点击"分析匹配度"
- 输入：目标 JD + 当前简历全部内容
- 输出：匹配度评分 + 缺失关键词列表 + 建议补充的技能/经历
- Prompt 策略：提取 JD 关键技能和要求，逐项对比简历，标注缺失和弱项

**3. 措辞建议**
- 触发：描述条目旁的"措辞建议"按钮
- 输入：当前描述文本
- 输出：3-5 个替代措辞选项，动词升级、专业术语替换
- Prompt 策略：保持原意，升级动词（如"做了"→"主导"），补充专业术语

**4. 求职信生成**
- 触发：AI 面板中"生成求职信"按钮
- 输入：当前简历 + 目标 JD
- 输出：求职信初稿，可编辑后复制
- Prompt 策略：基于简历经历匹配 JD 要求，生成有针对性的求职信

### 模板系统设计

**3 套模板，内容与样式完全分离**：

| 模板 | 风格 | 布局 | 适用场景 |
|------|------|------|----------|
| modern-simple | 现代简约 | 单栏，左对齐，模块间细线分隔 | 互联网/科技公司 |
| classic-business | 商务经典 | 单栏，居中标题，传统衬线感 | 传统行业/国企 |
| creative-accent | 创意强调 | 双栏（左侧边栏+右侧主栏），侧边栏深色背景 | 设计/创意岗位 |

**模板组件结构**：

每个模板是一个 React 组件，接收统一的 Resume 数据 + Theme 配置：

```
TemplateComponent
├── 接收 props: { resume: ResumeData, theme: ThemeConfig }
├── 定义布局规则（模块排列、分栏策略）
├── 定义样式变量映射（theme → 具体样式值）
└── 渲染各 Section 组件
    ├── PersonalSection
    ├── EducationSection
    ├── WorkSection
    ├── ProjectSection
    ├── SkillSection
    └── ... (其他模块)
```

**排版微调（Theme 配置）**：

| 维度 | 选项 | 说明 |
|------|------|------|
| 配色 | blue, green, gray, red, purple, black | 主色调，影响标题/分隔线/侧边栏 |
| 间距 | compact, standard, spacious | 模块间距和行间距 |
| 字体 | default, serif, mono | 标题和正文字体组合 |

**关键约束**：所有模板必须使用 @react-pdf/renderer 的组件和样式 API，确保预览与导出完全一致。

## 实现要点

### 关键技术决策

1. **@react-pdf/renderer 统一预览和导出**：右栏直接渲染 react-pdf 组件，导出时调用 `pdf()` 生成 blob，预览与导出完全一致，无需 Puppeteer
2. **SQLite + Prisma**：嵌入式数据库零配置，Prisma 提供类型安全和迁移管理，个人工具场景足够
3. **Section data 用 JSON 存储**：避免为每种模块类型建表，新增模块类型只需前端加组件，无需改数据库 schema
4. **Claude API 后端代理**：API Key 存 .env.local，前端不暴露，通过 Next.js API Routes 转发请求

### 技术难点

1. **react-pdf 样式限制**：@react-pdf/renderer 不支持完整 CSS，需用其自有样式 API（类似 React Native），Tailwind 样式不能直接复用，模板样式需单独编写
2. **实时预览性能**：每次编辑都重新渲染 PDF 预览可能有性能问题，需要做防抖（debounce 300ms）和增量渲染优化
3. **模板切换适配**：不同模板的布局差异（单栏/双栏）需要 Section 组件自适应，特别是 creative-accent 模板的双栏布局

### 依赖

- Node.js >= 18
- Claude API Key（需用户自行配置到 .env.local）

## 验收标准

- [ ] 能创建/编辑/删除多份简历，数据持久化到 SQLite
- [ ] 编辑器左栏表单编辑，右栏 react-pdf 实时预览，编辑后 300ms 内预览更新
- [ ] 模块可拖拽排序、添加/删除、显示/隐藏
- [ ] 3 套模板可一键切换，内容自动适配
- [ ] 排版微调（配色 6 种、间距 3 档、字体 3 种）实时生效
- [ ] PDF 导出 A4 高质量，文件名格式 `姓名_岗位_公司.pdf`
- [ ] AI 工作描述优化：输入粗略描述，输出 STAR 格式优化结果
- [ ] AI JD 匹配分析：粘贴 JD，输出匹配度评分 + 缺失关键词
- [ ] AI 措辞建议：输出 3-5 个替代措辞选项
- [ ] AI 求职信生成：基于简历 + JD 生成初稿
- [ ] 投递记录 CRUD，关联简历
- [ ] 简历可复制/导入/导出 JSON
