const assert = require("node:assert");
require("../js/catalog-core.js");

const core = globalThis.CatalogCore;

assert.strictEqual(core.normalizePhone("0900000000"), "0900000000");
assert.strictEqual(core.normalizePhone("0900-000-000"), "0900000000");
assert.strictEqual(core.normalizePhone("900000000"), "0900000000");
assert.strictEqual(core.normalizePhone("+886900000000"), "+886900000000");
assert.deepStrictEqual(core.normalizePublishedStoreSettings(null), {});
assert.deepStrictEqual(core.normalizePublishedStoreSettings(undefined), {});
assert.deepStrictEqual(core.normalizePublishedStoreSettings({}), {});
assert.throws(() => core.normalizePublishedStoreSettings([]), /公開店家設定格式錯誤/);
assert.throws(() => core.normalizePublishedStoreSettings("invalid"), /公開店家設定格式錯誤/);
assert.deepStrictEqual(core.normalizeInstallmentFeeSettings({}), {
  installmentFeeType: "percent",
  installmentFeeValue: 0
});
assert.deepStrictEqual(core.normalizeInstallmentFeeSettings({
  installmentFeeType: "unknown",
  installmentFeeValue: "invalid"
}), {
  installmentFeeType: "percent",
  installmentFeeValue: 0
});
assert.deepStrictEqual(core.calculateInstallment(12000, 12, "percent", 2), {
  feeAmount: 240,
  totalWithFee: 12240,
  installmentAmount: 1020,
  finalInstallmentAmount: 1020
});
assert.deepStrictEqual(core.calculateInstallment(12000, 12, "fixed", 500), {
  feeAmount: 500,
  totalWithFee: 12500,
  installmentAmount: 1041,
  finalInstallmentAmount: 1049
});
assert.strictEqual(core.calculateInstallment(100, 0, "fixed", 500).totalWithFee, 100);
const remainderSchedule = core.installmentSchedule("2027-01-15", 3, 100);
assert.deepStrictEqual(remainderSchedule.map((item) => item.amount), [33, 33, 34]);
assert.strictEqual(remainderSchedule.reduce((sum, item) => sum + item.amount, 0), 100);
assert.deepStrictEqual(core.installmentSchedule("2027-01-31", 3, 300).map((item) => item.dueDate), [
  "2027-02-28", "2027-03-31", "2027-04-30"
]);
assert.deepStrictEqual(remainderSchedule[0], {
  period: 1,
  dueDate: "2027-02-15",
  amount: 33,
  paid: false,
  paidDate: ""
});

assert.strictEqual(core.storeSettingValue(
  { hero1Title: "config title" }, { hero1Title: "" }, "hero1Title", "default title"
), "");
assert.strictEqual(core.storeSettingValue(
  { hero1Title: "config title" }, {}, "hero1Title", "default title"
), "config title");
assert.strictEqual(core.storeSettingValue(
  {}, {}, "hero1Title", "default title"
), "default title");

const order = core.buildOrder(null, [
  { product: { id: "P1", name: { "zh-Hant": "測試" }, price: 100 }, qty: 1 }
], {
  name: "測試",
  phone: "900000000",
  contactMethod: "phone",
  pickupMethod: "sevenEleven",
  pickupStoreId: "123456",
  pickupStoreName: "測試門市",
  cashOnDelivery: true
}, "2026-12-26T17:30:00Z");

assert.strictEqual(order.phone, "0900000000");
assert.strictEqual(order.createdAt, "2026-12-27T01:30:00+08:00");
assert.strictEqual(order.cashOnDelivery, true);
assert.strictEqual(order.installmentPeriods, 0);
assert.strictEqual(order.installmentTotal, order.total);
assert.deepStrictEqual(order.installmentSchedule, []);
const legacyCheckout = core.buildOrder(null, [], {
  name: "測試",
  phone: "0912345678",
  pickupMethod: "store"
}, "2026-12-26T17:30:00Z");
assert.strictEqual(legacyCheckout.cashOnDelivery, false);
assert.strictEqual(legacyCheckout.installmentPeriods, 0);
assert.strictEqual(legacyCheckout.installmentTotal, 0);
const installmentOrder = core.buildOrder(null, [
  { product: { id: "P2", name: { "zh-Hant": "分期測試" }, price: 100 }, qty: 1 }
], {
  name: "測試",
  phone: "0912345678",
  pickupMethod: "store",
  installmentPeriods: 3,
  installmentFeeType: "fixed",
  installmentFeeValue: 500
}, "2027-01-30T12:00:00Z");
assert.strictEqual(installmentOrder.total, 100);
assert.strictEqual(installmentOrder.installmentFeeAmount, 500);
assert.strictEqual(installmentOrder.installmentTotal, 600);
assert.deepStrictEqual(installmentOrder.installmentSchedule.map((item) => [
  item.period, item.dueDate, item.amount, item.paid, item.paidDate
]), [
  [1, "2027-02-28", 200, false, ""],
  [2, "2027-03-30", 200, false, ""],
  [3, "2027-04-30", 200, false, ""]
]);
assert.strictEqual(core.formatTaipeiDate("2026-12-26T17:30:00Z"), "2026-12-27");

