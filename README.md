# 手機商品型錄站 v3（Google 串接版）

給不懂電腦的店家用：商品、訂單、會員都放在 Google 試算表，
不用 GitHub token。店家開後台填資料按「發布」，或直接開試算表改價格庫存。

前台：簡約大氣、四語（繁中／泰／越／印尼）、分類搜尋排序、商品詳情分期、
購物車、會員登入、線上訂單、傳 LINE、分享 QR。
後台：商品上架下架、店家設定、多語欄位、發布到試算表、匯入匯出備份。

## 檔案結構

```
index.html          前台型錄
admin.html          後台（有簡單密碼）
products.json       範例商品（讀不到試算表時備援顯示）
config.json         店家設定預設值＋Apps Script 網址＋LINE 頻道 ID
apps-script/Code.gs Google Apps Script 中繼程式（貼到試算表裡）
template/           試算表範本 CSV（商品／分類／訂單／會員）
css/ js/            樣式與程式
README.md           本說明
```

## 第一次設定（照順序做，大約 10 分鐘）

### 步驟 1：建 Google 試算表

1. 用店家的 Google 帳號開 https://sheets.new 建新試算表，取名例如「手機型錄資料」。
2. **試算表不要公開分享**，只留店家自己能看。

### 步驟 2：貼上 Apps Script 程式

1. 試算表上方選單「擴充功能 → Apps Script」，會開新分頁。
2. 把編輯器裡原有程式全選刪除，貼上 `apps-script/Code.gs` 的全部內容。
3. 按上方「儲存」圖示。

### 步驟 3：執行 setup 建分頁

1. 上方函式下拉選 `setup`，按「執行」。
2. 第一次會跳授權視窗：選店家帳號 →「進階」→「前往專案（不安全）」→「允許」。
   （這是 Google 對自己寫程式的固定警告，程式只操作這份試算表。）
3. 回試算表確認多了「商品／訂單／會員／分類／店家設定」五個分頁，商品有 2 件範例。

### 步驟 4：設定後台密碼

1. Apps Script 左邊「專案設定」（齒輪）→ 下方「指令碼屬性」→「新增指令碼屬性」。
2. 屬性填 `ADMIN_PASSWORD`，值填你想要的後台密碼。
3. 後台密碼只存 Apps Script 指令碼屬性，不要放進 `config.json` 或其他網站檔案。

### 步驟 5：部署成網頁應用程式

1. Apps Script 右上「部署 → 新增部署作業」。
2. 齒輪選「網頁應用程式」。
3. 執行身分選「我」，存取權選「所有人」，按「部署」。
4. 複製產生的網址（`https://script.google.com/macros/s/…/exec`）。

### 步驟 6：把網址填回網站

把網址填進 `config.json` 的 `appsScriptUrl`，重新上傳網站檔案。
或先在後台「發布與備份」貼上網址測試，確認能用再填 config。

之後改商品：開後台（網站網址加 `admin.html`）→ 輸入密碼 → 改商品 →
「發布與備份」按「發布商品到試算表」。前台重新整理就看到。
改店家資料：在「店家設定」按「發布到前台」；前台重新整理就會更新，不用匯出 `config.json`。
也可以直接開試算表「商品」分頁改價格、庫存；`published` 欄改 FALSE 就是下架。

### 店家設定直接發布 API

店家設定保存在試算表「店家設定」分頁的 `publishedConfig` 列。新版 `setup()` 會建立該分頁；發布 action 也會自動建立或初始化它，不需手動建表。既有 `products`、`saveProducts` 及其他 action 不變：

- 公開讀取：`GET ?action=getPublishedSettings` → `{"ok":true,"settings":{...}}`；尚未發布時回傳空物件 `{}`。前後台也相容舊版 Apps Script 回傳的 `settings: null`，會以 `config.json` 為預設並允許首次發布。
- 後台發布：`POST {"action":"publishStoreSettings","password":"後台密碼","settings":{...}}` → `{"ok":true,"settings":{...}}`

發布 action 先用既有 `ADMIN_PASSWORD` 驗證，只保存白名單的公開店家欄位；`appsScriptUrl`、`googleClientId`、`lineLoginChannelId` 及密碼／Secret／token 不會保存或回傳。頁尾署名固定為「網站製作：椏法工作室 Yaffa Studio」，連結固定為 `https://yaffashop2016-dev.github.io/`。

