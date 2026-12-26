const assert = require("node:assert");
require("../js/catalog-core.js");

const core = globalThis.CatalogCore;

assert.strictEqual(core.normalizePhone("0900000000"), "0900000000");
assert.strictEqual(core.normalizePhone("0900-000-000"), "0900000000");
assert.strictEqual(core.normalizePhone("900000000"), "0900000000");
assert.strictEqual(core.normalizePhone("+886900000000"), "+886900000000");

const order = core.buildOrder(null, [
  { product: { id: "P1", name: { "zh-Hant": "測試" }, price: 100 }, qty: 1 }
], {
  name: "測試",
  phone: "900000000",
  contactMethod: "phone",
  pickupMethod: "sevenEleven",
  pickupStoreId: "123456",
  pickupStoreName: "測試門市"
}, "2026-12-26T17:30:00Z");

assert.strictEqual(order.phone, "0900000000");
assert.strictEqual(order.createdAt, "2026-12-27T01:30:00+08:00");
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
  { orderId: "NEW1", status: "", pickupMethod: "sevenEleven", pickupStoreId: "123456", total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "NEW2", status: "新訂單", pickupMethod: "sevenEleven", pickupStoreId: "123456", total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "SHIP", status: "已出貨", pickupMethod: "sevenEleven", pickupStoreId: "123456", total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "DONE", status: "已完成", pickupMethod: "sevenEleven", pickupStoreId: "123456", total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] },
  { orderId: "CANCEL", status: "已取消", pickupMethod: "sevenEleven", pickupStoreId: "123456", total: 100, phone: "0900000000", items: [{ name: "測試", qty: 1 }] }
];
assert.strictEqual(core.myshipRows(exportOrders, 0).rows.length, 2);

console.log("Catalog core phone and Taipei date tests passed");
