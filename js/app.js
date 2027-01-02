// ============================================================
// 型錄主程式：分類／搜尋／排序／詳情／購物車／LINE／多語／分享
// 商品資料讀 products.json、店家設定讀 config.json（後台維護）；
// 讀不到時用 js/products.js 與 js/config.js 的範例備援並顯示提示。
// ============================================================
(function () {
  "use strict";
  var core = window.CatalogCore;
  var imageUtils = window.CatalogImageUtils;
  function displayImageUrl(value, size) {
    return imageUtils ? imageUtils.normalizeImageUrl(value, size) : value;
  }
  function phoneTelNumber(value) {
    var phone = String(value || "").replace(/[^0-9+]/g, "");
    return /^0\d/.test(phone) ? "+886" + phone.slice(1) : phone;
  }
  var FOOTER_AD_TEXT = "網站製作：椏法工作室 Yaffa Studio";
  var FOOTER_AD_LINK = "https://yaffashop2016-dev.github.io/";
  var publishedStoreSettings = {};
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
    return Object.assign({}, window.STORE_CONFIG, config || {}, {
      footerAdText: FOOTER_AD_TEXT,
      footerAdLink: FOOTER_AD_LINK
    });
  }
  function mergePublicStoreSettings(config, settings) {
    settings = core.normalizePublishedStoreSettings(settings);
    var allowed = {};
    PUBLIC_STORE_KEYS.forEach(function (key) {
      if (Object.prototype.hasOwnProperty.call(settings, key)) allowed[key] = settings[key];
    });
    publishedStoreSettings = allowed;
    return normalizeStoreConfig(Object.assign({}, config, allowed));
  }
  var cfg = normalizeStoreConfig(window.STORE_CONFIG); (function(){function fixNotes(){document.querySelectorAll('[data-i18n="deliveryBody"],[data-i18n="installmentBody"],[data-i18n="returnsBody"]').forEach(function(el){if(el.parentNode&&el.parentNode.textContent.indexOf('待店家正式確認')<0){var p=document.createElement('p');p.textContent='※ 待店家正式確認，實際以店家回覆為準。';el.parentNode.appendChild(p);}});document.querySelectorAll('p').forEach(function(el){if(el.textContent.indexOf('現金價、庫存、分期一次看')>=0){el.textContent=el.textContent.replace('現金價、庫存、分期一次看','價格與庫存僅供參考，實際請聯繫店家確認');}});}setInterval(fixNotes,1000);fixNotes();})();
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
    navFilter: "all",
    filterGroup: "",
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
    return '<div class="image-fallback"><span class="pv-code">' + esc(p.id) + "</span></div>";
  }
  function visualHtml(p) {
    if (p.image) {
      return '<img data-product-image="' + esc(p.id) + '" src="' + esc(displayImageUrl(p.image, 1200)) +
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
    return installmentTermsForAmount(p.price);
  }
  function installmentTermsForAmount(amount) {
    var min = Number(cfg.installmentMin) || 5000;
    var high = Number(cfg.installmentHigh) || 10000;
    if (amount < min) return 0;
    if (amount >= high) return Number(cfg.installmentHighTerms) || 12;
    return Number(cfg.installmentMidTerms) || 3;
  }
  function publishedInstallmentFeeSettings() {
    return core.normalizeInstallmentFeeSettings(publishedStoreSettings);
  }
  function installmentText(p) {
    var n = installmentTerms(p);
    if (!n) return "";
    var settings = publishedInstallmentFeeSettings();
    var result = core.calculateInstallment(
      p.price, n, settings.installmentFeeType, settings.installmentFeeValue
    );
    if (!result.feeAmount) return "分期 " + money(Math.ceil(p.price / n)) + " × " + n + " 期";
    var final = result.finalInstallmentAmount === result.installmentAmount
      ? ""
      : "（最後一期 " + money(result.finalInstallmentAmount) + "）";
    return "分期 " + money(result.installmentAmount) + " × " + n + " 期" +
      final + "（含手續費）";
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
    phone.href = "tel:" + phoneTelNumber(cfg.phone);
    document.getElementById("contactAddress").textContent = cfg.address;
    var fbLink = document.getElementById("fbLink");
    fbLink.hidden = !String(cfg.facebookUrl || "").trim();
    fbLink.href = cfg.facebookUrl || "#";
    var ig=document.getElementById("igLink"); if(ig){ig.hidden=!cfg.instagramUrl; [1,2].forEach(function(n){var a=document.getElementById("customLink"+n); var t=(cfg["customLink"+n+"Title"]||"").trim(); var u=(cfg["customLink"+n+"Url"]||"").trim(); if(a){if(t&&/^https?:\/\//i.test(u)){a.textContent=t;a.href=u;a.hidden=false;}else a.hidden=true;}}); if(cfg.instagramUrl)ig.href=cfg.instagramUrl;}
    document.getElementById("callBtn").href = "tel:" + phoneTelNumber(cfg.phone);
    var bannerText = loc(cfg.bannerText);
    var banner = document.getElementById("banner");
    var bannerLink = document.getElementById("bannerLink");
    var bimg = document.getElementById("bannerImg");
    banner.hidden = !bannerText && !cfg.bannerImage;
    document.getElementById("bannerText").textContent = bannerText;
    bannerLink.href = cfg.bannerLink || "#";
    if (cfg.bannerImage) { bimg.src = displayImageUrl(cfg.bannerImage, 1600); bimg.hidden = false; }
    else { bimg.removeAttribute("src"); bimg.hidden = true; }
    document.getElementById("repairShippingBody").textContent = loc(cfg.repairShippingBody);
    document.getElementById("installmentDocsBody").textContent = loc(cfg.installmentDocsBody);
    var mapLink = document.getElementById("mapLink");
    mapLink.href = cfg.mapUrl || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("台中市中區綠川西街135號3樓265&275室");
    mapLink.hidden = false;
    document.getElementById("mapFrame").src =
      "https://maps.google.com/maps?q=" + encodeURIComponent((function () { var r = cfg.mapQuery || cfg.address || "台中市中區綠川西街135號3樓265&275室"; return r; })()) + "&z=17&output=embed";
    var ad=document.getElementById("footerAd"); if(ad&&cfg.footerAdText&&cfg.footerAdText.indexOf("椏法")>=0){ad.innerHTML="";var l=document.createElement("a");l.href=cfg.footerAdLink||"#";l.target="_blank";l.rel="noopener";l.textContent=cfg.footerAdText;ad.appendChild(l);if(cfg.footerAdLine){ad.appendChild(document.createTextNode(" · LINE "+cfg.footerAdLine));}}
    (document.getElementById("footerStore")||{}).textContent = loc(cfg.storeName);
    document.getElementById("qrImg").src =
      "https://api.qrserver.com/v1/create-qr-code/?size=140x140&data=" +
      encodeURIComponent(location.href);
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var key = el.getAttribute("data-i18n");
      // 店家設定有填多語說明時優先用它，沒填用內建字典
      var fromConfig = (key==="phone"||key==="address") ? "" : (cfg[key] ? loc(cfg[key]) : "");
      var explicitlyPublished = Object.prototype.hasOwnProperty.call(publishedStoreSettings, key);
      el.textContent = explicitlyPublished ? fromConfig : (fromConfig || t(key));
    });
    document.querySelectorAll("[data-i18n-ph]").forEach(function (el) {
      el.placeholder = t(el.getAttribute("data-i18n-ph"));
    });
    var shippingAddressTitle = document.getElementById("shippingAddressTitle");
    if (shippingAddressTitle) shippingAddressTitle.textContent = t("serviceShippingAddress");
    document.getElementById("langSelect").value = state.lang;
    updateDeliveryFields();
    var serviceCardKeys = {
      screen: ["serviceScreenTitle", "serviceScreenDesc", "serviceViewFlow"],
      battery: ["serviceBatteryTitle", "serviceBatteryDesc", "serviceViewFlow"],
      board: ["serviceBoardTitle", "serviceBoardDesc", "serviceViewFlow"],
      data: ["serviceDataTitle", "serviceDataDesc", "serviceViewFlow"],
      pickup: ["servicePickupTitle", "servicePickupDesc", "serviceViewPickup"],
      convenience: ["serviceConvenienceTitle", "serviceConvenienceDesc", "serviceViewFlow"],
      delivery: ["serviceDeliveryTitle", "serviceDeliveryDesc", "serviceViewFlow"]
    };
    document.querySelectorAll("[data-service]").forEach(function (card) {
      var keys = serviceCardKeys[card.getAttribute("data-service")];
      if (!keys) return;
      card.querySelector(".service-card-title").textContent = t(keys[0]);
      card.querySelector(".service-card-desc").textContent = t(keys[1]);
      card.querySelector(".service-card-action").textContent = t(keys[2]);
    });
  }

  // ---------- 服務流程彈窗 ----------
  var serviceStoreAddressActual = "台中市中區綠川西街135號3樓265&275室";
  var serviceShippingName = "泰信e3c通訊";
  var serviceShippingPhone = "+886 926 109 924";
  var serviceShippingPhoneHref = phoneTelNumber(serviceShippingPhone);
  var serviceStoreCoords = { lat: 24.1369, lng: 120.6841 };
  var lastServiceKey = "";

  var serviceContent = {
    screen: {
      "zh-Hant": { intro: "先傳照片與型號，檢測後報價。", steps: ["LINE 傳損傷照片與型號","店家檢測並報價","確認後維修（到店或寄送）","維修完成通知取件"], reminder: "維修費用與可行性以檢測結果為準。" },
      "th": { intro: "ส่งรูปและรุ่นเครื่องก่อน ตรวจสอบแล้วเสนอราคา", steps: ["ส่งรูปความเสียหายและรุ่นผ่าน LINE","ร้านตรวจสอบและเสนอราคา","ยืนยันแล้วซ่อมที่ร้านหรือส่งมาซ่อม","แจ้งรับสินค้าหลังซ่อมเสร็จ"], reminder: "ค่าซ่อมและความเป็นไปได้ขึ้นอยู่กับผลตรวจสอบ" },
      "vi": { intro: "Gửi ảnh và mẫu máy trước, kiểm tra rồi báo giá.", steps: ["Gửi ảnh hư hỏng và mẫu máy qua LINE","Cửa hàng kiểm tra và báo giá","Xác nhận rồi sửa tại cửa hàng hoặc gửi hàng","Thông báo nhận máy sau khi sửa xong"], reminder: "Chi phí và khả năng sửa chữa dựa trên kết quả kiểm tra." },
      "id": { intro: "Kirim foto dan model terlebih dahulu, diperiksa lalu ditawarkan harganya.", steps: ["Kirim foto kerusakan dan model lewat LINE","Toko memeriksa dan memberikan penawaran","Konfirmasi lalu perbaiki di toko atau kirim barang","Diberitahu untuk mengambil setelah selesai"], reminder: "Biaya dan kelayakan perbaikan mengikuti hasil pemeriksaan." }
    },
    battery: {
      "zh-Hant": { intro: "確認才動工，維修有保固。", steps: ["告知手機型號與電池狀況","確認報價","更換電池並檢測","取件"], reminder: "電池膨脹提醒：請勿擠壓或自行拆解，盡快聯絡店家。" },
      "th": { intro: "ยืนยันก่อนดำเนินการ งานซ่อมมีรับประกัน", steps: ["แจ้งรุ่นและสภาพแบตเตอรี่","ยืนยันราคาก่อนดำเนินการ","เปลี่ยนและทดสอบแบตเตอรี่","มารับสินค้า"], reminder: "หากแบตเตอรี่บวม ห้ามกดหรือแยกชิ้นส่วน ให้ติดต่อร้านโดยเร็ว" },
      "vi": { intro: "Chỉ làm khi khách xác nhận, dịch vụ sửa chữa có bảo hành.", steps: ["Cho biết loại máy và tình trạng pin","Xác nhận báo giá","Thay pin và kiểm tra","Nhận lại máy"], reminder: "Pin bị phồng: không bóp hoặc tháo rời, hãy liên hệ cửa hàng sớm." },
      "id": { intro: "Pekerjaan dilakukan setelah konfirmasi, perbaikan memiliki garansi.", steps: ["Beritahu model dan kondisi baterai","Konfirmasi penawaran harga","Ganti baterai dan uji","Ambil barang"], reminder: "Baterai mengembang: jangan ditekan atau dibongkar; segera hubungi toko." }
    },
    board: {
      "zh-Hant": { intro: "免費檢測、快速報價。", steps: ["描述故障狀況","店家檢測","確認報價後才維修","維修完成通知取件"], reminder: "檢測前請先備份資料；資料風險與可救程度由店家檢測後說明。" },
      "th": { intro: "ตรวจเช็คฟรี รายงานราคาสำหรับการซ่อม", steps: ["บรรยายอาการเสีย","ร้านตรวจสอบ","ยืนยันราคาแล้วจึงซ่อม","แจ้งรับสินค้าหลังซ่อมเสร็จ"], reminder: "สำรองข้อมูลก่อนตรวจสอบ ความเสี่ยงข้อมูลจะอธิบายหลังตรวจสอบ" },
      "vi": { intro: "Kiểm tra miễn phí, báo giá nhanh.", steps: ["Mô tả tình trạng hư hỏng","Cửa hàng kiểm tra","Xác nhận báo giá rồi mới sửa","Thông báo nhận máy sau khi sửa xong"], reminder: "Hãy sao lưu dữ liệu trước khi kiểm tra; rủi ro dữ liệu sẽ được giải thích sau kiểm tra." },
      "id": { intro: "Pemeriksaan gratis dan penawaran cepat.", steps: ["Jelaskan kondisi kerusakan","Toko melakukan pemeriksaan","Konfirmasi harga sebelum diperbaiki","Diberitahu setelah selesai"], reminder: "Cadangkan data sebelum pemeriksaan; risiko data dijelaskan setelah pemeriksaan." }
    },
    data: {
      "zh-Hant": { intro: "先私訊評估狀況。", steps: ["透過 LINE 說明裝置與故障狀況","店家評估可行性與報價","確認後進行救援","交付救回資料"], reminder: "請避免反覆開機、格式化或寫入新資料，以降低風險。" },
      "th": { intro: "ส่งข้อความเพื่อประเมินสถานะก่อน", steps: ["อธิบายอุปกรณ์และอาการผ่าน LINE","ร้านประเมินความเป็นไปได้และราคา","ยืนยันแล้วเริ่มกู้ข้อมูล","ส่งมอบข้อมูลที่กู้ได้"], reminder: "หลีกเลี่ยงการเปิดเครื่องซ้ำ ฟอร์แมต หรือเขียนข้อมูลใหม่" },
      "vi": { intro: "Nhắn tin riêng để chúng tôi đánh giá tình trạng.", steps: ["Qua LINE mô tả thiết bị và tình trạng","Cửa hàng đánh giá khả năng và báo giá","Xác nhận rồi tiến hành cứu dữ liệu","Giao dữ liệu đã cứu"], reminder: "Tránh khởi động lại nhiều lần, định dạng hoặc ghi dữ liệu mới." },
      "id": { intro: "Hubungi terlebih dahulu untuk menilai kondisi.", steps: ["Jelaskan perangkat dan kondisi lewat LINE","Toko menilai kelayakan dan harga","Konfirmasi lalu mulai pemulihan","Serahkan data yang dipulihkan"], reminder: "Hindari menyalakan berulang, memformat, atau menulis data baru." }
    },
    pickup: {
      "zh-Hant": { intro: "門市自取商品。", steps: ["LINE 確認庫存","約定取件時間","到店取件付款／驗機"], reminder: "" },
      "th": { intro: "รับสินค้าหน้าร้าน", steps: ["ยืนยันสต็อกผ่าน LINE","นัดเวลามารับสินค้า","มารับสินค้าและชำระเงิน／ตรวจสอบเครื่องหน้าร้าน"], reminder: "" },
      "vi": { intro: "Tự đến cửa hàng nhận hàng.", steps: ["Xác nhận tồn kho qua LINE","Hẹn thời gian nhận hàng","Đến cửa hàng nhận hàng, thanh toán và kiểm tra máy"], reminder: "" },
      "id": { intro: "Ambil barang langsung di toko.", steps: ["Konfirmasi stok lewat LINE","Sepakati waktu pengambilan","Datang ke toko untuk mengambil, membayar, dan memeriksa perangkat"], reminder: "" }
    },
    convenience: {
      "zh-Hant": { intro: "賣貨便下單、超商取貨付款。", steps: ["選商品並下單","填寫取件門市","等待出貨通知","到指定超商取貨並付款"], reminder: "" },
      "th": { intro: "สั่งซื้อผ่านระบบ รับที่ร้านสะดวกซื้อและชำระเงิน", steps: ["เลือกสินค้าและสั่งซื้อ","กรอกสาขารับสินค้า","รอแจ้งจัดส่ง","ไปชำระเงินและรับสินค้าที่ร้านสะดวกซื้อ"], reminder: "" },
      "vi": { intro: "Đặt hàng, nhận tại cửa hàng tiện lợi và thanh toán.", steps: ["Chọn sản phẩm và đặt hàng","Điền cửa hàng tiện lợi nhận hàng","Chờ thông báo xuất hàng","Nhận hàng và thanh toán tại cửa hàng"], reminder: "" },
      "id": { intro: "Pesan, ambil di minimarket, lalu bayar.", steps: ["Pilih produk dan pesan","Isi minimarket tempat mengambil","Terima pemberitahuan pengiriman","Ambil dan bayar di minimarket"], reminder: "" }
    },
    delivery: {
      "zh-Hant": { intro: "先透過 LINE 確認庫存與價格。", steps: ["透過 LINE 確認商品、庫存與價格","確認收件資料與付款方式（依店家回覆）","等待出貨通知","收貨時檢查商品"], reminder: "" },
      "th": { intro: "ยืนยันสต็อกและราคากับร้านผ่าน LINE ก่อน", steps: ["ยืนยันสินค้า สต็อก และราคาผ่าน LINE","ยืนยันที่อยู่ผู้รับและวิธีชำระตามร้าน","รอแจ้งจัดส่ง","ตรวจสอบสินค้าเมื่อได้รับ"], reminder: "" },
      "vi": { intro: "Trước tiên xác nhận tồn kho và giá qua LINE.", steps: ["Qua LINE xác nhận sản phẩm, tồn kho và giá","Xác nhận địa chỉ nhận và thanh toán theo cửa hàng","Chờ thông báo xuất hàng","Kiểm tra hàng khi nhận"], reminder: "" },
      "id": { intro: "Konfirmasi stok dan harga melalui LINE terlebih dahulu.", steps: ["Konfirmasi produk, stok, dan harga lewat LINE","Konfirmasi alamat dan cara bayar sesuai toko","Terima pemberitahuan pengiriman","Periksa barang saat diterima"], reminder: "" }
    }
  };

  function shippingBlockHtml() {
    var zh = state.lang === "zh-Hant";
    var heading = zh ? t("serviceShipping") : (state.lang === "th" ? "ส่งสินค้ามาซ่อม" : (state.lang === "vi" ? "Gửi hàng sửa chữa" : "Kirim barang untuk diperbaiki"));
    var copy = zh ? "重要提醒：寄送維修前請先通知店家；請拍下要送修的商品或手機，或已包裝好的包裹，並在寄出前透過 LINE 將照片傳給店家，以便確認寄件客戶。請妥善裝箱，再選擇寄送方式：" :
      state.lang === "th" ? "คำเตือนสำคัญ: แจ้งร้านก่อนส่งซ่อม ถ่ายรูปสินค้า หรือโทรศัพท์ที่จะส่งซ่อมหรือพัสดุที่แพ็กแล้ว แล้วส่งรูปผ่าน LINE ให้ร้านก่อนส่ง เพื่อยืนยันผู้ส่ง กรุณาแพ็กให้เรียบร้อยและเลือกวิธีจัดส่ง:" :
      state.lang === "vi" ? "Nhắc quan trọng: Hãy thông báo cửa hàng trước khi gửi sửa; chụp thiết bị hoặc điện thoại cần sửa hoặc kiện hàng đã đóng gói, rồi gửi ảnh qua LINE cho cửa hàng trước khi gửi để xác nhận người gửi. Vui lòng đóng gói cẩn thận, sau đó chọn cách gửi:" :
      "Peringatan penting: Hubungi toko sebelum mengirim barang untuk diperbaiki; foto barang atau ponsel yang akan diperbaiki atau paket yang sudah dikemas, lalu kirim foto melalui LINE kepada toko sebelum pengiriman untuk mengonfirmasi pengirim. Kemasan harus aman, lalu pilih cara pengiriman:";
    var shopInstruction = zh ? '<p>也可依門市服務在 7-ELEVEN（黑貓）或全家（黑貓／宅配通）交寄，或至郵局寄件，皆使用同一收件地址。請出示中文收件資料，請店員協助填寫。</p>' :
      state.lang === "th" ? '<p>หากร้านให้บริการ สามารถส่งผ่าน 7-ELEVEN (Black Cat) หรือ FamilyMart (Black Cat / T-cat) หรือที่ไปรษณีย์ โดยใช้ข้อมูลผู้รับเดียวกัน กรุณาเปิดข้อมูลผู้รับภาษาจีนและให้พนักงานช่วยกรอก</p>' :
      state.lang === "vi" ? '<p>Nếu cửa hàng hỗ trợ, có thể gửi tại 7-ELEVEN (Black Cat) hoặc FamilyMart (Black Cat / T-Cat), hoặc đến bưu điện, đều dùng cùng địa chỉ người nhận. Hãy xuất trình dữ liệu người nhận bằng tiếng Trung để nhân viên cửa hàng hỗ trợ điền.</p>' :
      '<p>Jika dilayani oleh toko, dapat dikirim melalui 7-ELEVEN (Black Cat) atau FamilyMart (Black Cat / T-Cat), atau ke kantor pos dengan alamat penerima yang sama. Tunjukkan data penerima berbahasa Mandarin dan mintalah staf toko membantu mengisi.</p>';
    return '<section class="shipping-block"><h4>' + esc(heading) + '</h4><p>' +
      esc(copy) + '</p><div class="shipping-logistics"><span>黑貓宅急便</span><span>宅配通</span><span>中華郵政（郵局）</span></div>' +
      shopInstruction +
      '<p><strong>' + esc(serviceStoreAddressActual) + '</strong><br>收件人：' + esc(serviceShippingName) +
      '<br>電話：<a href="tel:' + esc(serviceShippingPhoneHref) + '">' + esc(serviceShippingPhone) + '</a></p>' +
      '<button type="button" class="btn-primary" data-enlarge-shipping>' + esc(t("serviceEnlarge")) + '</button></section>';
  }

  function openServiceModal(key) {
    lastServiceKey = key;
    var isPickup = key === "pickup";
    var content = serviceContent[key] && serviceContent[key][state.lang] ? serviceContent[key][state.lang] : null;
    var titleKey = key === "screen" ? "serviceScreenTitle" : key === "battery" ? "serviceBatteryTitle" :
      key === "board" ? "serviceBoardTitle" : key === "data" ? "serviceDataTitle" :
      key === "pickup" ? "servicePickupTitle" : key === "convenience" ? "serviceConvenienceTitle" : "serviceDeliveryTitle";
    document.getElementById("serviceModalTitle").textContent = t(titleKey);
    document.getElementById("serviceModalIntro").textContent = content ? content.intro : "";
    document.getElementById("serviceModalSteps").innerHTML = content ? content.steps.map(function (step) {
      return "<li>" + esc(step) + "</li>";
    }).join("") : "";

    var extra = "";
    if (isPickup) {
      var storeName = "泰信e3c通訊";
      var walkingLabel = state.lang === "th" ? "เดิน" : state.lang === "vi" ? "Đi bộ" : state.lang === "id" ? "Berjalan" : "步行";
      var motorbikeLabel = state.lang === "th" ? "รถจักรยานยนต์（เปิดด้วยเส้นทางรถยนต์）" : state.lang === "vi" ? "Xe máy（mở bằng tuyến đường ô tô）" : state.lang === "id" ? "Sepeda motor（dibuka sebagai rute mobil）" : "機車（以汽車路線開啟）";
      var carLabel = state.lang === "th" ? "รถยนต์" : state.lang === "vi" ? "Ô tô" : state.lang === "id" ? "Mobil" : "汽車";
      var transitLabel = state.lang === "th" ? "ขนส่งสาธารณะ" : state.lang === "vi" ? "Phương tiện công cộng" : state.lang === "id" ? "Transportasi umum" : "大眾運輸";
      var stationText = state.lang === "th" ? "ร้านอยู่ใกล้สถานีรถไฟไทจง เดินไป 135 ถนนLüchuanตะวันตก แล้วขึ้นชั้น 3 ห้อง 265 และ 275" :
        state.lang === "vi" ? "Cửa hàng gần Ga Đài Trung. Đi bộ đến 135 Đường Lục Xuyên Tây, vào cửa rồi lên tầng 3 tìm phòng 265 và 275." :
        state.lang === "id" ? "Toko dekat Stasiun Taichung. Berjalan ke Jalan Lüchuan Barat 135, masuk lalu naik ke lantai 3 dan cari ruang 265 serta 275." :
        "店家靠近臺中車站。步行至綠川西街135號，進門上3樓找265&275室。";
      var distanceLabel = state.lang === "th" ? "คำนวณระยะทางจากตำแหน่งของฉัน" : state.lang === "vi" ? "Tính khoảng cách từ vị trí của tôi" : state.lang === "id" ? "Hitung jarak dari lokasi saya" : "從我的位置計算距離";
      var mapLabel = state.lang === "th" ? "ดูร้านใน Google Maps" : state.lang === "vi" ? "Xem cửa hàng trên Google Maps" : state.lang === "id" ? "Lihat toko di Google Maps" : "在 Google 地圖查看店家";
      var stationRouteLabel = state.lang === "th" ? "ดูเส้นทางเดินจากสถานีรถไฟไทจง" : state.lang === "vi" ? "Xem tuyến đi bộ từ Ga Đài Trung" : state.lang === "id" ? "Lihat rute jalan kaki dari Stasiun Taichung" : "查看從臺中車站步行路線";
      var hoursLabel = state.lang === "th" ? "เวลาทำการ" : state.lang === "vi" ? "Giờ mở cửa" : state.lang === "id" ? "Jam buka" : "營業時間";
      var phoneLabel = state.lang === "th" ? "โทรศัพท์" : state.lang === "vi" ? "Điện thoại" : state.lang === "id" ? "Telepon" : "電話";
      extra = '<div class="store-info-grid"><p><strong>' + esc(storeName) + '</strong></p>' +
        '<p class="service-store-address">' + esc(serviceStoreAddressActual) + '</p>' +
        '<p>' + esc(hoursLabel) + '：週一至週六 10:00-20:00</p><p>' + esc(phoneLabel) + '：<a href="tel:' + esc(serviceShippingPhoneHref) + '">+886 926 109 924</a></p></div>' +
        '<p class="distance-status" id="serviceDistanceStatus"></p>' +
        '<button type="button" class="btn-ghost" id="serviceDistanceBtn">' + esc(distanceLabel) + '</button>' +
        '<div class="travel-modes"><button type="button" class="btn-ghost" data-travel="walking">' + esc(walkingLabel) + '</button>' +
        '<button type="button" class="btn-ghost" data-travel="motorbike">' + esc(motorbikeLabel) + '</button>' +
        '<button type="button" class="btn-ghost" data-travel="driving">' + esc(carLabel) + '</button>' +
        '<button type="button" class="btn-ghost" data-travel="transit">' + esc(transitLabel) + '</button></div>' +
        '<p>' + esc(stationText) + '</p>' +
        '<p><a class="btn-ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=' +
        encodeURIComponent(serviceStoreAddressActual) + '">' + esc(mapLabel) + '</a></p>' +
        '<a class="btn-ghost" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&origin=' +
        encodeURIComponent("臺中車站") + '&destination=' + encodeURIComponent(serviceStoreAddressActual) + '&travelmode=walking">' + esc(stationRouteLabel) + '</a>';
    } else if (key === "convenience") {
      extra = '<p><button type="button" class="btn-ghost" id="serviceNear711">7-ELEVEN 附近門市查詢</button> ' +
        '<button type="button" class="btn-ghost" id="serviceNearFamily">全家附近門市查詢</button></p>';
    }
    if (["screen", "battery", "board", "data"].indexOf(key) >= 0) {
      if (content && content.reminder) extra += '<p class="service-modal-intro">' + esc(content.reminder) + '</p>';
      extra += shippingBlockHtml();
    }
    document.getElementById("serviceModalExtra").innerHTML = extra;

    var actions = "";
    if (isPickup) {
      actions = '<a class="btn-primary" href="tel:' + esc(serviceShippingPhoneHref) + '">' + esc(t("serviceCall")) + '</a>' +
        '<button type="button" class="btn-line" id="serviceNavigateBtn">' + esc(t("serviceNavigate")) + '</button>';
    } else if (key === "convenience") {
      actions = '<a class="btn-line" href="' + esc(lineLink("您好，我想詢問超商取貨流程")) + '" target="_blank" rel="noopener">' + esc(t("serviceLineAsk")) + '</a>';
    } else {
      actions = '<a class="btn-line" href="' + esc(lineLink("您好，我想詢問" + document.getElementById("serviceModalTitle").textContent)) + '" target="_blank" rel="noopener">' + esc(t("serviceLineAsk")) + '</a>';
    }
    document.getElementById("serviceModalActions").innerHTML = actions;

    var enlarge = document.querySelector("[data-enlarge-shipping]");
    if (enlarge) enlarge.addEventListener("click", function () { document.getElementById("shippingAddressOverlay").hidden = false; });
    var distanceBtn = document.getElementById("serviceDistanceBtn");
    if (distanceBtn) distanceBtn.addEventListener("click", calculateStoreDistance);
    document.querySelectorAll("[data-travel]").forEach(function (btn) {
      btn.addEventListener("click", function () { openStoreRoute(btn.getAttribute("data-travel")); });
    });
    var navBtn = document.getElementById("serviceNavigateBtn");
    if (navBtn) navBtn.addEventListener("click", function () { openStoreRoute("driving"); });
    var near711 = document.getElementById("serviceNear711");
    var nearFamily = document.getElementById("serviceNearFamily");
    if (near711) near711.addEventListener("click", function () { findNearbyStore("7-ELEVEN"); });
    if (nearFamily) nearFamily.addEventListener("click", function () { findNearbyStore("全家便利商店"); });

    document.getElementById("serviceModal").hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeServiceModal() {
    document.getElementById("serviceModal").hidden = true;
    document.getElementById("shippingAddressOverlay").hidden = true;
    document.body.classList.remove("modal-open");
  }

  function openStoreRoute(mode) {
    var travelmode = mode === "walking" ? "walking" : (mode === "transit" ? "transit" : "driving");
    var url = "https://www.google.com/maps/dir/?api=1&destination=" +
      encodeURIComponent(serviceStoreAddressActual) + "&travelmode=" + travelmode;
    window.open(url, "_blank", "noopener");
  }

  function calculateStoreDistance() {
    var status = document.getElementById("serviceDistanceStatus");
    var unsupported = state.lang === "th" ? "อุปกรณ์นี้ไม่รองรับการระบุตำแหน่ง" : state.lang === "vi" ? "Thiết bị này không hỗ trợ định vị." : state.lang === "id" ? "Perangkat ini tidak mendukung lokasi." : "此裝置不支援定位。";
    var loading = state.lang === "th" ? "กำลังขอตำแหน่งของคุณ…" : state.lang === "vi" ? "Đang lấy vị trí của bạn…" : state.lang === "id" ? "Sedang mengambil lokasi Anda…" : "正在取得您的位置…僅計算時使用，不會傳送或保存座標";
    var denied = state.lang === "th" ? "ไม่ได้รับตำแหน่ง คุณสามารถปฏิเสธการระบุตำแหน่งแล้วดูแผนที่หรือเลือกวิธีเดินทางได้" : state.lang === "vi" ? "Không lấy được vị trí. Bạn có thể từ chối định vị rồi xem bản đồ cửa hàng hoặc chọn phương tiện." : state.lang === "id" ? "Lokasi tidak diperoleh. Anda dapat menolak lokasi, lalu melihat peta toko atau memilih moda transportasi." : "未取得定位：您可拒絕定位後直接查看門市地圖或選擇交通方式。";
    if (!navigator.geolocation) { if (status) status.textContent = unsupported; return; }
    if (status) status.textContent = loading;
    navigator.geolocation.getCurrentPosition(function (pos) {
      var lat1 = pos.coords.latitude * Math.PI / 180;
      var lat2 = serviceStoreCoords.lat * Math.PI / 180;
      var dLat = (serviceStoreCoords.lat - pos.coords.latitude) * Math.PI / 180;
      var dLng = (serviceStoreCoords.lng - pos.coords.longitude) * Math.PI / 180;
      var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
      var km = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      var result = state.lang === "th" ? "ระยะทางประมาณ " + km.toFixed(1) + " กม. (ระยะทางโดยประมาณ ไม่ใช่ระยะตามเส้นทาง)" :
        state.lang === "vi" ? "Khoảng cách xấp xỉ " + km.toFixed(1) + " km（khoảng cách gần đúng, không phải theo tuyến đường）" :
        state.lang === "id" ? "Jarak sekitar " + km.toFixed(1) + " km（perkiraan, bukan jarak rute）" :
        "距離約 " + km.toFixed(1) + " 公里（約略距離，非路線距離）";
      if (status) status.textContent = result;
    }, function () {
      if (status) status.textContent = denied;
    }, { timeout: 8000, maximumAge: 60000 });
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
        renderFilterEntries();
        renderProducts();
      });
    });
  }

  function navItemLabels() {
    return [
      { key: "all", label: t("navAll") },
      { key: "used-phone", label: t("navUsedPhone") },
      { key: "used-laptop", label: t("navUsedLaptop") },
      { key: "used-tablet", label: t("navUsedTablet") },
      { key: "new-phone", label: t("navNewPhone") },
      { key: "new-tablet", label: t("navNewTablet") },
      { key: "speaker", label: t("navSpeaker") },
      { key: "headphones", label: t("navHeadphones") },
      { key: "watch", label: t("navWatch") },
      { key: "phone-accessory", label: t("navPhoneAccessory") },
      { key: "computer-accessory", label: t("navComputerAccessory") },
      { key: "repair", label: t("navRepair") }
    ];
  }
  function renderCatalogNav() {
    var bar = document.getElementById("catalogNav");
    if (!bar) return;
    var resetButton = document.getElementById("noResultReset");
    if (resetButton) resetButton.textContent = t("navReset");
    bar.innerHTML = navItemLabels().map(function (item) {
      return '<button type="button" class="catalog-nav-item' +
        (item.key === "repair" ? " repair-nav" : "") +
        (state.navFilter === item.key ? " active" : "") +
        '" data-nav="' + item.key + '">' + esc(item.label) + "</button>";
    }).join("");
    bar.querySelectorAll("[data-nav]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var key = btn.getAttribute("data-nav");
        if (key === "repair") {
          var serviceGrid = document.querySelector(".service-grid");
          if (serviceGrid) serviceGrid.scrollIntoView({ behavior: "smooth", block: "start" });
          return;
        }
        state.navFilter = key;
        if (key === "all") state.category = "all";
        renderCatalogNav();
        renderCategories();
        renderProducts();
        var catalogSection = document.querySelector(".catalog");
        if (catalogSection) catalogSection.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
  }

  function productTags(p){return String(p.tags||"").split(/[,，、]/).map(function(s){return s.trim();}).filter(Boolean);}
  function brandOf(p){var n=String((p.name&&p.name["zh-Hant"])||p.name||"");return (n.split(" ")[0]||"其他");}
  function renderBrandPrice(){
    var brands=["all"];products.forEach(function(p){var b=brandOf(p);if(brands.indexOf(b)<0)brands.push(b);});
    var bb=document.getElementById("brandBar");if(bb){bb.innerHTML=brands.map(function(b){return '<button type="button" class="chip'+(state.brand===b?" active":"")+'" data-brand="'+b+'">'+(b==="all"?t("filterBrandAll"):b)+"</button>";}).join("");
    bb.querySelectorAll("[data-brand]").forEach(function(btn){btn.addEventListener("click",function(){state.brand=btn.getAttribute("data-brand");renderBrandPrice();renderFilterEntries();renderProducts();});});}
    var priceLabels = state.lang === "th"
      ? ["ทุกราคา","ต่ำกว่า 5พัน","5พัน-1หมื่น","1หมื่น-2หมื่น","มากกว่า 2หมื่น"]
      : state.lang === "vi"
        ? ["Tất cả mức giá","Dưới 5 nghìn","5-10 nghìn","10-20 nghìn","Trên 20 nghìn"]
        : state.lang === "id"
          ? ["Semua harga","Di bawah 5 ribu","5-10 ribu","10-20 ribu","Di atas 20 ribu"]
          : ["全部價格","5千以下","5千-1萬","1萬-2萬","2萬以上"];
    var ranges=[["all",priceLabels[0]],["0-5000",priceLabels[1]],["5000-10000",priceLabels[2]],["10000-20000",priceLabels[3]],["20000-999999",priceLabels[4]]];
    var pb=document.getElementById("priceBar");if(pb){pb.innerHTML=ranges.map(function(r){return '<button type="button" class="chip'+(state.priceRange===r[0]?" active":"")+'" data-price="'+r[0]+'">'+r[1]+"</button>";}).join("");
    pb.querySelectorAll("[data-price]").forEach(function(btn){btn.addEventListener("click",function(){state.priceRange=btn.getAttribute("data-price");renderBrandPrice();renderFilterEntries();renderProducts();});});}
  }
  function renderTags(){
    var bar=document.getElementById("tagBar"); if(!bar) return;
    var all=[]; products.forEach(function(p){productTags(p).forEach(function(tg){if(all.indexOf(tg)<0)all.push(tg);});});
    bar.innerHTML=all.length?(['<button type="button" class="chip'+(!state.tag?" active":"")+'" data-tag="">'+esc(t("filterTagAll"))+"</button>"].concat(all.map(function(tg){return '<button type="button" class="chip'+(state.tag===tg?" active":"")+'" data-tag="'+esc(tg)+'">#'+esc(tg)+"</button>";})).join("")):"";
    bar.querySelectorAll("[data-tag]").forEach(function(btn){btn.addEventListener("click",function(){state.tag=btn.getAttribute("data-tag");renderTags();renderFilterEntries();renderProducts();});});
  }

  function currentCategoryLabel() {
    if (state.category === "all") return t("filterAll");
    var current = catalog.categories.filter(function(c){return c.key === state.category;})[0];
    return current ? categoryLabel(current) : state.category;
  }
  function currentPriceLabel() {
    var active = document.querySelector("#priceBar [data-price].active");
    return active ? active.textContent : t("filterAll");
  }
  function renderFilterEntries() {
    var entries = document.getElementById("filterEntries");
    var second = document.getElementById("filterSecondLevel");
    var clear = document.getElementById("clearFiltersBtn");
    if (!entries || !second) return;
    var groups = [
      { key:"category", label:t("filterCategory"), value: state.category==="all"?t("filterAll"):currentCategoryLabel() },
      { key:"brand", label:t("filterBrand"), value: state.brand==="all"?t("filterAll"):state.brand },
      { key:"price", label:t("filterPrice"), value: state.priceRange==="all"?t("filterAll"):currentPriceLabel() },
      { key:"tag", label:t("filterTag"), value: state.tag?t("#"+state.tag):t("filterAll") }
    ];
    entries.innerHTML = groups.map(function(g){
      var expanded = state.filterGroup === g.key;
      var active = g.value !== t("filterAll");
      return '<button type="button" class="filter-entry'+(active?" selected":"")+'" data-filter-group="'+g.key+'" aria-expanded="'+expanded+'" aria-controls="'+g.key+'Bar">' +
        '<span>'+esc(g.label)+'</span><strong>'+esc(g.value)+"</strong></button>";
    }).join("");
    entries.querySelectorAll("[data-filter-group]").forEach(function(btn){
      btn.addEventListener("click", function(){
        var group = btn.getAttribute("data-filter-group");
        state.filterGroup = state.filterGroup === group ? "" : group;
        renderFilterEntries();
      });
    });
    ["category","brand","price","tag"].forEach(function(group){
      var bar = document.getElementById(group+"Bar");
      if (bar) {
        var expanded = state.filterGroup === group;
        bar.hidden = !expanded;
        bar.setAttribute("aria-hidden", String(!expanded));
      }
    });
    if (clear) {
      clear.textContent = t("filterClear");
      clear.hidden = !(state.category !== "all" || state.brand !== "all" || state.priceRange !== "all" || state.tag);
    }
  }
  // ---------- 商品列表 ----------
  function visibleProducts() {
    var list = core.filterProducts(products, state.keyword, state.category);
    if (state.navFilter !== "all") {
      list = list.filter(function (p) {
        var name = String((p.name && p.name["zh-Hant"]) || loc(p.name) || "").toLowerCase();
        var tags = productTags(p);
        var used = tags.indexOf("二手") >= 0;
        var phone = p.category === "apple" || p.category === "samsung" || p.category === "android" ||
          /iphone|galaxy|pixel|xiaomi|oppo|reno|手機|智慧型手機|smartphone/i.test(name);
        var laptop = /macbook|筆電|laptop|電腦/i.test(name);
        var tablet = /ipad|平板|tablet/i.test(name);
        var speaker = /藍牙喇叭|卡拉ok|karaoke|藍牙音響|speaker/i.test(name);
        var headphones = /藍牙耳機|耳機|headphone|airpods/i.test(name);
        var watch = /智慧手錶|智能手錶|手錶|watch|穿戴/i.test(name);
        var accessory = p.category === "accessory";
        if (state.navFilter === "used-phone") return used && phone;
        if (state.navFilter === "used-laptop") return used && laptop;
        if (state.navFilter === "used-tablet") return used && tablet;
        if (state.navFilter === "new-phone") return !used && phone;
        if (state.navFilter === "new-tablet") return !used && tablet;
        if (state.navFilter === "speaker") return speaker;
        if (state.navFilter === "headphones") return headphones;
        if (state.navFilter === "watch") return watch;
        if (state.navFilter === "phone-accessory") return accessory && !laptop && !tablet && !watch && !headphones && !speaker;
        if (state.navFilter === "computer-accessory") return accessory && (laptop || /鍵盤|滑鼠|轉接|dock|mouse|keyboard|computer|電腦/i.test(name));
        return true;
      });
    }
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
    renderFilterEntries();
    var list = visibleProducts();
    var grid = document.getElementById("productGrid");
    var noResult = document.getElementById("noResult");
    noResult.hidden = list.length > 0;
    if (list.length === 0) {
      document.getElementById("noResultText").textContent = state.navFilter === "all" ? t("noResult") : t("navEmpty");
    }
    document.getElementById("productCount").textContent = "共 " + list.length + " 項商品";
    grid.innerHTML = list.map(function (p) {
      var ins = installmentText(p);
      var demoBadge = /^DEMO-|模擬資料/.test(String(p.specs && p.specs["zh-Hant"] || "") + p.id)
        ? '<span class="tag-badge">DEMO 示意圖</span>' : "";
      return '<article class="product-card">' +
        '<div class="product-visual" data-detail="' + esc(p.id) + '" style="background:' + esc(p.color || "#888") + '">' +
          visualHtml(p) + (productTags(p).indexOf("二手")>=0 ? '<span class="used-badge">二手</span>' : "") + "</div>" +
        '<div class="product-body">' +
          '<div class="product-name" data-detail="' + esc(p.id) + '">' + esc(loc(p.name)) + "</div>" +
          demoBadge + productTags(p).map(function(tg){return '<span class="tag-badge">#'+esc(tg)+'</span>';}).join("")+'<div class="product-code">' + t("code") + "：" + esc(p.id) + "</div>" +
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
      ? '<img data-product-image="' + esc(p.id) + '" src="' + esc(displayImageUrl(imgs[detailImgIdx], 1200)) +
        '" alt="' + esc(loc(p.name)) + '">'
      : visualHtml(p, true);
    bindProductImageFallbacks(vis);
    document.getElementById("imgCounter").textContent =
      imgs.length ? (detailImgIdx + 1) + "/" + imgs.length : "";
    document.getElementById("thumbBar").innerHTML = imgs.map(function (src, i) {
      return '<button type="button" class="thumb' + (i === detailImgIdx ? " active" : "") +
        '" data-thumb="' + i + '"><img src="' + esc(displayImageUrl(src, 1200)) + '" alt=""></button>';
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
    vis.style.background = "#fff";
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
    var wa=document.getElementById("detailAskWa"); if(wa) wa.href="https://wa.me/886926109924?text="+encodeURIComponent(askText(p));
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
    var settings = publishedInstallmentFeeSettings();
    var result = core.calculateInstallment(
      p.price, n, settings.installmentFeeType, settings.installmentFeeValue
    );
    var hasFee = result.feeAmount > 0;
    var lastInstallment = result.finalInstallmentAmount === result.installmentAmount
      ? ""
      : "（最後一期 " + money(result.finalInstallmentAmount) + "）";
    var installmentAmount = hasFee ? result.installmentAmount : Math.ceil(p.price / n);
    return "<h4>分期試算（0 頭期）</h4><table class=\"ins-table\"><tr><td>" + n + " 期</td><td>" +
      money(installmentAmount) + "／期" + (hasFee ? lastInstallment : "") + "</td></tr></table>" +
      (hasFee
        ? "<p class=\"detail-specs\">手續費 " + money(result.feeAmount) +
          "；含手續費總額 " + money(result.totalWithFee) + "（含手續費）。</p>"
        : "") +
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
      img.src = displayImageUrl(imgs[detailImgIdx] || imgs[0], 1200);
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
    img.src = displayImageUrl(imgs[detailImgIdx] || imgs[0], 1600); img.classList.remove("zoomed");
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
    renderInstallmentOptions();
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
      phone: core.normalizePhone(form.elements.phone.value),
      contactMethod: form.elements.contactMethod.value,
      pickupMethod: method,
      address: method === "delivery" ? form.elements.address.value : "",
      cashOnDelivery: form.elements.cashOnDelivery.checked,
      note: form.elements.note.value,
      pickupStoreId: isConvenience ? form.elements.pickupStoreId.value : "",
      pickupStoreName: isConvenience ? form.elements.pickupStoreName.value : "",
      installmentPeriods: Number(form.elements.installmentPeriods.value) || 0
    };
  }
  function renderInstallmentOptions() {
    var form = document.getElementById("checkoutForm");
    if (!form || !form.elements.installmentPeriods) return;
    var select = form.elements.installmentPeriods;
    var previous = select.value;
    var terms = installmentTermsForAmount(cartTotal());
    select.innerHTML = '<option value="0">不分期</option>' +
      (terms ? '<option value="' + terms + '">' + terms + ' 期</option>' : "");
    select.value = previous === String(terms) && terms ? previous : "0";
    renderInstallmentPreview();
  }
  function renderInstallmentPreview() {
    var preview = document.getElementById("installmentPreview");
    var form = document.getElementById("checkoutForm");
    if (!preview || !form || !form.elements.installmentPeriods) return;
    var periods = Number(form.elements.installmentPeriods.value) || 0;
    var settings = publishedInstallmentFeeSettings();
    var result = core.calculateInstallment(
      cartTotal(), periods, settings.installmentFeeType, settings.installmentFeeValue
    );
    if (!periods) {
      preview.textContent = "不分期，訂單金額 " + money(cartTotal()) + "。";
      return;
    }
    var feeLabel = settings.installmentFeeType === "percent"
      ? "百分比 " + settings.installmentFeeValue + "%"
      : "固定金額（每筆訂單一次）";
    var finalText = result.finalInstallmentAmount === result.installmentAmount
      ? ""
      : "；最後一期 " + money(result.finalInstallmentAmount) + "（含零頭）";
    preview.textContent = "手續費方式：" + feeLabel + "，手續費 " +
      money(result.feeAmount) + "；含費總額 " + money(result.totalWithFee) +
      "；每期 " + money(result.installmentAmount) + " × " + periods +
      " 期" + finalText + "。";
  }
  function updateDeliveryFields() {
    var form = document.getElementById("checkoutForm");
    var method = form.elements.pickupMethod.value;
    var isConvenience = method === "sevenEleven" || method === "family";
    var isDelivery = method === "delivery";
    var storeFields = document.getElementById("convenienceFields");
    var addressField = document.getElementById("deliveryAddressField");
    var storePickupInfo = document.getElementById("storePickupInfo");
    var cashOnDeliveryOption = document.getElementById("cashOnDeliveryOption");
    document.getElementById("storePickupAddress").textContent = "地址：" + String(cfg.address || "");
    document.getElementById("storePickupHours").textContent = "營業時間：" + loc(cfg.businessHours);
    storePickupInfo.hidden = method !== "store";
    cashOnDeliveryOption.hidden = !method;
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
    var periods = Number(form.elements.installmentPeriods.value) || 0;
    var feeSettings = publishedInstallmentFeeSettings();
    var installment = core.calculateInstallment(
      cartTotal(), periods, feeSettings.installmentFeeType, feeSettings.installmentFeeValue
    );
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
        shippingDetails + "<br>貨到付款：" + (info.cashOnDelivery ? "是" : "否") + "</p></div>" +
      '<div class="checkout-review-section"><h5>分期選擇</h5><p>' +
        (periods
          ? periods + " 期；手續費 " + money(installment.feeAmount) +
            "（" + (feeSettings.installmentFeeType === "percent"
              ? feeSettings.installmentFeeValue + "%"
              : "固定金額，每筆訂單一次") + "）；含費總額 " +
            money(installment.totalWithFee) + "；每期 " +
            money(installment.installmentAmount) + " × " + periods + " 期" +
            (installment.finalInstallmentAmount === installment.installmentAmount
              ? ""
              : "；最後一期 " + money(installment.finalInstallmentAmount))
          : "不分期；訂單金額 " + money(cartTotal())) + "</p></div>";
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
    document.body.classList.add("modal-open");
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
  var memberToastTimer = null;
  function showMemberToast(message) {
    var toast = document.getElementById("memberToast");
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    if (memberToastTimer) clearTimeout(memberToastTimer);
    memberToastTimer = setTimeout(function () { toast.hidden = true; }, 3500);
  }
  function renderMember() {
    var btn = document.getElementById("memberBtn");
    var status = document.getElementById("memberStatus");
    var logoutBtn = document.getElementById("logoutBtn");
    var lineBtn = document.getElementById("lineLoginBtn");
    var googleBtn = document.getElementById("googleLoginBtn");
    if (state.member) {
      btn.textContent = state.member.displayName || "會員";
      status.textContent = "已登入：" + (state.member.displayName || "") +
        (state.member.phone ? "（" + state.member.phone + "）" : "，下單購買時再填聯絡資料即可");
      logoutBtn.hidden = false;
      logoutBtn.disabled = false;
      lineBtn.hidden = true;
      googleBtn.hidden = true;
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
      status.textContent = "用 LINE 或 Google 登入。";
      logoutBtn.hidden = true;
      logoutBtn.disabled = true;
      lineBtn.hidden = false;
      googleBtn.hidden = false;
      if (!cfg.lineLoginChannelId && !cfg.googleClientId) {
        status.textContent = "目前尚未設定 LINE Login 或 Google 登入。";
      } else if (!cfg.lineLoginChannelId) {
        status.textContent = "LINE Login 尚未設定；可使用 Google 登入。";
      } else if (!cfg.googleClientId) {
        status.textContent = "Google 登入尚未設定；可使用 LINE 登入。";
      }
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
      showMemberToast("LINE Login 尚未設定，無法開啟登入流程。");
      document.getElementById("memberStatus").textContent = "LINE Login 尚未設定。";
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
      var message = !cfg.googleClientId
        ? "Google 登入尚未設定，無法開啟登入流程。"
        : "Google 登入元件尚未載入，請稍後再試。";
      showMemberToast(message);
      document.getElementById("memberStatus").textContent = message;
    }
  }
  function handleGoogleCredential(response) {
    var finish = function (member) {
      saveMemberLocal(member);
      if (apiUrl()) apiPost({ action: "saveMember", member: member }).catch(function () {});
      showMemberToast("Google 登入成功。");
    };
    if (apiUrl()) {
      // 交 Apps Script 驗證 ID token 後寫入會員分頁
      apiPost({ action: "googleLogin", credential: response.credential })
        .then(function (res) {
          if (res.ok && res.member) finish(res.member);
          else showMemberToast("Google 登入失敗：" + (res.error || "未取得會員資料"));
        })
        .catch(function () { showMemberToast("Google 登入失敗，請稍後再試。"); });
    } else {
      try {
        var payload = JSON.parse(atob(response.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
        finish({
          memberId: "google-" + payload.sub, provider: "google",
          googleSub: payload.sub, email: payload.email || "",
          displayName: payload.name || "", phone: "", address: ""
        });
      } catch (e) { showMemberToast("無法讀取 Google 登入資料，請稍後再試。"); }
    }
  }
  function handleLineCallback() {
    var params = new URLSearchParams(location.search);
    var code = params.get("code");
    if (!code) return;
    if (!apiUrl()) {
      showMemberToast("LINE 登入驗證無法完成：尚未設定後端服務。");
      history.replaceState({}, "", location.pathname);
      return;
    }
    apiPost({ action: "lineLogin", code: code, redirectUri: location.origin + location.pathname })
      .then(function (res) {
        if (res.ok && res.member) {
          saveMemberLocal(res.member);
          showMemberToast("LINE 登入成功。");
        } else {
          showMemberToast("LINE 登入失敗：" + (res.error || "未取得會員資料"));
        }
        history.replaceState({}, "", location.pathname);
      })
      .catch(function () {
        showMemberToast("LINE 登入失敗，請稍後再試。");
        history.replaceState({}, "", location.pathname);
      });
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
    member.updateDisplayName = true;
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
    state.checkoutKey = state.checkoutKey || ('CHK' + Date.now() + '-' + Math.random().toString(36).slice(2, 10).toUpperCase()); var order = core.buildOrder(state.member, entries, info); order.idempotencyKey = state.checkoutKey;
    // 會員寄件資料自動保存，下次帶入
    if (state.member) {
      var member = core.mergeMember(state.member, {
        phone: info.phone,
        address: info.address
      });
      member.updateDisplayName = false;
      saveMemberLocal(member);
      if (apiUrl()) apiPost({ action: "saveMember", member: member }).catch(function () {});
    }
    function done(text) {
      msg.textContent = text;
      state.cart = {}; state.checkoutKey = null; saveCart(); renderCart();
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
      if (!orders.length) { box.innerHTML = '<p class="detail-specs">還沒有訂單。若您曾在其他裝置或清除瀏覽資料前下單，訪客訂單無法跨裝置顯示；請登入原會員帳號，或聯絡店家協助查詢。</p>'; return; }
      box.innerHTML = orders.map(function (o) {
        var items = (o.items || []).map(function (i) {
          return esc(i.name) + " × " + i.qty;
        }).join("、");
        return '<div class="order-item"><div class="oi-head"><span>' + esc(o.orderId) +
          "</span><span>" + esc(o.status || "") + "</span></div>" +
          "<div>" + items + "</div><div>" + money(o.total) + " · " +
          esc(core.formatTaipeiDateTime(o.createdAt).slice(0, 16).replace("T", " ")) + "</div></div>";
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
    var clearFiltersBtn = document.getElementById("clearFiltersBtn");
    if (clearFiltersBtn) clearFiltersBtn.addEventListener("click", function () {
      state.category = "all";
      state.brand = "all";
      state.priceRange = "all";
      state.tag = "";
      state.filterGroup = "";
      renderCategories();
      renderProducts();
    });
    var noResultReset = document.getElementById("noResultReset");
    if (noResultReset) noResultReset.addEventListener("click", function () {
      state.navFilter = "all";
      state.category = "all";
      state.brand = "all";
      state.priceRange = "all";
      state.tag = "";
      state.filterGroup = "";
      renderCatalogNav();
      renderCategories();
      renderProducts();
      document.querySelector(".catalog").scrollIntoView({ behavior: "smooth", block: "start" });
    });
    document.querySelectorAll("[data-service]").forEach(function (card) {
      card.addEventListener("click", function () {
        openServiceModal(card.getAttribute("data-service"));
      });
    });
    document.querySelectorAll("[data-close-service]").forEach(function (el) {
      el.addEventListener("click", closeServiceModal);
    });
    document.getElementById("shippingAddressClose").addEventListener("click", function () {
      document.getElementById("shippingAddressOverlay").hidden = true;
    });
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
      renderCatalogNav();
      renderCategories();
      renderProducts();
      renderCart();
      if (!document.getElementById("serviceModal").hidden && lastServiceKey) {
        openServiceModal(lastServiceKey);
      }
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
    document.querySelector('[name="installmentPeriods"]').addEventListener("change", function () {
      renderInstallmentPreview();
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
      if (!state.member) {
        showMemberToast("目前沒有已登入的會員。");
        return;
      }
      state.member = null;
      localStorage.removeItem("catalog-member");
      renderMember();
      document.getElementById("myOrdersList").innerHTML = "";
      document.getElementById("memberModal").hidden = true;
      showMemberToast("登出成功，會員狀態已清除。");
    });
    document.getElementById("memberForm").addEventListener("submit", submitMemberForm);
    document.getElementById("myOrdersBtn").addEventListener("click", showMyOrders);
    document.getElementById("checkoutForm").addEventListener("submit", submitCheckout);
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") {
        closeDetail(); closeCart(); closeServiceModal();
        document.getElementById("memberModal").hidden = true;
      }
    });
  }

  function renderAll() {
    applyStatic();
    renderCatalogNav();
    renderCategories();
    renderProducts();
    renderCart();
  }
  function markLastUpdate() {
    var status = document.getElementById("syncText");
    if (status) status.textContent = "價格與庫存以門市即時回覆為準 · 最後更新：" +
      new Date().toLocaleTimeString("zh-TW");
  }

  // 先用範例備援渲染，再讀 products.json／config.json 覆蓋
  renderAll();
  bind();
  var fallbackUsed = false;
  function fetchJson(url, timeoutMs) {
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timeout;
    var request = fetch(url, { cache: "no-cache", signal: controller ? controller.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error(url + " " + r.status);
      return r.json();
    });
    var deadline = new Promise(function (resolve, reject) {
      timeout = setTimeout(function () {
        if (controller) controller.abort();
        reject(new Error("讀取逾時"));
      }, timeoutMs || 8000);
    });
    return Promise.race([request, deadline]).finally(function () { clearTimeout(timeout); });
  }
  function loadCatalog() {
    function applyLocalTargetCatalog(localCatalog, demoCatalog) {
      var formal = (localCatalog.products || []).filter(function(p) {
        return p.id === "IP16P-256" || p.id === "AC-CASE01";
      });
      var demos = (demoCatalog.products || []).filter(function(p) {
        return /^DEMO-(0[1-9]|1[0-2])$/.test(p.id);
      });
      apply({
        categories: localCatalog.categories || [],
        products: formal.concat(demos)
      });
    }
    function apply(data, fromSpreadsheet) {
      catalog = core.normalizeCatalog(data);
      products = core.publishedProducts(catalog.products); // 下架商品前台不顯示
      renderAll();
      if (fromSpreadsheet) markLastUpdate();
      openProductFromUrl();
    }
    if (apiUrl()) {
      // v3：透過 Apps Script 讀 Google 試算表商品
      fetch(apiUrl() + "?action=products")
        .then(function (r) { return r.json(); })
        .then(function (res) {
          if (!res.ok) throw new Error(res.error || "apps script error");
          Promise.all([
            fetchJson("products.json").catch(function(){ return {categories: [], products: []}; }),
            fetchJson("demo-products.json").catch(function(){ return {products: []}; })
          ]).then(function(results){
            var localCatalog=results[0], demoCatalog=results[1], cat=res.catalog;
            var localById={}, demoById={};
            (localCatalog.products||[]).forEach(function(p){ localById[p.id]=p; });
            (demoCatalog.products||[]).forEach(function(p){ demoById[p.id]=p; });
            (cat.products||[]).forEach(function(p){
              var local=localById[p.id];
              var demo=demoById[p.id];
              if(local && local.image) p.image=local.image;
              if(demo && demo.image) p.image=demo.image;
            });
            var apiFormalById={};
            (cat.products||[]).forEach(function(p){
              if(p.id==="IP16P-256"||p.id==="AC-CASE01") apiFormalById[p.id]=p;
            });
            var apiFormal=(cat.products||[]).filter(function(p){
              return p.id==="IP16P-256"||p.id==="AC-CASE01";
            });
            ["IP16P-256","AC-CASE01"].forEach(function(id){
              if(!apiFormalById[id]){
                var local=(localCatalog.products||[]).filter(function(p){return p.id===id;})[0];
                if(local) apiFormal.push(local);
              }
            });
            var demos=(demoCatalog.products||[]).filter(function(p){
              return /^DEMO-(0[1-9]|1[0-2])$/.test(p.id);
            });
            apply({categories: cat.categories||[], products: apiFormal.concat(demos)}, true);
          });
        })
        .catch(function () {
          Promise.all([
            fetchJson("products.json").catch(function(){ return {categories: [], products: []}; }),
            fetchJson("demo-products.json").catch(function(){ return {products: []}; })
          ]).then(function(results){ applyLocalTargetCatalog(results[0], results[1]); })
            .catch(function(){ document.getElementById("fallbackNotice").hidden = false; });
        });
    } else {
      Promise.all([
        fetchJson("products.json").catch(function(){ return {categories: [], products: []}; }),
        fetchJson("demo-products.json").catch(function(){ return {products: []}; })
      ]).then(function(results){ applyLocalTargetCatalog(results[0], results[1]); })
        .catch(function(){ document.getElementById("fallbackNotice").hidden = false; });
    }
  }
  var initialApiUrl = apiUrl();
  loadCatalog();
  fetchJson("config.json", 5000).then(function (data) {
    cfg = normalizeStoreConfig(data);
    publishedStoreSettings = {};
    renderAll();
    renderMember();
    if (apiUrl() !== initialApiUrl) loadCatalog();
    var gas = apiUrl();
    if (!gas) return;
    return fetchJson(gas + "?action=getPublishedSettings", 5000).then(function (response) {
      if (!response || !response.ok) {
        throw new Error((response && response.error) || "公開店家設定格式錯誤");
      }
      cfg = mergePublicStoreSettings(cfg, core.normalizePublishedStoreSettings(response.settings));
      applyHeroConfig();
      applyStatic();
      renderAll();
      renderMember();
      showHero(heroIdx);
    }).catch(function () {
      // 公開設定暫不可用時，保留 config.json 設定與已載入的商品。
    });
  }).catch(function () {
    cfg = normalizeStoreConfig(window.STORE_CONFIG);
    publishedStoreSettings = {};
    document.getElementById("fallbackNotice").hidden = false;
    renderAll();
    renderMember();
  }).then(function () {
    if (apiUrl() && !sessionStorage.getItem("catalog-visit-recorded")) {
      sessionStorage.setItem("catalog-visit-recorded", "1");
      apiPost({ action: "recordVisit", memberId: state.member ? state.member.memberId : "" }).catch(function () {});
    }
    handleLineCallback();
  });
  var heroSlides=[
    {tag:"主打推薦 · 新機",title:"全新 iPhone 17 Pro Max",desc:"價格與庫存僅供參考，實際請聯繫店家確認，價格以店內確認為準。",img:"assets/ads/mobile-new-test.jpg",tab:"iPhone 17 Pro Max"},
    {tag:"主打推薦 · 二手手機",title:"二手好機，超值入手",desc:"精選二手手機，依照品牌、型號與容量查找適合你的機款。",img:"assets/ads/used-mobile-test.jpg",tab:"二手手機"},
    {tag:"主打推薦 · 配件",title:"REMAX Watch 31",desc:"磁吸智慧手錶，配件一起帶更划算。",img:"assets/ads/remax-wearable-test.jpg",tab:"REMAX WATCH31"},
    {tag:"主打推薦 · 平板",title:"CCIT Tab G18 Pro",desc:"大螢幕平板，追劇上課都方便。",img:"assets/ads/tablet-test.jpg",tab:"CCIT Tab G18 Pro"},
    {tag:"主打推薦 · 筆電",title:"MacBook Air 13 吋 M5",desc:"輕薄筆電，門市現貨確認中。",img:"assets/ads/laptop-test.jpg",tab:"MacBook Air M5"}];
  var heroDefaults=[
    {tag:"主打推薦 · 新機",tab:"iPhone 17 Pro Max",title:"全新 iPhone 17 Pro Max",desc:"價格與庫存僅供參考，實際請聯繫店家確認，價格以店內確認為準。",img:"assets/ads/mobile-new-test.jpg"},
    {tag:"主打推薦 · 二手手機",tab:"二手手機",title:"二手好機，超值入手",desc:"精選二手手機，依照品牌、型號與容量查找適合你的機款。",img:"assets/ads/used-mobile-test.jpg"},
    {tag:"主打推薦 · 配件",tab:"REMAX WATCH31",title:"REMAX Watch 31",desc:"磁吸智慧手錶，配件一起帶更划算。",img:"assets/ads/remax-wearable-test.jpg"},
    {tag:"主打推薦 · 平板",tab:"CCIT Tab G18 Pro",title:"CCIT Tab G18 Pro",desc:"大螢幕平板，追劇上課都方便。",img:"assets/ads/tablet-test.jpg"},
    {tag:"主打推薦 · 筆電",tab:"MacBook Air M5",title:"MacBook Air 13 吋 M5",desc:"輕薄筆電，門市現貨確認中。",img:"assets/ads/laptop-test.jpg"}
  ];
  function applyHeroConfig(){
    heroSlides.forEach(function(slide,i){
      var defaults=heroDefaults[i];
      var n=i+1;
      slide.tag=core.storeSettingValue(cfg,publishedStoreSettings,"hero"+n+"Tag",defaults.tag);
      slide.tab=core.storeSettingValue(cfg,publishedStoreSettings,"hero"+n+"Tab",defaults.tab);
      slide.title=core.storeSettingValue(cfg,publishedStoreSettings,"hero"+n+"Title",defaults.title);
      slide.desc=core.storeSettingValue(cfg,publishedStoreSettings,"hero"+n+"Desc",defaults.desc);
      slide.img=core.storeSettingValue(cfg,publishedStoreSettings,"hero"+n+"Img",defaults.img);
    });
    document.querySelectorAll("#heroTabs button").forEach(function(button,i){
      if(heroSlides[i])button.textContent=heroSlides[i].tab;
    });
  }
  applyHeroConfig();applyStatic();
  var heroIdx=0,heroTimer=null;
  function showHero(i){heroIdx=(i+heroSlides.length)%heroSlides.length;var s=heroSlides[heroIdx];
    var t=document.getElementById("heroTag");if(!t)return;
    t.textContent=s.tag;document.getElementById("heroTitle").textContent=s.title;
    document.getElementById("heroDesc").textContent=s.desc;
    document.querySelectorAll("#heroTabs button").forEach(function(b,j){b.classList.toggle("active",j===heroIdx);});
    var heroImg=document.getElementById("heroImg");
    var heroFallback=document.getElementById("heroImageFallback");
    if(!heroFallback){heroFallback=document.createElement("div");heroFallback.id="heroImageFallback";
      heroFallback.className="hero-image-fallback";heroImg.parentNode.appendChild(heroFallback);}
    if(!s.img){heroImg.removeAttribute("src");heroImg.hidden=true;heroFallback.hidden=true;return;}
    heroFallback.hidden=true;heroImg.hidden=false;
    heroImg.onerror=function(){heroImg.hidden=true;heroFallback.textContent="圖片暫不可用："+s.title;heroFallback.hidden=false;};
    heroImg.src=displayImageUrl(s.img, 1600);
  }
  var tabs=document.getElementById("heroTabs");
  if(tabs){heroSlides.forEach(function(s,i){var b=document.createElement("button");b.type="button";b.textContent=s.tab;
    b.addEventListener("click",function(){showHero(i);});tabs.appendChild(b);});
    showHero(0);
    heroTimer=setInterval(function(){showHero(heroIdx+1);},5000);
    document.getElementById("heroNext").addEventListener("click",function(){showHero(heroIdx+1);});
    document.getElementById("heroPrev").addEventListener("click",function(){showHero(heroIdx-1);});   var heroEl=document.querySelector(".hero"),swipeX=null,swipeY=null;   if(heroEl){heroEl.addEventListener("touchstart",function(e){var t=e.changedTouches[0];swipeX=t.clientX;swipeY=t.clientY;},{passive:true});   heroEl.addEventListener("touchend",function(e){if(swipeX===null)return;var t=e.changedTouches[0],dx=t.clientX-swipeX,dy=t.clientY-swipeY;swipeX=swipeY=null;   if(Math.abs(dx)<40||Math.abs(dx)<Math.abs(dy)*1.5)return;showHero(heroIdx+(dx<0?1:-1));   if(heroTimer){clearInterval(heroTimer);heroTimer=null;document.getElementById("heroPause").textContent="▶";}},{passive:true});}
    document.getElementById("heroPause").addEventListener("click",function(e){
      if(heroTimer){clearInterval(heroTimer);heroTimer=null;e.target.textContent="▶";}
      else{heroTimer=setInterval(function(){showHero(heroIdx+1);},5000);e.target.textContent="⏸";}});}
  var rb=document.getElementById("refreshBtn");
  if(rb) rb.addEventListener("click",function(){rb.disabled=true;rb.textContent="更新中…";
    fetchJson("config.json?t="+Date.now(),5000).then(function(data){
      cfg=normalizeStoreConfig(data);
      publishedStoreSettings={};
      var gas=apiUrl();
      return gas ? fetchJson(gas+"?action=getPublishedSettings",5000).then(function(res){
        if(!res||!res.ok)throw new Error((res&&res.error)||"公開店家設定格式錯誤");
        cfg=mergePublicStoreSettings(cfg,core.normalizePublishedStoreSettings(res.settings));
      }).catch(function(){}) : null;
    }).then(function(){applyHeroConfig();applyStatic();renderAll();showHero(heroIdx);}).catch(function(){});
    loadCatalog();
    setTimeout(function(){rb.disabled=false;rb.textContent="🔄 即時更新資訊";
    },1200);});
  renderMember();
})();
