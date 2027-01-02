/**
 * 手機商品型錄站 v3 — Google Apps Script 中繼程式
 *
 * 部署方式（白話版見 README）：
 * 1. 建一個 Google 試算表，擴充功能 → Apps Script，貼上這整份程式。
 * 2. 先執行一次 setup()，自動建「商品／訂單／會員／分類／店家設定」分頁與範例商品。
 * 3. 專案設定 → 指令碼屬性，新增：
 *    ADMIN_PASSWORD = 後台密碼（與 config.json 的 adminPassword 相同）
 *    LINE_CHANNEL_ID / LINE_CHANNEL_SECRET = LINE Login 頻道（有要用才填）
 * 4. 部署 → 新增部署作業 → 網頁應用程式：
 *    執行身分「我」、存取權「所有人」，複製網址填回 config.json 的 appsScriptUrl。
 *
 * 安全：試算表本身不要公開分享；證件資料不要放進試算表。
 */

var SHEETS = { products: '商品', orders: '訂單', members: '會員', settings: '店家設定' };
var PRODUCT_HEADERS = ['id', 'name_zh', 'name_th', 'name_vi', 'name_id', 'category',
  'price', 'stock', 'image', 'color', 'down', 'monthly', 'terms',
  'specs_zh', 'specs_th', 'specs_vi', 'specs_id', 'published', 'updatedAt'];
var ORDER_HEADERS = ['orderId', 'createdAt', 'memberId', 'memberName', 'phone',
  'itemsJson', 'total', 'pickupMethod', 'address', 'note', 'status',
  'contactMethod', 'pickupStoreId', 'pickupStoreName', 'statusUpdatedAt', 'idempotencyKey',
  'cashOnDelivery', 'installmentPeriods', 'installmentFeeType', 'installmentFeeValue',
  'installmentFeeAmount', 'installmentTotal', 'installmentSchedule'];
var MEMBER_HEADERS = ['memberId', 'lineUserId', 'displayName', 'phone',
  'address', 'createdAt', 'updatedAt'];
var CATEGORY_HEADERS = ['key', 'label_zh', 'label_th', 'label_vi', 'label_id'];
var STORE_SETTINGS_HEADERS = ['key', 'value'];
var PUBLIC_STORE_SETTING_KEYS = {
  storeName: true, storeNameEn: true, slogan: true, businessHours: true,
  lineOfficialId: true, phone: true, facebookUrl: true, address: true,
  mapUrl: true, mapQuery: true, currency: true,
  deliveryBody: true, installmentBody: true, repairBody: true, returnsBody: true,
  bannerText: true, bannerImage: true, bannerLink: true,
  repairShippingBody: true, installmentDocsBody: true,
  footerAdText: true, footerAdLink: true, footerAdLine: true,
  installmentMin: true, installmentMidTerms: true, installmentHigh: true,
  installmentHighTerms: true, installmentFeeType: true, installmentFeeValue: true,
  instagramUrl: true,
  customLink1Title: true, customLink1Url: true,
  customLink2Title: true, customLink2Url: true,
  hero1Tag: true, hero1Tab: true, hero1Title: true, hero1Desc: true, hero1Img: true,
  hero2Tag: true, hero2Tab: true, hero2Title: true, hero2Desc: true, hero2Img: true,
  hero3Tag: true, hero3Tab: true, hero3Title: true, hero3Desc: true, hero3Img: true,
  hero4Tag: true, hero4Tab: true, hero4Title: true, hero4Desc: true, hero4Img: true,
  hero5Tag: true, hero5Tab: true, hero5Title: true, hero5Desc: true, hero5Img: true
};
var STORE_SETTINGS_I18N_KEYS = {
  storeName: true, slogan: true, businessHours: true, deliveryBody: true,
  installmentBody: true, repairBody: true, returnsBody: true, bannerText: true,
  repairShippingBody: true, installmentDocsBody: true
};
var STORE_FOOTER_TEXT = '網站製作：椏法工作室 Yaffa Studio';
var STORE_FOOTER_LINK = 'https://yaffashop2016-dev.github.io/';

