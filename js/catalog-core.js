// ============================================================
// 型錄核心邏輯（前台與後台共用，也可被 Node 測試載入）
// ============================================================
(function (global) {
  "use strict";

  var LANGS = ["zh-Hant", "th", "vi", "id"];

  // 多語欄位：舊版單語字串自動轉成 { "zh-Hant": 字串 }，不遺失
  function normalizeI18nField(value) {
    var out = {};
    if (typeof value === "string") {
      if (value.trim()) out["zh-Hant"] = value.trim();
    } else if (value && typeof value === "object") {
      LANGS.forEach(function (lang) {
        if (typeof value[lang] === "string" && value[lang].trim()) {
          out[lang] = value[lang].trim();
        }
      });
    }
    return out;
  }
  // 取目前語系文字，沒填自動備援繁中，再沒有取任一有填的，不空白
  function localize(value, lang) {
    if (typeof value === "string") return value;
    if (!value || typeof value !== "object") return "";
    if (value[lang]) return value[lang];
    if (value["zh-Hant"]) return value["zh-Hant"];
    for (var i = 0; i < LANGS.length; i++) {
      if (value[LANGS[i]]) return value[LANGS[i]];
    }
    return "";
  }
  function normalizePublishedStoreSettings(settings) {
    if (settings == null) return {};
    if (typeof settings !== "object" || Array.isArray(settings)) {
      throw new Error("公開店家設定格式錯誤");
    }
    return settings;
  }
  function normalizeInstallmentFeeSettings(settings) {
    settings = settings || {};
    var value = Number(settings.installmentFeeValue);
    return {
      installmentFeeType: settings.installmentFeeType === "fixed" ? "fixed" : "percent",
      installmentFeeValue: isFinite(value) && value >= 0 ? value : 0
    };
  }
  function calculateInstallment(baseTotal, periods, feeType, feeValue) {
    var total = Math.max(0, Math.round(Number(baseTotal) || 0));
    var rawCount = Number(periods);
    var count = isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
    var normalizedFee = normalizeInstallmentFeeSettings({
      installmentFeeType: feeType,
      installmentFeeValue: feeValue
    });
    if (count < 1) {
      return { feeAmount: 0, totalWithFee: total, installmentAmount: 0, finalInstallmentAmount: 0 };
    }
    var feeAmount = normalizedFee.installmentFeeType === "percent"
      ? Math.round(total * normalizedFee.installmentFeeValue / 100)
      : Math.round(normalizedFee.installmentFeeValue);
    var totalWithFee = total + feeAmount;
    return {
      feeAmount: feeAmount,
      totalWithFee: totalWithFee,
      installmentAmount: Math.floor(totalWithFee / count),
      finalInstallmentAmount: totalWithFee - Math.floor(totalWithFee / count) * (count - 1)
    };
  }
  function installmentSchedule(baseDate, periods, totalWithFee) {
    var rawCount = Number(periods);
    var count = isFinite(rawCount) && rawCount > 0 ? Math.floor(rawCount) : 0;
    if (count < 1) return [];
    var match = String(baseDate || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!match) throw new Error("分期下單日期格式錯誤");
    var year = Number(match[1]);
    var month = Number(match[2]) - 1;
    var originalDay = Number(match[3]);
    var source = new Date(Date.UTC(year, month, originalDay));
    if (source.getUTCFullYear() !== year || source.getUTCMonth() !== month ||
        source.getUTCDate() !== originalDay) {
      throw new Error("分期下單日期格式錯誤");
    }
    var total = Math.max(0, Math.round(Number(totalWithFee) || 0));
    var regularAmount = Math.floor(total / count);
    return Array.from({ length: count }, function (_, index) {
      var dueMonth = month + index + 1;
      var dueYear = year + Math.floor(dueMonth / 12);
      dueMonth %= 12;
      var lastDay = new Date(Date.UTC(dueYear, dueMonth + 1, 0)).getUTCDate();
      var dueDate = new Date(Date.UTC(dueYear, dueMonth, Math.min(originalDay, lastDay)));
      var dateText = dueDate.getUTCFullYear() + "-" +
        String(dueDate.getUTCMonth() + 1).padStart(2, "0") + "-" +
        String(dueDate.getUTCDate()).padStart(2, "0");
      return {
        period: index + 1,
        dueDate: dateText,
        amount: index === count - 1 ? total - regularAmount * (count - 1) : regularAmount,
        paid: false,
        paidDate: ""
      };
    });
  }
  function i18nSearchText(value) {
    if (typeof value === "string") return value;
    if (!value || typeof value !== "object") return "";
    return LANGS.map(function (l) { return value[l] || ""; }).join(" ");
  }

  function storeSettingValue(config, published, key, fallback) {
    if (published && Object.prototype.hasOwnProperty.call(published, key)) {
      return published[key];
    }
    return (config && config[key]) || fallback;
  }

  function normalizeProduct(p) {
    p = p || {};
    var ins = p.installment || {};
    return {
      id: String(p.id || "").trim(),
      name: normalizeI18nField(p.name),
      category: String(p.category || "").trim(),
      price: Number(p.price) || 0,
      stock: Number(p.stock) || 0,
      color: String(p.color || "#5a6b7a"),
      image: String(p.image || "").trim(),
      tags: String(p.tags || "").trim(),
      installment: {
        down: Number(ins.down) || 0,
        monthly: Number(ins.monthly) || 0,
        terms: Number(ins.terms) || 0
      },
      specs: normalizeI18nField(p.specs),
      published: p.published !== false
    };
  }

  // 接受 {categories, products} 或純 products 陣列兩種格式
  function normalizeCatalog(data) {
    var categories = [];
    var products = [];
    if (Array.isArray(data)) {
      products = data;
    } else if (data && typeof data === "object") {
      categories = Array.isArray(data.categories) ? data.categories : [];
      products = Array.isArray(data.products) ? data.products : [];
    }
    products = products.map(normalizeProduct);
    var seen = {};
    categories = categories
      .map(function (c) {
        if (typeof c === "string") return { key: c, label: normalizeI18nField(c) };
        return { key: String((c && c.key) || "").trim(), label: normalizeI18nField(c && c.label) };
      })
      .filter(function (c) {
        if (!c.key || c.key === "all" || seen[c.key]) return false;
        seen[c.key] = true;
        if (!Object.keys(c.label).length) c.label = { "zh-Hant": c.key };
        return true;
      });
    // 商品用到的分類若不在清單裡，自動補上
    products.forEach(function (p) {
      if (p.category && !seen[p.category]) {
        seen[p.category] = true;
        categories.push({ key: p.category, label: { "zh-Hant": p.category } });
      }
    });
    return { categories: categories, products: products };
  }

  // 回傳錯誤訊息陣列，空陣列 = 通過。existingIds 不含正在編輯的那件。
  function validateProduct(p, existingIds) {
    var errors = [];
    if (!p.id) errors.push("編號必填");
    if (p.id && existingIds.indexOf(p.id) !== -1) errors.push("編號不可重複：" + p.id);
    var zhName = typeof p.name === "string" ? p.name : (p.name || {})["zh-Hant"];
    if (!zhName) errors.push("名稱（繁體中文）必填");
    if (!p.category) errors.push("分類必填");
    [["現金價", p.price], ["庫存", p.stock],
     ["分期首付", p.installment.down], ["分期月付", p.installment.monthly],
     ["分期期數", p.installment.terms]].forEach(function (pair) {
      var v = pair[1];
      if (typeof v !== "number" || isNaN(v) || v < 0 || Math.floor(v) !== v) {
        errors.push(pair[0] + "必須是 0 以上的整數");
      }
    });
    if (p.image && !/^https?:\/\//i.test(p.image)) {
      errors.push("圖片網址需以 http:// 或 https:// 開頭，或留空");
    }
    return errors;
  }

  function publishedProducts(products) {
    return products.filter(function (p) { return p.published !== false; });
  }

  function filterProducts(products, keyword, category) {
    var kw = String(keyword || "").trim().toLowerCase();
    return products.filter(function (p) {
      if (category && category !== "all" && p.category !== category) return false;
      if (kw && (i18nSearchText(p.name) + " " + p.id + " " + i18nSearchText(p.specs)).toLowerCase().indexOf(kw) === -1) return false;
      return true;
    });
  }

  function duplicateProduct(product, existingIds) {
    var copy = normalizeProduct(JSON.parse(JSON.stringify(product)));
    var base = copy.id + "-COPY";
    var id = base;
    var n = 2;
    while (existingIds.indexOf(id) !== -1) { id = base + n; n++; }
    copy.id = id;
    LANGS.forEach(function (l) {
      if (copy.name[l]) copy.name[l] = copy.name[l] + "（複製）";
    });
    copy.published = false; // 複製出來先下架，確認後再上架
    return copy;
  }

  // UTF-8 安全的 base64（GitHub API 需要）
  function toBase64Utf8(text) {
    if (typeof Buffer !== "undefined") return Buffer.from(text, "utf8").toString("base64");
    var bytes = new TextEncoder().encode(text);
    var bin = "";
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  // ---------- 訂單與會員（v3 Google 串接） ----------
  function normalizePhone(value) {
    var phone = String(value == null ? "" : value).trim();
    var compact = phone.replace(/[\s-]/g, "");
    if (/^9\d{8}$/.test(compact)) return "0" + compact;
    if (/^09\d{8}$/.test(compact)) return compact;
    return phone;
  }
  function formatTaipeiDateTime(value) {
    if (value == null || value === "") return "";
    var date = value instanceof Date ? value : new Date(value);
    if (isNaN(date.getTime())) return "";
    var parts = {};
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Taipei",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date).forEach(function (part) {
      if (part.type !== "literal") parts[part.type] = part.value;
    });
    return parts.year + "-" + parts.month + "-" + parts.day + "T" +
      parts.hour + ":" + parts.minute + ":" + parts.second + "+08:00";
  }
  function formatTaipeiDate(value) {
    return formatTaipeiDateTime(value).slice(0, 10);
  }
  function parseInstallmentSchedule(value) {
    var schedule = value;
    if (typeof schedule === "string") {
      try { schedule = JSON.parse(schedule); } catch (e) { return null; }
    }
    if (!Array.isArray(schedule) || !schedule.length || schedule.some(function (item) {
      return !item || typeof item !== "object" || !isFinite(Number(item.period)) ||
        !/^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate || ""));
    })) return null;
    return schedule.slice().sort(function (a, b) { return Number(a.period) - Number(b.period); });
  }
  function summarizeInstallmentOrder(order, today) {
    order = order || {};
    var periods = Number(order.installmentPeriods);
    if (!isFinite(periods) || periods < 1) return null;
    var schedule = parseInstallmentSchedule(order.installmentSchedule);
    if (!schedule) return null;
    var totalPeriods = Math.floor(periods);
    var paidPeriods = 0;
    var paidAmount = 0;
    var next = null;
    var hasOverdue = false;
    var todayText = today || formatTaipeiDate(Date.now());
    schedule.forEach(function (item) {
      var isPaid = item.paid === true || String(item.paid || "").toUpperCase() === "TRUE";
      if (isPaid) {
        paidPeriods++;
        paidAmount += Number(item.amount) || 0;
      } else {
        if (!next) next = item;
        if (/^\d{4}-\d{2}-\d{2}$/.test(String(item.dueDate)) && item.dueDate < todayText) {
          hasOverdue = true;
        }
      }
    });
    var total = Number(order.installmentTotal);
    if (!isFinite(total) || total < 0) total = Number(order.total) || 0;
    return {
      schedule: schedule,
      paidPeriods: paidPeriods,
      totalPeriods: totalPeriods,
      paidAmount: paidAmount,
      remainingAmount: Math.max(0, total - paidAmount),
      nextDueDate: next ? String(next.dueDate) : "",
      nextAmount: next ? Number(next.amount) || 0 : 0,
      hasOverdue: hasOverdue,
      paidOff: paidPeriods >= totalPeriods
    };
  }
  function validateCheckout(info) {
    var errors = [];
    info = info || {};
    if (!String(info.name || "").trim()) errors.push("姓名必填");
    var phone = String(info.phone || "").replace(/[\s-]/g, "");
    if (!/^09\d{8}$/.test(phone) && !/^\+?\d{8,15}$/.test(phone)) {
      errors.push("電話格式不正確");
    }
    if (info.contactMethod !== "phone" && info.contactMethod !== "line") {
      errors.push("請選擇聯絡方式");
    }
    if (["store", "sevenEleven", "family", "delivery", "convenience"].indexOf(info.pickupMethod) === -1) {
      errors.push("請選擇配送方式");
    }
    if (info.pickupMethod === "delivery" && !String(info.address || "").trim()) {
      errors.push("宅配請填寫地址");
    }
    if (["sevenEleven", "family", "convenience"].indexOf(info.pickupMethod) !== -1) {
      if (!/^\d{6}$/.test(String(info.pickupStoreId || "").trim())) errors.push("超商取貨請填 6 碼取件門市店號");
      if (!String(info.pickupStoreName || "").trim()) errors.push("超商取貨請填取件門市店名");
    }
    return errors;
  }
  function buildOrder(member, cartEntries, info, now) {
    info = info || {};
    var items = cartEntries.map(function (e) {
      return {
        id: e.product.id,
        name: localize(e.product.name, "zh-Hant"),
        price: e.product.price,
        qty: e.qty,
        subtotal: e.product.price * e.qty
      };
    });
    var total = items.reduce(function (sum, i) { return sum + i.subtotal; }, 0);
    var feeSettings = normalizeInstallmentFeeSettings(info);
    var rawPeriods = Number(info.installmentPeriods);
    var periods = isFinite(rawPeriods) && rawPeriods > 0 ? Math.floor(rawPeriods) : 0;
    var installment = calculateInstallment(
      total, periods, feeSettings.installmentFeeType, feeSettings.installmentFeeValue
    );
    var createdAt = formatTaipeiDateTime(now || Date.now());
    return {
      orderId: 'ORD' + (now || Date.now()) + '-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      createdAt: createdAt,
      memberId: (member && member.memberId) || "",
      memberName: String(info.name || "").trim(),
      phone: normalizePhone(info.phone),
      contactMethod: info.contactMethod || "",
      items: items,
      total: total,
      installmentPeriods: periods,
      installmentFeeType: feeSettings.installmentFeeType,
      installmentFeeValue: feeSettings.installmentFeeValue,
      installmentFeeAmount: installment.feeAmount,
      installmentTotal: installment.totalWithFee,
      installmentSchedule: installmentSchedule(
        createdAt.slice(0, 10), periods, installment.totalWithFee
      ),
      pickupMethod: info.pickupMethod || "",
      address: String(info.address || "").trim(),
      pickupStoreId: String(info.pickupStoreId || "").trim(),
      pickupStoreName: String(info.pickupStoreName || "").trim(),
      cashOnDelivery: info.cashOnDelivery === true,
      note: String(info.note || "").trim(),
      status: "新訂單"
    };
  }
  // 會員資料合併：新填的覆蓋舊的，空值不覆蓋（寄件資料自動帶入用）
  function mergeMember(oldMember, patch) {
    var out = Object.assign({}, oldMember || {});
    Object.keys(patch || {}).forEach(function (k) {
      if (patch[k] !== "" && patch[k] != null) {
        out[k] = k === "phone" ? normalizePhone(patch[k]) : patch[k];
      }
    });
    return out;
  }

  function normalizeOrderStatus(status) {
    var value = String(status == null ? "" : status).trim();
    return value || "新訂單";
  }
  function filterOrdersByStatus(orders, status) {
    var selected = status == null ? "" : String(status).trim();
    return (orders || []).filter(function (order) {
      var orderStatus = normalizeOrderStatus(order.status);
      return !selected || selected === "全部" || orderStatus === selected;
    });
  }
  function isNewOrder(order) {
    return normalizeOrderStatus(order && order.status) === "新訂單";
  }


  // 賣貨便匯入列：只店取＋取貨付款、代收 55～20,000、需 6 碼門市店號
  function myshipRows(orders, shippingFee) {
    var fee = shippingFee == null ? 0 : shippingFee;
    var rows = [], skipped = [];
    (orders || []).filter(isNewOrder).forEach(function (o) {
      var status = normalizeOrderStatus(o.status);
      if (status !== "新訂單") return;
      var total = Number(o.total) || 0;
      var reason = "";
      var cashOnDelivery = o.cashOnDelivery === true ||
        String(o.cashOnDelivery || "").toUpperCase() === "TRUE";
      var hasInstallments = Number(o.installmentPeriods) > 0;
      var collectOnDelivery = cashOnDelivery && !hasInstallments;
      var cod = collectOnDelivery ? total + fee : 0;
      if (["convenience", "sevenEleven"].indexOf(o.pickupMethod) === -1) reason = "賣貨便匯出僅支援 7-ELEVEN 取貨";
      else if (!/^\d{6}$/.test(String(o.pickupStoreId || ""))) reason = "缺 6 碼取件門市店號";
      else if (collectOnDelivery && (cod < 55 || cod > 20000)) reason = "代收總額 " + cod + " 超出 55～20,000";
      if (reason) { skipped.push({ orderId: o.orderId, reason: reason }); return; }
      var items = o.items || [];
      if (typeof items === "string") { try { items = JSON.parse(items); } catch (e) { items = []; } }
      rows.push({
        "*取件人姓名": o.memberName || "", "*取件人手機": normalizePhone(o.phone),
        "*取件門市": String(o.pickupStoreId), "*溫層": "常溫",
        "*商品": items.map(function (i) { return i.name + " x" + i.qty; }).join("、").slice(0, 60),
        "*訂單金額": collectOnDelivery ? total : 0, "*運費金額": collectOnDelivery ? fee : 0,
        "買家下訂日期": formatTaipeiDate(o.createdAt).replace(/-/g, "/"),
        "商品備註": ((o.pickupStoreName || "") + (o.note ? " " + o.note : "")).slice(0, 200),
        "其他資訊 (FB/LINE/IG帳號)": ""
      });
    });
    return { rows: rows, skipped: skipped };
  }
  var api = {
    LANGS: LANGS,
    normalizeI18nField: normalizeI18nField,
    localize: localize,
    normalizePublishedStoreSettings: normalizePublishedStoreSettings,
    normalizeInstallmentFeeSettings: normalizeInstallmentFeeSettings,
    calculateInstallment: calculateInstallment,
    installmentSchedule: installmentSchedule,
    storeSettingValue: storeSettingValue,
    normalizeProduct: normalizeProduct,
    normalizeCatalog: normalizeCatalog,
    validateProduct: validateProduct,
    publishedProducts: publishedProducts,
    filterProducts: filterProducts,
    duplicateProduct: duplicateProduct,
    toBase64Utf8: toBase64Utf8,
    validateCheckout: validateCheckout,
    buildOrder: buildOrder,
    mergeMember: mergeMember,
    normalizePhone: normalizePhone,
    formatTaipeiDateTime: formatTaipeiDateTime,
    formatTaipeiDate: formatTaipeiDate,
    parseInstallmentSchedule: parseInstallmentSchedule,
    summarizeInstallmentOrder: summarizeInstallmentOrder,
    normalizeOrderStatus: normalizeOrderStatus,
    filterOrdersByStatus: filterOrdersByStatus,
    isNewOrder: isNewOrder,
    myshipRows: myshipRows
  };
  global.CatalogCore = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
