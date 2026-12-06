"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { runAction, UserFacingError, type ActionResult } from "@/lib/action-result";
import { normalizeGender } from "@/lib/gender";

export async function updateCreatorProfile(
  userId: string,
  data: {
    displayName: string;
    country: string | null;
    age: number | null;
    gender: string | null;
    niches: string[];
  },
): Promise<ActionResult> {
  return runAction(
    {
      kind: "ADMIN",
      action: "creator.profile.edit",
      targetType: "User",
      targetId: userId,
      success: "Edited a creator's profile",
    },
    async () => {
      await requireAdmin();
      if (!data.displayName.trim()) {
        throw new UserFacingError("Display name is required");
      }
      // Only a listed option, or nothing (lib/gender.ts).
      const gender = data.gender ? normalizeGender(data.gender) : null;
      if (data.gender && gender === null) {
        throw new UserFacingError("Pick a gender from the list");
      }

      await prisma.user.update({
        where: { id: userId },
        data: {
          displayName: data.displayName.trim(),
          country: data.country,
          age: data.age,
          gender,
          niches: data.niches,
        },
      });

      revalidatePath(`/admin/creators/${userId}`);
    },
  );
}

// Soft-delete for a creator -- their submissions and earnings history is
// real financial data and has to survive, so this blocks sign-in
// (auth.config.ts's signIn callback) rather than removing the row.
export async function suspendCreator(userId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "ADMIN",
      action: "creator.suspend",
      targetType: "User",
      targetId: userId,
      success: "Suspended a creator",
    },
    async () => {
      const session = await requireAdmin();
      if (userId === session.user.id) {
        throw new UserFacingError("You can't suspend your own account");
      }
      const target = await prisma.user.findUnique({ where: { id: userId } });
      if (!target) throw new UserFacingError("User not found");
      if (target.role === "ADMIN") {
        throw new UserFacingError("Can't suspend an admin account");
      }

      await prisma.user.update({ where: { id: userId }, data: { suspendedAt: new Date() } });
      revalidatePath(`/admin/creators/${userId}`);
      revalidatePath("/admin/creators");
    },
  );
}

export async function reactivateCreator(userId: string): Promise<ActionResult> {
  return runAction(
    {
      kind: "ADMIN",
      action: "creator.reactivate",
      targetType: "User",
      targetId: userId,
      success: "Reactivated a creator",
    },
    async () => {
      await requireAdmin();
      await prisma.user.update({ where: { id: userId }, data: { suspendedAt: null } });
      revalidatePath(`/admin/creators/${userId}`);
      revalidatePath("/admin/creators");
    },
  );
}
