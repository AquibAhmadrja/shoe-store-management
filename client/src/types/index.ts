export interface Product {
  id: string;
  productCode: string;
  barcode: string;
  modelName: string;
  size: string;
  color: string;
  sellingPrice: string; // Prisma Decimal serializes as string over JSON
  gstPercent: string;
  maxDiscountPercent: string;
  quantity: number;
  brand?: { name: string };
  category?: { name: string };
}

export interface CartLine {
  product: Product;
  quantity: number;
  discountPercent: number;
}

export type PaymentMode = "CASH" | "UPI" | "DEBIT_CARD" | "CREDIT_CARD" | "MIXED";

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  role: "OWNER" | "MANAGER" | "CASHIER";
}
