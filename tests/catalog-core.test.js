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

console.log("Catalog core phone and Taipei date tests passed");
