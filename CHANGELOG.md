# Changelog

## v1.8.1 (2026-12-17) 強化確認時段自動鎖定與多裝置防覆蓋同步

- **問題**：
  1. 客人停留在表單頁時，送出前未再向雲端確認三個希望時段是否已被剛確認的預約鎖定。
  2. 多台裝置同時操作 admin 時，寫入 `save_locks` 前未先取回最新遠端鎖定資料，可能覆蓋另一台裝置剛設定的公休或已確認時段。
  3. 同一時段已有其他已確認預約時，確認選擇視窗直接禁用選項而非跳出警告詢問。
- **改動內容**：
  1. 在 `assets/common.js` 新增 `fetchRemoteLocksOnly()`，僅讀取遠端最新 `public_locks` 狀態，不與本機快取合併。
  2. 在 `assets/form.js` 送出預約前先呼叫 `fetchRemoteLocksOnly()` 重驗三個希望日時，若已被鎖定則即時刷新月曆與時段並提示改選。
  3. 在 `assets/admin.js` 讓 `autoSyncLocksToGithub(changeKind)` 存檔前先取回最新遠端鎖定並分欄合併（排班異動保留遠端 `bookedSlots`、預約異動保留遠端 `closedDates` 與 `closedSlots`）；衝突時段改為顯示 `満席 / Booked` 並於確認時跳出 `confirm()` 警告詢問是否強制確認。
- **改動程式碼**：
  - `assets/common.js`：新增並匯出 `fetchRemoteLocksOnly()`。
  - `assets/form.js`：表單送出前新增遠端鎖定重驗流程。
  - `assets/admin.js`：更新 `openConfirmSlotModal()`、`updateRecordStatus()`、`autoSyncLocksToGithub(changeKind)` 與行事曆按鈕呼叫參數。

---

## v1.8.0 (2026-12-16) 實作預約確認信流程與全 Email 模板日文化

- **問題**：
  1. 管理頁切換為「已確認」時未明確跳出希望日時選擇視窗，且系統未記錄 `confirmed_date`、`confirmed_time`、`notified_at` 三欄以防止重複寄信。
  2. `email-templates/` 內的確認信與店家通知信仍為繁體中文，且缺少「預約已確認」正式確認信模板。
- **改動內容**：
  1. 擴充 `admin.html`、`assets/styles.css` 與 `assets/admin.js`：支援 `confirmed_date`、`confirmed_time`、`notified_at` 欄位正規化、CSV 匯出、鎖定時段計算、狀態改為「已確認」時跳出確定日時選擇視窗、卡片顯示確定日時與「確認メール送信済み / Notified」標記，以及防重寄提示。
  2. 將 `email-templates/customer-confirmation.html` 與 `email-templates/shop-notification.html` 全面改寫為日文內容。
  3. 新增日文版預約已確認信模板 `email-templates/booking-confirmed.html`。
- **改動程式碼**：
  - `admin.html`：新增 `#confirmSlotBackdrop` / `#confirmSlotModal` 確定日時選擇對話框。
  - `assets/styles.css`：新增 `.badge-notified`、`.confirmed-slot-tag`、`.confirm-slot-list`、`.confirm-slot-option` 等樣式。
  - `assets/admin.js`：擴充 `getChoiceIndexFor()`、`getActiveSlot()`、`normalizeRecord()`、`exportCsv`、新增 `openConfirmSlotModal()`，並更新 `updateRecordStatus(record, newStatus, explicitSlot)` 與卡片渲染邏輯。
  - `email-templates/customer-confirmation.html`：改寫為日文預約申請受理通知信。
  - `email-templates/shop-notification.html`：改寫為日文新預約通知信。
  - `email-templates/booking-confirmed.html`：新增日文預約確定通知信模板。

---

## v1.7.1 (2026-12-16) 修正店名開頭多餘字元與移除管理頁登出按鈕

- **問題**：
  1. 店名多打了開頭字元 `I`，原本顯示為 `Iイツコ’s nail`。
  2. 管理頁標題列仍保留 `ログアウト / Log out` 按鈕。
- **改動內容**：
  1. 將所有頁面與設定檔中的店名修正為 `イツコ’s nail`。
  2. 移除管理頁的 `ログアウト / Log out` 按鈕與對應前端事件處理。