const loggedInMember = { memberId: "line-1", displayName: "登入名稱", phone: "", address: "" };
const checkoutMember = core.mergeMember(loggedInMember, {
  phone: "900000000",
  address: "測試地址"
});
assert.strictEqual(checkoutMember.displayName, "登入名稱");
assert.strictEqual(checkoutMember.phone, "0900000000");
assert.strictEqual(checkoutMember.address, "測試地址");

const myship = core.myshipRows([{
  memberName: "測試",
  phone: "900000000",
  pickupMethod: "sevenEleven",
  pickupStoreId: "123456",
  pickupStoreName: "測試門市",
  cashOnDelivery: true,
  total: 100,
  createdAt: "2026-12-26T17:30:00Z",
  items: [{ name: "測試", qty: 1 }]
}], 0);

assert.strictEqual(myship.rows[0]["*取件人手機"], "0900000000");
assert.strictEqual(myship.rows[0]["買家下訂日期"], "2026/12/27");

const statusOrders = [
  { orderId: "A", status: "" },
  { orderId: "B", status: "新訂單" },
  { orderId: "C", status: "已出貨" },
  { orderId: "D", status: "已取消" },
  { orderId: "E", status: "已完成" }
];
assert.strictEqual(core.normalizeOrderStatus(""), "新訂單");
assert.strictEqual(core.filterOrdersByStatus(statusOrders, "新訂單").length, 2);
assert.strictEqual(core.filterOrdersByStatus(statusOrders, "已取消")[0].orderId, "D");

const exportOrders = [
  { orderId: "NEW1", status: "", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: true, total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "NEW2", status: "新訂單", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: true, total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "SHIP", status: "已出貨", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: true, total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "DONE", status: "已完成", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: true, total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "CANCEL", status: "已取消", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: true, total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] }
];
assert.strictEqual(core.myshipRows(exportOrders, 0).rows.length, 2);

const codExport = core.myshipRows([
  { orderId: "COD", status: "新訂單", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: true, total: 120, phone: "0900000000", items: [] },
  { orderId: "NO-COD", status: "新訂單", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: false, total: 120, phone: "0900000000", items: [] },
  { orderId: "OLD", status: "新訂單", pickupMethod: "sevenEleven", pickupStoreId: "123456", total: 120, phone: "0900000000", items: [] },
  { orderId: "INSTALLMENT-COD", status: "新訂單", pickupMethod: "sevenEleven", pickupStoreId: "123456", cashOnDelivery: true, installmentPeriods: 3, total: 120, phone: "0900000000", items: [] },
  { orderId: "FAMILY", status: "新訂單", pickupMethod: "family", pickupStoreId: "123456", cashOnDelivery: true, total: 120, phone: "0900000000", items: [] }
], 25);
assert.strictEqual(codExport.rows.length, 4);
assert.deepStrictEqual(codExport.rows.map((row) => [
  row["*訂單金額"], row["*運費金額"]
]), [[120, 25], [0, 0], [0, 0], [0, 0]]);
assert.strictEqual(codExport.rows[0]["*訂單金額"], 120);
assert.deepStrictEqual(Object.keys(codExport.rows[0]), [
  "*取件人姓名", "*取件人手機", "*取件門市", "*溫層", "*商品",
  "*訂單金額", "*運費金額", "買家下訂日期", "商品備註", "其他資訊 (FB/LINE/IG帳號)"
]);
assert.strictEqual(codExport.skipped.length, 1);
assert(codExport.skipped.some((item) => item.orderId === "FAMILY" && item.reason.includes("僅支援 7-ELEVEN")));

console.log("Catalog core phone and Taipei date tests passed");
