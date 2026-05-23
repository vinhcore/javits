import { db } from '../db';

export interface DefaultSkillTask {
  title: string;
  completed: boolean;
}

export interface DefaultSubSkill {
  title: string;
  tasks: DefaultSkillTask[];
}

export interface DefaultSkillNote {
  title: string;
  emoji: string;
  tags: string[];
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  description: string;
  subSkills: DefaultSubSkill[];
}

export const DEFAULT_SKILL_NOTES: ReadonlyArray<DefaultSkillNote> = [
  {
    title: 'ReactJS Development',
    emoji: '⚛️',
    tags: ['frontend', 'webdev'],
    level: 'Intermediate',
    description: 'Làm chủ các khái niệm nâng cao của React để xây dựng ứng dụng Web quy mô lớn với hiệu năng tối ưu.',
    subSkills: [
      {
        title: 'State Management',
        tasks: [
          { title: 'Thấu hiểu Context API & render performance', completed: true },
          { title: 'Ứng dụng Redux Toolkit trong các dự án phức tạp', completed: false },
          { title: 'Tối ưu hóa State cục bộ & Global với Zustand', completed: false }
        ]
      },
      {
        title: 'Advanced React Hooks',
        tasks: [
          { title: 'Viết các Custom Hooks tái sử dụng linh hoạt', completed: true },
          { title: 'Tránh re-render thừa bằng useMemo & useCallback', completed: false }
        ]
      },
      {
        title: 'Performance & Optimization',
        tasks: [
          { title: 'Code splitting với React.lazy & Suspense', completed: false }
        ]
      }
    ]
  },
  {
    title: 'NodeJS Backend Development',
    emoji: '🟢',
    tags: ['backend', 'webdev'],
    level: 'Intermediate',
    description: 'Xây dựng hệ thống backend hiệu năng cao, ổn định và có khả năng mở rộng tốt.',
    subSkills: [
      {
        title: 'Core Architecture',
        tasks: [
          { title: 'Hiểu sâu Event Loop & Cluster Module', completed: true },
          { title: 'Xử lý dữ liệu lớn với Streams API', completed: false }
        ]
      },
      {
        title: 'Frameworks & Middlewares',
        tasks: [
          { title: 'Thiết kế hệ thống route RESTful với Express.js', completed: true },
          { title: 'Viết Custom Middlewares để kiểm soát request & bảo mật', completed: true }
        ]
      }
    ]
  },
  {
    title: 'AI & Digital Tools Mastery',
    emoji: '🤖',
    tags: ['ai', 'marketing', 'creation'],
    level: 'Intermediate',
    description: 'Sử dụng thành thạo các mô hình AI hàng đầu và công cụ số để tối ưu hiệu suất công việc, sáng tạo nội dung và kiếm tiền.',
    subSkills: [
      {
        title: 'Generative AI & LLMs',
        tasks: [
          { title: 'Prompt Engineering nâng cao với Claude 3.5 Sonnet', completed: true },
          { title: 'Tích hợp Gemini API trong quy trình xử lý đa phương tiện', completed: false },
          { title: 'Tạo video nghệ thuật với mô hình Veo 3 mới nhất', completed: false }
        ]
      },
      {
        title: 'Digital Creation & Editing',
        tasks: [
          { title: 'Edit video TikTok/Reels chuyên nghiệp với CapCut', completed: true }
        ]
      },
      {
        title: 'Monetization & Marketing',
        tasks: [
          { title: 'Thiết lập phễu Affiliate Marketing tự động hóa', completed: false }
        ]
      }
    ]
  },
  {
    title: 'English Communication',
    emoji: '🇬🇧',
    tags: ['language', 'softskill'],
    level: 'Advanced',
    description: 'Nâng cao khả năng giao tiếp tiếng Anh chuyên nghiệp trong môi trường công sở quốc tế.',
    subSkills: [
      {
        title: 'Vocabulary & Idioms',
        tasks: [
          { title: 'Ghi nhớ và ứng dụng 50 Idioms thông dụng', completed: false },
          { title: 'Làm chủ các thuật ngữ tiếng Anh thương mại (Business English)', completed: true }
        ]
      },
      {
        title: 'Pronunciation & Fluency',
        tasks: [
          { title: 'Luyện nghe nói Shadowing 15 phút mỗi ngày', completed: true },
          { title: 'Trau chuốt phát âm chuẩn quốc tế qua bảng phiên âm IPA', completed: false }
        ]
      }
    ]
  },
  {
    title: 'Data Structures & Algorithms',
    emoji: '📊',
    tags: ['computerscience', 'interview'],
    level: 'Intermediate',
    description: 'Rèn luyện tư duy lập trình và giải quyết bài toán tối ưu thuật toán.',
    subSkills: [
      {
        title: 'Sorting & Searching',
        tasks: [
          { title: 'Làm chủ thuật toán tìm kiếm nhị phân (Binary Search)', completed: true },
          { title: 'Cài đặt và so sánh QuickSort & MergeSort', completed: true }
        ]
      },
      {
        title: 'Trees & Graphs',
        tasks: [
          { title: 'Duyệt cây nhị phân bằng BFS / DFS', completed: false },
          { title: 'Giải quyết bài toán đường đi ngắn nhất với Dijkstra', completed: false }
        ]
      }
    ]
  }
];