// ---------- 初始化 ----------
function setup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ensureSheet_(ss, SHEETS.products, PRODUCT_HEADERS);
  ensureSheet_(ss, SHEETS.orders, ORDER_HEADERS);
  ensureOrderHeaders_(ss.getSheetByName(SHEETS.orders));
  ensureSheet_(ss, SHEETS.members, MEMBER_HEADERS);
  ensureSheet_(ss, '分類', CATEGORY_HEADERS);
  ensureSheet_(ss, SHEETS.settings, STORE_SETTINGS_HEADERS);
  var sheet = ss.getSheetByName(SHEETS.products);
  if (sheet.getLastRow() < 2) {
    sheet.appendRow(['IP16P-256', 'iPhone 16 Pro 256GB', '', '', '', 'apple',
      36900, 8, '', '#3b3f4a', 6900, 1390, 24, '6.3 吋 · A18 Pro', '', '', '', true, new Date()]);
    sheet.appendRow(['AC-CASE01', '防摔保護殼（多型號）', '', '', '', 'accessory',
      490, 50, '', '#666666', 0, 0, 0, '軍規防摔', '', '', '', true, new Date()]);
  }
  var cat = ss.getSheetByName('分類');
  if (cat.getLastRow() < 2) {
    [['apple', 'Apple'], ['samsung', 'Samsung'], ['android', '其他 Android'],
     ['accessory', '配件']].forEach(function (r) { cat.appendRow([r[0], r[1], '', '', '']); });
  }
}
function ensureOrderColumn_(sheet, columnName) {
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  if (headers.indexOf(columnName) !== -1) return headers.indexOf(columnName) + 1;
  var column = sheet.getLastColumn() + 1;
  sheet.getRange(1, column).setValue(columnName);
  return column;
}

