"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveProductAction } from "@/features/admin/actions";
import type { AdminCategoryRow, AdminProductRow } from "@/features/admin/types";
import { siteConfig } from "@/config/site";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface ProductFormProps {
  product?: AdminProductRow;
  categories: AdminCategoryRow[];
}

export function ProductForm({ product, categories }: ProductFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [description, setDescription] = useState(product?.description ?? "");
  const [productType, setProductType] = useState<"physical" | "digital">(
    product?.productType ?? "physical"
  );
  const [status, setStatus] = useState<"draft" | "active" | "archived">(product?.status ?? "draft");
  const [currencyCode, setCurrencyCode] = useState(
    product?.currencyCode ?? siteConfig.defaultCurrency ?? ""
  );
  const [basePriceMinor, setBasePriceMinor] = useState(String(product?.basePriceMinor ?? 0));
  const [selectedCategories, setSelectedCategories] = useState<string[]>(
    product?.categoryIds ?? []
  );
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);

  const toggleCategory = (id: string) => {
    setSelectedCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await saveProductAction({
        id: product?.id,
        name,
        slug,
        description,
        productType,
        status,
        currencyCode,
        basePriceMinor: Number(basePriceMinor),
        categoryIds: selectedCategories,
      });
      setFeedback({ ok: res.ok, message: res.message });
      if (res.ok && res.data?.id && !product) {
        router.push(`/admin/products/${res.data.id}`);
        router.refresh();
      } else if (res.ok) {
        router.refresh();
      }
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-5 rounded-xl border border-border bg-surface p-6"
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="prod-name">Product Name</Label>
          <Input id="prod-name" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="prod-slug">Slug</Label>
          <Input id="prod-slug" value={slug} onChange={(e) => setSlug(e.target.value)} required />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="prod-desc">Description</Label>
        <textarea
          id="prod-desc"
          rows={3}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-1.5">
          <Label htmlFor="prod-type">Product Type</Label>
          <select
            id="prod-type"
            value={productType}
            onChange={(e) => setProductType(e.target.value as "physical" | "digital")}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="physical">physical</option>
            <option value="digital">digital</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prod-status">Status</Label>
          <select
            id="prod-status"
            value={status}
            onChange={(e) => setStatus(e.target.value as "draft" | "active" | "archived")}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
          >
            <option value="draft">draft</option>
            <option value="active">active</option>
            <option value="archived">archived</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prod-currency">Currency (ISO 4217)</Label>
          <Input
            id="prod-currency"
            value={currencyCode}
            onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
            placeholder="ISO 4217 (e.g. TND)"
            maxLength={3}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prod-price">Base Price (Minor Units)</Label>
          <Input
            id="prod-price"
            type="number"
            min={0}
            step={1}
            value={basePriceMinor}
            onChange={(e) => setBasePriceMinor(e.target.value)}
            required
          />
        </div>
      </div>

      {categories.length > 0 ? (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium text-foreground">Categories</legend>
          <div className="flex flex-wrap gap-3">
            {categories.map((cat) => (
              <label key={cat.id} className="flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat.id)}
                  onChange={() => toggleCategory(cat.id)}
                  className="h-4 w-4 rounded border-border"
                />
                {cat.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}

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
        {isPending ? "Saving..." : product ? "Save Product" : "Create Product"}
      </Button>
    </form>
  );
}