- **改動程式碼**：
  - `assets/config.js`：`studioName` 由 `"Iイツコ’s nail"` 改為 `"イツコ’s nail"`
  - `index.html`：`<title>`、`<meta name="description">` 與 `<h1 id="studioName">` 改為 `イツコ’s nail`
  - `admin.html`：`<title>` 與 `<h1 id="studioName">` 改為 `イツコ’s nail`，並移除 `#logoutBtn` 按鈕區塊
  - `assets/form.js`：`studioName` fallback 與 `document.title` fallback 改為 `"イツコ’s nail"`
  - `assets/admin.js`：`studioName` fallback 改為 `"イツコ’s nail"`，並移除 `logoutBtn` 參考、`setLoggedInUI` 控制與點擊事件監聽

---

## v1.7.0 (2026-12-16) 更名為「Iイツコ’s nail」並改為全日文介面＋英文小字註解

### 1. 店名與服務選項 (`assets/config.js`)
- **改動內容**：`studioName` 改為 `Iイツコ’s nail`，`studioSubtitle` 改為 `ご予約フォーム / Booking Form`；`services` 改為日文選項（`ワンカラー`、`シンプルアート`、`文字アート`、`オフ＋ケア`、`未定`）。

### 2. 雙頁全日文介面與英文小字註解 (`index.html`、`admin.html`、`assets/common.js`、`assets/form.js`、`assets/admin.js`、`assets/styles.css`)
- **改動內容**：
  - `index.html` 與 `admin.html` 全面改為日文（`lang="ja"`），並於標題、欄位、按鈕與狀態加上 `.en-sub` / `.en-inline` 英文小字註解。
  - `common.js` 的 `formatDate()` 改為日本曜日格式 `YYYY/MM/DD（月）`。
  - `admin.js` 透過 `STATUS_LABEL` 將內部狀態鍵值（`待確認`、`已確認`、`已完成`、`已取消`）顯示為日英對照標籤（`確認待ち`、`確定済み`、`完了`、`キャンセル`），保持與既有的 Google 試算表及 Make 流程完全相容。

---

## v1.6.1 (2026-12-16) 調整美甲服務選項名稱與新增「尚未決定」

### `assets/config.js`
- **改動內容**：`services` 由 `純色`、`圖畫`、`文字`、`卸甲+保養` 調整為 `純色`、`簡易圖形`、`文字`、`卸甲+保養`、`尚未決定`。

---

## v1.6.0 (2026-12-16) 客戶表單統一樣式、精簡服務項目與行事曆選時

### 1. 服務項目精簡 (`assets/config.js`)
- **改動內容**：`services` 調整為僅保留 `純色`、`圖畫`、`文字`、`卸甲+保養` 四項。

### 2. 客戶表單風格與行事曆選時 (`index.html`、`assets/form.js`、`assets/styles.css`)
- **改動內容**：
  - `index.html` 移除原本的 `ios-form` 分組樣式與底部滾輪元件，改採與 `admin.html` 一致的暖玫瑰粉 `.card` 卡片風格。
  - 預約時間改為與 `admin.html` 呼應的「3 個希望分頁（`第一希望`／`第二希望`／`第三希望`）＋月曆格子＋當日可選時段按鈕」模式：
    - 不可預約日（過去日期、週末、休假日、全滿日）自動反灰鎖定。
    - 點選日期後下方顯示當日可選時段，已被預約／關閉的時段與其他希望已選過的時段自動鎖定不可重複點選。
    - 選完一個時段後會自動切換至下一個尚未選擇的希望分頁。

---

## v1.5.0 (2026-12-16) 移除 GitHub Token 依賴，改為全 Make 雲端鎖定同步

### 1. 紀錄頁簡化 (`admin.html`、`assets/admin.js`)
- **問題**：原本跨裝置同步「關閉日期／鎖定時段」需在每台新手機或電腦手動貼入 GitHub Token。
- **改動內容**：
  - 移除 `admin.html` 中的「GitHub 鎖定時段同步設定」卡片與相關 DOM 操作。
  - `assets/admin.js` 移除 GitHub REST API 上傳邏輯，改為在確認預約或關閉時段／整天時自動呼叫 Make `action=save_locks`（傳送 `locks_json`）；登入拉取時若 Make 一併回傳 `closedDates` / `closedSlots` 也會自動合併套用。

