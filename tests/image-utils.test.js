const assert = require("node:assert");
require("../js/image-utils.js");

const utils = globalThis.CatalogImageUtils;

assert.strictEqual(
  utils.normalizeImageUrl("https://drive.google.com/file/d/AbC_123-Xyz/view", 1200),
  "https://drive.google.com/thumbnail?id=AbC_123-Xyz&sz=w1200"
);
assert.strictEqual(
  utils.normalizeImageUrl("https://drive.google.com/open?id=Open_456", 1600),
  "https://drive.google.com/thumbnail?id=Open_456&sz=w1600"
);
assert.strictEqual(
  utils.normalizeImageUrl("https://drive.google.com/uc?id=Uc_789&export=view", 1200),
  "https://drive.google.com/thumbnail?id=Uc_789&sz=w1200"
);
assert.strictEqual(
  utils.normalizeImageUrl("https://example.com/photo.jpg", 1200),
  "https://example.com/photo.jpg"
);
assert.strictEqual(
  utils.normalizeImageUrl("assets/demo/iphone-new-test.jpg", 1200),
  "assets/demo/iphone-new-test.jpg"
);

console.log("Drive image URL tests passed");
