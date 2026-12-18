import { buildStoreMetadata } from "@/lib/seo/metadata";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = buildStoreMetadata({
  title: "FAQ",
  description: "Frequently asked questions about browsing, WhatsApp inquiries, and availability.",
  path: "/faq",
});

const FAQS = [
  {
    q: "How do I inquire about a product and its price?",
    a: "Open any product page, select your preferred variant and quantity, and click Contact us on WhatsApp. A prefilled message will open directly with the store owner.",
  },
  {
    q: "Does clicking WhatsApp create a confirmed order?",
    a: "No. Clicking WhatsApp opens a direct conversation so you can confirm pricing, availability, and delivery details first. Orders are confirmed manually afterward.",
  },
  {
    q: "Do I need an account to browse or inquire?",
    a: "No. Browsing the catalog, searching, saving items to your wishlist, and contacting us on WhatsApp work without signing in.",
  },
  {
    q: "Which phone numbers are supported?",
    a: "Tunisia (+216) is our primary market, and international E.164 phone numbers are also supported.",
  },
];

export default function FaqPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2 border-b border-border pb-6">
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Help Center</p>
        <h1 className="font-display text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
          Frequently Asked Questions
        </h1>
      </div>

      <div className="grid gap-4">
        {FAQS.map((item) => (
          <Card key={item.q}>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">{item.q}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-relaxed text-muted-foreground">{item.a}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