function ensureSheet_(ss, name, headers) {
  var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
  return sheet;
}
function sanitizePublicStoreSettings_(settings) {
  if (!settings || typeof settings !== 'object' || Array.isArray(settings)) {
    throw new Error('店家設定格式錯誤');
  }
  var clean = {};
  Object.keys(PUBLIC_STORE_SETTING_KEYS).forEach(function (key) {
    if (!Object.prototype.hasOwnProperty.call(settings, key)) return;
    var value = settings[key];
    if (STORE_SETTINGS_I18N_KEYS[key]) {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new Error(key + ' 格式錯誤');
      }
      var translations = {};
      ['zh-Hant', 'th', 'vi', 'id'].forEach(function (lang) {
        if (Object.prototype.hasOwnProperty.call(value, lang)) {
          if (typeof value[lang] !== 'string') throw new Error(key + ' 語系格式錯誤');
          translations[lang] = value[lang];
        }
      });
      clean[key] = translations;
      return;
    }
    if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') {
      throw new Error(key + ' 格式錯誤');
    }
    clean[key] = value;
  });
  clean.footerAdText = STORE_FOOTER_TEXT;
  clean.footerAdLink = STORE_FOOTER_LINK;
  return clean;
}
function getPublishedStoreSettings_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ensureSheet_(ss, SHEETS.settings, STORE_SETTINGS_HEADERS);
  if (sheet.getLastRow() < 2) return {};
  var rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getValues();
  for (var i = rows.length - 1; i >= 0; i--) {
    if (rows[i][0] === 'publishedConfig' && rows[i][1]) {
      return sanitizePublicStoreSettings_(JSON.parse(String(rows[i][1])));
    }
  }
  return {};
}
function savePublishedStoreSettings_(settings) {
  var incoming = sanitizePublicStoreSettings_(settings);
  var merged = Object.assign({}, getPublishedStoreSettings_(), incoming);
  merged.footerAdText = STORE_FOOTER_TEXT;
  merged.footerAdLink = STORE_FOOTER_LINK;
  var sheet = ensureSheet_(SpreadsheetApp.getActiveSpreadsheet(), SHEETS.settings, STORE_SETTINGS_HEADERS);
  var row = 0;
  if (sheet.getLastRow() >= 2) {
    var keys = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getValues();
    for (var i = keys.length - 1; i >= 0; i--) {
      if (keys[i][0] === 'publishedConfig') { row = i + 2; break; }
    }
  }
  if (row) {
    sheet.getRange(row, 1, 1, 2).setValues([['publishedConfig', JSON.stringify(merged)]]);
  } else {
    sheet.appendRow(['publishedConfig', JSON.stringify(merged)]);
  }
  return sanitizePublicStoreSettings_(merged);
}
function taipeiNow_() { return Utilities.formatDate(new Date(), 'Asia/Taipei', "yyyy-MM-dd'T'HH:mm:ss") + '+08:00'; }
function ensureOrderHeaders_(sheet) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(ORDER_HEADERS);
    return;
  }
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var missing = ORDER_HEADERS.filter(function (header) { return headers.indexOf(header) === -1; });
  if (missing.length) {
    sheet.getRange(1, sheet.getLastColumn() + 1, 1, missing.length).setValues([missing]);
  }
}
function normalizePhone_(value) {
  var phone = String(value == null ? '' : value).trim();
  var compact = phone.replace(/[\s-]/g, '');
  if (/^9\d{8}$/.test(compact)) return '0' + compact;
  if (/^09\d{8}$/.test(compact)) return compact;
  return phone;
}
function sheet_(name) {
  return SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
}
function rowsAsObjects_(sheet) {
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  return values.slice(1).filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var obj = {};
    headers.forEach(function (h, i) { obj[h] = r[i]; });
    return obj;
  });
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function checkAdmin_(password) {
  var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_PASSWORD');
  return !!expected && password === expected;
}
function updateInstallmentPayment_(orderId, period, paid) {
  if (typeof paid !== 'boolean') return { ok: false, error: '繳款狀態格式錯誤' };
  var orderSheet = sheet_(SHEETS.orders);
  ensureOrderHeaders_(orderSheet);
  var orderValues = orderSheet.getDataRange().getValues();
  if (orderValues.length < 2) return { ok: false, error: '找不到訂單' };
  var headers = orderValues[0];
  var orderIdColumn = headers.indexOf('orderId');
  var scheduleColumn = headers.indexOf('installmentSchedule');
  if (orderIdColumn < 0 || scheduleColumn < 0) return { ok: false, error: '訂單分期欄位不存在' };
  for (var r = 1; r < orderValues.length; r++) {
    if (String(orderValues[r][orderIdColumn]) !== String(orderId)) continue;
    var schedule;
    try {
      schedule = JSON.parse(String(orderValues[r][scheduleColumn] || '[]'));
    } catch (err) {
      return { ok: false, error: '分期明細格式錯誤' };
    }
    if (!Array.isArray(schedule)) return { ok: false, error: '分期明細格式錯誤' };
    var item = null;
    for (var i = 0; i < schedule.length; i++) {
      if (Number(schedule[i] && schedule[i].period) === Number(period)) {
        item = schedule[i];
        break;
      }
    }
    if (!item) return { ok: false, error: '找不到分期期別' };
    item.paid = paid;
    item.paidDate = paid ? Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd') : '';
    orderSheet.getRange(r + 1, scheduleColumn + 1).setValue(JSON.stringify(schedule));
    return {
      ok: true, orderId: orderId, period: Number(period),
      paid: paid, paidDate: item.paidDate, schedule: schedule
    };
  }
  return { ok: false, error: '找不到訂單' };
}

