"use client";

import { useActionState, useTransition } from "react";
import { MapPin, Trash2 } from "lucide-react";
import { createAddressAction, deleteAddressAction } from "@/features/auth/actions";
import type { CustomerAddress } from "@/features/auth/types";
import { EmptyState } from "@/components/feedback/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function AddressManager({ addresses }: { addresses: CustomerAddress[] }) {
  const [state, formAction, isPending] = useActionState(createAddressAction, null);
  const [isDeleting, startDelete] = useTransition();

  return (
    <div className="space-y-8">
      {addresses.length === 0 ? (
        <EmptyState
          title="No saved addresses"
          description="Add a shipping or billing address below."
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {addresses.map((addr) => (
            <Card key={addr.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 pb-2">
                <div className="space-y-1">
                  <CardTitle className="flex items-center gap-1.5 text-base">
                    <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                    {addr.recipientName}
                  </CardTitle>
                  <CardDescription className="capitalize">{addr.addressType}</CardDescription>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={isDeleting}
                  aria-label={`Delete address for ${addr.recipientName}`}
                  onClick={() =>
                    startDelete(async () => {
                      await deleteAddressAction(addr.id);
                    })
                  }
                >
                  <Trash2 className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                </Button>
              </CardHeader>
              <CardContent className="space-y-1 text-sm text-muted-foreground">
                <p>{addr.line1}</p>
                {addr.line2 && <p>{addr.line2}</p>}
                <p>
                  {addr.locality}
                  {addr.delegation ? `, ${addr.delegation}` : ""}, {addr.governorate}{" "}
                  {addr.postalCode ?? ""}
                </p>
                <p>
                  {addr.countryCode} · {addr.phone}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Address</CardTitle>
          <CardDescription>Save a new delivery or billing address to your account.</CardDescription>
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

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="addr-recipient" className="text-sm font-medium">
                  Recipient name
                </label>
                <Input id="addr-recipient" name="recipientName" required disabled={isPending} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="addr-phone" className="text-sm font-medium">
                  Phone (+216XXXXXXXX)
                </label>
                <Input
                  id="addr-phone"
                  name="phone"
                  type="tel"
                  required
                  placeholder="+21620111222"
                  disabled={isPending}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="addr-gov" className="text-sm font-medium">
                  Governorate
                </label>
                <Input id="addr-gov" name="governorate" required disabled={isPending} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="addr-del" className="text-sm font-medium">
                  Delegation
                </label>
                <Input id="addr-del" name="delegation" disabled={isPending} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="addr-loc" className="text-sm font-medium">
                  Locality / City
                </label>
                <Input id="addr-loc" name="locality" required disabled={isPending} />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="addr-line1" className="text-sm font-medium">
                Street address
              </label>
              <Input id="addr-line1" name="line1" required disabled={isPending} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label htmlFor="addr-postal" className="text-sm font-medium">
                  Postal code
                </label>
                <Input id="addr-postal" name="postalCode" disabled={isPending} />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="addr-type" className="text-sm font-medium">
                  Address type
                </label>
                <select
                  id="addr-type"
                  name="addressType"
                  defaultValue="shipping"
                  disabled={isPending}
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                >
                  <option value="shipping">Shipping</option>
                  <option value="billing">Billing</option>
                  <option value="both">Both</option>
                </select>
              </div>
            </div>

            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Save address"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