更新 `apps-script/Code.gs` 後，到 Apps Script「部署 → 管理部署作業 → 編輯」選「新版本」並部署；沿用原網頁應用程式網址，不需修改網站的 `appsScriptUrl`。

結帳步驟 3 選「門市自取」會顯示已發布的地址與營業時間；選其他方式會隱藏。地址、營業時間異動並發布後，前台重新整理即可更新。

結帳可勾選「貨到付款（取貨時付款）」，狀態會顯示於確認步驟、後台訂單及試算表 `cashOnDelivery` 欄；舊訂單欄位空白視為未勾選。`createOrder` 接收 `order.cashOnDelivery` 布林值，`listOrders` 回傳此欄位。賣貨便匯出支援有 6 碼門市店號的新 7-ELEVEN 訂單；未分期且勾選貨到付款時，`*訂單金額` 為訂單總額、`*運費金額` 為運費，分期訂單或未勾選（包含沒有 `cashOnDelivery` 欄位的舊訂單）兩欄皆為 0。CSV 欄位順序不變；FamilyMart、門市自取與宅配不是目前賣貨便匯出支援的取貨方式。

店家設定可選分期手續費按百分比計算，或每筆訂單加一次固定 NT$ 金額；前台只依已發布值試算，缺少欄位的舊設定以百分比 0% 相容。結帳依既有門檻顯示可用期數，手續費、含費總額與各期金額即時更新；除不盡的零頭併入最後一期。訂單 `total` 保持原始商品總額；`installmentTotal` 是含手續費總額，未分期時等於 `total`。`installmentSchedule` 含各期到期日及未付款欄位。

前端送出的分期設定與訂單欄位需由 Apps Script 後端加入公開設定白名單及訂單欄位後才能跨裝置保存／發布；本前端改動不修改 `apps-script/`，須完成後續後端部分再一併部署。

型錄的綠色資訊條將價格／庫存提醒與最後更新時間靠左，右側並排「即時更新資訊」及「LINE 確認庫存」操作；手機版會換行避免橫向溢出。

### 之後改了 Code.gs 怎麼辦

部署 → 管理部署作業 → 編輯（鉛筆）→ 版本選「新版本」→ 部署。網址不變。

## 會員與 LINE Login（選用）

- 沒設定也能用：客人按「會員登入」會走範例假登入展示流程，訂單存在客人手機瀏覽器。
- 正式用 LINE Login：
  1. 到 LINE Developers 建「LINE Login」頻道，Callback URL 填網站網址。
  2. 頻道 ID 填進 `config.json` 的 `lineLoginChannelId`。
  3. 頻道 ID 與 Secret 填進 Apps Script 指令碼屬性
     `LINE_CHANNEL_ID`／`LINE_CHANNEL_SECRET`（Secret 只放這裡，不要寫進網站檔案）。
- Google 登入與 LINE 並存，客人自己選（免費的 Google Identity Services）：
  1. 到 Google Cloud Console 建 OAuth 用戶端 ID（網頁應用程式），
     已授權的 JavaScript 來源填網站網址。
  2. 用戶端 ID 填進 `config.json` 的 `googleClientId`，並填進 Apps Script
     指令碼屬性 `GOOGLE_CLIENT_ID`（後端驗證用）。
  3. 沒設定時按 Google 登入會走範例假登入展示流程。
- 客人第一次登入填電話存入「會員」分頁；第一次購買補寄件地址，之後自動帶入。
- 「我的訂單」依會員或電話查詢「訂單」分頁。

## 訂單怎麼處理

客人送出訂單後，「訂單」分頁多一列（會員、電話、商品、金額、取貨方式、地址、狀態、時間）。
店家在試算表把 `status` 改成「已確認／已出貨／已完成」，客人查我的訂單看得到。

## 試算表欄位說明

- 商品：id 編號、name_zh/th/vi/id 四語名稱、category 分類、price 現金價、
  stock 庫存、image 圖片網址、color 色塊顏色、down/monthly/terms 分期、
  specs_zh/th/vi/id 四語規格、published 是否上架（TRUE/FALSE）。
