import { drugs } from "../data/drugs";
import { pharmacies } from "../data/pharmacies";
import { consumePharmacyInventory, getCheckoutPharmacies, restorePharmacyInventory } from "./pharmaciesApi";
import { getDemoOrders } from "./mockApi";
import { readSession as readCustomerSession } from "./customerApi";
import { normalizePhone } from "./sessionApi";
import { calculateLoyaltyDiscount, getCustomerLoyaltyStatus } from "../utils/loyaltyProgram";

const ORDER_STORAGE_KEY = "dawak-orders";
const DEMO_DISCOUNT_PERCENT = 0;
const pendingSubmissions = new Set();
const deliveryStages = ["pending", "pharmacy_accepted", "preparing", "ready_for_pickup", "picked_up", "out_for_delivery", "delivered"];

const readOrders = () => {
  try {
    const orders = JSON.parse(localStorage.getItem(ORDER_STORAGE_KEY) || "[]");
    return Array.isArray(orders) ? orders.map((order) => {
      const { deliveryProvider, ...unifiedOrder } = order;
      return {
        ...unifiedOrder,
        deliveryFee: Number(order.deliveryFee ?? order.deliveryService?.fee ?? 30),
        deliveryService: {
          name: "التوصيل الموحد",
          fee: Number(order.deliveryFee ?? order.deliveryService?.fee ?? 30),
          estimatedMinutes: Number(order.deliveryService?.estimatedMinutes ?? 90),
          demo: true,
        },
        status: order.status === "confirmed" ? "pharmacy_accepted" : order.status,
      };
    }) : [];
  } catch {
    return [];
  }
};

const writeOrders = (orders) => {
  try {
    localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify(orders));
  } catch {
    throw new Error("تعذر حفظ الطلب في هذا المتصفح.");
  }
};

export async function getCheckoutConfig() {
  return { deliveryFee: 30, discountPercent: DEMO_DISCOUNT_PERCENT, demo: true };
}

export async function getCheckoutPharmacyOptions(items, area = "") {
  const sampleNearbyById = {
    1: { distanceKm: 2.1, estimatedMinutes: 40 },
    2: { distanceKm: 1.2, estimatedMinutes: 30 },
    3: { distanceKm: 3.5, estimatedMinutes: 50 },
    5: { distanceKm: 2.7, estimatedMinutes: 40 },
    6: { distanceKm: 3.2, estimatedMinutes: 45 },
  };
  const pharmacies = await getCheckoutPharmacies(items, area);
  return pharmacies.map((pharmacy) => {
    const sampleNearby = sampleNearbyById[pharmacy.id];
    if (!sampleNearby) return pharmacy;
    return {
      ...pharmacy,
      distanceKm: pharmacy.distanceMeters != null
        ? Number((pharmacy.distanceMeters / 1000).toFixed(1))
        : sampleNearby.distanceKm,
      delivery: pharmacy.delivery?.demo
        ? { ...pharmacy.delivery, estimatedMinutes: sampleNearby.estimatedMinutes }
        : pharmacy.delivery,
    };
  });
}

