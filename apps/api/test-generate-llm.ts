import { PrismaClient } from '@prisma/client';
import { getLLMForUser } from './lib/llm/index.js';

// use dynamic import if needed, or just let ts-node handle it with ESM
