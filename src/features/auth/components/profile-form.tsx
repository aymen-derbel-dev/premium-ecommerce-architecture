"use client";

import { useActionState } from "react";
import { updateProfileAction } from "@/features/auth/actions";
import type { ProfileSummary } from "@/features/auth/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function ProfileForm({ profile }: { profile: ProfileSummary }) {
  const [state, formAction, isPending] = useActionState(updateProfileAction, null);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Personal Details</CardTitle>
        <CardDescription>Email: {profile.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-4">
          {state && !state.ok && (
            <div
              role="alert"
              className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {state.message}
            </div>
          )}

          {state?.ok && (
            <div
              role="status"
              className="rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success"
            >
              {state.message}
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="profile-fullname" className="text-sm font-medium text-foreground">
              Full name
            </label>
            <Input
              id="profile-fullname"
              name="fullName"
              defaultValue={profile.fullName ?? ""}
              maxLength={120}
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="profile-phone" className="text-sm font-medium text-foreground">
              Phone (+216XXXXXXXX)
            </label>
            <Input
              id="profile-phone"
              name="phone"
              type="tel"
              defaultValue={profile.phone ?? ""}
              placeholder="+21620111222"
              disabled={isPending}
            />
          </div>

          <Button type="submit" disabled={isPending}>
            {isPending ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
