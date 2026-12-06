import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { CreatorIntakeForm } from "@/components/users/creator-intake-form";
import { PasswordForm } from "@/components/users/password-form";
import { AccountDetails } from "@/components/users/account-details";

export const dynamic = "force-dynamic";

/** Everything about the creator themselves lives here -- their linked social
 *  accounts stay on the accounts page, since those belong to campaigns. */
export default async function CreatorSettingsPage() {
  const session = await getSession();
  if (!session?.user) {
    redirect("/login?callbackUrl=/creator/settings");
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) redirect("/login");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8">
      <div>
        <h1 className="text-h3">Settings</h1>
        <p className="text-muted-foreground">Your profile, as brands and admins see it.</p>
      </div>

      <AccountDetails
        email={user.email}
        role={user.role}
        hasPassword={user.passwordHash !== null}
        createdAt={user.createdAt}
      />

      {/* Only whether one exists crosses to the browser, never the hash. */}
      <PasswordForm hasPassword={user.passwordHash !== null} />

      <CreatorIntakeForm
        mode="settings"
        defaults={{
          displayName: user.displayName,
          phone: user.phone,
          ugcExperience: user.ugcExperience,
          viewsGenerated: user.viewsGenerated,
          viralVideoUrls: user.viralVideoUrls,
          topAccountUrls: user.topAccountUrls,
          portfolioUrl: user.portfolioUrl,
          country: user.country,
          age: user.age,
          gender: user.gender,
          niches: user.niches,
        }}
      />
    </div>
  );
}