### 2. 客人表單即時讀取鎖定 (`assets/common.js`)
- **改動內容**：`fetchScheduleLocks()` 在未設定 `remoteClosedDatesUrl` 時，會自動向 `config.cloudSyncWebhookUrl` 發送唯讀的 `action=public_locks` 請求讀取雲端鎖定時段（僅含日期與時段，無任何客人個資）。

---

## v1.4.0 (2026-12-16) 日本時間判斷、過去訂單下存與已完成收入統計

### 1. 日本標準時間基準 (`assets/common.js`)
- **改動內容**：新增 `nowJst()`（固定使用 `UTC+9` 日本標準時間計算 `YYYY-MM-DD`、`HH:MM`、`YYYY-MM`），並讓 `todayString()` 改用日本時間日期。

### 2. 過去訂單區與收入數據統計 (`admin.html`、`assets/admin.js`、`assets/styles.css`)
- **改動內容**：
  - 新增 `isPastInJst(record)` 依日本時間比對預約日期與時段；已確認但已過預約時間的訂單會顯示「已過預約時間（JST）」標籤與一鍵「標記已完成」按鈕。
  - 所有狀態為「已完成」的訂單會自動從上方進行中清單移至下方「過去訂單與收入統計（已完成）」區塊（`#pastRecordList`）。
  - 新增 `renderPastAndRevenue()` 統計數據展示：累計已完成總收入、日本時間當月收入與筆數、已完成總筆數、平均客單價，以及各美甲服務的收入占比長條圖（`#revBreakdown`）。

---

## v1.3.0 (2026-12-16) 店家美化行事曆、3 選 1 確認時段與時段鎖定防呆

### 1. 紀錄頁簡化與美化行事曆 (`admin.html`、`assets/admin.js`、`assets/styles.css`)
- **改動內容**：
  - 移除已無需手動操作的冗餘按鈕與卡片（`匯出 JSON`、`匯入 CSV／JSON`、舊版「關閉某天」與獨立「雲端雙向同步設定」卡片），並隱藏「可預約日期範圍」卡片。
  - 預約紀錄卡片上的三個希望時間改為可點選的 3 個選項（`choice-pill`），支援一鍵「確認此時段」或切換狀態為「已確認」，並自動檢查時段衝突。
  - 新增美化版「店家行事曆」月曆視圖：點選任一日期會展開當日預約時間表與「關閉整天／開放整天」及單一時段「關閉此時段／重新開放」按鈕。
  - 若該日或該時段已有「已確認」的預約，按下關閉會跳出錯誤彈窗（「此時段已有預約」）提醒店家不能關閉，且不執行關閉動作。

### 2. 新客戶表單連動鎖定 (`assets/common.js`、`assets/form.js`)
- **改動內容**：
  - `common.js` 新增 `getLocalClosedSlots`、`saveLocalClosedSlots`、`getLocalBookedSlots`、`saveLocalBookedSlots` 與 `fetchScheduleLocks()`，讓 `closed-dates.json` 同時支援 `closedDates`、`closedSlots`、`bookedSlots`。
  - `form.js` 的 iOS 風格滾輪會依據選中日期即時過濾掉已確認預約（`bookedSlots`）與店家關閉（`closedSlots`）的時段，若整天皆滿則不顯示於日期滾輪，送出時也會再次阻擋衝突時段。

---

## v1.2.2 (2026-12-16) 支援 Make Google Sheets 數字鍵值物件格式

### `assets/admin.js`
- **問題**：Make 的 Google Sheets 模組有時回傳以 `"0"`、`"1"` 作為鍵名的物件而非標準陣列，導致 `Array.isArray(raw)` 未命中。
- **改動內容**：將 `normalizeRecord(raw)` 判斷條件改為 `Array.isArray(raw) || (raw && raw["0"] !== undefined)`。

---

## v1.2.1 (2026-12-16) 修正雲端同步陣列與試算表日期時間序列值解析

### `assets/admin.js`
- **問題**：Make 從 Google 試算表回傳的資料列可能為陣列格式（而非物件），且日期與時間欄位可能為 Excel/Sheets 序列數值（如 `46011` 與 `0.6666...`），導致同步後名字、價錢與日期時間無法正確顯示。
- **改動內容**：更新 `normalizeRecord(raw)`，支援將陣列列位依序對應為 14 個欄位物件，並新增 `fixDate()` 與 `fixTime()` 轉換序列數值為 `YYYY-MM-DD` 與 `HH:MM`，同時保留中文 CSV 欄名相容性。

---

