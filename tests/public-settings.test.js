const assert = require("node:assert");
const fs = require("node:fs");

const config = require("../config.json");
const admin = fs.readFileSync(require.resolve("../js/admin.js"), "utf8");
const app = fs.readFileSync(require.resolve("../js/app.js"), "utf8");
const appsScript = fs.readFileSync(require.resolve("../apps-script/Code.gs"), "utf8");
const adminHtml = fs.readFileSync(require.resolve("../admin.html"), "utf8");

function arrayAllowlist(source, name) {
  const match = source.match(new RegExp("var " + name + " = \\[([\\s\\S]*?)\\n  \\];"));
  assert(match, name + " was not found");
  return [...match[1].matchAll(/["']([^"']+)["']/g)].map((item) => item[1]);
}

function appsScriptAllowlist(source) {
  const match = source.match(/var PUBLIC_STORE_SETTING_KEYS = \{([\s\S]*?)\n\};/);
  assert(match, "Apps Script public setting allowlist was not found");
  return [...match[1].matchAll(/([A-Za-z][A-Za-z0-9]*): true/g)].map((item) => item[1]);
}

function arrayFromSource(source, declaration) {
  const match = source.match(new RegExp(declaration + " = \\[([\\s\\S]*?)\\]"));
  assert(match, declaration + " was not found");
  return [...match[1].matchAll(/["']([^"']+)["']/g)].map((item) => item[1]);
}

const adminKeys = arrayAllowlist(admin, "PUBLIC_STORE_KEYS");
const appKeys = arrayAllowlist(app, "PUBLIC_STORE_KEYS");
const appsScriptKeys = appsScriptAllowlist(appsScript);
const sensitiveKeys = [
  "appsScriptUrl",
  "googleClientId",
  "lineLoginChannelId"
];
const storeSection = adminHtml.match(/<!-- ============ 店家設定 ============ -->([\s\S]*?)<!-- ============ 發布與備份 ============ -->/);
assert(storeSection, "Store settings form was not found");
const formKeys = [...storeSection[1].matchAll(/name="([^"]+)"/g)].map((item) => item[1]);
const localizedKeys = arrayFromSource(admin, "var STORE_I18N_FIELDS");
const backendPendingKeys = new Set(["installmentFeeType", "installmentFeeValue"]);
const expectedKeys = new Set(
  Object.keys(config).concat(formKeys, localizedKeys).filter((key) => !sensitiveKeys.includes(key))
);

assert.deepStrictEqual(new Set(adminKeys), new Set(appKeys));
assert.deepStrictEqual(
  new Set(adminKeys.filter((key) => !backendPendingKeys.has(key))),
  new Set(appsScriptKeys)
);
expectedKeys.forEach((key) => assert(adminKeys.includes(key), "Missing public store setting key: " + key));
backendPendingKeys.forEach((key) => assert(adminKeys.includes(key), "Missing frontend installment setting key: " + key));
sensitiveKeys.forEach((key) => {
  assert(!adminKeys.includes(key), "Sensitive config key must not be public: " + key);
});

console.log("Public store setting allowlists are complete, consistent, and exclude sensitive config keys");