async function createOrder(orderRequest) {
  const {
    customer,
    items: requestedItems,
    pharmacyId,
    pharmacyIds = [],
    distributionMode = "single",
    location = {},
    orderSource = "cart",
    applyLoyaltyDiscount = false,
    monthlyRepeat = false,
  } = orderRequest || {};
  if (!customer?.name?.trim() || !customer?.phone?.trim() || !customer?.address?.trim()) {
    throw new Error("أدخل الاسم ورقم الهاتف وعنوان التوصيل كاملًا.");
  }
  if (!Array.isArray(requestedItems) || requestedItems.length === 0) {
    throw new Error("لا توجد منتجات في الطلب.");
  }

  const quantities = new Map();
  for (const requested of requestedItems) {
    const productId = Number(requested.productId ?? requested.id);
    const quantity = Number(requested.quantity);
    if (!drugs.some((product) => product.id === productId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new Error("توجد بيانات منتج أو كمية غير صالحة.");
    }
    const combined = (quantities.get(productId) || 0) + quantity;
    if (combined > 99) throw new Error("الحد الأقصى لكل منتج هو 99 قطعة.");
    quantities.set(productId, combined);
  }

  const requested = [...quantities].map(([productId, quantity]) => ({ productId, quantity }));
  const candidates = await getCheckoutPharmacyOptions(requested, location);

  if (distributionMode === "split") {
    if (!Array.isArray(pharmacyIds) || pharmacyIds.length < 2) throw new Error("اختر صيدليتين أو أكثر لتقسيم الطلب.");
    const chosen = pharmacyIds.map((id) => candidates.find((candidate) => Number(candidate.id) === Number(id))).filter(Boolean);
    const remaining = new Map(requested.map((item) => [String(item.productId), item.quantity]));
    const branches = [];
    for (const pharmacy of chosen) {
      const items = pharmacy.items.filter((item) => item.isAvailable && remaining.has(String(item.productId)));
      if (!items.length) continue;
      items.forEach((item) => remaining.delete(String(item.productId)));
      branches.push({ pharmacy, items });
    }
    if (remaining.size) {
      const names = requested.filter((item) => remaining.has(String(item.productId))).map((item) => drugs.find((product) => product.id === item.productId)?.name || item.productId);
      throw new Error(`لا يتوفر كامل الطلب للتقسيم. المنتجات غير المغطاة: ${names.join("، ")}`);
    }
    if (branches.length < 2) throw new Error("تعذر إنشاء تقسيم بين أكثر من صيدلية.");
    for (const branch of branches) {
      const result = await consumePharmacyInventory(branch.pharmacy.id, branch.items.map((item) => ({ productId: item.productId, quantity: item.quantity })));
      if (!result.ok) {
        await Promise.all(branches.filter((completed) => completed.inventoryDeducted).map((completed) => restorePharmacyInventory(completed.pharmacy.id, completed.items)));
        throw new Error(`تغير المخزون أثناء التأكيد لدى ${branch.pharmacy.name}. أعد المحاولة بعد تحديث التوفر.`);
      }
      branch.inventoryDeducted = true;
    }
    return createSplitOrderRecord({ customer, branches, sessionCustomerId: readCustomerSession()?.customerId || null, orderSource, applyLoyaltyDiscount, monthlyRepeat });
  }

  let pharmacy = candidates.find((candidate) => candidate.id === Number(pharmacyId));
  if (distributionMode === "available-only") {
    pharmacy = pharmacy || candidates.find((candidate) => candidate.items.some((item) => item.isAvailable));
    if (!pharmacy) throw new Error("لا توجد صيدلية يتوفر لديها أي منتج من السلة.");
    const availableIds = new Set(pharmacy.items.filter((item) => item.isAvailable).map((item) => item.productId));
    for (const productId of [...quantities.keys()]) if (!availableIds.has(productId)) quantities.delete(productId);
    if (!quantities.size) throw new Error("لا توجد منتجات متاحة للطلب من الصيدلية المختارة.");
    requested.length = 0;
    requested.push(...[...quantities].map(([productId, quantity]) => ({ productId, quantity })));
    pharmacy = (await getCheckoutPharmacyOptions(requested, location)).find((candidate) => candidate.id === Number(pharmacy.id));
  }
  if (!pharmacy) throw new Error("الصيدلية المختارة غير موجودة أو لا تقدم خدمة توصيل.");

  const unavailable = pharmacy.items.filter((item) => !item.isAvailable);
  if (unavailable.length) {
    throw new Error(`المخزون غير كافٍ لدى ${pharmacy.name}: ${unavailable.map((item) => `${item.name} (المتاح ${item.availableQuantity})`).join("، ")}`);
  }

  const delivery = pharmacy.delivery;
  if (!delivery?.available) throw new Error("خدمة التوصيل غير متاحة لدى هذه الصيدلية.");

  const inventoryResult = await consumePharmacyInventory(pharmacy.id, requested);
  if (!inventoryResult.ok) {
    throw new Error(`تغير المخزون قبل التأكيد: ${inventoryResult.unavailable.map((item) => `${item.name} (المتاح ${item.availableQuantity})`).join("، ")}`);
  }

  const sessionCustomerId = (() => {
    try {
      return readCustomerSession()?.customerId || null;
    } catch {
      return null;
    }
  })();

  const items = pharmacy.items.map(({ productId, name, quantity, unitPrice, lineTotal }) => ({
    productId,
    name,
    quantity,
    unitPrice,
    lineTotal,
  }));
  const subtotal = Number(items.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
  const loyaltyStatus = getCustomerLoyaltyStatus({
    customerId: sessionCustomerId || "",
    phone: customer.phone,
  });
  const canRedeemLoyalty = Boolean(applyLoyaltyDiscount && loyaltyStatus.isRewardUnlocked);
  const loyaltyDiscount = canRedeemLoyalty ? calculateLoyaltyDiscount(subtotal, true) : 0;
  const monthlyDiscount = monthlyRepeat ? Number((subtotal * 0.05).toFixed(2)) : 0;
  const baseDiscount = Number(((subtotal * DEMO_DISCOUNT_PERCENT) / 100).toFixed(2));
  const discount = Number(Math.min(subtotal, baseDiscount + loyaltyDiscount + monthlyDiscount).toFixed(2));
  const deliveryFee = Number(delivery.fee);
  const total = Number((subtotal + deliveryFee - discount).toFixed(2));
  const existingOrders = readOrders();
  const id = existingOrders.reduce((maxId, entry) => Math.max(maxId, Number(entry.id) || 0), 0) + 1;
  const createdAt = Date.now();
  const order = {
    id,
    orderId: id,
    // معرّف حساب العميل — يربط الطلب بملفه في صفحة الحساب
    customerId: sessionCustomerId,
    customer: {
      name: customer.name.trim(),
      phone: customer.phone.trim(),
      address: customer.address.trim(),
    },
    pharmacyId: pharmacy.id,
    pharmacy: { id: pharmacy.id, name: pharmacy.name, address: pharmacy.address },
    items,
    orderSource: ["cart", "quick_order", "pharmacy_direct"].includes(orderSource) ? orderSource : "cart",
    deliveryAddress: customer.address.trim(),
    deliveryService: {
      name: "التوصيل الموحد",
      fee: deliveryFee,
      estimatedMinutes: delivery.estimatedMinutes,
      demo: true,
    },
    deliveryFee,
    subtotal,
    discount,
    loyaltyDiscount,
    monthlyDiscount,
    loyaltyRedeemed: canRedeemLoyalty,
    total,
    status: "pending",
    statusHistory: [{ status: "pending", at: createdAt }],
    deliveryStages,
    inventoryDeducted: true,
    createdAt,
    estimatedDeliveryTime: new Date(createdAt + delivery.estimatedMinutes * 60 * 1000).toISOString(),
    demo: true,
  };

  writeOrders([order, ...existingOrders]);
  return { order };
}

async function createSplitOrderRecord({ customer, branches, sessionCustomerId, orderSource, applyLoyaltyDiscount, monthlyRepeat }) {
  const existingOrders = readOrders();
  const orderId = existingOrders.reduce((maxId, entry) => Math.max(maxId, Number(entry.id) || 0), 0) + 1;
  const createdAt = Date.now();
  const pharmacyOrders = [];
  const deliveries = [];
  const flattenedItems = [];
  let subtotal = 0;
  let deliveryFee = 0;

  branches.forEach(({ pharmacy, items }, index) => {
    const branchItems = items.map(({ productId, name, quantity, unitPrice, lineTotal }) => ({ productId, name, quantity, unitPrice, lineTotal }));
    const branchSubtotal = Number(branchItems.reduce((sum, item) => sum + item.lineTotal, 0).toFixed(2));
    const branchFee = Number(pharmacy.delivery?.fee || 0);
    const subOrderId = `${orderId}-${index + 1}`;
    const deliveryId = `delivery-${orderId}-${index + 1}`;
    subtotal += branchSubtotal;
    deliveryFee += branchFee;
    flattenedItems.push(...branchItems);
    pharmacyOrders.push({
      id: subOrderId,
      orderId,
      pharmacyId: pharmacy.id,
      pharmacy: { id: pharmacy.id, name: pharmacy.name, address: pharmacy.address },
      items: branchItems,
      subtotal: branchSubtotal,
      deliveryFee: branchFee,
      total: Number((branchSubtotal + branchFee).toFixed(2)),
      status: "pending",
      statusHistory: [{ status: "pending", at: createdAt }],
      deliveryId,
      inventoryDeducted: true,
      createdAt,
      estimatedDeliveryTime: new Date(createdAt + (pharmacy.delivery?.estimatedMinutes || 90) * 60000).toISOString(),
    });
    deliveries.push({
      id: deliveryId,
      orderId,
      pharmacyOrderId: subOrderId,
      pharmacyId: pharmacy.id,
      pharmacy: { id: pharmacy.id, name: pharmacy.name },
      fee: branchFee,
      estimatedMinutes: pharmacy.delivery?.estimatedMinutes || 90,
      status: "pending",
      createdAt,
    });
  });

  subtotal = Number(subtotal.toFixed(2));
  deliveryFee = Number(deliveryFee.toFixed(2));
  const loyaltyStatus = getCustomerLoyaltyStatus({ customerId: sessionCustomerId || "", phone: customer.phone });
  const loyaltyDiscount = applyLoyaltyDiscount && loyaltyStatus.isRewardUnlocked ? calculateLoyaltyDiscount(subtotal, true) : 0;
  const monthlyDiscount = monthlyRepeat ? Number((subtotal * 0.05).toFixed(2)) : 0;
  const discount = Number(Math.min(subtotal, loyaltyDiscount + monthlyDiscount).toFixed(2));
  const order = {
    id: orderId,
    orderId,
    customerId: sessionCustomerId,
    customer: { name: customer.name.trim(), phone: customer.phone.trim(), address: customer.address.trim() },
    items: flattenedItems,
    pharmacy: { name: "طلب مقسّم", id: null },
    pharmacyOrders,
    deliveryIds: deliveries.map((delivery) => delivery.id),
    orderSource: ["cart", "quick_order", "pharmacy_direct"].includes(orderSource) ? orderSource : "cart",
    distributionMode: "split",
    deliveryAddress: customer.address.trim(),
    subtotal,
    deliveryFee,
    discount,
    loyaltyDiscount,
    monthlyDiscount,
    loyaltyRedeemed: loyaltyDiscount > 0,
    total: Number((subtotal + deliveryFee - discount).toFixed(2)),
    status: "pending",
    statusHistory: [{ status: "pending", at: createdAt }],
    deliveryStages,
    inventoryDeducted: true,
    createdAt,
    demo: true,
  };
  const nextOrders = [order, ...existingOrders];
  const nextPharmacyOrders = [...readArraySafe("dawak-pharmacy-orders"), ...pharmacyOrders];
  const nextDeliveries = [...readArraySafe("dawak-deliveries"), ...deliveries];
  try {
    writeOrders(nextOrders);
    localStorage.setItem("dawak-pharmacy-orders", JSON.stringify(nextPharmacyOrders));
    localStorage.setItem("dawak-deliveries", JSON.stringify(nextDeliveries));
  } catch (error) {
    await Promise.all(branches.map(({ pharmacy, items }) => restorePharmacyInventory(pharmacy.id, items)));
    throw error;
  }
  window.dispatchEvent(new CustomEvent("dawak:orders-updated"));
  return { order };
}

function readArraySafe(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export async function submitOrder(orderRequest) {
  const signature = JSON.stringify({
    customer: orderRequest?.customer,
    items: orderRequest?.items,
    pharmacyId: orderRequest?.pharmacyId,
    pharmacyIds: orderRequest?.pharmacyIds,
    distributionMode: orderRequest?.distributionMode,
    orderSource: orderRequest?.orderSource,
  });
  if (pendingSubmissions.has(signature)) throw new Error("الطلب قيد الإرسال بالفعل.");
  pendingSubmissions.add(signature);
  try {
    return await createOrder(orderRequest);
  } finally {
    pendingSubmissions.delete(signature);
  }
}

export async function getCustomerOrders(identity = null) {
  const allOrders = readOrders();
  const session = readCustomerSession();

  let targetCustomerId = "";
  let targetPhone = "";

  if (typeof identity === "string") {
    if (identity.startsWith("c_") || identity.startsWith("cust_") || identity.length > 15) {
      targetCustomerId = identity;
    } else {
      targetPhone = normalizePhone(identity);
    }
  } else if (identity && typeof identity === "object") {
    targetCustomerId = identity.customerId || "";
    targetPhone = normalizePhone(identity.phone || "");
  }

  if (!targetCustomerId && !targetPhone && session) {
    targetCustomerId = session.customerId || "";
    targetPhone = normalizePhone(session.phone || "");
  }

  // إذا لم يكن هناك عميل مسجل (زائر)، إرجاع قائمة فارغة تمامًا لضمان خصوصية البيانات
  if (!targetCustomerId && !targetPhone) {
    return [];
  }

  return allOrders.filter((order) => {
    if (targetCustomerId && order.customerId && order.customerId === targetCustomerId) {
      return true;
    }
    if (targetPhone && order.customer?.phone && normalizePhone(order.customer.phone) === targetPhone) {
      return true;
    }
    return false;
  });
}

// حفظ حالة الطلبات التجريبية بعد تعديل الصيدلي عليها
const readDemoState = () => {
  try {
    const saved = JSON.parse(localStorage.getItem("dawak-demo-order-state") || "[]");
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

export async function getOrders(adminToken) {
  if (!adminToken) throw new Error("رمز لوحة الصيدلية مطلوب.");
  const realOrders = readOrders();
  // طلبات تجريبية تظهر دائمًا حتى لا تبدأ اللوحة فارغة
  const demos = getDemoOrders().map((demo) => {
    const saved = readDemoState().find((entry) => entry.id === demo.id);
    return saved ? { ...demo, status: saved.status, statusHistory: saved.statusHistory || demo.statusHistory } : demo;
  });
  return { orders: [...realOrders, ...demos] };
}

const writeDemoState = (id, status, statusHistory) => {
  try {
    const current = readDemoState();
    const next = current.some((entry) => entry.id === id)
      ? current.map((entry) => entry.id === id ? { id, status, statusHistory } : entry)
      : [...current, { id, status, statusHistory }];
    localStorage.setItem("dawak-demo-order-state", JSON.stringify(next));
  } catch {
    /* التخزين غير متاح */
  }
};

export async function updateOrderStatus(orderId, status, adminToken) {
  if (!adminToken) throw new Error("رمز لوحة الصيدلية مطلوب.");
  const allowedStatuses = [...deliveryStages, "cancelled", "unavailable", "rejected"];
  if (!allowedStatuses.includes(status)) throw new Error("حالة الطلب غير صالحة.");

  // طلب تجريبي: تُحفظ حالته في مفتاح منفصل بدل ملف الطلبات الحقيقي
  if (String(orderId).startsWith("demo-")) {
    const demo = readDemoState().find((entry) => entry.id === orderId);
    const history = [...(demo?.statusHistory || []), { status, at: Date.now() }];
    writeDemoState(orderId, status, history);
    return { id: orderId, status, statusHistory: history };
  }

  const orders = readOrders();
  const timestamp = Date.now();
  const currentOrder = orders.find((order) => order.id === Number(orderId));
  if (!currentOrder) throw new Error("الطلب غير موجود.");
  const terminalStatuses = ["delivered", "cancelled", "unavailable", "rejected"];
  if (terminalStatuses.includes(currentOrder.status) && status !== currentOrder.status) {
    throw new Error("لا يمكن تغيير حالة طلب منتهٍ.");
  }
  const shouldRestoreInventory = ["cancelled", "unavailable", "rejected"].includes(status)
    && currentOrder.inventoryDeducted
    && !currentOrder.inventoryRestoredAt;
  if (shouldRestoreInventory && currentOrder.pharmacyOrders?.length) {
    await Promise.all(currentOrder.pharmacyOrders.map((branch) => restorePharmacyInventory(branch.pharmacyId, branch.items)));
  } else if (shouldRestoreInventory) {
    await restorePharmacyInventory(currentOrder.pharmacyId, currentOrder.items);
  }
  const updated = orders.map((order) => order.id === Number(orderId)
    ? {
      ...order,
      status,
      updatedAt: timestamp,
      inventoryRestoredAt: shouldRestoreInventory ? timestamp : order.inventoryRestoredAt,
      statusHistory: [...(order.statusHistory || [{ status: order.status, at: order.createdAt }]), { status, at: timestamp }],
    }
    : order);
  writeOrders(updated);
  return updated.find((order) => order.id === Number(orderId));
}

const subOrderStages = ["pending", "pharmacy_accepted", "preparing", "out_for_delivery", "delivered"];

export function advancePharmacyOrderStatus(orderId, pharmacyOrderId) {
  const orders = readOrders();
  const order = orders.find((entry) => Number(entry.id) === Number(orderId));
  if (!order?.pharmacyOrders?.length) throw new Error("الطلب المقسّم غير موجود.");
  const branch = order.pharmacyOrders.find((entry) => String(entry.id) === String(pharmacyOrderId));
  if (!branch) throw new Error("طلب الصيدلية الفرعي غير موجود.");
  const currentIndex = subOrderStages.indexOf(branch.status);
  const nextStatus = subOrderStages[Math.min(currentIndex + 1, subOrderStages.length - 1)];
  const timestamp = Date.now();
  const updatedBranches = order.pharmacyOrders.map((entry) => String(entry.id) === String(pharmacyOrderId)
    ? { ...entry, status: nextStatus, updatedAt: timestamp, statusHistory: [...(entry.statusHistory || []), { status: nextStatus, at: timestamp }] }
    : entry);
  const updatedOrder = { ...order, pharmacyOrders: updatedBranches, updatedAt: timestamp };
  writeOrders(orders.map((entry) => Number(entry.id) === Number(orderId) ? updatedOrder : entry));
  const pharmacyOrders = readArraySafe("dawak-pharmacy-orders").map((entry) => String(entry.id) === String(pharmacyOrderId)
    ? { ...entry, status: nextStatus, updatedAt: timestamp, statusHistory: [...(entry.statusHistory || []), { status: nextStatus, at: timestamp }] }
    : entry);
  localStorage.setItem("dawak-pharmacy-orders", JSON.stringify(pharmacyOrders));
  const deliveries = readArraySafe("dawak-deliveries").map((entry) => String(entry.pharmacyOrderId) === String(pharmacyOrderId)
    ? { ...entry, status: nextStatus, updatedAt: timestamp }
    : entry);
  localStorage.setItem("dawak-deliveries", JSON.stringify(deliveries));
  window.dispatchEvent(new CustomEvent("dawak:orders-updated"));
  return updatedOrder;
}
