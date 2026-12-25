// ============================================================
// 商品資料檔 —— 目前是範例假資料，換真實商品只要改這個檔
// 欄位說明：
//   id          商品編號（唯一）
//   name        商品名稱
//   category    分類（apple / samsung / android / accessory）
//   price       現金價（NT$）
//   stock       庫存數量（0 = 缺貨）
//   color       卡片主視覺底色（沒有圖片時用）
//   image       商品圖片網址（留空字串就用色塊＋型號字樣）
//   installment 分期：down 首付、monthly 月付、terms 期數
//   specs       簡短規格（詳情頁顯示）
// ============================================================
window.PRODUCTS = [
  { id: "IP16P-256", name: "iPhone 16 Pro 256GB", category: "apple", price: 36900, stock: 8, color: "#3b3f4a", image: "", installment: { down: 6900, monthly: 1390, terms: 24 }, specs: "6.3 吋 · A18 Pro · 鈦金屬" },
  { id: "IP16-128", name: "iPhone 16 128GB", category: "apple", price: 27900, stock: 15, color: "#4a6fa5", image: "", installment: { down: 4900, monthly: 1060, terms: 24 }, specs: "6.1 吋 · A18 · 雙鏡頭" },
  { id: "IP15-128", name: "iPhone 15 128GB", category: "apple", price: 22900, stock: 0, color: "#7a8b6f", image: "", installment: { down: 3900, monthly: 880, terms: 24 }, specs: "6.1 吋 · A16 · 動態島" },
  { id: "SS24U-512", name: "Galaxy S24 Ultra 512GB", category: "samsung", price: 39900, stock: 6, color: "#5b4a68", image: "", installment: { down: 7900, monthly: 1490, terms: 24 }, specs: "6.8 吋 · S Pen · 2 億畫素" },
  { id: "SS24-256", name: "Galaxy S24 256GB", category: "samsung", price: 24900, stock: 12, color: "#8a6d4b", image: "", installment: { down: 4900, monthly: 930, terms: 24 }, specs: "6.2 吋 · AI 功能" },
  { id: "SA55-256", name: "Galaxy A55 256GB", category: "samsung", price: 13900, stock: 20, color: "#4b7a8a", image: "", installment: { down: 2900, monthly: 520, terms: 24 }, specs: "6.6 吋 · 防水 IP67" },
  { id: "PX9P-256", name: "Pixel 9 Pro 256GB", category: "android", price: 33900, stock: 5, color: "#6f5b4a", image: "", installment: { down: 6900, monthly: 1260, terms: 24 }, specs: "6.3 吋 · Tensor G4 · AI 相機" },
  { id: "XM14-512", name: "Xiaomi 14 512GB", category: "android", price: 19900, stock: 9, color: "#94524a", image: "", installment: { down: 3900, monthly: 750, terms: 24 }, specs: "6.36 吋 · 徠卡鏡頭" },
  { id: "OPR12-256", name: "OPPO Reno12 256GB", category: "android", price: 14900, stock: 3, color: "#4a8a6f", image: "", installment: { down: 2900, monthly: 560, terms: 24 }, specs: "6.7 吋 · AI 人像" },
  { id: "AC-CASE01", name: "防摔保護殼（多型號）", category: "accessory", price: 490, stock: 50, color: "#666666", image: "", installment: { down: 0, monthly: 0, terms: 0 }, specs: "軍規防摔 · 多色可選" },
  { id: "AC-GLASS01", name: "9H 鋼化玻璃貼", category: "accessory", price: 390, stock: 80, color: "#7a7a8a", image: "", installment: { down: 0, monthly: 0, terms: 0 }, specs: "含免費代貼服務" },
  { id: "AC-CHG65", name: "65W 快充充電器＋線組", category: "accessory", price: 890, stock: 0, color: "#8a7a4a", image: "", installment: { down: 0, monthly: 0, terms: 0 }, specs: "USB-C · 雙孔輸出" }
];

// 分類清單（key 對應商品 category，label 由 i18n 翻譯）
window.CATEGORIES = ["all", "apple", "samsung", "android", "accessory"];
