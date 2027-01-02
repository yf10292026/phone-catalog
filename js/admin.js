// ============================================================
// 型錄後台 v3：商品上架下架、店家設定、匯入匯出、發布到 Google 試算表
// 不用 GitHub token；後台有簡單密碼保護。
// ============================================================
(function () {
  "use strict";
  if (!document.getElementById("adminApp")) return;
  var core = window.CatalogCore;
  var $ = function (id) { return document.getElementById(id); };
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  var adminLang = localStorage.getItem("admin-lang") || "zh-Hant";
  function at(key) {
    var dict = window.ADMIN_I18N[adminLang] || window.ADMIN_I18N["zh-Hant"];
    return dict[key] || window.ADMIN_I18N["zh-Hant"][key] || key;
  }
  function loc(value) { return core.localize(value, adminLang); }
  var LANG_LABELS = { "zh-Hant": "繁體中文", th: "ไทย", vi: "Tiếng Việt", id: "Bahasa Indonesia" };

  // 多語欄位輸入組：繁中必填、其他選填
  function buildLangFields(containerId, fieldName, value, textarea) {
    var box = $(containerId);
    if (!box) return;
    var v = core.normalizeI18nField(value);
    box.innerHTML = core.LANGS.map(function (lang) {
      var name = fieldName + "_" + lang;
      var input = textarea
        ? '<textarea name="' + name + '">' + esc(v[lang] || "") + "</textarea>"
        : '<input name="' + name + '" value="' + esc(v[lang] || "") + '">';
      return "<label>" + LANG_LABELS[lang] + input + "</label>";
    }).join("");
  }
  function readLangFields(form, fieldName) {
    var out = {};
    core.LANGS.forEach(function (lang) {
      var el = form.elements[fieldName + "_" + lang];
      if (el && el.value.trim()) out[lang] = el.value.trim();
    });
    return out;
  }
  // 一鍵帶入翻譯草稿：把繁中複製到還沒填的其他語系（不是翻譯）
  function copyZhDraft(form, fields) {
    var jobs = [];
    fields.forEach(function (f) {
      var zh = form.elements[f + "_zh-Hant"];
      if (!zh || !zh.value.trim()) return;
      ["th", "vi", "id"].forEach(function (lang) {
        var el = form.elements[f + "_" + lang];
        if (el && !el.value.trim()) jobs.push({ el: el, text: zh.value.trim(), lang: lang });
      });
    });
    if (!jobs.length) { notice("沒有可帶入的空白語系欄位。"); return; }
    openConfirmModal({ title: "一鍵翻譯帶入", message: "將把繁中自動翻譯成泰文、越南文、印尼文，填入 " + jobs.length + " 個空白欄位。只填空白欄，已有內容不會被覆蓋；翻譯後、儲存前可檢查修改。提醒：機器翻譯僅供草稿，譯文品質還是建議母語者校對。", confirmText: "開始翻譯", cancelText: "先不要", onConfirm: function () {
      var btns = [$("copyDraftProductBtn"), $("copyDraftStoreBtn")].filter(Boolean);
      btns.forEach(function (b) { b.disabled = true; });
      notice("翻譯中…共 " + jobs.length + " 欄，請稍候，不要關閉頁面。");
      fetch(gasUrl(), { method: "POST", headers: { "Content-Type": "text/plain" }, body: JSON.stringify({ action: "translateTexts", password: sessionStorage.getItem("admin-password") || "", items: jobs.map(function (j) { return { text: j.text, lang: j.lang }; }) }) })
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res || !res.ok || !Array.isArray(res.results)) throw new Error((res && res.error) || "翻譯失敗");
          var ok = 0, fail = 0;
          res.results.forEach(function (r, i) { if (r && r.ok && r.text && !jobs[i].el.value.trim()) { jobs[i].el.value = r.text; ok++; } else fail++; });
          notice("翻譯完成：成功 " + ok + " 欄" + (fail ? "，失敗 " + fail + " 欄（失敗欄位保持空白，可再試一次）" : "") + "。譯文品質還是建議母語者校對，檢查後再儲存。");
        })
        .catch(function (err) { notice("翻譯失敗：" + err.message + "（欄位未更動）"); })
        .finally(function () { btns.forEach(function (b) { b.disabled = false; }); });
    } });
  }
  function applyAdminLang() {
    document.documentElement.lang = adminLang;
    document.title = at("title");
    document.querySelectorAll("[data-at]").forEach(function (el) {
      el.textContent = at(el.getAttribute("data-at"));
    });
    document.querySelectorAll("[data-at-ph]").forEach(function (el) {
      el.placeholder = at(el.getAttribute("data-at-ph"));
    });
    $("adminLang").value = adminLang;
  }

  var catalog = core.normalizeCatalog({ categories: [], products: [] });
  var FOOTER_AD_TEXT = "網站製作：椏法工作室 Yaffa Studio";
  var FOOTER_AD_LINK = "https://yaffashop2016-dev.github.io/";
  var PUBLIC_STORE_KEYS = [
    "storeName", "storeNameEn", "slogan", "businessHours", "lineOfficialId", "phone",
    "facebookUrl", "address", "mapUrl", "mapQuery", "currency", "deliveryBody",
    "installmentBody", "repairBody", "returnsBody", "bannerText", "bannerImage",
    "bannerLink", "repairShippingBody", "installmentDocsBody", "footerAdText",
    "footerAdLink", "footerAdLine", "installmentMin", "installmentMidTerms",
    "installmentHigh", "installmentHighTerms", "installmentFeeType",
    "installmentFeeValue", "instagramUrl", "customLink1Title",
    "customLink1Url", "customLink2Title", "customLink2Url",
    "hero1Tag", "hero1Tab", "hero1Title", "hero1Desc", "hero1Img",
    "hero2Tag", "hero2Tab", "hero2Title", "hero2Desc", "hero2Img",
    "hero3Tag", "hero3Tab", "hero3Title", "hero3Desc", "hero3Img",
    "hero4Tag", "hero4Tab", "hero4Title", "hero4Desc", "hero4Img",
    "hero5Tag", "hero5Tab", "hero5Title", "hero5Desc", "hero5Img"
  ];
  function normalizeStoreConfig(config) {
    var normalized = Object.assign({}, window.STORE_CONFIG, config || {}, {
      footerAdText: FOOTER_AD_TEXT,
      footerAdLink: FOOTER_AD_LINK
    });
    return Object.assign(normalized, core.normalizeInstallmentFeeSettings(normalized));
  }
  function mergePublicStoreSettings(config, settings) {
    settings = core.normalizePublishedStoreSettings(settings);
    var allowed = {};
    PUBLIC_STORE_KEYS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(settings, key)) allowed[key] = settings[key];
    });
    return normalizeStoreConfig(Object.assign({}, config, allowed));
  }
  var storeConfig = normalizeStoreConfig(window.STORE_CONFIG);
  var publishedSettingsLoaded = false;
  var publishedSettingsUrl = "";
  var editingId = null; // null = 新增
  var orders = [];
  var orderFilter = "";

  // ---------- 本機草稿 ----------
  function saveDraft() {
    localStorage.setItem("catalog-draft", JSON.stringify({
      catalog: catalog, storeConfig: storeConfig
    }));
  }
  function loadDraft() {
    try {
      var d = JSON.parse(localStorage.getItem("catalog-draft") || "null");
      if (!d || !d.catalog) return false;
      catalog = core.normalizeCatalog(d.catalog);
      storeConfig = normalizeStoreConfig(d.storeConfig || {});
      return true;
    } catch (e) { return false; }
  }

  function notice(msg) {
    var el = $("adminNotice");
    el.textContent = msg;
    el.hidden = !msg;
  }

  // ---------- 載入網站資料 ----------
  function fetchJson(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }
  function loadFromSite(keepDraft) {
    var fallback = false;
    var draftConfig = keepDraft ? storeConfig : null;
    var draftCatalog = keepDraft ? catalog : null;
    var settingsRequest = fetchJson("config.json").then(function (data) {
      return normalizeStoreConfig(data);
    }).catch(function () {
      fallback = true;
      return normalizeStoreConfig(window.STORE_CONFIG);
    }).then(function (baseConfig) {
      var gas = gasUrl() || (baseConfig.appsScriptUrl || "").trim();
      if (!gas) {
        publishedSettingsLoaded = false;
        return baseConfig;
      }
      return fetchJson(gas + "?action=getPublishedSettings").then(function (data) {
        if (!data.ok) {
          throw new Error((data && data.error) || "公開店家設定格式錯誤");
        }
        var settings = core.normalizePublishedStoreSettings(data.settings);
        publishedSettingsLoaded = true;
        publishedSettingsUrl = gas;
        return mergePublicStoreSettings(baseConfig, settings);
      }).catch(function (error) {
        publishedSettingsLoaded = false;
        publishedSettingsUrl = "";
        $("storePublishStatus").textContent = "讀取已發布設定失敗：" +
          (error.message || "Apps Script 無法連線") + "；請確認已部署新版 Apps Script，再重新整理後發布。";
        return baseConfig;
      });
    });
    return settingsRequest.then(function (loadedConfig) {
      storeConfig = normalizeStoreConfig(Object.assign({}, loadedConfig, draftConfig || {}));
      if (draftCatalog) {
        catalog = draftCatalog;
        return;
      }
      var gas = (storeConfig.appsScriptUrl || "").trim();
      var catalogRequest = gas
        ? fetchJson(gas + "?action=products").then(function (data) {
          if (!data.ok || !data.catalog) throw new Error("商品 API 回應格式錯誤");
          catalog = core.normalizeCatalog(data.catalog);
        })
        : Promise.reject(new Error("尚未設定 Apps Script 網址"));
      return catalogRequest.catch(function () {
        return fetchJson("products.json").then(function (data) {
          catalog = core.normalizeCatalog(data);
        }).catch(function () {
          fallback = true;
          catalog = core.normalizeCatalog({
            categories: (window.CATEGORIES || []).filter(function (c) { return c !== "all"; })
              .map(function (k) { return { key: k, label: k }; }),
            products: window.PRODUCTS || []
          });
        });
      });
    }).then(function () {
      if (fallback) notice("讀不到試算表／products.json／config.json，目前載入範例資料。");
      renderAll();
    });
  }

  // ---------- 分類 ----------
  function categoryLabel(key) {
    var c = catalog.categories.filter(function (x) { return x.key === key; })[0];
    return c ? loc(c.label) : key;
  }
  function renderCategoryManager() {
    $("categoryManager").innerHTML = catalog.categories.map(function (c) {
      return '<div class="cat-row"><div class="cat-key">' + esc(c.key) + "</div>" +
        '<div class="lang-fields">' + core.LANGS.map(function (lang) {
          return "<label>" + LANG_LABELS[lang] +
            '<input data-cat-key="' + esc(c.key) + '" data-cat-lang="' + lang +
            '" value="' + esc((c.label || {})[lang] || "") + '"></label>';
        }).join("") + "</div></div>";
    }).join("");
  }
  function saveCategories() {
    catalog.categories.forEach(function (c) {
      var label = {};
      core.LANGS.forEach(function (lang) {
        var el = document.querySelector(
          '[data-cat-key="' + c.key + '"][data-cat-lang="' + lang + '"]');
        if (el && el.value.trim()) label[lang] = el.value.trim();
      });
      if (!label["zh-Hant"]) label["zh-Hant"] = loc(c.label) || c.key;
      c.label = label;
    });
    saveDraft(); renderCategoryOptions(); renderList();
    notice("分類名稱已儲存（記得發布）。");
  }
  function renderCategoryOptions() {
    var filter = $("adminCategoryFilter");
    var current = filter.value || "all";
    filter.innerHTML = '<option value="all">' + esc(at("allCategories")) + '</option>' + catalog.categories.map(function (c) {
      return '<option value="' + esc(c.key) + '">' + esc(loc(c.label)) + "</option>";
    }).join("");
    filter.value = current;
    $("formCategory").innerHTML = catalog.categories.map(function (c) {
      return '<option value="' + esc(c.key) + '">' + esc(loc(c.label)) + "</option>";
    }).join("");
  }
  function addCategory() {
    var label = prompt("新分類名稱（例如：平板）");
    if (!label || !label.trim()) return;
    label = label.trim();
    var key = "cat-" + Date.now().toString(36);
    catalog.categories.push({ key: key, label: { "zh-Hant": label } });
    saveDraft();
    renderCategoryOptions();
    renderCategoryManager();
    $("formCategory").value = key;
  }

  // ---------- 商品列表 ----------
  function renderList() {
    var kw = $("adminSearch").value;
    var cat = $("adminCategoryFilter").value || "all";
    var list = core.filterProducts(catalog.products, kw, cat);
    var onCount = catalog.products.filter(function (p) { return p.published; }).length;
    $("productCount").textContent =
      catalog.products.length + " / " + onCount + " " + at("onShelf") + " / " + list.length;
    $("adminProductList").innerHTML = list.map(function (p) {
      var badges = p.published
        ? '<span class="badge">' + esc(at("onShelf")) + "</span>"
        : '<span class="badge off">' + esc(at("offShelf")) + "</span>";
      if (p.stock <= 0) badges += ' <span class="badge out">' + esc(at("outOfStock")) + "</span>";
      return '<article class="admin-item' + (p.published ? "" : " unpublished") + '">' +
        '<div class="ai-head"><div>' +
          '<div class="ai-name">' + esc(loc(p.name)) + "</div>" +
          '<div class="ai-meta">' + esc(p.id) + " · " + esc(categoryLabel(p.category)) +
            " · NT$" + Number(p.price).toLocaleString("zh-TW") + " · " + at("stock") + " " + p.stock + "</div>" +
        "</div><div>" + badges + "</div></div>" +
        '<div class="ai-actions">' +
          '<button type="button" class="btn-ghost" data-edit="' + esc(p.id) + '">' + esc(at("edit")) + "</button>" +
          '<button type="button" class="btn-ghost" data-copy="' + esc(p.id) + '">' + esc(at("copy")) + "</button>" +
          '<button type="button" class="btn-ghost" data-toggle="' + esc(p.id) + '">' +
            esc(p.published ? at("unpublish") : at("publish")) + "</button>" +
          '<button type="button" class="btn-danger" data-delete="' + esc(p.id) + '">' + esc(at("del")) + "</button>" +
        "</div></article>";
    }).join("") || '<p class="muted">沒有符合的商品。</p>';

    var box = $("adminProductList");
    box.querySelectorAll("[data-edit]").forEach(function (b) {
      b.addEventListener("click", function () { openForm(b.getAttribute("data-edit")); });
    });
    box.querySelectorAll("[data-copy]").forEach(function (b) {
      b.addEventListener("click", function () { copyProduct(b.getAttribute("data-copy")); });
    });
    box.querySelectorAll("[data-toggle]").forEach(function (b) {
      b.addEventListener("click", function () { togglePublished(b.getAttribute("data-toggle")); });
    });
    box.querySelectorAll("[data-delete]").forEach(function (b) {
      b.addEventListener("click", function () { deleteProduct(b.getAttribute("data-delete")); });
    });
  }

  function findProduct(id) {
    return catalog.products.filter(function (p) { return p.id === id; })[0];
  }
  function copyProduct(id) {
    var p = findProduct(id);
    if (!p) return;
    var ids = catalog.products.map(function (x) { return x.id; });
    var copy = core.duplicateProduct(p, ids);
    catalog.products.push(copy);
    saveDraft(); renderList();
    notice("已複製為 " + copy.id + "（先下架），編輯確認後再上架。");
  }
  function togglePublished(id) {
    var p = findProduct(id);
    if (!p) return;
    p.published = !p.published;
    saveDraft(); renderList();
    notice(loc(p.name) + (p.published ? " 已上架" : " 已下架") + "（記得發布才會更新網站）。");
  }
  function deleteProduct(id) {
    var p = findProduct(id);
    if (!p) return;
    if (!confirm("確定刪除「" + loc(p.name) + "」（" + p.id + "）？發布後前台也會消失。")) return;
    catalog.products = catalog.products.filter(function (x) { return x.id !== id; });
    saveDraft(); renderList();
    notice("已刪除 " + loc(p.name) + "（記得發布）。");
  }

  // ---------- 商品表單 ----------
  function updatePreview() {
    var f = $("productForm");
    var img = f.elements.image.value.trim();
    var box = $("imagePreview");
    if (img) {
      box.innerHTML = '<img src="' + esc(window.CatalogImageUtils.normalizeImageUrl(img, 1200)) + '" alt="預覽">';
      box.style.background = "#f7f7f5";
    } else {
      box.innerHTML = "📱";
      box.style.background = f.elements.color.value || "#5a6b7a";
    }
  }
  function openForm(id) {
    editingId = id || null;
    var f = $("productForm");
    f.reset();
    $("formErrors").hidden = true;
    renderCategoryOptions();
    if (id) {
      var p = findProduct(id);
      if (!p) return;
      $("formTitle").textContent = at("editFormTitle");
      f.elements.id.value = p.id;
      buildLangFields("nameFields", "name", p.name, false);
      buildLangFields("specsFields", "specs", p.specs, false);
      f.elements.category.value = p.category;
      f.elements.price.value = p.price;
      f.elements.stock.value = p.stock;
      f.elements.image.value = p.image;
      f.elements.color.value = /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#5a6b7a";
      f.elements.down.value = p.installment.down;
      f.elements.monthly.value = p.installment.monthly;
      f.elements.terms.value = p.installment.terms;
      f.elements.published.checked = p.published;
      if(f.elements.tags) f.elements.tags.value = p.tags || "";
    } else {
      $("formTitle").textContent = at("addFormTitle");
      buildLangFields("nameFields", "name", {}, false);
      buildLangFields("specsFields", "specs", {}, false);
      f.elements.color.value = "#5a6b7a";
      f.elements.down.value = 0;
      f.elements.monthly.value = 0;
      f.elements.terms.value = 0;
      f.elements.published.checked = true;
    }
    updatePreview();
    f.hidden = false;
    f.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  document.addEventListener("click",function(e){if(e.target.id!=="usedTemplateBtn")return;var f=$("productForm");
      if(!f.elements.id.value) f.elements.id.value="USED-"+Date.now().toString().slice(-6);
      f.elements.tags.value="二手";
      var nameInput=f.querySelector('[name="name_zh-Hant"]')||f.querySelector('.lang-fields input');
      if(nameInput&&!nameInput.value) nameInput.value="Apple iPhone 15 Plus (128GB Light Blue)";
      f.elements.price.value=17800; f.elements.stock.value=1;
      var specs=f.querySelector('[name="specs_zh-Hant"]');
      if(specs&&!specs.value) specs.value="二手 · 電池健康度 91% · 容量 128G";
      notice("已帶入二手手機範本，改名稱/價格/圖片後儲存發布，前台會出現二手標籤。");});
  function closeForm() { $("productForm").hidden = true; editingId = null; }

  function submitProduct(e) {
    e.preventDefault();
    var f = e.target;
    var num = function (name) {
      var v = f.elements[name].value;
      return v === "" ? NaN : Number(v);
    };
    var p = core.normalizeProduct({
      id: f.elements.id.value,
      name: readLangFields(f, "name"),
      category: f.elements.category.value,
      price: num("price"),
      stock: num("stock"),
      image: f.elements.image.value,
      color: f.elements.color.value,
      installment: { down: num("down"), monthly: num("monthly"), terms: num("terms") },
      specs: readLangFields(f, "specs"),
      tags: f.elements.tags ? f.elements.tags.value.trim() : "",
      published: f.elements.published.checked
    });
    // normalize 會把 NaN 變 0，防呆要在原始值上檢查
    var raw = {
      id: p.id, name: p.name, category: p.category, image: p.image,
      price: num("price"), stock: num("stock"),
      installment: { down: num("down"), monthly: num("monthly"), terms: num("terms") }
    };
    var otherIds = catalog.products
      .filter(function (x) { return x.id !== editingId; })
      .map(function (x) { return x.id; });
    var errors = core.validateProduct(raw, otherIds);
    if (errors.length) {
      var box = $("formErrors");
      box.textContent = errors.join("\n");
      box.hidden = false;
      return;
    }
    if (editingId) {
      var idx = catalog.products.findIndex(function (x) { return x.id === editingId; });
      catalog.products[idx] = p;
      notice("已更新 " + loc(p.name) + "（記得發布）。");
    } else {
      catalog.products.push(p);
      notice("已新增 " + loc(p.name) + "（記得發布）。");
    }
    saveDraft();
    closeForm();
    renderList();
  }

  // ---------- 店家設定 ----------
  var STORE_I18N_FIELDS = ["storeName", "slogan", "businessHours",
    "deliveryBody", "installmentBody", "repairBody", "returnsBody",
    "bannerText", "repairShippingBody", "installmentDocsBody"];
  function renderInstallmentFeeExample() {
    var form = $("storeForm");
    var value = Number(form.elements.installmentFeeValue.value) || 0;
    var result = core.calculateInstallment(
      12000, 12, form.elements.installmentFeeType.value, value
    );
    var lastInstallment = result.finalInstallmentAmount === result.installmentAmount
      ? ""
      : "；最後一期 NT$" + result.finalInstallmentAmount.toLocaleString("zh-TW");
    $("installmentFeeExample").textContent =
      "NT$12,000 分 12 期：手續費 NT$" + result.feeAmount.toLocaleString("zh-TW") +
      "，含費總額 NT$" + result.totalWithFee.toLocaleString("zh-TW") +
      "，每期 NT$" + result.installmentAmount.toLocaleString("zh-TW") + lastInstallment + "。";
  }
  function renderStoreForm() {
    var f = $("storeForm");
    ["storeNameEn", "lineOfficialId", "phone", "address", "mapUrl", "mapQuery", "currency",
     "appsScriptUrl", "lineLoginChannelId", "googleClientId", "bannerImage","hero1Tag","hero1Tab","hero1Title","hero1Desc","hero1Img","hero2Tag","hero2Tab","hero2Title","hero2Desc","hero2Img","hero3Tag","hero3Tab","hero3Title","hero3Desc","hero3Img","hero4Tag","hero4Tab","hero4Title","hero4Desc","hero4Img","hero5Tag","hero5Tab","hero5Title","hero5Desc","hero5Img", "bannerLink", "footerAdText", "footerAdLink", "footerAdLine", "facebookUrl", "instagramUrl", "customLink1Title", "customLink1Url", "customLink2Title", "customLink2Url", "installmentMin", "installmentMidTerms", "installmentHigh", "installmentHighTerms", "installmentFeeType", "installmentFeeValue"]
      .forEach(function (name) {
        if (f.elements[name]) f.elements[name].value = storeConfig[name] == null ? "" : storeConfig[name];
      });
    if (!$("gasUrl").value && storeConfig.appsScriptUrl) {
      $("gasUrl").value = storeConfig.appsScriptUrl; setGasLock(true);
    }
    STORE_I18N_FIELDS.forEach(function (name) {
      var textarea = /Body$/.test(name);
      buildLangFields(name + "Fields", name, storeConfig[name], textarea);
    });
    renderInstallmentFeeExample();
  }
  function collectStoreSettings() {
    var f = $("storeForm");
    var next = {};
    ["storeNameEn", "lineOfficialId", "phone", "address", "mapUrl", "mapQuery", "currency",
     "appsScriptUrl", "lineLoginChannelId", "googleClientId", "bannerImage","hero1Tag","hero1Tab","hero1Title","hero1Desc","hero1Img","hero2Tag","hero2Tab","hero2Title","hero2Desc","hero2Img","hero3Tag","hero3Tab","hero3Title","hero3Desc","hero3Img","hero4Tag","hero4Tab","hero4Title","hero4Desc","hero4Img","hero5Tag","hero5Tab","hero5Title","hero5Desc","hero5Img", "bannerLink", "footerAdText", "footerAdLink", "footerAdLine", "facebookUrl", "instagramUrl", "customLink1Title", "customLink1Url", "customLink2Title", "customLink2Url", "installmentMin", "installmentMidTerms", "installmentHigh", "installmentHighTerms", "installmentFeeType", "installmentFeeValue"]
      .forEach(function (name) {
        if (f.elements[name]) {
          next[name] = name === "installmentFeeValue"
            ? Number(f.elements[name].value) || 0
            : f.elements[name].value.trim();
        }
      });
    STORE_I18N_FIELDS.forEach(function (name) {
      next[name] = readLangFields(f, name);
    });
    return normalizeStoreConfig(Object.assign({}, storeConfig, next));
  }
  function validateStoreSettings(next) {
    var errors = [];
    if (!next.storeName["zh-Hant"]) errors.push("店名（繁體中文）必填");
    if (!next.lineOfficialId) errors.push("LINE 官方帳號 ID 必填");
    if (next.lineOfficialId.indexOf("@") !== -1) errors.push("LINE ID 不要加 @");
    if (errors.length) {
      var box = $("storeErrors");
      box.textContent = errors.join("\n");
      box.hidden = false;
      return false;
    }
    $("storeErrors").hidden = true;
    return true;
  }
  function submitStore(e) {
    e.preventDefault();
    var next = collectStoreSettings();
    if (!validateStoreSettings(next)) return;
    storeConfig = next;
    saveDraft();
    notice("店家設定已儲存為本機草稿；要讓前台更新，請按「發布到前台」。");
  }
  function publishStoreSettings() {
    var status = $("storePublishStatus");
    var url = gasUrl();
    var password = sessionStorage.getItem("admin-password") || "";
    var next = collectStoreSettings();
    if (!validateStoreSettings(next)) {
      status.textContent = "發布失敗：請先修正上方欄位錯誤。";
      return;
    }
    if (!url) {
      status.textContent = "發布失敗：尚未設定 Apps Script 網址，請先到「發布與備份」設定。";
      return;
    }
    if (!publishedSettingsLoaded || publishedSettingsUrl !== url) {
      status.textContent = "發布失敗：尚未成功讀取目前已發布設定，為避免覆蓋未載入欄位，請確認 Apps Script 網址／部署版本後重新整理。";
      return;
    }
    if (!password) {
      status.textContent = "發布失敗：後台登入已逾時，請重新登入後再發布。";
      $("passwordGate").hidden = false;
      return;
    }
    storeConfig = next;
    saveDraft();
    status.textContent = "發布中…";
    $("publishStoreBtn").disabled = true;
    var settings = {};
    PUBLIC_STORE_KEYS.forEach(function (key) { settings[key] = storeConfig[key]; });
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "publishStoreSettings",
        password: password,
        settings: settings
      })
    }).then(function (response) {
      return response.json().then(function (data) {
        if (!response.ok) throw new Error("HTTP " + response.status);
        return data;
      });
    }).then(function (result) {
      if (!result || !result.ok) throw new Error((result && result.error) || "Apps Script 未確認發布結果");
      storeConfig = normalizeStoreConfig(Object.assign({}, storeConfig, result.settings || {}));
      publishedSettingsLoaded = true;
      publishedSettingsUrl = url;
      saveDraft();
      status.textContent = "發布成功：店家設定已寫入試算表，前台重新整理就會更新，不用匯出 config.json。";
    }).catch(function (error) {
      status.textContent = "發布失敗：" + (error.message || "無法連線至 Apps Script，請檢查網址與部署權限。");
    }).finally(function () {
      $("publishStoreBtn").disabled = false;
    });
  }

  // ---------- 訂單管理 ----------
  function openConfirmModal(options) {
    $("confirmModalTitle").textContent = options.title || "確認操作";
    $("confirmModalMessage").textContent = options.message || "";
    $("confirmModalOk").textContent = options.confirmText || "確認";
    $("confirmModalCancel").textContent = options.cancelText || "取消";
    $("confirmModalOk").className = options.danger === false ? "btn-primary" : "btn-danger";
    $("confirmModalCancel").hidden = options.canClose === false;
    $("confirmModal").hidden = false;
    $("confirmModalOk").onclick = function () {
      closeConfirmModal();
      if (typeof options.onConfirm === "function") options.onConfirm();
    };
  }
  function closeConfirmModal() {
    $("confirmModal").hidden = true;
  }
  function loadOrders() {
    var url = gasUrl();
    if (!url) {
      $("ordersStatus").textContent = "尚未設定 Apps Script 網址，無法載入訂單。";
      return;
    }
    $("ordersStatus").textContent = "載入訂單中…";
    fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "listOrders", password: sessionStorage.getItem("admin-password") || "" }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.error || "載入訂單失敗");
        orders = res.orders || [];
        $("ordersStatus").textContent = "共 " + orders.length + " 筆訂單";
        renderOrders();
      })
      .catch(function (err) {
        $("ordersStatus").textContent = "載入訂單失敗：" + err.message;
        $("ordersList").innerHTML = '<p class="errors">無法載入訂單，請確認 Apps Script 網址與後台密碼。</p>';
      });
  }
  function pickupLabel(order) {
    var method = String(order.pickupMethod || "");
    var labels = {
      store: "店取",
      delivery: "宅配",
      sevenEleven: "7-ELEVEN",
      family: "全家",
      convenience: "超商取貨"
    };
    var label = labels[method] || method || "未填";
    if (order.pickupStoreName) label += "／" + order.pickupStoreName;
    if (order.pickupStoreId) label += "（" + order.pickupStoreId + "）";
    if (method === "delivery" && order.address) label += "／" + order.address;
    return label;
  }
  function installmentSummaryText(summary) {
    if (!summary) return "—";
    if (summary.paidOff) return "分期 已繳清";
    return "分期 已繳" + summary.paidPeriods + "/" + summary.totalPeriods +
      " 已繳、剩 NT$" + summary.remainingAmount +
      (summary.hasOverdue ? "、逾期" : "") +
      (summary.nextDueDate ? "、下一期 " + summary.nextDueDate : "");
  }
  function renderInstallmentDetails(order, summary) {
    if (!summary) return "";
    var rows = summary.schedule.map(function (item) {
      var paid = item.paid === true || String(item.paid || "").toUpperCase() === "TRUE";
      var amount = Number(item.amount) || 0;
      var action = paid
        ? '<button type="button" class="btn-ghost" data-installment-action="unpay" data-order-id="' +
          esc(order.orderId) + '" data-period="' + esc(item.period) + '">取消標記</button>'
        : '<button type="button" class="btn-primary" data-installment-action="pay" data-order-id="' +
          esc(order.orderId) + '" data-period="' + esc(item.period) + '">標記已繳</button>';
      return "<tr><td>第 " + esc(item.period) + " 期</td><td>" + esc(item.dueDate) +
        "</td><td>NT$ " + esc(amount) + "</td><td>" + (paid ? "已繳" : "未繳") +
        "</td><td>" + esc(item.paidDate || "—") + "</td><td>" + action + "</td></tr>";
    }).join("");
    return '<details class="order-installment-details" data-order-detail-id="' + esc(order.orderId) + '">' +
      "<summary>訂單詳情／分期明細</summary>" +
      '<div class="order-installment-totals"><span>已繳總額：NT$ ' + esc(summary.paidAmount) +
      '</span><span>剩餘金額：NT$ ' + esc(summary.remainingAmount) +
      '</span><span>下一期：' + (summary.nextDueDate
        ? esc(summary.nextDueDate) + "（NT$ " + esc(summary.nextAmount) + "）"
        : "—") + "</span></div>" +
      '<div class="installment-table-wrap"><table class="installment-table"><thead><tr>' +
      "<th>期別</th><th>到期日</th><th>金額</th><th>狀態</th><th>繳款日期</th><th>操作</th>" +
      "</tr></thead><tbody>" + rows + "</tbody></table></div></details>";
  }
  function renderOrders(openOrderId) {
    var filtered = core.filterOrdersByStatus(orders, orderFilter);
    if (!filtered.length) {
      $("ordersList").innerHTML = '<p class="muted">目前沒有符合狀態的訂單。</p>';
      return;
    }
    $("ordersList").innerHTML = filtered.map(function (order) {
      var status = core.normalizeOrderStatus(order.status);
      var items = order.items || [];
      if (typeof items === "string") {
        try { items = JSON.parse(items); } catch (e) { items = []; }
      }
      var summary = items.map(function (item) {
        return (item.name || item.id || "商品") + " x" + (item.qty || 1);
      }).join("、") || "無商品資料";
      var installmentSummary = core.summarizeInstallmentOrder(order);
      var actions = "";
      if (status === "新訂單") {
        actions = '<button type="button" class="btn-primary" data-order-action="已出貨" data-order-id="' + esc(order.orderId) + '">標記已出貨</button>' +
          '<button type="button" class="btn-danger" data-order-action="已取消" data-order-id="' + esc(order.orderId) + '">取消訂單</button>';
      } else if (status === "已出貨") {
        actions = '<button type="button" class="btn-primary" data-order-action="已完成" data-order-id="' + esc(order.orderId) + '">標記已完成</button>' +
          '<button type="button" class="btn-danger" data-order-action="已取消" data-order-id="' + esc(order.orderId) + '">取消訂單</button>';
      } else if (status === "已取消") {
        actions = '<button type="button" class="btn-ghost" data-order-action="新訂單" data-order-id="' + esc(order.orderId) + '">還原為新訂單</button>';
      }
      return '<article class="admin-item order-item">' +
        '<div class="ai-head"><div class="order-summary"><strong>' + esc(order.orderId) + '</strong><span class="ai-meta">' + esc(core.formatTaipeiDateTime(order.createdAt)) + '｜最後更新：' + esc(order.statusUpdatedAt ? core.formatTaipeiDateTime(order.statusUpdatedAt) : '—') + '</span></div>' +
        '<span class="badge">' + esc(status) + '</span></div>' +
        '<div class="order-grid">' +
        '<span>姓名：' + esc(order.memberName || "未填") + '</span>' +
        '<span>電話：' + esc(core.normalizePhone(order.phone)) + '</span>' +
        '<span>商品：' + esc(summary) + '</span>' +
        '<span>金額：NT$ ' + esc(Number(order.total) || 0) + '</span>' +
        '<span>貨到付款：' + (order.cashOnDelivery === true || String(order.cashOnDelivery || "").toUpperCase() === "TRUE" ? "是" : "否") + '</span>' +
        '<span class="' + (installmentSummary && installmentSummary.hasOverdue && !installmentSummary.paidOff ? "installment-overdue" : "") +
        '">分期狀態：' + esc(installmentSummaryText(installmentSummary)) + '</span>' +
        '<span>取件：' + esc(pickupLabel(order)) + '</span>' +
        '</div>' +
        renderInstallmentDetails(order, installmentSummary) +
        '<div class="ai-actions">' + actions + '</div></article>';
    }).join("");
    if (openOrderId != null) {
      Array.prototype.forEach.call($("ordersList").querySelectorAll("[data-order-detail-id]"), function (detail) {
        if (String(detail.getAttribute("data-order-detail-id")) === String(openOrderId)) detail.open = true;
      });
    }
  }
  function updateInstallmentPayment(orderId, period, paid, button) {
    var url = gasUrl();
    if (!url) { $("ordersStatus").textContent = "尚未設定 Apps Script 網址。"; return; }
    if (button) button.disabled = true;
    $("ordersStatus").textContent = "更新分期繳款狀態中…";
    fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        action: "updateInstallmentPayment",
        password: sessionStorage.getItem("admin-password") || "",
        orderId: orderId,
        period: period,
        paid: paid
      }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res || !res.ok) throw new Error((res && res.error) || "更新分期繳款狀態失敗");
        if (!Array.isArray(res.schedule)) throw new Error("後端未回傳有效的分期明細");
        var order = orders.find(function (item) { return String(item.orderId) === String(orderId); });
        if (!order) throw new Error("找不到目前顯示的訂單");
        order.installmentSchedule = res.schedule;
        $("ordersStatus").textContent = "訂單 " + orderId + " 第 " + period + " 期已" + (paid ? "標記為已繳" : "取消已繳標記") + "。";
        renderOrders(orderId);
      })
      .catch(function (err) {
        $("ordersStatus").textContent = "更新分期繳款狀態失敗：" + err.message;
      })
      .finally(function () {
        if (button) button.disabled = false;
      });
  }
  function updateOrderStatus(orderId, status) {
    var url = gasUrl();
    if (!url) { $("ordersStatus").textContent = "尚未設定 Apps Script 網址。"; return; }
    $("ordersStatus").textContent = "更新訂單狀態中…";
    fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({
        action: "updateOrderStatus",
        password: sessionStorage.getItem("admin-password") || "",
        orderId: orderId,
        status: status
      }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.error || "更新失敗");
        $("ordersStatus").textContent = "訂單 " + orderId + " 已更新為「" + status + "」。";
        loadOrders();
      })
      .catch(function (err) {
        $("ordersStatus").textContent = "更新訂單失敗：" + err.message;
      });
  }

  // ---------- 匯出／匯入 ----------

  function exportMyship() {
    var status = $("myshipStatus");
    var url = gasUrl();
    if (!url) { status.textContent = "尚未設定 Apps Script 網址，無法讀訂單。"; return; }
    status.textContent = "讀取訂單中…";
    fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "listOrders", password: sessionStorage.getItem("admin-password") || "" }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) { status.textContent = "讀訂單失敗：" + (res.error || ""); return; }
        var allOrders = res.orders || [];
        var newOrders = core.filterOrdersByStatus(allOrders, "新訂單");
        if (!newOrders.length) {
          status.textContent = "目前沒有新訂單，未下載任何檔案。";
          return;
        }
        var out = core.myshipRows(newOrders, 0);
        if (!out.rows.length) {
          status.textContent = "目前有 " + newOrders.length + " 筆新訂單，但沒有可匯出的賣貨便資料列（可能因非賣貨便取件或缺門市店號），未下載任何檔案。" +
            (out.skipped.length ? " 另有 " + out.skipped.length + " 筆新訂單未匯出。" : "");
          return;
        }
        var skippedMessage = out.skipped.length
          ? "\n另有 " + out.skipped.length + " 筆新訂單因非賣貨便取件或缺門市未匯出。"
          : "";
        openConfirmModal({
          title: "確認匯出賣貨便",
          message: "將匯出 " + out.rows.length + " 筆賣貨便資料列。" + skippedMessage +
            "\n已出貨、已完成或已取消訂單不會匯出。",
          confirmText: "確認匯出",
          cancelText: "取消",
          canClose: true,
          danger: false,
          onConfirm: function () {
            var headers = ["*取件人姓名","*取件人手機","*取件門市","*溫層","*商品","*訂單金額","*運費金額","買家下訂日期","商品備註","其他資訊 (FB/LINE/IG帳號)"];
            var csv = "\ufeff" + headers.join(",") + "\n" + out.rows.map(function (row) {
              return headers.map(function (h) { return '"' + String(row[h]).replace(/"/g, '""') + '"'; }).join(",");
            }).join("\n");
            download("myship-import.csv", csv);
            status.textContent = "已匯出 " + out.rows.length + " 筆可匯入賣貨便；不匯入 " + out.skipped.length + " 筆" +
              (out.skipped.length ? "：" + out.skipped.map(function (s) { return s.orderId + "（" + s.reason + "）"; }).join("、") : "。");
          }
        });
      })
      .catch(function (e) { status.textContent = "讀訂單失敗：" + e; });
  }

  function showVisitStats() {
    var box = $("visitStatsBox");
    var url = gasUrl();
    if (!url) { box.textContent = "尚未設定 Apps Script 網址。"; return; }
    fetch(url, { method: "POST", headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ action: "visitStats", password: sessionStorage.getItem("admin-password") || "" }) })
      .then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) { box.textContent = "讀統計失敗：" + (res.error || ""); return; }
        var s = res.stats;
        box.innerHTML = "<p>總瀏覽次數：" + s.totalVisits + "</p>" +
          s.members.map(function (m) {
            return "<p>" + (m.displayName || m.memberId) + "：來訪 " + m.visitCount +
              " 次，最後來訪 " + (m.lastVisitAt || "—") + "</p>";
          }).join("");
      })
      .catch(function (e) { box.textContent = "讀統計失敗：" + e; });
  }
  function download(filename, text) {
    var blob = new Blob([text], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function productsJsonText() { return JSON.stringify(catalog, null, 2) + "\n"; }
  function configJsonText() { return JSON.stringify(storeConfig, null, 2) + "\n"; }

  function importFile(input, handler) {
    var file = input.files && input.files[0];
    if (!file) return;
    file.text().then(function (text) {
      handler(JSON.parse(text));
    }).catch(function (err) {
      notice("匯入失敗：檔案不是有效的 JSON（" + err.message + "）");
    });
    input.value = "";
  }

  // ---------- 發布到 Google 試算表（v3，不用 GitHub token） ----------
  function gasUrl() {
    return ($("gasUrl").value.trim() || storeConfig.appsScriptUrl || "");
  }
  function setPublishStatus(msg) { $("publishStatus").textContent = msg; }
  function setGasLock(locked){var input=$("gasUrl");input.readOnly=locked;input.classList.toggle("gas-locked",locked);$("gasLockState").textContent=locked?"🔒 已鎖定":"🔓 可編輯";$("unlockGasBtn").hidden=!locked;$("saveGasBtn").hidden=locked;}
  function bindGasLock(){$("unlockGasBtn").addEventListener("click",function(){openConfirmModal({title:"解鎖修改 Apps Script 網址？",message:"改錯網址會讓後台連接失效，發布、讀取與訂單都會失敗。確定要解鎖修改嗎？",confirmText:"確定解鎖",cancelText:"先不要",onConfirm:function(){setGasLock(false);$("gasUrl").focus();}});});$("saveGasBtn").addEventListener("click",function(){var url=$("gasUrl").value.trim();if(url)localStorage.setItem("gas-url",url);else localStorage.removeItem("gas-url");setGasLock(!!url);setPublishStatus(url?"✅ 網址已儲存並鎖定。":"網址已清除，可重新填入。");});setGasLock(!!$("gasUrl").value.trim());}
  function publishToGas() {
    var url = gasUrl();
    if (!url) {
      setPublishStatus("❌ 尚未設定 Apps Script 網址，請先照 README 部署並貼上網址，或用下方匯出備份。");
      return;
    }
    localStorage.setItem("gas-url", url); setGasLock(true);
    setPublishStatus("發布中…");
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action: "saveProducts",
        password: sessionStorage.getItem("admin-password") || "",
        catalog: catalog
      })
    }).then(function (r) { return r.json(); }).then(function (res) {
      if (res.ok) {
        localStorage.removeItem("catalog-draft");
        $("draftNotice").hidden = true;
        setPublishStatus("✅ 已發布到 Google 試算表，前台重新整理即可看到。");
      } else {
        setPublishStatus("❌ 發布失敗：" + (res.error || "未知錯誤"));
      }
    }).catch(function () {
      setPublishStatus("❌ 連不到 Apps Script，請檢查網址與部署權限（存取權需設「所有人」）。");
    });
  }
  function loadFromGas() {
    var url = gasUrl();
    if (!url) { setPublishStatus("❌ 尚未設定 Apps Script 網址。"); return; }
    setPublishStatus("讀取中…");
    fetch(url + "?action=products").then(function (r) { return r.json(); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.error || "讀取失敗");
        catalog = core.normalizeCatalog(res.catalog);
        saveDraft(); renderAll();
        setPublishStatus("✅ 已從試算表讀取 " + catalog.products.length + " 件商品。");
      })
      .catch(function (err) { setPublishStatus("❌ " + err.message); });
  }
  function testGas() {
    var url = gasUrl();
    if (!url) { setPublishStatus("❌ 尚未設定 Apps Script 網址。"); return; }
    setPublishStatus("測試中…");
    fetch(url + "?action=health").then(function (r) { return r.json(); })
      .then(function (res) {
        setPublishStatus(res.ok ? "✅ 連線正常。" : "❌ 連線異常。");
      })
      .catch(function () { setPublishStatus("❌ 連不到 Apps Script，請檢查網址與部署權限。"); });
  }

  // ---------- 初始化 ----------
  function renderAll() {
    applyAdminLang();
    renderCategoryOptions();
    renderCategoryManager();
    renderList();
    renderStoreForm();
  }
  function initStoreSubtabs() {
    var form = $("storeForm"); if (!form || form.dataset.subtabs) return; form.dataset.subtabs = "1";
    var groups = ["基本資料與連結", "廣告與活動", "說明內容與翻譯"] ;
    var nav = document.createElement("div"); nav.className = "store-subtabs";
    var panels = groups.map(function (label, i) {
      var btn = document.createElement("button"); btn.type = "button"; btn.textContent = label; btn.className = "store-subtab" + (i === 0 ? " active" : "");
      btn.addEventListener("click", function () { nav.querySelectorAll(".store-subtab").forEach(function (b) { b.classList.remove("active"); }); btn.classList.add("active"); panels.forEach(function (p, j) { p.hidden = j !== i; }); });
      nav.appendChild(btn);
      var panel = document.createElement("div"); panel.className = "store-subpanel form-grid"; panel.hidden = i !== 0; return panel;
    });
    var children = Array.prototype.slice.call(form.children);
    var items = []; children.forEach(function (c) { if (c.querySelectorAll("[name]").length > 4) items.push.apply(items, Array.prototype.slice.call(c.children)); else items.push(c); }); children = items;
    form.insertBefore(nav, form.firstChild);
    panels.slice().reverse().forEach(function (p) { form.insertBefore(p, nav.nextSibling); });
    children.forEach(function (child) {
      if (child.id === "storeErrors" || child.dataset.at === "storeNote") { form.appendChild(child); return; }
      if (child.classList.contains("form-actions")) { var t = child.querySelector("#copyDraftStoreBtn"); if (t) panels[2].appendChild(t); form.appendChild(child); return; }
      if (child.dataset.at === "copyDraftNote") { panels[2].appendChild(child); return; }
      var key = child.id + " " + Array.prototype.map.call(child.querySelectorAll("[name],[id]"), function (el) { return el.name || el.id; }).join(" ");
      if (/廣告輪播/.test(child.textContent) || /tagline|slogan|banner|hero|footerAd/i.test(key)) panels[1].appendChild(child);
      else if (/repair|installmentDocs|installmentBody|delivery|returns/i.test(key)) panels[2].appendChild(child);
      else panels[0].appendChild(child);
    });
  }
  function bind() {
    document.querySelectorAll(".tab").forEach(function (tab) {
      tab.addEventListener("click", function () {
        document.querySelectorAll(".tab").forEach(function (t) { t.classList.remove("active"); });
        tab.classList.add("active");
        ["products", "orders", "store", "publish"].forEach(function (name) {
          $("tab-" + name).hidden = name !== tab.getAttribute("data-tab");
        });
        if (tab.getAttribute("data-tab") === "orders") loadOrders();
      });
    });
    $("orderStatusFilter").addEventListener("change", function () {
      orderFilter = this.value;
      renderOrders();
    });
    $("refreshOrdersBtn").addEventListener("click", loadOrders);
    $("ordersList").addEventListener("click", function (e) {
      var installmentButton = e.target.closest("[data-installment-action]");
      if (installmentButton) {
        var installmentOrderId = installmentButton.getAttribute("data-order-id");
        var installmentPeriod = Number(installmentButton.getAttribute("data-period"));
        var markPaid = installmentButton.getAttribute("data-installment-action") === "pay";
        if (!markPaid) {
          openConfirmModal({
            title: "確認取消已繳標記",
            message: "訂單編號：" + installmentOrderId + "\n期別：第 " + installmentPeriod + " 期\n\n確定要取消此期的已繳標記嗎？",
            confirmText: "確認取消標記",
            cancelText: "先不要",
            onConfirm: function () { updateInstallmentPayment(installmentOrderId, installmentPeriod, false); }
          });
        } else {
          updateInstallmentPayment(installmentOrderId, installmentPeriod, true, installmentButton);
        }
        return;
      }
      var button = e.target.closest("[data-order-action]");
      if (!button) return;
      var orderId = button.getAttribute("data-order-id");
      var status = button.getAttribute("data-order-action");
      var order = orders.find(function (o) { return String(o.orderId) === String(orderId); });
      if (status === "已取消") {
        openConfirmModal({
          title: "確認取消訂單",
          message: "訂單編號：" + orderId + "\n姓名：" + ((order && order.memberName) || "未填") +
            "\n\n取消後不會真的刪除訂單；之後可以在「已取消」狀態還原為新訂單。",
          confirmText: "確認取消",
          cancelText: "先不要",
          canClose: false,
          danger: true,
          onConfirm: function () { updateOrderStatus(orderId, status); }
        });
      } else {
        updateOrderStatus(orderId, status);
      }
    });
    $("confirmModalCancel").addEventListener("click", closeConfirmModal);
    $("adminSearch").addEventListener("input", renderList);
    $("adminCategoryFilter").addEventListener("change", renderList);
    $("addProductBtn").addEventListener("click", function () { openForm(null); });
    $("cancelFormBtn").addEventListener("click", closeForm);
    $("productForm").addEventListener("submit", submitProduct);
    $("productForm").elements.image.addEventListener("input", updatePreview);
    $("productForm").elements.color.addEventListener("input", updatePreview);
    $("addCategoryBtn").addEventListener("click", addCategory);
    $("storeForm").addEventListener("submit", submitStore);
    $("publishStoreBtn").addEventListener("click", publishStoreSettings);
    ["installmentFeeType", "installmentFeeValue"].forEach(function (name) {
      $("storeForm").elements[name].addEventListener("input", renderInstallmentFeeExample);
      $("storeForm").elements[name].addEventListener("change", renderInstallmentFeeExample);
    });
    $("exportProductsBtn").addEventListener("click", function () {
      download("products.json", productsJsonText());
    });
    $("exportConfigBtn").addEventListener("click", function () {
      download("config.json", configJsonText());
    });
    $("exportMyshipBtn").addEventListener("click", exportMyship);
    $("visitStatsBtn").addEventListener("click", showVisitStats);
    $("importProducts").addEventListener("change", function () {
      importFile(this, function (data) {
        catalog = core.normalizeCatalog(data);
        saveDraft(); renderAll();
        notice("已匯入 products.json（" + catalog.products.length + " 件），確認後再發布。");
      });
    });
    $("importConfig").addEventListener("change", function () {
      importFile(this, function (data) {
        storeConfig = normalizeStoreConfig(data);
        saveDraft(); renderStoreForm();
        notice("已匯入 config.json，確認後再發布。");
      });
    });
    $("publishGasBtn").addEventListener("click", publishToGas);
    $("loadGasBtn").addEventListener("click", loadFromGas);
    $("testGasBtn").addEventListener("click", testGas);
    $("passwordForm").addEventListener("submit", function (e) {
      e.preventDefault();
      var pw = e.target.elements.password.value;
      var gas = (storeConfig.appsScriptUrl || "").trim();
      if (!gas) { $("passwordError").hidden = false; return; }
      fetch(gas, { method: "POST", body: JSON.stringify({ action: "checkAdmin", password: pw }) })
        .then(function (r) { return r.json(); })
        .then(function (data) {
          if (data.ok) { sessionStorage.setItem("admin-password", pw); $("passwordGate").hidden = true; }
          else { $("passwordError").hidden = false; }
        }).catch(function () { $("passwordError").hidden = false; });
    });
    $("adminLang").addEventListener("change", function () {
      adminLang = this.value;
      localStorage.setItem("admin-lang", adminLang);
      renderAll();
    });
    $("saveCategoriesBtn").addEventListener("click", saveCategories);
    $("copyDraftProductBtn").addEventListener("click", function () {
      copyZhDraft($("productForm"), ["name", "specs"]);
    });
    $("copyDraftStoreBtn").addEventListener("click", function () {
      copyZhDraft($("storeForm"), STORE_I18N_FIELDS);
    });
    $("discardDraft").addEventListener("click", function () {
      localStorage.removeItem("catalog-draft");
      $("draftNotice").hidden = true;
      loadFromSite(false);
    });
  }

  bind();
  initStoreSubtabs();
  if (localStorage.getItem("gas-url")) $("gasUrl").value = localStorage.getItem("gas-url"); bindGasLock();
  if (sessionStorage.getItem("admin-password")) $("passwordGate").hidden = true;
  var hasDraft = loadDraft();
  if (hasDraft) {
    $("draftNotice").hidden = false;
    renderAll();
  }
  loadFromSite(hasDraft);
})();
