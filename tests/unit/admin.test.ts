import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockAssertAdminAccess, mockCreateClient, mockRevalidatePath } = vi.hoisted(() => ({
  mockAssertAdminAccess: vi.fn(),
  mockCreateClient: vi.fn(),
  mockRevalidatePath: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({
  revalidatePath: mockRevalidatePath,
}));
vi.mock("@/lib/security/permissions", () => ({
  assertAdminAccess: mockAssertAdminAccess,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mockCreateClient,
}));

import {
  adjustInventoryAction,
  createInquiryAction,
  saveCategoryAction,
  saveCouponAction,
  saveProductAction,
  saveStoreSettingsAction,
  transitionOrderStatusAction,
  updateInquiryAction,
} from "@/features/admin/actions";
import { getAdminProducts } from "@/features/admin/queries";

const VALID_ID = "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa";

describe("Admin Server Actions & RBAC", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks unauthenticated and non-admin callers on every admin mutation", async () => {
    mockAssertAdminAccess.mockRejectedValueOnce(new Error("UNAUTHORIZED"));
    const unauth = await saveCategoryAction({ name: "Cat", slug: "cat" });
    expect(unauth.ok).toBe(false);
    expect(unauth.message).toContain("Authentication required");

    mockAssertAdminAccess.mockRejectedValueOnce(new Error("FORBIDDEN"));
    const forbidden = await saveProductAction({
      name: "Prod",
      slug: "prod",
      currencyCode: "TND",
      basePriceMinor: 1000,
    });
    expect(forbidden.ok).toBe(false);
    expect(forbidden.message).toContain("Administrator privileges required");
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("validates product and coupon inputs before touching Supabase", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const badSlug = await saveProductAction({
      name: "Bad Slug",
      slug: "Not Valid Slug!",
      currencyCode: "TND",
      basePriceMinor: 1000,
    });
    expect(badSlug.ok).toBe(false);

    const badPct = await saveCouponAction({
      code: "OVER100",
      discountType: "percentage",
      discountValue: 150,
    });
    expect(badPct.ok).toBe(false);
    expect(badPct.message).toContain("100");

    const missingCurrency = await saveCouponAction({
      code: "FIX10",
      discountType: "fixed_amount",
      discountValue: 1000,
      currencyCode: "",
    });
    expect(missingCurrency.ok).toBe(false);
    expect(mockCreateClient).not.toHaveBeenCalled();
  });

  it("records inventory movements with actor_user_id and handles negative stock rejection", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const zeroRes = await adjustInventoryAction({
      variantId: VALID_ID,
      movementType: "adjustment",
      quantityDelta: 0,
      note: "Zero check",
    });
    expect(zeroRes.ok).toBe(false);

    const insertMock = vi.fn().mockResolvedValue({
      error: { code: "23514", message: "available_quantity check_violation" },
    });
    mockCreateClient.mockResolvedValue({
      from: () => ({ insert: insertMock }),
    });

    const negRes = await adjustInventoryAction({
      variantId: VALID_ID,
      movementType: "adjustment",
      quantityDelta: -99,
      note: "Cycle count correction",
    });
    expect(negRes.ok).toBe(false);
    expect(negRes.message).toContain("cannot become negative");
    expect(insertMock).toHaveBeenCalledWith({
      variant_id: VALID_ID,
      movement_type: "adjustment",
      quantity_delta: -99,
      reference_type: "manual",
      actor_user_id: "admin-1",
      note: "Cycle count correction",
    });
  });

  it("routes order confirm and cancel exclusively through confirm_order and cancel_order RPCs", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const shortCancel = await transitionOrderStatusAction({
      orderId: VALID_ID,
      action: "cancel",
      reason: "no",
    });
    expect(shortCancel.ok).toBe(false);
    expect(shortCancel.message).toContain("3–500");

    const rpcMock = vi.fn().mockResolvedValue({ data: { changed: true }, error: null });
    mockCreateClient.mockResolvedValue({ rpc: rpcMock });

    const confirmed = await transitionOrderStatusAction({
      orderId: VALID_ID,
      action: "confirm",
    });
    expect(confirmed.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("confirm_order", { p_order_id: VALID_ID });

    const cancelled = await transitionOrderStatusAction({
      orderId: VALID_ID,
      action: "cancel",
      reason: "Out of stock on supplier check",
    });
    expect(cancelled.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("cancel_order", {
      p_order_id: VALID_ID,
      p_reason: "Out of stock on supplier check",
      p_restore_coupon: false,
    });

    const cancelledWithRestore = await transitionOrderStatusAction({
      orderId: VALID_ID,
      action: "cancel",
      reason: "Customer cancelled via WhatsApp",
      restoreCoupon: true,
    });
    expect(cancelledWithRestore.ok).toBe(true);
    expect(rpcMock).toHaveBeenCalledWith("cancel_order", {
      p_order_id: VALID_ID,
      p_reason: "Customer cancelled via WhatsApp",
      p_restore_coupon: true,
    });
  });

  it("never includes uses_count in coupon updates to respect column-level grants", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: { id: VALID_ID }, error: null });
    const selectMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const eqMock = vi.fn().mockReturnValue({ select: selectMock });
    const updateMock = vi.fn().mockReturnValue({ eq: eqMock });
    mockCreateClient.mockResolvedValue({
      from: () => ({ update: updateMock }),
    });

    const res = await saveCouponAction({
      id: VALID_ID,
      code: "promo10",
      discountType: "percentage",
      discountValue: 10,
      minOrderMinor: 0,
      maxUses: 50,
      isActive: true,
    });

    expect(res.ok).toBe(true);
    expect(updateMock).toHaveBeenCalledTimes(1);
    const updatePayload = updateMock.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(updatePayload).not.toHaveProperty("uses_count");
    expect(updatePayload.code).toBe("PROMO10");
  });

  it("rejects invalid coupon dates cleanly and maps DB unique/not-found/RPC errors", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const badDate = await saveCouponAction({
      code: "DATEBAD",
      discountType: "percentage",
      discountValue: 10,
      startsAt: "not-a-real-date",
    });
    expect(badDate.ok).toBe(false);
    expect(badDate.message).toContain("Invalid date");

    const maybeSingleMissing = vi.fn().mockResolvedValue({ data: null, error: null });
    const selectMissing = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMissing });
    const eqMissing = vi.fn().mockReturnValue({ select: selectMissing });
    mockCreateClient.mockResolvedValue({
      from: () => ({ update: () => ({ eq: eqMissing }) }),
    });

    const missingCat = await saveCategoryAction({
      id: VALID_ID,
      name: "Missing",
      slug: "missing",
    });
    expect(missingCat.ok).toBe(false);
    expect(missingCat.message).toContain("not found");

    const rpcMock = vi.fn().mockResolvedValue({
      data: null,
      error: { message: "insufficient_stock: SKU-0001" },
    });
    mockCreateClient.mockResolvedValue({ rpc: rpcMock });

    const stockFail = await transitionOrderStatusAction({
      orderId: VALID_ID,
      action: "confirm",
    });
    expect(stockFail.ok).toBe(false);
    expect(stockFail.message).toContain("Insufficient stock");
  });

  it("sanitizes PostgREST .or() control characters in admin search queries", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const orMock = vi.fn().mockResolvedValue({ data: [], error: null, count: 0 });
    const rangeMock = vi.fn().mockReturnValue({ or: orMock });
    const orderMock = vi.fn().mockReturnValue({ range: rangeMock });
    const isMock = vi.fn().mockReturnValue({ order: orderMock });
    const selectMock = vi.fn().mockReturnValue({ is: isMock });
    mockCreateClient.mockResolvedValue({
      from: () => ({ select: selectMock }),
    });

    await getAdminProducts({ q: "shirt,status.eq.active)%*" });
    expect(orMock).toHaveBeenCalledTimes(1);
    const filterExpr = orMock.mock.calls[0]?.[0] as string;
    expect(filterExpr).not.toContain("shirt,status");
    expect(filterExpr).not.toContain(")%*");
  });

  it("validates WhatsApp store settings and inquiry mutations under admin RBAC", async () => {
    mockAssertAdminAccess.mockResolvedValue({ user: { id: "admin-1" }, role: "admin" });

    const badWa = await saveStoreSettingsAction({
      whatsappNumber: "123",
      whatsappEnabled: true,
    });
    expect(badWa.ok).toBe(false);

    const upsertMock = vi.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockResolvedValue({
      from: () => ({ upsert: upsertMock }),
    });
    const goodWa = await saveStoreSettingsAction({
      whatsappNumber: "+216 50 556 294",
      whatsappEnabled: true,
    });
    expect(goodWa.ok).toBe(true);
    expect(upsertMock).toHaveBeenCalledWith(
      { id: 1, whatsapp_number: "21650556294", whatsapp_enabled: true },
      { onConflict: "id" }
    );

    const singleMock = vi.fn().mockResolvedValue({ data: { id: VALID_ID }, error: null });
    const selectMock = vi.fn().mockReturnValue({ single: singleMock });
    const insertMock = vi.fn().mockReturnValue({ select: selectMock });
    mockCreateClient.mockResolvedValue({
      from: () => ({ insert: insertMock }),
    });

    const inqRes = await createInquiryAction({
      customerName: "Customer 01",
      contactPhone: "+33612345678",
      productNameSnapshot: "Product 01",
      skuSnapshot: "SKU-0001",
      requestedQuantity: 2,
    });
    expect(inqRes.ok).toBe(true);

    const badInqUpdate = await updateInquiryAction({
      inquiryId: "bad-id",
      status: "converted",
    });
    expect(badInqUpdate.ok).toBe(false);
  });
});
