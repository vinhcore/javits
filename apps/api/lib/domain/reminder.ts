import { z } from 'zod';
import { db } from '../db';
import { Errors } from '../http/error';

export const createReminderSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  time: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/, 'Invalid time format, expected HH:mm'),
  daysOfWeek: z.array(z.number().min(0).max(6)).min(1, 'At least one day is required'),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const updateReminderSchema = createReminderSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export type CreateReminderInput = z.infer<typeof createReminderSchema>;
export type UpdateReminderInput = z.infer<typeof updateReminderSchema>;

export async function createReminder(userId: string, input: CreateReminderInput) {
  // Ensure we sort unique days
  const uniqueDays = Array.from(new Set(input.daysOfWeek)).sort();

  const reminder = await db.reminder.create({
    data: {
      userId,
      name: input.name,
      time: input.time,
      daysOfWeek: uniqueDays,
      startDate: input.startDate ? new Date(input.startDate) : null,
      endDate: input.endDate ? new Date(input.endDate) : null,
    },
  });

  return reminder;
}

export async function updateReminder(userId: string, reminderId: string, input: UpdateReminderInput) {
  // Find to verify ownership
  const existing = await db.reminder.findUnique({
    where: { id: reminderId }
  });
  
  if (!existing || existing.userId !== userId) {
    throw Errors.notFound('Reminder not found');
  }

  const data: any = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.time !== undefined) data.time = input.time;
  if (input.isActive !== undefined) data.isActive = input.isActive;
  
  if (input.daysOfWeek !== undefined) {
    data.daysOfWeek = Array.from(new Set(input.daysOfWeek)).sort();
  }
  
  if (input.startDate !== undefined) {
    data.startDate = input.startDate ? new Date(input.startDate) : null;
  }
  
  if (input.endDate !== undefined) {
    data.endDate = input.endDate ? new Date(input.endDate) : null;
  }

  return db.reminder.update({
    where: { id: reminderId },
    data,
  });
}

export async function listReminders(userId: string) {
  return db.reminder.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  });
}
