"use server";

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { passwordProblem } from "@/lib/password";
import { getSession } from "@/lib/session";

/** The signed-in user changes their own password. */
export async function setMyPassword(password: string): Promise<{ error?: string }> {
  const session = await getSession();
  if (!session?.user?.id) return { error: "Sign in first" };

  const problem = passwordProblem(password);
  if (problem) return { error: problem };

  await prisma.user.update({
    where: { id: session.user.id },
    data: { passwordHash: await bcrypt.hash(password, 12) },
  });
  return {};
}
