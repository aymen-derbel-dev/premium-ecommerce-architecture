"use client";

import Link from "next/link";
import { ArrowRight, MessageCircle } from "lucide-react";
import { buildCartWhatsAppUrl } from "@/lib/whatsapp";
import type { CartStoreItem } from "@/stores/cart-store";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";

export function CartSummary({
  items,
  whatsappNumber,
  whatsappEnabled = true,
}: {
  items: CartStoreItem[];
  whatsappNumber?: string | null;
  whatsappEnabled?: boolean;
}) {
  const totalCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const whatsappUrl = whatsappEnabled
    ? buildCartWhatsAppUrl(
        items.map((item) => ({
          productName: item.productName,
          variantTitle: item.variantTitle,
          sku: item.sku,
          quantity: item.quantity,
        })),
        whatsappNumber
      )
    : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Inquiry Summary</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Items ({totalCount})</span>
          <span className="font-medium text-foreground">
            {items.length} {items.length === 1 ? "product" : "products"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Pricing & Delivery</span>
          <span className="text-muted-foreground">Confirmed via WhatsApp</span>
        </div>
      </CardContent>
      <CardFooter className="flex flex-col gap-2">
        {whatsappUrl ? (
          <Button asChild size="lg" variant="whatsapp" className="w-full">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Contact us on WhatsApp
            </a>
          </Button>
        ) : null}
        <Button asChild size="lg" variant={whatsappUrl ? "outline" : "default"} className="w-full">
          <Link href="/checkout">
            Proceed to Checkout
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Contacting via WhatsApp does not create a confirmed order or payment. Orders are recorded
          by the store administrator after manual confirmation.
        </p>
      </CardFooter>
    </Card>
  );
}