// ---------- 商品 ----------
function productRowToObject_(r) {
  function i18n(prefix) {
    var out = {};
    [['zh-Hant', '_zh'], ['th', '_th'], ['vi', '_vi'], ['id', '_id']].forEach(function (pair) {
      if (r[prefix + pair[1]]) out[pair[0]] = String(r[prefix + pair[1]]);
    });
    return out;
  }
  return {
    id: String(r.id), name: i18n('name'), category: String(r.category),
    price: Number(r.price) || 0, stock: Number(r.stock) || 0,
    image: String(r.image || ''), color: String(r.color || '#5a6b7a'),
    installment: { down: Number(r.down) || 0, monthly: Number(r.monthly) || 0, terms: Number(r.terms) || 0 },
    specs: i18n('specs'),
    published: r.published === true || String(r.published).toUpperCase() === 'TRUE'
  };
}
function getCatalog_() {
  var products = rowsAsObjects_(sheet_(SHEETS.products)).map(productRowToObject_);
  var categories = rowsAsObjects_(sheet_('分類')).map(function (r) {
    var label = {};
    [['zh-Hant', 'label_zh'], ['th', 'label_th'], ['vi', 'label_vi'], ['id', 'label_id']]
      .forEach(function (pair) { if (r[pair[1]]) label[pair[0]] = String(r[pair[1]]); });
    return { key: String(r.key), label: label };
  });
  return { categories: categories, products: products };
}
function saveCatalog_(catalog) {
  var sheet = sheet_(SHEETS.products);
  sheet.clearContents();
  sheet.appendRow(PRODUCT_HEADERS);
  (catalog.products || []).forEach(function (p) {
    function g(field, lang) { return (p[field] && p[field][lang]) || ''; }
    sheet.appendRow([p.id, g('name', 'zh-Hant'), g('name', 'th'), g('name', 'vi'), g('name', 'id'),
      p.category, p.price, p.stock, p.image || '', p.color || '',
      (p.installment || {}).down || 0, (p.installment || {}).monthly || 0, (p.installment || {}).terms || 0,
      g('specs', 'zh-Hant'), g('specs', 'th'), g('specs', 'vi'), g('specs', 'id'),
      p.published !== false, new Date()]);
  });
  var cat = sheet_('分類');
  cat.clearContents();
  cat.appendRow(CATEGORY_HEADERS);
  (catalog.categories || []).forEach(function (c) {
    cat.appendRow([c.key, (c.label || {})['zh-Hant'] || c.key,
      (c.label || {}).th || '', (c.label || {}).vi || '', (c.label || {}).id || '']);
  });
}

// ---------- 訂單 ----------
function createOrder_(order) {
  var sheet = sheet_(SHEETS.orders);
  ensureOrderHeaders_(sheet);
  ['installmentPeriods', 'installmentFeeType', 'installmentFeeValue',
    'installmentFeeAmount', 'installmentTotal', 'installmentSchedule'].forEach(function (name) {
    ensureOrderColumn_(sheet, name);
  });
  if (order.idempotencyKey) { var dup = rowsAsObjects_(sheet).filter(function (r) { return String(r.idempotencyKey) === String(order.idempotencyKey); })[0]; if (dup) return { orderId: dup.orderId, duplicate: true }; } var existingIds = rowsAsObjects_(sheet).map(function (r) { return String(r.orderId); }); while (existingIds.indexOf(String(order.orderId)) >= 0) order.orderId = String(order.orderId) + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
  var installmentSchedule = order.installmentSchedule || [];
  if (typeof installmentSchedule === 'string') {
    try { installmentSchedule = JSON.parse(installmentSchedule); } catch (e) { installmentSchedule = []; }
  }
  if (!Array.isArray(installmentSchedule)) installmentSchedule = [];
  var phone = normalizePhone_(order.phone);
  order.cashOnDelivery = order.cashOnDelivery === true;
  sheet.appendRow([order.orderId, order.createdAt, order.memberId || '',
    order.memberName, phone, JSON.stringify(order.items || []),
    order.total, order.pickupMethod, order.address || '', order.note || '',
    order.status || '新訂單', order.contactMethod || '',
    order.pickupStoreId || '', order.pickupStoreName || '', '', '',
    order.cashOnDelivery, Number(order.installmentPeriods) || 0,
    order.installmentFeeType || '', Number(order.installmentFeeValue) || 0,
    Number(order.installmentFeeAmount) || 0, Number(order.installmentTotal) || 0,
    JSON.stringify(installmentSchedule)]);
  sheet.getRange(sheet.getLastRow(), 5).setNumberFormat('@').setValue(phone);
  return order;
}
function myOrders_(memberId) {
  return rowsAsObjects_(sheet_(SHEETS.orders))
    .filter(function (o) {
      return memberId && String(o.memberId) === String(memberId);
    })
    .map(function (o) {
      o.phone = normalizePhone_(o.phone);
      o.items = JSON.parse(o.itemsJson || '[]');
      delete o.itemsJson;
      return o;
    })
    .reverse();
}

