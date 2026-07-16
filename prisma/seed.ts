import { PrismaClient } from '../src/generated/prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';

const adapter = new PrismaBetterSqlite3({ url: 'file:./dev.db' });
const prisma = new PrismaClient({ adapter });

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
