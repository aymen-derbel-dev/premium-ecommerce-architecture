"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInquiryAction, updateInquiryAction } from "@/features/admin/actions";
import type { AdminInquiryRow, InquiryStatus } from "@/features/admin/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";

interface InquiryManagerProps {
  inquiries: AdminInquiryRow[];
}

export function InquiryManager({ inquiries }: InquiryManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [customerName, setCustomerName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [productNameSnapshot, setProductNameSnapshot] = useState("");
  const [skuSnapshot, setSkuSnapshot] = useState("");
  const [requestedQuantity, setRequestedQuantity] = useState("1");
  const [messageText, setMessageText] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editStatus, setEditStatus] = useState<InquiryStatus>("contacted");
  const [editNotes, setEditNotes] = useState("");

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await createInquiryAction({
        customerName,
        contactPhone,
        productNameSnapshot,
        skuSnapshot,
        requestedQuantity: Number(requestedQuantity) || 1,
        messageText,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setCustomerName("");
        setContactPhone("");
        setProductNameSnapshot("");
        setSkuSnapshot("");
        setRequestedQuantity("1");
        setMessageText("");
        router.refresh();
      }
    });
  };

  const startEdit = (row: AdminInquiryRow) => {
    setEditingId(row.id);
    setEditStatus(row.status);
    setEditNotes(row.adminNotes ?? "");
    setFeedback(null);
  };

  const handleUpdate = (inquiryId: string) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await updateInquiryAction({
        inquiryId,
        status: editStatus,
        adminNotes: editNotes,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok) {
        setEditingId(null);
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="space-y-4 rounded-xl border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold text-foreground">Log WhatsApp Inquiry</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label htmlFor="inq-name">Customer Name</Label>
            <Input
              id="inq-name"
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              required
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inq-phone">Phone (E.164)</Label>
            <Input
              id="inq-phone"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              placeholder="+216XXXXXXXX"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inq-product">Product</Label>
            <Input
              id="inq-product"
              value={productNameSnapshot}
              onChange={(e) => setProductNameSnapshot(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inq-sku">SKU</Label>
            <Input
              id="inq-sku"
              value={skuSnapshot}
              onChange={(e) => setSkuSnapshot(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="inq-qty">Quantity</Label>
            <Input
              id="inq-qty"
              type="number"
              min={1}
              value={requestedQuantity}
              onChange={(e) => setRequestedQuantity(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="inq-msg">Notes / Message</Label>
          <Input
            id="inq-msg"
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            placeholder="Summary of WhatsApp inquiry"
          />
        </div>

        {feedback ? (
          <p
            role="status"
            aria-live="polite"
            className={`text-sm ${feedback.ok ? "text-emerald-600" : "text-destructive"}`}
          >
            {feedback.message}
          </p>
        ) : null}

        <Button type="submit" disabled={isPending}>
          {isPending ? "Saving..." : "Log Inquiry"}
        </Button>
      </form>

      <div className="overflow-x-auto rounded-xl border border-border bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-muted/40 text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-4 py-3">Ref</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Product / SKU</th>
              <th className="px-4 py-3">Qty</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {inquiries.map((inq) => (
              <tr key={inq.id}>
                <td className="px-4 py-3 font-mono text-xs text-foreground">{inq.inquiryNumber}</td>
                <td className="px-4 py-3">
                  <div className="font-medium text-foreground">{inq.customerName ?? "—"}</div>
                  <div className="text-xs text-muted-foreground">{inq.contactPhone ?? "—"}</div>
                </td>
                <td className="px-4 py-3 text-muted-foreground">
                  {inq.productNameSnapshot ?? "General"}{" "}
                  {inq.skuSnapshot ? `(${inq.skuSnapshot})` : ""}
                </td>
                <td className="px-4 py-3 text-foreground">{inq.requestedQuantity}</td>
                <td className="px-4 py-3">
                  {editingId === inq.id ? (
                    <div className="space-y-2">
                      <select
                        value={editStatus}
                        onChange={(e) => setEditStatus(e.target.value as InquiryStatus)}
                        aria-label="Inquiry status"
                        className="h-9 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                      >
                        <option value="new">new</option>
                        <option value="contacted">contacted</option>
                        <option value="negotiating">negotiating</option>
                        <option value="converted">converted</option>
                        <option value="closed">closed</option>
                      </select>
                      <Input
                        value={editNotes}
                        onChange={(e) => setEditNotes(e.target.value)}
                        placeholder="Admin notes"
                      />
                    </div>
                  ) : (
                    <Badge variant="outline">{inq.status}</Badge>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  {editingId === inq.id ? (
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isPending}
                        onClick={() => handleUpdate(inq.id)}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setEditingId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(inq)}
                    >
                      Update
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
