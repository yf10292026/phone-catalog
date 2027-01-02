const assert = require("node:assert");
require("../js/catalog-core.js");

const core = globalThis.CatalogCore;
const schedule = [
  { period: 1, dueDate: "2027-01-01", amount: 100, paid: true, paidDate: "2027-01-02" },
  { period: 2, dueDate: "2027-02-01", amount: 100, paid: false, paidDate: "" },
  { period: 3, dueDate: "2027-03-01", amount: 100, paid: false, paidDate: "" }
];
const order = {
  installmentPeriods: 3,
  installmentTotal: 300,
  installmentSchedule: JSON.stringify(schedule)
};

assert.deepStrictEqual(core.summarizeInstallmentOrder(order, "2027-01-15"), {
  schedule: schedule,
  paidPeriods: 1,
  totalPeriods: 3,
  paidAmount: 100,
  remainingAmount: 200,
  nextDueDate: "2027-02-01",
  nextAmount: 100,
  hasOverdue: false,
  paidOff: false
});
assert.strictEqual(core.summarizeInstallmentOrder(order, "2027-02-02").hasOverdue, true);
assert.strictEqual(core.summarizeInstallmentOrder({
  installmentPeriods: 3,
  installmentTotal: 300,
  installmentSchedule: "{invalid"
}, "2027-02-02"), null);
assert.strictEqual(core.summarizeInstallmentOrder({
  installmentPeriods: 3,
  installmentTotal: 300,
  installmentSchedule: schedule.map((item) => Object.assign({}, item, { paid: true }))
}, "2027-02-02").paidOff, true);
assert.strictEqual(core.summarizeInstallmentOrder({ total: 300 }, "2027-02-02"), null);

console.log("Admin installment summary tests passed");
