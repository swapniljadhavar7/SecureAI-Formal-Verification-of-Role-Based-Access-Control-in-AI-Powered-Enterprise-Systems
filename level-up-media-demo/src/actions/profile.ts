"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { logActivity } from "@/lib/activity-log";
import { creatorIntakeSchema } from "@/lib/validation";
import { parseLinkList } from "@/lib/creator-profile";
import { fieldErrorsFrom, type FormActionState } from "@/lib/form-errors";

export type IntakeActionState = FormActionState;

/**
 * Saves the creator profile form on the settings page.
 */
export async function submitCreatorIntake(
  _prevState: IntakeActionState,
  formData: FormData,
): Promise<IntakeActionState> {
  const session = await getSession();
  if (!session?.user) {
    return { error: "You must be logged in" };
  }

  const ageRaw = formData.get("age");
  const parsed = creatorIntakeSchema.safeParse({
    displayName: formData.get("displayName"),
    phone: formData.get("phone"),
    ugcExperience: formData.get("ugcExperience"),
    viewsGenerated: formData.get("viewsGenerated"),
    viralVideoUrls: parseLinkList(String(formData.get("viralVideoUrls") ?? "")),
    topAccountUrls: parseLinkList(String(formData.get("topAccountUrls") ?? "")),
    portfolioUrl: formData.get("portfolioUrl"),
    country: formData.get("country"),
    age: ageRaw ? Number(ageRaw) : undefined,
    gender: formData.get("gender"),
    niches: parseLinkList(String(formData.get("niches") ?? "")),
  });

  if (!parsed.success) {
    return fieldErrorsFrom(parsed.error);
  }

  const { displayName, ...rest } = parsed.data;

  const before = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { onboardedAt: true },
  });

  await prisma.user.update({
    where: { id: session.user.id },
    data: {
      ...rest,
      displayName,
      country: rest.country ?? null,
      phone: rest.phone ?? null,
      gender: rest.gender ?? null,
      age: rest.age ?? null,
      portfolioUrl: rest.portfolioUrl ?? null,
      // Set once, on the first completed intake. Re-stamping it on every
      // later edit would lose the record of when they actually joined.
      onboardedAt: before?.onboardedAt ?? new Date(),
    },
  });

  logActivity({
    kind: "CREATOR",
    action: before?.onboardedAt ? "creator.profile.update" : "creator.onboard",
    message: before?.onboardedAt ? "Updated their profile" : "Completed onboarding",
    actorId: session.user.id,
    actorEmail: session.user.email,
    targetType: "User",
    targetId: session.user.id,
    details: { ugcExperience: rest.ugcExperience, viewsGenerated: rest.viewsGenerated },
  });

  revalidatePath("/creator", "layout");
  return { saved: true };
}