/**
 * Idempotently seed default skills for a user if they have none.
 */
export async function seedDefaultSkills(userId: string): Promise<number> {
  const existing = await db.skillNote.findFirst({
    where: { userId },
  });

  if (existing) return 0;

  let count = 0;
  await db.$transaction(async (tx) => {
    for (const note of DEFAULT_SKILL_NOTES) {
      const createdNote = await tx.skillNote.create({
        data: {
          userId,
          title: note.title,
          emoji: note.emoji,
          level: note.level,
          tags: note.tags,
          description: note.description,
        },
      });

      for (const sub of note.subSkills) {
        const createdSub = await tx.subSkill.create({
          data: {
            skillNoteId: createdNote.id,
            title: sub.title,
          },
        });

        if (sub.tasks && sub.tasks.length > 0) {
          await tx.skillTask.createMany({
            data: sub.tasks.map((t) => ({
              subSkillId: createdSub.id,
              title: t.title,
              completed: t.completed,
            })),
          });
        }
      }
      count++;
    }
  });

  return count;
}

/**
 * Fetch all skills for a user.
 */
export async function getSkillsForUser(userId: string) {
  return db.skillNote.findMany({
    where: { userId },
    include: {
      subSkills: {
        include: {
          tasks: true,
        },
        orderBy: {
          createdAt: 'asc',
        },
      },
    },
    orderBy: {
      createdAt: 'asc',
    },
  });
}

/**
 * Create a new skill note.
 */
export async function createSkill(userId: string, data: any) {
  return db.$transaction(async (tx) => {
    const note = await tx.skillNote.create({
      data: {
        userId,
        title: data.title,
        emoji: data.emoji || '🧠',
        level: data.level || 'Intermediate',
        tags: data.tags || [],
        description: data.description || '',
        goalId: data.goalId || null,
      },
    });

    if (data.subSkills) {
      for (const sub of data.subSkills) {
        const createdSub = await tx.subSkill.create({
          data: {
            skillNoteId: note.id,
            title: sub.title,
          },
        });

        if (sub.tasks && sub.tasks.length > 0) {
          await tx.skillTask.createMany({
            data: sub.tasks.map((t: any) => ({
              subSkillId: createdSub.id,
              title: t.title,
              completed: !!t.completed,
            })),
          });
        }
      }
    }

    return tx.skillNote.findUnique({
      where: { id: note.id },
      include: {
        subSkills: {
          include: {
            tasks: true,
          },
        },
      },
    });
  });
}

/**
 * Update an existing skill note.
 */
export async function updateSkill(userId: string, skillId: string, data: any) {
  return db.$transaction(async (tx) => {
    const owned = await tx.skillNote.findFirst({
      where: { id: skillId, userId },
    });

    if (!owned) {
      throw new Error('Skill note not found');
    }

    await tx.skillNote.update({
      where: { id: skillId },
      data: {
        title: data.title !== undefined ? data.title : undefined,
        emoji: data.emoji !== undefined ? data.emoji : undefined,
        level: data.level !== undefined ? data.level : undefined,
        tags: data.tags !== undefined ? data.tags : undefined,
        description: data.description !== undefined ? data.description : undefined,
        goalId: data.goalId !== undefined ? (data.goalId || null) : undefined,
      },
    });

    if (data.subSkills !== undefined) {
      // Cascade delete is configured in Prisma, so deleting subSkills will delete their tasks
      await tx.subSkill.deleteMany({
        where: { skillNoteId: skillId },
      });

      for (const sub of data.subSkills) {
        const createdSub = await tx.subSkill.create({
          data: {
            skillNoteId: skillId,
            title: sub.title,
          },
        });

        if (sub.tasks && sub.tasks.length > 0) {
          await tx.skillTask.createMany({
            data: sub.tasks.map((t: any) => ({
              subSkillId: createdSub.id,
              title: t.title,
              completed: !!t.completed,
            })),
          });
        }
      }
    }

    return tx.skillNote.findUnique({
      where: { id: skillId },
      include: {
        subSkills: {
          include: {
            tasks: true,
          },
          orderBy: {
            createdAt: 'asc',
          },
        },
      },
    });
  });
}

/**
 * Delete a skill note.
 */
export async function deleteSkill(userId: string, skillId: string) {
  const owned = await db.skillNote.findFirst({
    where: { id: skillId, userId },
  });

  if (!owned) {
    throw new Error('Skill note not found');
  }

  return db.skillNote.delete({
    where: { id: skillId },
  });
}