## v1.2.0 (2026-12-16) 店家登入介面與帳號密碼驗證

### 1. 設定檔 (`assets/config.js`)
- **改動內容**：新增 `cloudSyncWebhookUrl`（`https://hook.us2.make.com/gfcbtg99m71ivnkhxjzv9e7nme1mcljt`），讓 `admin.html` 在任何裝置都能直接連線至 Make 雙向同步情境，無需手動貼上長網址；帳號與密碼僅於 Make 端驗證，不寫入程式碼。

### 2. 紀錄頁介面 (`admin.html`)
- **改動內容**：
  - 新增 `#loginCard` 店家登入卡片（`#loginUsername`、`#loginPassword`、`#loginBtn`、`#loginMessage`），以及頁首 `#logoutBtn` 登出按鈕。
  - 將所有管理區塊包入 `#adminApp`（未登入前隱藏）。
  - 移除手動輸入 Webhook URL 與 Secret 的欄位，改由登入帳號密碼進行驗證與同步。

### 3. 登入驗證與同步邏輯 (`assets/admin.js`)
- **改動內容**：
  - 以 `nailBooking.adminAuth.v1` 於本機 `localStorage` 保存通過 Make 驗證的 `{ username, password }`。
  - `callCloudSync()` 改以 `username`、`password` 與 `action` 透過 `FormData` 傳送給 Make；若 Make 回傳 `401`/`403` 或未回傳有效 JSON `records` 陣列，即判定為驗證失敗並阻止進入管理畫面。
  - 支援頁面載入自動驗證（`initAuth()`）與點擊 `#logoutBtn` 登出清除本機憑證。

---

## v1.1.0 (2026-12-16) 雲端紀錄雙向同步（Make + Google 試算表）

### 1. 紀錄頁介面 (`admin.html`、`assets/styles.css`)
- **問題**：預約紀錄原本僅存於單一裝置瀏覽器的 `localStorage`，跨裝置查看或更新狀態需手動匯出／匯入 CSV。
- **改動內容**：
  - `admin.html` 於紀錄工具列新增「從雲端同步」按鈕（`#pullCloudTop`），並新增「雲端紀錄雙向同步（Google 試算表）」設定區塊（`#cloudSyncUrl`、`#cloudSyncSecret`、`#saveCloudSync`、`#pullCloudBtn`、`#cloudSyncNote`）。
  - `assets/styles.css` 為 `input[type="url"]` 與 `input[type="password"]` 補上與文字輸入框一致的樣式。

### 2. 雙向同步邏輯 (`assets/admin.js`)
- **改動內容**：
  - 以 `nailBooking.cloudSync.v1` 將 Make 同步 Webhook 網址與密鑰僅存於本機 `localStorage`（不寫入公開 repo）。
  - 新增 `callCloudSync(action, payload)`（使用 `FormData` 避免 CORS preflight 問題）與 `pullFromCloud(silent)`，頁面載入時若已設定連線會自動拉取試算表最新紀錄，並保留本機既有的 `image_data_url` 縮圖。
  - 在狀態下拉選單切換（`update_status`）、刪除紀錄（`delete`）、手動新增紀錄（`add`）時，自動同步呼叫 Make Webhook 更新 Google 試算表。

---

## v1.0.1 (2026-12-16) 圖片上傳驗證與重置修正

### `assets/form.js`
- **問題**：
  1. `fileInput` 未驗證 `file.type.startsWith("image/")`，若使用者選到非圖片檔案仍會嘗試產生預覽。
  2. 點擊「移除圖片」或表單送出重置時，將 `#uploadBox` 文字覆蓋為純文字，破壞原本的 `<span class="upload-icon">＋</span><span>選擇圖片</span>` 結構，且送出重置時未呼叫 `URL.revokeObjectURL(previewUrl)` 釋放記憶體。
- **改動內容**：
  1. 新增 `file.type` 圖片類型檢查並顯示錯誤提示。
  2. 新增 `resetImageUpload()` 函式，統一還原 `#uploadBox` 原始 HTML 結構、清空 `fileInput` 並釋放 `previewUrl`。
- **改動程式碼**：
  - `assets/form.js`：`resetImageUpload()`、`fileInput` `change` 監聽器、表單 `submit` 成功後重置區塊。

---

## v1.0.0 (2026-12-16) 網頁完善與 Make 串聯補強

