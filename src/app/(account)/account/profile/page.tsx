import type { Metadata } from "next";
import { requireAuth } from "@/lib/security/permissions";
import { getOwnProfile } from "@/features/auth/queries";
import { ProfileForm } from "@/features/auth/components/profile-form";
import { EmptyState } from "@/components/feedback/empty-state";

export const metadata: Metadata = {
  title: "Profile",
};

export default async function AccountProfilePage() {
  await requireAuth("/account/profile");
  const { profile, unavailable } = await getOwnProfile();

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-4">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
          Profile
        </h2>
        <p className="text-sm text-muted-foreground">
          Update your display name and contact phone number.
        </p>
      </div>

      {unavailable && (
        <div
          role="status"
          className="rounded-md border border-border bg-surface-muted px-4 py-3 text-xs text-muted-foreground"
        >
          Database profile table is not yet migrated; profile updates require applied migrations.
        </div>
      )}

      {profile ? (
        <ProfileForm profile={profile} />
      ) : (
        <EmptyState
          title="Profile unavailable"
          description="Your profile record could not be loaded."
        />
      )}
    </div>
  );
}
