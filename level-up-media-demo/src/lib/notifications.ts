import { prisma } from "@/lib/prisma";
import type { NotifType } from "@/generated/prisma/client";

export async function notify(
  userId: string,
  type: NotifType,
  message: string,
  linkUrl?: string
) {
  await prisma.notification.create({
    data: { userId, type, message, linkUrl },
  });
}

export async function notifyAllCreators(
  type: NotifType,
  message: string,
  linkUrl?: string
) {
  const creators = await prisma.user.findMany({
    where: { role: "CREATOR" },
    select: { id: true },
  });
  if (creators.length === 0) return;

  await prisma.notification.createMany({
    data: creators.map((c) => ({ userId: c.id, type, message, linkUrl })),
  });
}