### 1. 共用工具 (`assets/common.js`)
- **問題**：`formatPrice()` 直接使用 `Number(price || 0)`，若 CSV 匯入時金額包含貨幣符號或千分位逗號（例如 `¥1,500` 或 `1,500`），會導致 `NaN`。
- **改動內容**：新增 `parsePrice(value)` 函式先清除非數字字元後再轉為數值，並讓 `formatPrice()` 與 `admin.js` 的匯入解析共用此函式。
- **改動程式碼**：
  - `assets/common.js`：`parsePrice(value)`、`formatPrice(price)`，並於 `window.NailBooking` 匯出 `parsePrice`。

### 2. 預約表單頁 (`index.html`、`assets/form.js`)
- **問題**：
  1. 尚未設定 `makeWebhookUrl` 時，表單頁沒有明顯的測試模式提示，容易誤以為已上線。
  2. 價格快速按鈕沒有選中狀態高亮。
  3. 圖片上傳僅支援點擊，未支援拖曳上傳、未驗證 MIME 類型（非圖片檔），且送出重置時未呼叫 `URL.revokeObjectURL` 釋放預覽記憶體。
  4. 送往 Make 的 `FormData` 未包含前端產生的 `id`（預約編號），導致從 Google 試算表匯出 CSV 再匯入 `admin.html` 時難以精準對應同一筆紀錄；送出後也缺少預約摘要與自動捲動至訊息區。
- **改動內容**：
  1. `index.html` 新增 `#testModeBadge`，當 `makeWebhookUrl` 為空時顯示「測試模式（尚未設定 Make Webhook）」。
  2. `assets/form.js` 實作價格快速按鈕 `active` 狀態與 `aria-pressed` 同步。
  3. `assets/form.js` 新增拖曳上傳（`dragover` / `dragleave` / `drop`）、`file.type.startsWith("image/")` 驗證，以及 `resetImageSelection()` 統一清理預覽與 ObjectURL。
  4. `assets/form.js` 送出時於 `FormData` 附加 `id` 欄位，並於送出成功訊息顯示預約摘要（編號、日期、時間、服務、金額）且捲動至 `#formMessage`。

### 3. 店家紀錄頁 (`admin.html`、`assets/admin.js`)
- **問題**：
  1. 四種預約狀態徽章皆為相同顏色，不易快速區分「待確認」與「已確認」。
  2. 搜尋僅比對名字與服務，無法搜尋日期或預約編號；圖片放大檢視不支援按 `ESC` 關閉。
  3. CSV 匯入未檢查空檔案（`rows.length < 2`），且中文欄位名稱支援較少、價格含符號/逗號時會變 `NaN`。
  4. 關閉日期區塊缺少「重新載入 `closed-dates.json`」與「清除已過期日期」功能，且未檢查重複加入同一天。
  5. 缺少一鍵測試 Make Webhook 的工具，店家在 Make 設定「Determine data structure」時需手動填完整表單。
- **改動內容**：
  1. `assets/admin.js` 加入 `STATUS_CLASS` 對應 `badge-pending`、`badge-confirmed`、`badge-done`、`badge-cancelled`。
  2. 擴充搜尋關鍵字比對 `id`、`name`、`service`、`preferred_date`，並在紀錄列顯示 `編號`。`openImage()` 支援按 `Escape` 關閉並清除監聽器。
  3. `parseCsv` 匯入前檢查 `rows.length < 2`；`normalizeRecord()` 使用 `NB.parsePrice()` 並擴充支援 `預約編號`、`姓名`、`美甲服務`、`金額(JPY)`、`預約日期`、`預約時間`、`送出時間` 等欄位名稱。
  4. 新增 `#reloadClosed`（重新載入並合併 `closed-dates.json`）、`#pruneClosed`（清除小於今天的過期日期）與重複日期檢查。
  5. 新增「Make 串聯檢查」區塊（`#webhookStatusText`、`#testWebhookBtn`、`#webhookMessage`），可顯示目前模式並一鍵送出含 1x1 測試圖片與全 8 欄位的 `FormData` 至 Make。

### 4. 樣式與文件 (`assets/styles.css`、`README.md`)
- **改動內容**：
  - `assets/styles.css` 新增 `.test-badge`、`.price-quick button.active`、`.upload-box.dragover`、`.badge-pending`、`.badge-confirmed`、`.badge-done`、`.badge-cancelled`。
  - `README.md` 的 Make 欄位對照表補上 `id` 欄位說明。