- 分類：key 代號、label_zh/th/vi/id 四語名稱。
- 訂單：orderId、createdAt 時間、memberId、memberName、phone、contactMethod 聯絡方式、
  itemsJson 商品明細、total 金額、pickupMethod 配送方式、pickupStoreId／pickupStoreName
  超商門市資料、address、note 備註、status 狀態。舊試算表在收到新訂單時會自動補上新增欄位。
- 會員：memberId、lineUserId、displayName、phone、address、建立／更新時間。
- 範本 CSV 在 `template/`，可匯入試算表對照欄位。

## 安全提醒

- 試算表不要公開分享，只給店家帳號。
- 身分證、證件照片等敏感資料不要放進試算表或網站。
- 後台密碼只是簡單保護（擋一般人亂改），請改掉預設密碼，不要用生日等好猜的。
- LINE Channel Secret 只放 Apps Script 指令碼屬性，不要寫進任何網站檔案。

## 語系翻譯

- 後台右上角切換介面語系；商品名稱、規格、分類、店名、說明可填四語，
  繁中必填、其他選填，沒填前台自動用繁中。
- 「一鍵帶入翻譯草稿」只是複製繁中方便修改，不是翻譯；
  正式上線建議找母語者校對。

## 後台圖片與欄位說明

客戶操作（不需要登入後台的檔案上傳功能）：

1. 壓縮圖片：商品圖建議 1200×1200、輪播與橫幅建議 1200×800，單張小於 500KB。
2. 上傳圖片到 Google Drive。
3. 開啟圖片共用，設為「知道連結的任何人可檔案檢視」。若未開共用，前台可能破圖。
4. 複製 Drive 共用連結，貼到後台「商品圖片」、「活動橫幅圖片」或「廣告圖檔連結」欄位。
5. 儲存設定並按發布，前台重新整理確認。

可從 [Google Drive 儲存空間／配額](https://drive.google.com/drive/quota) 查看容量與流量。Drive 大量流量時可能限流；維護者可將主廣告放專案內較穩定。維護者原始測試圖與授權見 `assets/SOURCES.md`。

- 商品圖目前只支援一張；完整 Drive、一般 https 圖片與專案相對路徑均可顯示。
- 輪播與活動橫幅建議 1200×800。
- 商品編號必填且不要改既有編號；分類直接影響前台分類篩選。品牌維持 Apple／Samsung 統一名稱，不要把型號名當品牌。標籤以逗號分隔。
- 現金價、庫存為純數字；庫存填 0 前台顯示缺貨。分期首付、月付、期數為選填，配件可填 0。
- 店名、標語、營業時間、商品名稱與規格可填繁中／泰／越／印尼；繁中必填，其他語系選填。店名、電話、地址與營業時間會分別顯示在頁首、聯絡區與地圖區。
- 分期門檻會控制商品與結帳是否提供分期；中額期數用於門檻以上但低於高額門檻，高額期數用於達高額門檻。手續費可設百分比或每筆訂單一次的固定金額。
- Facebook、Google 地圖、活動橫幅連結填完整 `https://` 網址；LINE 官方帳號只填不含 `@` 的 ID。
- 儲存店家設定／商品後，先存在本機草稿；店家設定按「發布到前台」直接寫入試算表，商品仍在「發布與備份」發布；匯出／匯入備份功能保留。此後台沒有店家 Logo 欄位，也沒有直接上傳功能。

## 部署網站本身

把本資料夾所有檔案放到任何靜態網站空間（GitHub Pages、Netlify 等）即可，
不需要後端。`config.json` 填好 Apps Script 網址後，前台就讀試算表商品；
讀不到時顯示範例商品並提示。

## 備份

後台「發布與備份」仍可匯出／匯入 products.json、config.json；
試算表本身也可以「檔案 → 建立副本」備份。

## DEMO 圖片來源與授權

商品與輪播的本機測試圖片放在 `assets/demo/` 與 `assets/ads/`；圖片來自 Unsplash，依 [Unsplash License](https://unsplash.com/license) 可免費用於網站測試與商用版面。

逐張來源頁面、photo id、攝影者（可得時）與授權記錄於 [`assets/SOURCES.md`](assets/SOURCES.md)。下載檔案均驗證 HTTP 200、`image/jpeg` 與合理方形尺寸；圖片僅作模擬商品示意，不代表真實商品外觀或品牌官方照。
