export interface ShippingMethodOption {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMinor: number;
  currencyCode: string;
}
