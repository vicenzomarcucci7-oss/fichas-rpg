import { api, json } from "@/lib/http";
import { aiStatus } from "@/lib/ai/service";
import { prisma } from "@/lib/db";

export const GET = api(async (_req, user) => {
  const st = aiStatus();
  const used = await prisma.aiUsage.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 86400_000) }, status: { in: ["ok", "erro"] } } });
  return json({ ...st, usedToday: used, dailyLimit: Number(process.env.AI_DAILY_LIMIT || 40) });
});
