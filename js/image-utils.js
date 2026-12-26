(function (root) {
  "use strict";

  function driveFileId(value) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return "";

    var match = raw.match(/\/file\/d\/([A-Za-z0-9_-]+)/);
    if (match) return match[1];

    match = raw.match(/[?&](?:id|fileId)=([A-Za-z0-9_-]+)/);
    if (match) return match[1];

    return "";
  }

  function normalizeImageUrl(value, size) {
    var raw = String(value == null ? "" : value).trim();
    if (!raw) return "";
    var id = driveFileId(raw);
    if (!id) return raw;
    var width = Number(size) > 0 ? Number(size) : 1200;
    return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(id) + "&sz=w" + width;
  }

  root.CatalogImageUtils = {
    driveFileId: driveFileId,
    normalizeImageUrl: normalizeImageUrl
  };
})(typeof window !== "undefined" ? window : globalThis);