// ---------- 會員 ----------
function saveMember_(member) {
  var sheet = sheet_(SHEETS.members);
  var rows = rowsAsObjects_(sheet);
  var idx = -1;
  rows.forEach(function (r, i) {
    if (String(r.memberId) === String(member.memberId)) idx = i;
  });
  var now = new Date();
  var phone = normalizePhone_(member.phone);
  var existingDisplayName = idx >= 0 ? String(rows[idx].displayName || '') : '';
  var displayName = member.updateDisplayName === true
    ? String(member.displayName || existingDisplayName)
    : (existingDisplayName || String(member.displayName || ''));
  var row = [member.memberId, member.lineUserId || '', displayName,
    phone, member.address || '',
    idx >= 0 ? rows[idx].createdAt : now, now];
  if (idx >= 0) {
    sheet.getRange(idx + 2, 1, 1, MEMBER_HEADERS.length).setValues([row]);
    sheet.getRange(idx + 2, 4).setNumberFormat('@').setValue(normalizePhone_(phone));
  } else {
    sheet.appendRow(row);
    sheet.getRange(sheet.getLastRow(), 4).setNumberFormat('@').setValue(phone);
  }
  member.displayName = displayName;
  return member;
}
function findMember_(memberId) {
  var rows = rowsAsObjects_(sheet_(SHEETS.members));
  for (var i = 0; i < rows.length; i++) {
    if (String(rows[i].memberId) === String(memberId)) return rows[i];
  }
  return null;
}

// LINE Login：前端拿到 code 後送來這裡換 token（secret 只放指令碼屬性）

function googleLogin_(credential) {
  // 用 Google tokeninfo 驗證 ID token；GOOGLE_CLIENT_ID 指令碼屬性有設就核對 aud
  var res = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(credential),
    { muteHttpExceptions: true });
  var info = JSON.parse(res.getContentText());
  if (!info.sub) throw new Error('Google 登入驗證失敗');
  var expected = PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID');
  if (expected && info.aud !== expected) throw new Error('Google Client ID 不符');
  var member = {
    memberId: 'google-' + info.sub, provider: 'google', googleSub: info.sub,
    email: info.email || '', displayName: info.name || '', phone: '', address: '',
    updateDisplayName: true
  };
  return saveMember_(member);
}

function lineLogin_(code, redirectUri) {
  var props = PropertiesService.getScriptProperties();
  var res = UrlFetchApp.fetch('https://api.line.me/oauth2/v2.1/token', {
    method: 'post',
    payload: {
      grant_type: 'authorization_code',
      code: code,
      redirect_uri: redirectUri,
      client_id: props.getProperty('LINE_CHANNEL_ID'),
      client_secret: props.getProperty('LINE_CHANNEL_SECRET')
    },
    muteHttpExceptions: true
  });
  var token = JSON.parse(res.getContentText());
  if (!token.access_token) throw new Error('LINE 登入失敗');
  var profileRes = UrlFetchApp.fetch('https://api.line.me/v2/profile', {
    headers: { Authorization: 'Bearer ' + token.access_token }
  });
  var profile = JSON.parse(profileRes.getContentText());
  var member = findMember_('line-' + profile.userId) || {
    memberId: 'line-' + profile.userId,
    lineUserId: profile.userId,
    displayName: profile.displayName,
    phone: '', address: ''
  };
  member.displayName = profile.displayName;
  member.updateDisplayName = true;
  saveMember_(member);
  return member;
}

