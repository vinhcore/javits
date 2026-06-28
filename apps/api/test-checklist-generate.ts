import { PrismaClient } from '@prisma/client';
import { getOrCreateTodayChecklist } from './lib/domain/goal-checklist.js';

const db = new PrismaClient();
async function run() {
  const goalId = '8119c5d4-1027-417b-a843-9b865de4a6be';
  const userId = '19b99a81-0f3f-4677-88b6-87167b7b27be';
  
  // Try to generate checklist using the exact function
  const res = await getOrCreateTodayChecklist(goalId, userId);
  console.log('Result length:', res.tasks?.length);
  console.log('Result tasks:', res.tasks);
}
run().catch(console.error);
