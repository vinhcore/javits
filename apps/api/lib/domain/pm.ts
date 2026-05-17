import { db } from '../db';
import { getLLMForUser } from '../llm';
import { z } from 'zod';

/**
 * PM domain — project and task management.
 */

export interface PmSummary {
  activeProjects: number;
  openTasks: number;
  upcomingDeadlines: number;
  overdueTasks: number;
  projects: {
    id: string;
    name: string;
    progress: number;
    status: string;
    deadline: Date | null;
    goalName?: string;
    tasks: {
      id: string;
      title: string;
      status: string;
      priority: string;
      dueDate: Date | null;
    }[];
  }[];
}

/**
 * Fetch a structured summary of projects and tasks for a user.
 */
export async function getPmSummary(userId: string): Promise<PmSummary> {
  const [projects, tasks] = await Promise.all([
    db.project.findMany({
      where: { userId, status: 'OPEN' },
      include: { goal: { select: { title: true } }, tasks: true },
    }),
    db.task.findMany({
      where: { userId, status: { not: 'DONE' } },
    }),
  ]);

  const now = new Date();
  const upcomingDeadlines = tasks.filter(t => t.dueDate && t.dueDate > now).length;
  const overdueTasks = tasks.filter(t => t.dueDate && t.dueDate < now).length;

  return {
    activeProjects: projects.length,
    openTasks: tasks.length,
    upcomingDeadlines,
    overdueTasks,
    projects: projects.map(p => {
      const totalTasks = p.tasks.length;
      const doneTasks = p.tasks.filter(t => t.status === 'DONE').length;
      const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

      return {
        id: p.id,
        name: p.name,
        progress,
        status: p.status,
        deadline: p.deadline,
        goalName: p.goal?.title,
        tasks: p.tasks.map(t => ({
          id: t.id,
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate,
        })),
      };
    }),
  };
}

/**
 * LLM-driven smart parsing for tasks.
 */
const smartTaskSchema = z.object({
  title: z.string(),
  projectName: z.string().optional(),
  dueDate: z.string().optional(), // ISO or relative
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).default('MEDIUM'),
  description: z.string().optional(),
});

export async function smartTaskParse(userId: string, text: string) {
  const llm = await getLLMForUser(userId);
  const projects = await db.project.findMany({
    where: { userId, status: 'OPEN' },
    select: { name: true },
  });

  const prompt = [
    'Bạn là chuyên gia bóc tách thông tin task từ ngôn ngữ tự nhiên.',
    'Hãy trả về JSON theo schema sau:',
    '{ "title": string, "projectName": string?, "dueDate": string?, "priority": "LOW"|"MEDIUM"|"HIGH"|"URGENT", "description": string? }',
    '',
    'Danh sách dự án hiện có:',
    ...projects.map(p => `- ${p.name}`),
    '',
    'Quy tắc:',
    '1. Nếu không tìm thấy dự án khớp, hãy để projectName là null.',
    '2. dueDate có thể là ngày tháng cụ thể hoặc tương đối (ví dụ: "thứ 2 tới", "ngày mai").',
    '3. Priority mặc định là MEDIUM trừ khi user nhấn mạnh (ví dụ: "gấp", "ngay lập tức").',
  ].join('\n');

  const response = await llm.generate({
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: text },
    ],
    temperature: 0,
    jsonMode: true,
  });

  try {
    const data = JSON.parse(response.text);
    return smartTaskSchema.parse(data);
  } catch (e) {
    console.error('Failed to parse smart task:', e);
    return null;
  }
}