// ---------- 入口 ----------
function doGet(e) {
  var action = (e.parameter || {}).action || 'products';
  try {
    if (action === 'health') return json_({ ok: true });
    if (action === 'products') return json_({ ok: true, catalog: getCatalog_() });
    if (action === 'getPublishedSettings') return json_({ ok: true, settings: getPublishedStoreSettings_() || {} });
    if (action === 'myOrders') {
      return json_({ ok: true, orders: myOrders_(e.parameter.memberId, e.parameter.phone) });
    }
    return json_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var body = JSON.parse(e.postData.contents || '{}');
    if (body.action === 'saveProducts') {
      if (!checkAdmin_(body.password)) return json_({ ok: false, error: '後台密碼不正確' });
      saveCatalog_(body.catalog);
      return json_({ ok: true });
    }
    if (body.action === 'publishStoreSettings') {
      if (!checkAdmin_(body.password)) return json_({ ok: false, error: '後台密碼不正確' });
      return json_({ ok: true, settings: savePublishedStoreSettings_(body.settings) });
    }
    if (body.action === 'createOrder') {
      return json_({ ok: true, order: createOrder_(body.order) });
    }
    if (body.action === 'listOrders') {
      if (!checkAdmin_(body.password)) return json_({ ok: false, error: '後台密碼不正確' });
      ensureOrderHeaders_(sheet_(SHEETS.orders));
      var orders = rowsAsObjects_(sheet_(SHEETS.orders)).map(function (o) {
        o.phone = normalizePhone_(o.phone);
        o.items = JSON.parse(o.itemsJson || '[]');
        delete o.itemsJson;
        return o;
      });
      return json_({ ok: true, orders: orders });
    }
    if (body.action === 'updateOrderStatus') {
      if (!checkAdmin_(body.password)) return json_({ ok: false, error: '後台密碼不正確' });
      var allowedStatuses = ['新訂單', '已出貨', '已完成', '已取消'];
      if (allowedStatuses.indexOf(body.status) === -1) {
        return json_({ ok: false, error: '不支援的訂單狀態' });
      }
      var orderSheet = sheet_(SHEETS.orders);
      ensureOrderHeaders_(orderSheet);
      var orderValues = orderSheet.getDataRange().getValues();
      if (orderValues.length < 2) return json_({ ok: false, error: '找不到訂單' });
      var orderHeaders = orderValues[0];
      var orderIdColumn = orderHeaders.indexOf('orderId') + 1;
      var statusColumn = orderHeaders.indexOf('status') + 1; var statusUpdatedAtColumn = orderHeaders.indexOf('statusUpdatedAt') + 1;
      if (!orderIdColumn || !statusColumn) return json_({ ok: false, error: '訂單欄位不存在' });
      for (var r = 1; r < orderValues.length; r++) {
        if (String(orderValues[r][orderIdColumn - 1]) === String(body.orderId)) {
          orderSheet.getRange(r + 1, statusColumn).setValue(body.status); if (statusUpdatedAtColumn) orderSheet.getRange(r + 1, statusUpdatedAtColumn).setValue(taipeiNow_());
          return json_({ ok: true, orderId: body.orderId, status: body.status });
        }
      }
      return json_({ ok: false, error: '找不到訂單' });
    }
    if (body.action === 'updateInstallmentPayment') {
      if (!checkAdmin_(body.password)) return json_({ ok: false, error: '後台密碼不正確' });
      var period = Number(body.period);
      if (!isFinite(period) || period < 1 || Math.floor(period) !== period) {
        return json_({ ok: false, error: '分期期別格式錯誤' });
      }
      var lock = LockService.getScriptLock();
      lock.waitLock(30000);
      try {
        return json_(updateInstallmentPayment_(body.orderId, period, body.paid));
      } finally {
        lock.releaseLock();
      }
    }
    if (body.action === 'saveMember') {
      return json_({ ok: true, member: saveMember_(body.member) });
    }
    if (body.action === 'checkAdmin') {
      return json_({ ok: checkAdmin_(body.password) });
    }
    if (body.action === 'translateTexts') {
      if (!checkAdmin_(body.password)) return json_({ ok: false, error: '密碼錯誤' });
      return json_(translateTexts_(body.items));
    }
    if (body.action === 'googleLogin') {
      return json_({ ok: true, member: googleLogin_(body.credential) });
    }
    if (body.action === 'lineLogin') {
      return json_({ ok: true, member: lineLogin_(body.code, body.redirectUri) });
    }
    return json_({ ok: false, error: 'unknown action' });
  } catch (err) {
    return json_({ ok: false, error: String(err) });
  }
}

function translateTexts_(items) {
  var allowed = { th: true, vi: true, id: true };
  var list = Array.isArray(items) ? items.slice(0, 60) : [];
  var results = list.map(function (it) {
    var text = String((it && it.text) || "").slice(0, 2000);
    var lang = String((it && it.lang) || "");
    if (!text.trim() || !allowed[lang]) return { ok: false, error: "參數錯誤" };
    try { return { ok: true, text: LanguageApp.translate(text, "zh-TW", lang) }; }
    catch (err) { return { ok: false, error: String((err && err.message) || err) }; }
  });
  return { ok: true, results: results };
}
