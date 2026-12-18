"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveStoreSettingsAction } from "@/features/admin/actions";
import type { AdminStoreSettings } from "@/features/admin/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface StoreSettingsFormProps {
  settings: AdminStoreSettings;
  unavailable?: boolean;
}

export function StoreSettingsForm({ settings, unavailable }: StoreSettingsFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [whatsappNumber, setWhatsappNumber] = useState(settings.whatsappNumber ?? "");
  const [whatsappEnabled, setWhatsappEnabled] = useState(settings.whatsappEnabled);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveStoreSettingsAction({
        whatsappNumber,
        whatsappEnabled,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) router.refresh();
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-4 rounded-xl border border-border bg-surface p-5"
    >
      <div>
        <h2 className="text-base font-semibold text-foreground">WhatsApp Business Contact</h2>
        <p className="text-xs text-muted-foreground">
          Required for storefront &ldquo;Contact us on WhatsApp&rdquo; buttons. Enter 7–15
          international digits without +, spaces, or dashes.
        </p>
      </div>

      {unavailable ? (
        <p className="rounded-md border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Database table <code>store_settings</code> is not applied yet. Until migrations run,
          configure <code>NEXT_PUBLIC_WHATSAPP_NUMBER</code> in your environment.
        </p>
      ) : null}

      <div className="space-y-1.5">
        <Label htmlFor="settings-wa">WhatsApp Business Number</Label>
        <Input
          id="settings-wa"
          value={whatsappNumber}
          onChange={(e) => setWhatsappNumber(e.target.value)}
          placeholder="216XXXXXXXX"
          disabled={Boolean(unavailable)}
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          checked={whatsappEnabled}
          onChange={(e) => setWhatsappEnabled(e.target.checked)}
          disabled={Boolean(unavailable)}
          className="h-4 w-4 rounded border-border"
        />
        Enable WhatsApp contact buttons on storefront
      </label>

      {feedback ? (
        <p
          role="status"
          aria-live="polite"
          className={`text-sm ${feedback.ok ? "text-emerald-600" : "text-destructive"}`}
        >
          {feedback.message}
        </p>
      ) : null}

      <Button type="submit" disabled={isPending || Boolean(unavailable)}>
        {isPending ? "Saving..." : "Save Settings"}
      </Button>
    </form>
  );
}
