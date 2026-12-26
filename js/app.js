// ============================================================
// 型錄主程式：分類／搜尋／排序／詳情／購物車／LINE／多語／分享
// 商品資料讀 products.json、店家設定讀 config.json（後台維護）；
// 讀不到時用 js/products.js 與 js/config.js 的範例備援並顯示提示。
// ============================================================
(function () {
  "use strict";
  var core = window.CatalogCore;
  var cfg = window.STORE_CONFIG;
  var fallbackCatalog = core.normalizeCatalog({
    categories: (window.CATEGORIES || []).filter(function (c) { return c !== "all"; })
      .map(function (k) { return { key: k, label: k }; }),
    products: window.PRODUCTS || []
  });
  var catalog = fallbackCatalog;
  var products = core.publishedProducts(catalog.products);
  var state = {
    // 自動偵測語系：手動選過就記住習慣；第一次依瀏覽器／手機語系偏好
    lang: (function () {
      var saved = localStorage.getItem("catalog-lang");
      if (saved) return saved;
      var prefs = navigator.languages || [navigator.language || ""];
      for (var i = 0; i < prefs.length; i++) {
        var p = String(prefs[i]).toLowerCase();
        if (p.indexOf("th") === 0) return "th";
        if (p.indexOf("vi") === 0) return "vi";
        if (p.indexOf("id") === 0 || p.indexOf("in") === 0) return "id";
        if (p.indexOf("zh") === 0) return "zh-Hant";
      }
      return "zh-Hant";
    })(),
    category: "all",
    brand: "all",
    priceRange: "all",
    tag: "",
    keyword: "",
    sort: "default",
    cart: JSON.parse(localStorage.getItem("catalog-cart") || "{}"), // {id: qty}
    checkoutStep: 1,
    detailId: null,
    member: JSON.parse(localStorage.getItem("catalog-member") || "null")
  };

  function t(key) {
    var dict = window.I18N[state.lang] || window.I18N["zh-Hant"];
    return dict[key] || window.I18N["zh-Hant"][key] || key;
  }
  function loc(value) { return core.localize(value, state.lang); }
  function money(n) {
    return cfg.currency + Number(n).toLocaleString("zh-TW");
  }
  function byId(id) {
    return products.filter(function (p) { return p.id === id; })[0];
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  // LINE 官方帳號預填訊息連結
  function lineLink(text) {
    var id = String(cfg.lineOfficialId || "").trim().replace(/^@+/, "");
    return "https://line.me/R/oaMessage/%40" +
      encodeURIComponent(id) + "/?" + encodeURIComponent(text);
  }
  function stockBadge(p) {
    if (p.stock <= 0) return '<span class="stock-badge stock-out">' + t("outOfStock") + "</span>";
    if (p.stock <= 3) return '<span class="stock-badge stock-low">' + t("lowStock") + " · " + p.stock + "</span>";
    return '<span class="stock-badge stock-in">' + t("inStock") + "</span>";
  }
  function fallbackVisualHtml(p) {
    var title = String((p.name && p.name["zh-Hant"]) || "").toLowerCase();
    var emoji = /macbook|ipad|tablet|筆電|平板/.test(title)
      ? "💻" : (p.category === "accessory" ? "🎧" : "📱");
    return '<div class="image-fallback"><span class="pv-emoji">' + emoji + '</span>' +
      '<span class="pv-code">' + esc(p.id) + "</span></div>";
  }
  function visualHtml(p) {
    if (p.image) {
      return '<img data-product-image="' + esc(p.id) + '" src="' + esc(p.image) +
        '" alt="' + esc(loc(p.name)) + '">';
    }
    return fallbackVisualHtml(p);
  }
  function bindProductImageFallbacks(container) {
    container.querySelectorAll("img[data-product-image]").forEach(function (img) {
      img.addEventListener("error", function () {
        var p = byId(img.getAttribute("data-product-image"));
        if (p) img.outerHTML = fallbackVisualHtml(p);
        else img.hidden = true;
      });
    });
  }
  function installmentTerms(p) {
    var min = Number(cfg.installmentMin) || 5000;
    var high = Number(cfg.installmentHigh) || 10000;
    if (p.price < min) return 0;
    if (p.price >= high) return Number(cfg.installmentHighTerms) || 12;
    return Number(cfg.installmentMidTerms) || 3;
  }
  function installmentText(p) {
    var n = installmentTerms(p);
    if (!n) return "";
    return "分期 " + money(Math.ceil(p.price / n)) + " × " + n + " 期";
  }

  // ---------- 靜態文字與店家資訊 ----------
  function applyStatic() {
    document.documentElement.lang = state.lang;
    document.title = loc(cfg.storeName) + " | " + t("catalog");
    document.getElementById("storeName").textContent = loc(cfg.storeName);
    document.getElementById("storeSlogan").textContent = loc(cfg.slogan);
    document.getElementById("storeHours").textContent = loc(cfg.businessHours);
    document.getElementById("contactHours").textContent = loc(cfg.businessHours);
    var phone = document.getElementById("contactPhone");
    phone.textContent = cfg.phone;
    phone.href = "tel:" + cfg.phone.replace(/[^0-9+]/g, "");
    document.getElementById("contactAddress").textContent = cfg.address;
    if (cfg.facebookUrl) (document.getElementById("fbLink")||{}).href = cfg.facebookUrl;
    document.getElementById("callBtn").href = "tel:" + String(cfg.phone || "").replace(/[^0-9+]/g, "");
    var bannerText = loc(cfg.bannerText);
    if (bannerText || cfg.bannerImage) {
      document.getElementById("banner").hidden = false;
      document.getElementById("bannerText").textContent = bannerText;
      var bimg = document.getElementById("bannerImg");
      if (cfg.bannerImage) { bimg.src = cfg.bannerImage; bimg.hidden = false; }
      if (cfg.bannerLink) document.getElementById("bannerLink").href = cfg.bannerLink;
    }
    document.getElementById("repairShippingBody").textContent = loc(cfg.repairShippingBody);
    document.getElementById("installmentDocsBody").textContent = loc(cfg.installmentDocsBody);
    document.getElementById("mapLink").href = cfg.mapUrl;
    document.getElementById("mapFrame").src =
      "https://www.google.com/maps?q=" + encodeURIComponent(cfg.mapQuery) + "&output=embed";
    var ad=document.getElementById("footerAd"); if(ad&&cfg.footerAdText&&cfg.footerAdText.indexOf("椏法")>=0){ad.innerHTML="";var l=document.createElement("a");l.href=cfg.footerAdLink||"#";l.target="_blank";l.rel="noopener";l.textContent=cfg.footerAdText;ad.appendChild(l);if(cfg.footerAdLine){ad.appendChild(document.createTextNode(" · LINE "+cfg.footerAdLine));}}
    (document.getElementById("footerStore")||{}).textContent = loc(cfg.storeName);
    document.getElementById("qrImg").src =
      "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=" +
      encodeURIComponent(location.href);
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      // 店家設定有填多語說明時優先用它，沒填用內建字典
      var fromConfig = (key==="phone"||key==="address") ? "" : (cfg[key] ? loc(cfg[key]) : "");
      el.textContent = fromConfig || t(key);
    });
    document.querySelectorAll("[data-i18n-ph]").forEach(function (el) {
      el.placeholder = t(el.getAttribute("data-i18n-ph"));
    });
    document.getElementById("langSelect").value = state.lang;
  }

  // ---------- 分類列 ----------
  function categoryLabel(c) {
    // 已知分類用多語字典，後台新增的分類用它自己的名稱
    var dict = window.I18N[state.lang] || {};
    // 後台有填該語系分類名優先；沒填且是內建分類，用內建字典翻譯
    if (c.label && typeof c.label === "object" && c.label[state.lang]) return c.label[state.lang];
    if (state.lang !== "zh-Hant" && dict[c.key]) return dict[c.key];
    return loc(c.label) || dict[c.key] || c.key;
  }
  function renderCategories() {
    var bar = document.getElementById("categoryBar");
    var cats = [{ key: "all", label: t("all") }].concat(catalog.categories);
    bar.innerHTML = cats.map(function (c) {
      return '<button type="button" class="chip' + (state.category === c.key ? " active" : "") +
        '" data-cat="' + esc(c.key) + '">' + esc(categoryLabel(c)) + "</button>";
    }).join("");
    bar.querySelectorAll("[data-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.category = btn.getAttribute("data-cat");
        renderCategories();
        renderProducts();
      });
    });
  }

  function productTags(p){return String(p.tags||"").split(/[,，、]/).map(function(s){return s.trim();}).filter(Boolean);}
  function brandOf(p){var n=String((p.name&&p.name["zh-Hant"])||p.name||"");return (n.split(" ")[0]||"其他");}
  function renderBrandPrice(){
    var brands=["all"];products.forEach(function(p){var b=brandOf(p);if(brands.indexOf(b)<0)brands.push(b);});
    var bb=document.getElementById("brandBar");if(bb){bb.innerHTML=brands.map(function(b){return '<button type="button" class="chip'+(state.brand===b?" active":"")+'" data-brand="'+b+'">'+(b==="all"?"全部品牌":b)+"</button>";}).join("");
    bb.querySelectorAll("[data-brand]").forEach(function(btn){btn.addEventListener("click",function(){state.brand=btn.getAttribute("data-brand");renderProducts();});});}
    var ranges=[["all","全部價格"],["0-5000","5千以下"],["5000-10000","5千-1萬"],["10000-20000","1萬-2萬"],["20000-999999","2萬以上"]];
    var pb=document.getElementById("priceBar");if(pb){pb.innerHTML=ranges.map(function(r){return '<button type="button" class="chip'+(state.priceRange===r[0]?" active":"")+'" data-price="'+r[0]+'">'+r[1]+"</button>";}).join("");
    pb.querySelectorAll("[data-price]").forEach(function(btn){btn.addEventListener("click",function(){state.priceRange=btn.getAttribute("data-price");renderProducts();});});}
  }
  function renderTags(){
    var bar=document.getElementById("tagBar"); if(!bar) return;
    var all=[]; products.forEach(function(p){productTags(p).forEach(function(tg){if(all.indexOf(tg)<0)all.push(tg);});});
    bar.innerHTML=all.length?(['<button type="button" class="chip'+(!state.tag?" active":"")+'" data-tag="">全部標籤</button>'].concat(all.map(function(tg){return '<button type="button" class="chip'+(state.tag===tg?" active":"")+'" data-tag="'+esc(tg)+'">#'+esc(tg)+"</button>";})).join("")):"";
    bar.querySelectorAll("[data-tag]").forEach(function(btn){btn.addEventListener("click",function(){state.tag=btn.getAttribute("data-tag");renderTags();renderProducts();});});
  }
  // ---------- 商品列表 ----------
  function visibleProducts() {
    var list = core.filterProducts(products, state.keyword, state.category);
    if (state.brand !== "all") {
      list = list.filter(function (p) { return brandOf(p) === state.brand; });
    }
    if (state.priceRange !== "all") {
      var bounds = state.priceRange.split("-").map(Number);
      if (bounds[0] === 0) {
        list = list.filter(function (p) { return p.price <= bounds[1]; });
      } else if (bounds[1] >= 999999) {
        list = list.filter(function (p) { return p.price >= bounds[0]; });
      } else {
        list = list.filter(function (p) {
          return p.price > bounds[0] && p.price <= bounds[1];
        });
      }
    }
    if (state.tag) list = list.filter(function(p){return productTags(p).indexOf(state.tag)>=0;});
    if (state.sort === "price-asc") list.sort(function (a, b) { return a.price - b.price; });
    if (state.sort === "price-desc") list.sort(function (a, b) { return b.price - a.price; });
    if (state.sort === "newest") list.sort(function (a, b) { return String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")); });
    if (state.sort === "name") list.sort(function (a, b) { return loc(a.name).localeCompare(loc(b.name)); });
    return list;
  }
  function renderProducts() {renderBrandPrice();
    renderTags();
    var list = visibleProducts();
    var grid = document.getElementById("productGrid");
    document.getElementById("noResult").hidden = list.length > 0;
    document.getElementById("productCount").textContent = "共 " + list.length + " 項商品";
    grid.innerHTML = list.map(function (p) {
      var ins = installmentText(p);
      return '<article class="product-card">' +
        '<div class="product-visual" data-detail="' + esc(p.id) + '" style="background:' + esc(p.color || "#888") + '">' +
          visualHtml(p) + (productTags(p).indexOf("二手")>=0 ? '<span class="used-badge">二手</span>' : "") + "</div>" +
        '<div class="product-body">' +
          '<div class="product-name" data-detail="' + esc(p.id) + '">' + esc(loc(p.name)) + "</div>" +
          productTags(p).map(function(tg){return '<span class="tag-badge">#'+esc(tg)+'</span>';}).join("")+'<div class="product-code">' + t("code") + "：" + esc(p.id) + "</div>" +
          '<div class="product-price">' + money(p.price) + "</div>" +
          (ins ? '<div class="product-monthly">' + esc(ins) + "</div>" : "") +
          stockBadge(p) +
          '<div class="card-actions">' +
            '<button type="button" class="btn-primary" data-add="' + esc(p.id) + '"' +
              (p.stock <= 0 ? " disabled" : "") + ">" + t("addCart") + "</button>" +
            '<a class="btn-line" target="_blank" rel="noopener" href="' +
              lineLink(askText(p)) + '">' + t("askLine") + "</a>" +
          "</div>" +
        "</div></article>";
    }).join("");
    bindProductImageFallbacks(grid);
    grid.querySelectorAll("[data-detail]").forEach(function (el) {
      el.addEventListener("click", function () { openDetail(el.getAttribute("data-detail")); });
    });
    grid.querySelectorAll("[data-add]").forEach(function (el) {
      el.addEventListener("click", function () { addToCart(el.getAttribute("data-add")); });
    });
  }
  function askText(p) {
    return t("lineAskOne") + "\n" + loc(p.name) + "（" + p.id + "）\n" +
      t("cashPrice") + "：" + money(p.price);
  }

  // ---------- 商品詳情 ----------

  function productImages(p) {
    var imgs = (p.images && p.images.length) ? p.images : (p.image ? [p.image] : []);
    return imgs.filter(Boolean);
  }
  var detailImgIdx = 0;
  function renderDetailImages(p) {
    var imgs = productImages(p);
    if (detailImgIdx >= imgs.length) detailImgIdx = 0;
    var vis = document.getElementById("detailVisual");
    vis.innerHTML = imgs.length
      ? '<img data-product-image="' + esc(p.id) + '" src="' + esc(imgs[detailImgIdx]) +
        '" alt="' + esc(loc(p.name)) + '">'
      : visualHtml(p, true);
    bindProductImageFallbacks(vis);
    document.getElementById("imgCounter").textContent =
      imgs.length ? (detailImgIdx + 1) + "/" + imgs.length : "";
    document.getElementById("thumbBar").innerHTML = imgs.map(function (src, i) {
      return '<button type="button" class="thumb' + (i === detailImgIdx ? " active" : "") +
        '" data-thumb="' + i + '"><img src="' + esc(src) + '" alt=""></button>';
    }).join("");
    Array.prototype.forEach.call(document.querySelectorAll("[data-thumb]"), function (el) {
      el.querySelector("img").addEventListener("error", function () { el.hidden = true; });
      el.addEventListener("click", function () {
        detailImgIdx = Number(el.getAttribute("data-thumb"));
        renderDetailImages(p);
      });
    });
  }
  function openDetail(id) {
    var p = byId(id);
    if (!p) return;
    state.detailId = id;
    var vis = document.getElementById("detailVisual");
    vis.style.background = p.color || "#888";
    detailImgIdx = 0;
    renderDetailImages(p);
    document.getElementById("detailName").textContent = loc(p.name);
    document.getElementById("detailCode").textContent = p.id;
    document.getElementById("detailSpecs").textContent = loc(p.specs);
    document.getElementById("detailPrice").textContent = money(p.price);
    document.getElementById("detailStock").innerHTML =
      p.stock > 0 ? p.stock + " " + stockBadge(p) : stockBadge(p);
    var ins = p.installment || {};
    var insTerms = installmentTerms(p);
    var hasIns = insTerms > 0;
    document.getElementById("detailInstallmentRow").style.display = hasIns ? "" : "none";
    document.getElementById("detailMonthlyRow").style.display = hasIns ? "" : "none";
    if (hasIns) {
      document.getElementById("detailDown").textContent = money(0);
      document.getElementById("detailMonthly").textContent =
        money(Math.ceil(p.price / insTerms)) + " × " + insTerms + " 期";
    }
    var addBtn = document.getElementById("detailAddCart");
    addBtn.disabled = p.stock <= 0;
    document.getElementById("detailAskLine").href = lineLink(askText(p));
    var wa=document.getElementById("detailAskWa"); if(wa) wa.href="https://wa.me/886911732437?text="+encodeURIComponent(askText(p));
    document.getElementById("installmentTable").innerHTML = installmentTableHtml(p);
    document.getElementById("detailShareLine").href =
      "https://line.me/R/msg/text/?" + encodeURIComponent(loc(p.name) + " " + money(p.price) + " " + productUrl(p.id));
    document.getElementById("shareMsg").textContent = "";
    document.getElementById("detailModal").hidden = false; document.body.classList.add("modal-open");
    updateDetailCounter();
  }

  // 分期試算表（0 頭期，現金價均分，實際依店家確認）
  function installmentTableHtml(p) {
    var n = installmentTerms(p);
    if (!n) return "<h4>分期</h4><p class=\"detail-specs\">本商品未達分期門檻，不提供分期。</p>";
    return "<h4>分期試算（0 頭期）</h4><table class=\"ins-table\"><tr><td>" + n + " 期</td><td>" +
      money(Math.ceil(p.price / n)) + "／期</td></tr></table>" +
      "<p class=\"detail-specs\">試算僅供參考，實際金額依店家確認。</p>";
  }
  // 商品摘要圖下載（canvas 產生 PNG）
  function saveProductImage() {
    var p = byId(state.detailId);
    if (!p) return;
    var canvas = document.createElement("canvas");
    canvas.width = 800; canvas.height = 1000;
    var ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, 800, 1000);
    var drawText = function () {
      ctx.fillStyle = "#1a1a2e"; ctx.font = "bold 44px sans-serif";
      ctx.fillText(loc(p.name), 48, 640, 704);
      ctx.font = "36px sans-serif"; ctx.fillStyle = "#444";
      ctx.fillText(loc(p.specs) || "", 48, 700, 704);
      ctx.font = "bold 56px sans-serif"; ctx.fillStyle = "#1a1a2e";
      ctx.fillText(money(p.price), 48, 790);
      ctx.font = "34px sans-serif";
      ctx.fillText(loc(cfg.storeName), 48, 880, 704);
      ctx.fillStyle = "#06c755"; ctx.font = "bold 36px sans-serif";
      ctx.fillText("LINE 詢問 @" + String(cfg.lineOfficialId || "").replace(/^@+/, ""), 48, 940, 704);
      var a = document.createElement("a");
      a.download = p.id + ".png";
      a.href = canvas.toDataURL("image/png");
      a.click();
    };
    if (p.image) {
      var img = new Image(); img.crossOrigin = "anonymous";
      img.onload = function () { ctx.drawImage(img, 48, 48, 704, 520); drawText(); };
      img.onerror = function () { ctx.fillStyle = p.color || "#888"; ctx.fillRect(48, 48, 704, 520); drawText(); };
      img.src = imgs[detailImgIdx] || imgs[0];
    } else {
      ctx.fillStyle = p.color || "#888"; ctx.fillRect(48, 48, 704, 520); drawText();
    }
  }

  // 上一款／下一款（依目前列表順序）與放大圖片
  function stepDetail(delta) {
    var list = visibleProducts();
    if (!list.length) return;
    var idx = list.map(function (p) { return p.id; }).indexOf(state.detailId);
    idx = (idx + delta + list.length) % list.length;
    openDetail(list[idx].id);
  }
  function updateDetailCounter() {
    var list = visibleProducts();
    var idx = list.map(function (p) { return p.id; }).indexOf(state.detailId);
    document.getElementById("detailCounter").textContent =
      list.length ? (idx + 1) + " / " + list.length : "";
  }
  function openZoom() {
    var p = byId(state.detailId);
    var imgs = productImages(p); if (!p || !imgs.length) return;
    var img = document.getElementById("zoomImg");
    img.src = imgs[detailImgIdx] || imgs[0]; img.classList.remove("zoomed");
    document.getElementById("zoomOverlay").hidden = false;
  }

  // 產品連結分享
  function productUrl(id) {
    return location.origin + location.pathname + "?product=" + encodeURIComponent(id);
  }
  function shareProduct() {
    var p = byId(state.detailId);
    if (!p) return;
    var url = productUrl(p.id);
    var msg = document.getElementById("shareMsg");
    if (navigator.share) {
      navigator.share({ title: loc(p.name), text: loc(p.name) + " " + money(p.price), url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { msg.textContent = "連結已複製：" + url; });
    } else {
      msg.textContent = url;
    }
  }
  function openProductFromUrl() {
    var id = new URLSearchParams(location.search).get("product");
    if (id && byId(id)) openDetail(id);
  }
  function closeDetail() { document.getElementById("detailModal").hidden = true; document.body.classList.remove("modal-open"); }

  // ---------- 購物車 ----------
  function saveCart() { localStorage.setItem("catalog-cart", JSON.stringify(state.cart)); }
  function cartEntries() {
    return Object.keys(state.cart)
      .map(function (id) { return { product: byId(id), qty: state.cart[id] }; })
      .filter(function (e) { return e.product && e.qty > 0; });
  }
  function addToCart(id) {
    var p = byId(id);
    if (!p || p.stock <= 0) return;
    state.cart[id] = Math.min((state.cart[id] || 0) + 1, p.stock);
    saveCart();
    renderCart();
    openCart();
  }
  function setQty(id, qty) {
    var p = byId(id);
    if (!p) return;
    if (qty <= 0) delete state.cart[id];
    else state.cart[id] = Math.min(qty, p.stock);
    saveCart();
    renderCart();
  }
  function cartTotal() {
    return cartEntries().reduce(function (sum, e) {
      return sum + e.product.price * e.qty;
    }, 0);
  }
  function renderCart() {
    var entries = cartEntries();
    var count = entries.reduce(function (s, e) { return s + e.qty; }, 0);
    var badge = document.getElementById("cartCount");
    badge.hidden = count === 0;
    badge.textContent = count;
    document.getElementById("cartEmpty").hidden = entries.length > 0;
    document.getElementById("cartItems").innerHTML = entries.map(function (e) {
      var p = e.product;
      return '<div class="cart-item">' +
        '<div><div class="ci-name">' + esc(loc(p.name)) + '</div>' +
        '<div class="ci-code">' + esc(p.id) + " · " + money(p.price) + "</div></div>" +
        '<div class="qty-ctrl">' +
          '<button type="button" data-dec="' + esc(p.id) + '">−</button>' +
          "<span>" + e.qty + "</span>" +
          '<button type="button" data-inc="' + esc(p.id) + '">＋</button>' +
        "</div>" +
        '<div class="ci-price">' + money(p.price * e.qty) + "</div>" +
        '<button type="button" class="ci-remove" data-remove="' + esc(p.id) + '">✕</button>' +
        "</div>";
    }).join("");
    document.getElementById("cartTotal").textContent = money(cartTotal());
    document.querySelectorAll("[data-checkout-next]").forEach(function (button) {
      button.disabled = entries.length === 0;
    });
    renderCheckoutReview();
    var lines = entries.map(function (e, i) {
      return (i + 1) + ". " + loc(e.product.name) + "（" + e.product.id + "）× " + e.qty +
        " = " + money(e.product.price * e.qty);
    });
    var text = t("lineGreeting") + "\n" + lines.join("\n") +
      "\n" + t("total") + "：" + money(cartTotal());
    document.getElementById("cartSendLine").href = lineLink(text);
    var box = document.getElementById("cartItems");
    box.querySelectorAll("[data-inc]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-inc"); setQty(id, (state.cart[id] || 0) + 1);
      });
    });
    box.querySelectorAll("[data-dec]").forEach(function (b) {
      b.addEventListener("click", function () {
        var id = b.getAttribute("data-dec"); setQty(id, (state.cart[id] || 0) - 1);
      });
    });
    box.querySelectorAll("[data-remove]").forEach(function (b) {
      b.addEventListener("click", function () { setQty(b.getAttribute("data-remove"), 0); });
    });
  }
  function checkoutInfo(form) {
    var method = form.elements.pickupMethod.value;
    var isConvenience = method === "sevenEleven" || method === "family" || method === "convenience";
    return {
      name: form.elements.name.value,
      phone: form.elements.phone.value,
      contactMethod: form.elements.contactMethod.value,
      pickupMethod: method,
      address: method === "delivery" ? form.elements.address.value : "",
      note: form.elements.note.value,
      pickupStoreId: isConvenience ? form.elements.pickupStoreId.value : "",
      pickupStoreName: isConvenience ? form.elements.pickupStoreName.value : ""
    };
  }
  function updateDeliveryFields() {
    var form = document.getElementById("checkoutForm");
    var method = form.elements.pickupMethod.value;
    var isConvenience = method === "sevenEleven" || method === "family";
    var isDelivery = method === "delivery";
    var storeFields = document.getElementById("convenienceFields");
    var addressField = document.getElementById("deliveryAddressField");
    document.getElementById("sevenElevenTools").hidden = method !== "sevenEleven";
    document.getElementById("familyTools").hidden = method !== "family";
    storeFields.hidden = !isConvenience;
    addressField.hidden = !isDelivery;
    form.elements.pickupStoreId.required = isConvenience;
    form.elements.pickupStoreName.required = isConvenience;
    form.elements.address.required = isDelivery;
    if (!isConvenience) {
      form.elements.pickupStoreId.value = "";
      form.elements.pickupStoreName.value = "";
    }
    if (!isDelivery) form.elements.address.value = "";
  }
  function renderCheckoutReview() {
    var box = document.getElementById("checkoutReview");
    if (!box) return;
    var form = document.getElementById("checkoutForm");
    var info = checkoutInfo(form);
    var methodLabels = {
      store: "門市自取",
      sevenEleven: "7-ELEVEN",
      family: "全家",
      delivery: "宅配到府"
    };
    var contactLabels = { phone: "電話", line: "LINE" };
    var entries = cartEntries();
    var itemRows = entries.map(function (entry) {
      return "<p>" + esc(loc(entry.product.name)) + " × " + entry.qty + "　" +
        money(entry.product.price) + "　小計 " + money(entry.product.price * entry.qty) + "</p>";
    }).join("");
    var shippingDetails = methodLabels[info.pickupMethod] || "尚未選擇";
    if (info.pickupStoreName) {
      shippingDetails += "<br>門市：" + esc(info.pickupStoreName) +
        "（" + esc(info.pickupStoreId) + "）";
    } else if (info.address) {
      shippingDetails += "<br>地址：" + esc(info.address);
    }
    box.innerHTML =
      '<div class="checkout-review-section"><h5>商品明細</h5>' +
        (itemRows || "<p>購物車是空的</p>") +
        '<p class="review-total">總金額：' + money(cartTotal()) + "</p></div>" +
      '<div class="checkout-review-section"><h5>聯絡資料</h5><p>' +
        esc(info.name || "尚未填寫") + " · " + esc(info.phone || "尚未填寫") +
        " · " + esc(contactLabels[info.contactMethod] || "尚未選擇") + "</p></div>" +
      '<div class="checkout-review-section"><h5>配送資訊</h5><p>' +
        shippingDetails + "</p></div>";
  }
  function setCheckoutStep(step) {
    state.checkoutStep = step;
    document.querySelectorAll("[data-checkout-step]").forEach(function (section) {
      section.hidden = Number(section.getAttribute("data-checkout-step")) !== step;
    });
    document.querySelectorAll("[data-progress-step]").forEach(function (item) {
      if (Number(item.getAttribute("data-progress-step")) === step) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
    });
    document.getElementById("checkoutMsg").textContent = "";
    document.getElementById("contactStepMsg").textContent = "";
    document.getElementById("deliveryStepMsg").textContent = "";
    if (step === 4) renderCheckoutReview();
  }
  function validateCheckoutStep(step) {
    var form = document.getElementById("checkoutForm");
    var info = checkoutInfo(form);
    var message = "";
    if (step === 1 && !cartEntries().length) message = "購物車是空的，請先加入商品。";
    if (step === 2) {
      var contactErrors = core.validateCheckout({
        name: info.name, phone: info.phone, contactMethod: info.contactMethod,
        pickupMethod: "store"
      });
      message = contactErrors.join("\n");
    }
    if (step === 3) message = core.validateCheckout(info).join("\n");
    var messageId = step === 2 ? "contactStepMsg" : "deliveryStepMsg";
    if (step > 1) document.getElementById(messageId).textContent = message;
    return !message;
  }
  function openCart() {
    setCheckoutStep(1);
    document.getElementById("cartDrawer").hidden = false;
  }
  function closeCart() { document.getElementById("cartDrawer").hidden = true; document.body.classList.remove("modal-open"); }

  // ---------- 會員與訂單（v3 Google 串接） ----------
  function apiUrl() { return (cfg.appsScriptUrl || "").trim(); }
  function apiPost(payload) {
    return fetch(apiUrl(), {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function (r) { return r.json(); });
  }
  function saveMemberLocal(member) {
    state.member = member;
    localStorage.setItem("catalog-member", JSON.stringify(member));
    renderMember();
  }
  function renderMember() {
    var btn = document.getElementById("memberBtn");
    var status = document.getElementById("memberStatus");
    if (state.member) {
      btn.textContent = state.member.displayName || "會員";
      status.textContent = "已登入：" + (state.member.displayName || "") +
        (state.member.phone ? "（" + state.member.phone + "）" : "，下單購買時再填聯絡資料即可");
      var f = document.getElementById("memberForm");
      f.elements.displayName.value = state.member.displayName || "";
      f.elements.phone.value = state.member.phone || "";
      f.elements.address.value = state.member.address || "";
      // 結帳表單自動帶入
      var cf = document.getElementById("checkoutForm");
      if (!cf.elements.name.value) cf.elements.name.value = state.member.displayName || "";
      if (!cf.elements.phone.value) cf.elements.phone.value = state.member.phone || "";
      if (!cf.elements.address.value) cf.elements.address.value = state.member.address || "";
    } else {
      btn.textContent = "會員登入";
      status.textContent = "用 LINE 或 Google 一鍵登入，瀏覽不用填資料，下單時再填。" +
        (!cfg.lineLoginChannelId && !cfg.googleClientId ? "（目前未設定登入，使用範例假登入展示流程）" : "");
    }
  }

  // 導航到門市：偵測客人位置，開 Google Maps 導航；拒絕定位改門市地圖
  function navigateToStore() {
    var dest = encodeURIComponent(cfg.mapQuery || cfg.address || "");
    var fallback = function (msg) {
      document.getElementById("navMsg").textContent = msg || "";
      window.open(cfg.mapUrl || ("https://www.google.com/maps/search/?api=1&query=" + dest), "_blank");
    };
    if (!navigator.geolocation) { fallback("此裝置不支援定位，已開啟門市地圖。"); return; }
    document.getElementById("navMsg").textContent = "定位中…";
    navigator.geolocation.getCurrentPosition(function (pos) {
      document.getElementById("navMsg").textContent = "";
      var origin = pos.coords.latitude + "," + pos.coords.longitude;
      window.open("https://www.google.com/maps/dir/?api=1&origin=" +
        encodeURIComponent(origin) + "&destination=" + dest + "&travelmode=driving", "_blank");
    }, function () {
      fallback("未取得定位，已開啟門市地圖，可在地圖上按導航。");
    }, { timeout: 8000, maximumAge: 60000 });
  }

  // PWA 一鍵桌面快捷
  var deferredInstall = null;
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); deferredInstall = e;
    var b = document.getElementById("installBtn");
    if (b) b.textContent = "一鍵加入桌面快捷";
    var msg = document.getElementById("installMsg");
    if (msg) msg.textContent = "點按鈕會跳安裝確認，確認後桌面出現圖示。";
  });
  window.addEventListener("appinstalled", function () {
    deferredInstall = null;
    var msg = document.getElementById("installMsg");
    if (msg) msg.textContent = "已加入桌面，下次點桌面圖示開啟。";
  });
  function installShortcut() {
    var msg = document.getElementById("installMsg");
    if (deferredInstall) {
      deferredInstall.prompt();
      deferredInstall.userChoice.then(function () { deferredInstall = null; });
    } else if (/iphone|ipad|ipod/i.test(navigator.userAgent)) {
      msg.textContent = "iPhone/iPad：點瀏覽器下方「分享」→「加入主畫面」→「新增」，桌面就會出現型錄圖示。";
    } else {
      msg.textContent = "此瀏覽器未提供一鍵安裝（常見於 LINE/Facebook 內建瀏覽器）。最短步驟：複製網址到 Chrome 開啟，再點本按鈕；或瀏覽器選單（⋮）→「安裝應用程式」。";
    }
  }
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  // 地圖找附近超商
  function findNearbyStore(keyword) {
    var search = function (center) {
      var q = encodeURIComponent(keyword);
      var url = "https://www.google.com/maps/search/?api=1&query=" + q +
        (center ? "&center=" + encodeURIComponent(center) : "");
      window.open(url, "_blank");
    };
    if (!navigator.geolocation) { search(""); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      search(pos.coords.latitude + "," + pos.coords.longitude);
    }, function () { search(""); }, { timeout: 8000, maximumAge: 60000 });
  }
  function lineLogin() {
    if (cfg.lineLoginChannelId) {
      var redirectUri = location.origin + location.pathname;
      var url = "https://access.line.me/oauth2/v2.1/authorize?response_type=code" +
        "&client_id=" + encodeURIComponent(cfg.lineLoginChannelId) +
        "&redirect_uri=" + encodeURIComponent(redirectUri) +
        "&state=catalog&scope=profile%20openid";
      location.href = url;
    } else {
      // 範例假登入（未設定 LINE Login 頻道時展示流程）
      var name = prompt("範例假登入：請輸入顯示名稱", "範例會員");
      if (!name) return;
      saveMemberLocal({
        memberId: "demo-" + Date.now().toString(36),
        lineUserId: "", displayName: name, phone: "", address: "", demo: true
      });
    }
  }

  // Google 登入（Google Identity Services，免費；config 填 googleClientId）
  function googleLogin() {
    if (cfg.googleClientId && window.google && google.accounts && google.accounts.id) {
      google.accounts.id.initialize({
        client_id: cfg.googleClientId,
        callback: handleGoogleCredential
      });
      google.accounts.id.renderButton(document.getElementById("googleBtnWrap"),
        { theme: "outline", size: "large", text: "signin_with" });
      google.accounts.id.prompt();
    } else {
      // 範例假登入（未設定 Google Client ID 時展示流程）
      var name = prompt("範例假登入（Google）：請輸入顯示名稱", "範例會員");
      if (!name) return;
      saveMemberLocal({
        memberId: "demo-google-" + Date.now().toString(36),
        provider: "google", googleSub: "", email: "",
        displayName: name, phone: "", address: "", demo: true
      });
    }
  }
  function handleGoogleCredential(response) {
    var finish = function (member) {
      saveMemberLocal(member);
      if (apiUrl()) apiPost({ action: "saveMember", member: member }).catch(function () {});
    };
    if (apiUrl()) {
      // 交 Apps Script 驗證 ID token 後寫入會員分頁
      apiPost({ action: "googleLogin", credential: response.credential })
        .then(function (res) { if (res.ok && res.member) finish(res.member); })
        .catch(function () {});
    } else {
      try {
        var payload = JSON.parse(atob(response.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        finish({
          memberId: "google-" + payload.sub, provider: "google",
          googleSub: payload.sub, email: payload.email || "",
          displayName: payload.name || "", phone: "", address: ""
        });
      } catch (e) { /* 忽略無法解析的憑證 */ }
    }
  }
  function handleLineCallback() {
    var params = new URLSearchParams(location.search);
    var code = params.get("code");
    if (!code || !apiUrl()) return;
    apiPost({ action: "lineLogin", code: code, redirectUri: location.origin + location.pathname })
      .then(function (res) {
        if (res.ok && res.member) saveMemberLocal(res.member);
        history.replaceState({}, "", location.pathname);
      })
      .catch(function () { history.replaceState({}, "", location.pathname); });
  }
  function submitMemberForm(e) {
    e.preventDefault();
    var f = e.target;
    var base = state.member || {
      memberId: "guest-" + Date.now().toString(36), lineUserId: "", displayName: ""
    };
    var member = core.mergeMember(base, {
      displayName: f.elements.displayName.value.trim(),
      phone: f.elements.phone.value.trim(),
      address: f.elements.address.value.trim()
    });
    saveMemberLocal(member);
    if (apiUrl()) {
      apiPost({ action: "saveMember", member: member }).catch(function () {});
    }
    document.getElementById("memberStatus").textContent = "會員資料已儲存。";
  }
  function submitCheckout(e) {
    e.preventDefault();
    if (state.checkoutStep !== 4) {
      if (validateCheckoutStep(state.checkoutStep)) setCheckoutStep(state.checkoutStep + 1);
      return;
    }
    var f = e.target;
    var info = checkoutInfo(f);
    var msg = document.getElementById("checkoutMsg");
    var entries = cartEntries();
    if (!entries.length) { msg.textContent = "購物車是空的。"; return; }
    var errors = core.validateCheckout(info);
    if (errors.length) { msg.textContent = errors.join("\n"); return; }
    var order = core.buildOrder(state.member, entries, info);
    // 會員寄件資料自動保存，下次帶入
    if (state.member) {
      saveMemberLocal(core.mergeMember(state.member, {
        displayName: info.name, phone: info.phone, address: info.address
      }));
      if (apiUrl()) apiPost({ action: "saveMember", member: state.member }).catch(function () {});
    }
    function done(text) {
      msg.textContent = text;
      state.cart = {}; saveCart(); renderCart();
    }
    if (apiUrl()) {
      msg.textContent = "訂單送出中…";
      apiPost({ action: "createOrder", order: order }).then(function (res) {
        if (res.ok) done("✅ 訂單已送出（" + order.orderId + "），店家會再與您確認。");
        else msg.textContent = "訂單送出失敗，請改用 LINE 傳送或稍後再試。";
      }).catch(function () {
        msg.textContent = "訂單送出失敗（連不到伺服器），請改用 LINE 傳送。";
      });
    } else {
      // 未設定 Apps Script：訂單存本機展示
      var orders = JSON.parse(localStorage.getItem("catalog-demo-orders") || "[]");
      orders.push(order);
      localStorage.setItem("catalog-demo-orders", JSON.stringify(orders));
      done("✅ 訂單已記錄（" + order.orderId + "）。目前未串接 Google 試算表，為本機展示模式。");
    }
  }
  function showMyOrders() {
    var box = document.getElementById("myOrdersList");
    function render(orders) {
      if (!orders.length) { box.innerHTML = '<p class="detail-specs">還沒有訂單。</p>'; return; }
      box.innerHTML = orders.map(function (o) {
        var items = (o.items || []).map(function (i) {
          return esc(i.name) + " × " + i.qty;
        }).join("、");
        return '<div class="order-item"><div class="oi-head"><span>' + esc(o.orderId) +
          "</span><span>" + esc(o.status || "") + "</span></div>" +
          "<div>" + items + "</div><div>" + money(o.total) + " · " +
          esc(String(o.createdAt || "").slice(0, 16).replace("T", " ")) + "</div></div>";
      }).join("");
    }
    if (apiUrl() && state.member) {
      fetch(apiUrl() + "?action=myOrders&memberId=" + encodeURIComponent(state.member.memberId) +
        "&phone=" + encodeURIComponent(state.member.phone || ""))
        .then(function (r) { return r.json(); })
        .then(function (res) { render(res.orders || []); })
        .catch(function () { render([]); });
    } else {
      var orders = JSON.parse(localStorage.getItem("catalog-demo-orders") || "[]");
      if (state.member) {
        orders = orders.filter(function (o) {
          return o.memberId === state.member.memberId || o.phone === state.member.phone;
        });
      }
      render(orders.reverse());
    }
  }

  // ---------- 事件綁定 ----------
  function bind() {
    document.getElementById("searchInput").addEventListener("input", function (e) {
      state.keyword = e.target.value;
      renderProducts();
    });
    document.getElementById("sortSelect").addEventListener("change", function (e) {
      state.sort = e.target.value;
      renderProducts();
    });
    document.getElementById("langSelect").addEventListener("change", function (e) {
      state.lang = e.target.value;
      localStorage.setItem("catalog-lang", state.lang);
      applyStatic();
      renderCategories();
      renderProducts();
      renderCart();
      if (!document.getElementById("detailModal").hidden && state.detailId) {
        openDetail(state.detailId);
      }
    });
    document.getElementById("cartBtn").addEventListener("click", openCart);
    document.querySelectorAll("[data-checkout-next]").forEach(function (button) {
      button.addEventListener("click", function () {
        if (validateCheckoutStep(state.checkoutStep)) setCheckoutStep(state.checkoutStep + 1);
      });
    });
    document.querySelectorAll("[data-checkout-prev]").forEach(function (button) {
      button.addEventListener("click", function () { setCheckoutStep(state.checkoutStep - 1); });
    });
    document.querySelector('[name="pickupMethod"]').addEventListener("change", function () {
      updateDeliveryFields();
      renderCheckoutReview();
    });
    document.querySelectorAll("[data-close-cart]").forEach(function (el) {
      el.addEventListener("click", closeCart);
    });
    document.querySelectorAll("[data-close-detail]").forEach(function (el) {
      el.addEventListener("click", closeDetail);
    });
    document.getElementById("detailAddCart").addEventListener("click", function () {
      if (state.detailId) { closeDetail(); addToCart(state.detailId); }
    });
    document.getElementById("cartClear").addEventListener("click", function () {
      state.cart = {};
      saveCart();
      renderCart();
    });
    document.getElementById("shareBtn").addEventListener("click", function () {
      var btn = this;
      function done() {
        var old = btn.textContent;
        btn.textContent = t("copied");
        setTimeout(function () { btn.textContent = old; }, 1800);
      }
      if (navigator.share) {
        navigator.share({ title: document.title, url: location.href }).catch(function () {});
      } else if (navigator.clipboard) {
        navigator.clipboard.writeText(location.href).then(done);
      } else {
        prompt(t("shareCopy"), location.href);
      }
    });
    document.getElementById("memberBtn").addEventListener("click", function () {
      renderMember();
      document.getElementById("memberModal").hidden = false;
    });
    document.querySelectorAll("[data-close-member]").forEach(function (el) {
      el.addEventListener("click", function () {
        document.getElementById("memberModal").hidden = true;
      });
    });
    document.getElementById("lineLoginBtn").addEventListener("click", lineLogin);
    document.getElementById("googleLoginBtn").addEventListener("click", googleLogin);
    document.getElementById("navBtn").addEventListener("click", navigateToStore);
    document.getElementById("installBtn").addEventListener("click", installShortcut);
    document.getElementById("detailSaveImg").addEventListener("click", saveProductImage);
    document.getElementById("near711Btn").addEventListener("click", function () { findNearbyStore("7-ELEVEN"); });
    document.getElementById("nearFamilyBtn").addEventListener("click", function () { findNearbyStore("全家便利商店"); });
    document.getElementById("prevProductBtn").addEventListener("click", function () { stepDetail(-1); });
    document.getElementById("nextProductBtn").addEventListener("click", function () { stepDetail(1); });
    document.getElementById("detailVisual").addEventListener("click", openZoom);
    document.getElementById("zoomClose").addEventListener("click", function () { document.getElementById("zoomOverlay").hidden = true; });
    document.getElementById("zoomImg").addEventListener("click", function () { this.classList.toggle("zoomed"); });
    document.getElementById("detailShareBtn").addEventListener("click", shareProduct);
    document.getElementById("logoutBtn").addEventListener("click", function () {
      state.member = null;
      localStorage.removeItem("catalog-member");
      renderMember();
      document.getElementById("myOrdersList").innerHTML = "";
    });
    document.getElementById("memberForm").addEventListener("submit", submitMemberForm);
    document.getElementById("myOrdersBtn").addEventListener("click", showMyOrders);
    document.getElementById("checkoutForm").addEventListener("submit", submitCheckout);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeDetail(); closeCart();
        document.getElementById("memberModal").hidden = true;
      }
    });
  }

  function renderAll() {
    applyStatic();
    renderCategories();
    renderProducts();
    renderCart();
  }

  // 先用範例備援渲染，再讀 products.json／config.json 覆蓋
  renderAll();
  bind();
  var fallbackUsed = false;
  function fetchJson(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
  }
  function loadCatalog() {
    function apply(data) {
      catalog = core.normalizeCatalog(data);
      products = core.publishedProducts(catalog.products); // 下架商品前台不顯示
      renderAll();
      openProductFromUrl();
    }
    if (apiUrl()) {
      // v3：透過 Apps Script 讀 Google 試算表商品
      fetch(apiUrl() + "?action=products")
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res.ok) throw new Error(res.error || "apps script error");
          fetchJson("demo-products.json").then(function(demo){
            var cat=res.catalog; var ids={}; (cat.products||[]).forEach(function(p){ids[p.id]=1;});
            (demo.products||[]).forEach(function(p){if(!ids[p.id])cat.products.push(p);});
            apply(cat);
          }).catch(function(){apply(res.catalog);});
        })
        .catch(function () {
          fetchJson("products.json").then(apply).catch(function () {
            document.getElementById("fallbackNotice").hidden = false;
          });
        });
    } else {
      fetchJson("products.json").then(apply).catch(function () {
        document.getElementById("fallbackNotice").hidden = false;
      });
    }
  }
  fetchJson("config.json").then(function (data) {
    cfg = Object.assign({}, window.STORE_CONFIG, data);
    renderAll();
    renderMember();
    loadCatalog();
    if (apiUrl() && !sessionStorage.getItem("catalog-visit-recorded")) {
      sessionStorage.setItem("catalog-visit-recorded", "1");
      apiPost({ action: "recordVisit", memberId: state.member ? state.member.memberId : "" }).catch(function () {});
    }
    handleLineCallback();
  }).catch(function () {
    document.getElementById("fallbackNotice").hidden = false;
    loadCatalog();
  });
  var heroSlides=[
    {tag:"主打推薦 · 新機",title:"全新 iPhone 17 Pro Max",desc:"現金價、庫存、分期一次看，價格以店內確認為準。",img:"https://e3c-shop-preview.smarttoucan1024.chatgpt.site/assets/iphone17-pro-max/orange-9456.jpg",tab:"iPhone 17 Pro Max"},
    {tag:"主打推薦 · 二手手機",title:"二手好機，超值入手",desc:"精選二手手機，依照品牌、型號與容量查找適合你的機款。",img:"https://e3c-shop-preview.smarttoucan1024.chatgpt.site/assets/products/9636.jpg",tab:"二手手機"},
    {tag:"主打推薦 · 配件",title:"REMAX Watch 31",desc:"磁吸智慧手錶，配件一起帶更划算。",img:"https://e3c-shop-preview.smarttoucan1024.chatgpt.site/assets/watch31/colors.jpg",tab:"REMAX WATCH31"},
    {tag:"主打推薦 · 平板",title:"CCIT Tab G18 Pro",desc:"大螢幕平板，追劇上課都方便。",img:"https://e3c-shop-preview.smarttoucan1024.chatgpt.site/assets/ccit-tab-g18-pro/colors.png",tab:"CCIT Tab G18 Pro"},
    {tag:"主打推薦 · 筆電",title:"MacBook Air 13 吋 M5",desc:"輕薄筆電，門市現貨確認中。",img:"https://e3c-shop-preview.smarttoucan1024.chatgpt.site/assets/macbook-air-m5/front.jpg",tab:"MacBook Air M5"}];
  for(var hi=1;hi<=5;hi++){var hs=heroSlides[hi-1];
    if(cfg["hero"+hi+"Tag"])hs.tag=cfg["hero"+hi+"Tag"];
    if(cfg["hero"+hi+"Tab"])hs.tab=cfg["hero"+hi+"Tab"];
    if(cfg["hero"+hi+"Title"])hs.title=cfg["hero"+hi+"Title"];
    if(cfg["hero"+hi+"Desc"])hs.desc=cfg["hero"+hi+"Desc"];
    if(cfg["hero"+hi+"Img"])hs.img=cfg["hero"+hi+"Img"];}
  var heroIdx=0,heroTimer=null;
  function showHero(i){heroIdx=(i+heroSlides.length)%heroSlides.length;var s=heroSlides[heroIdx];
    var t=document.getElementById("heroTag");if(!t)return;
    t.textContent=s.tag;document.getElementById("heroTitle").textContent=s.title;
    document.getElementById("heroDesc").textContent=s.desc;
    var heroImg=document.getElementById("heroImg");
    var heroFallback=document.getElementById("heroImageFallback");
    if(!heroFallback){heroFallback=document.createElement("div");heroFallback.id="heroImageFallback";
      heroFallback.className="hero-image-fallback";heroImg.parentNode.appendChild(heroFallback);}
    heroFallback.hidden=true;heroImg.hidden=false;
    heroImg.onerror=function(){heroImg.hidden=true;heroFallback.textContent="圖片暫不可用："+s.title;heroFallback.hidden=false;};
    heroImg.src=s.img;
    document.querySelectorAll("#heroTabs button").forEach(function(b,j){b.classList.toggle("active",j===heroIdx);});}
  var tabs=document.getElementById("heroTabs");
  if(tabs){heroSlides.forEach(function(s,i){var b=document.createElement("button");b.type="button";b.textContent=s.tab;
    b.addEventListener("click",function(){showHero(i);});tabs.appendChild(b);});
    showHero(0);
    heroTimer=setInterval(function(){showHero(heroIdx+1);},5000);
    document.getElementById("heroNext").addEventListener("click",function(){showHero(heroIdx+1);});
    document.getElementById("heroPrev").addEventListener("click",function(){showHero(heroIdx-1);});
    document.getElementById("heroPause").addEventListener("click",function(e){
      if(heroTimer){clearInterval(heroTimer);heroTimer=null;e.target.textContent="▶";}
      else{heroTimer=setInterval(function(){showHero(heroIdx+1);},5000);e.target.textContent="⏸";}});}
  var rb=document.getElementById("refreshBtn");
  if(rb) rb.addEventListener("click",function(){rb.disabled=true;rb.textContent="更新中…";
    fetchJson("config.json?t="+Date.now()).then(function(data){cfg=Object.assign({},window.STORE_CONFIG,data);renderAll();}).catch(function(){});
    loadCatalog();
    setTimeout(function(){rb.disabled=false;rb.textContent="🔄 即時更新資訊";
      var st=document.getElementById("syncText"); if(st) st.textContent="已更新 "+new Date().toLocaleTimeString("zh-TW")+" · 價格與庫存以門市即時回覆為準";},1200);});
  renderMember();
})();
