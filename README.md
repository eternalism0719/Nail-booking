# 美甲預約網站（GitHub Pages 版）

獨立的靜態網站，不依賴任何平台的專有結構。兩個頁面：

| 檔案 | 用途 | 給誰 |
|---|---|---|
| `index.html` | 預約表單：名字、Email（收確認信）、美甲服務、客人自行決定 ¥1,000–2,000 的金額、參考圖片、希望預約日期與時間 | 客人 |
| `admin.html` | 預約紀錄、狀態管理、手動新增、匯入／匯出、關閉某天不接受預約、Make 串聯檢查 | 店家自己 |

## 上 GitHub Pages

1. 在 GitHub 建一個新的 repository（例如 `nail-booking`）。
2. 把這個資料夾裡的**所有檔案**上傳到 repo 根目錄
   （`index.html`、`admin.html`、`closed-dates.json`、`assets/`、`.nojekyll`）。
3. 到 repo 的 **Settings → Pages**，Source 選 **Deploy from a branch**，
   Branch 選 `main` / `(root)`，儲存。
4. 等一兩分鐘，表單網址就是 `https://<你的帳號>.github.io/nail-booking/`，
   紀錄頁是同網址後面加 `admin.html`。

## 先改設定：`assets/config.js`

- `studioName`：工作室名稱
- `makeWebhookUrl`：Make 的 webhook 網址（見下面），留空是測試模式
- `testCustomerEmail`：`admin.html` 測試資料的客人 Email，測試確認信寄到這裡
- `services`：服務選項（不綁價格，金額由客人在 ¥1,000–2,000 內自行決定）
- `timeSlots`：可預約時段（整點，預設週一至週五 16:00、17:00、20:00）
- `openWeekdays`：可預約星期（0=週日…6=週六，預設週一至週五）
- `priceMin` / `priceMax`：價格範圍，目前 1000–2000

## 用 Make 串聯表單、試算表與信箱

表單送到 Make 的欄位共 14 個：`id`、`name`、`customer_email`（客人 Email，確認信用）、`service`、`price_jpy`、三個希望時間（`preferred_date`/`preferred_time`、`preferred_date_2`/`preferred_time_2`、`preferred_date_3`/`preferred_time_3`，週一至週五 16:00、17:00、20:00 整點開始，店家從中確認一個）、`note`（備註／特殊需求，選填）、
`submitted_at`、`reference_image`（檔案，客人沒上傳時這個欄位不存在）。

### 步驟 1：建立 Custom Webhook 並抓取欄位結構

1. 登入 Make，點 **Create a new scenario**。
2. 第一個模組選 **Webhooks → Custom webhook**，點 **Create a webhook**，
   名稱可填 `Nail Booking Form`，按 Save。
3. Make 會顯示一串 `https://hook.eu2.make.com/...`（或 us1/us2）的網址，
   點 **Copy address to clipboard**，先不要關掉視窗。
4. 打開 `assets/config.js`，把網址貼進 `makeWebhookUrl: "你的網址"` 並存檔。
5. 回到 Make，確認 Webhook 模組在等待資料（若已停止，點 **Redetermine data structure**）。
6. 開啟本機或 GitHub Pages 的 `admin.html`，滑到最下面「Make 串聯檢查」，
   點 **有圖測試：送出到 Make**（會附一張測試圖片）。
7. Make 顯示綠色 **Successfully determined**，代表 14 個欄位都辨識成功。

### 步驟 2：加上 Filter 防止垃圾請求

Webhook 網址在公開網頁原始碼裡看得到，建議在 Webhook 與下一個模組之間的
連線上點扳手圖示（Set up a filter）：

- Label：`有效預約檢查`
- Condition 1：`name` — Text operators: Exists
- AND Condition 2：`preferred_date` — Exists
- AND Condition 3：`preferred_time` — Exists
- AND Condition 4：`customer_email` — Exists

### 步驟 3：串接 Google 試算表（跨裝置保存正式紀錄）

1. 在 Google Drive 建試算表（例如「美甲預約紀錄」），第一列依序填：
   `id | name | service | price_jpy | preferred_date | preferred_time | status | submitted_at | customer_email | preferred_date_2 | preferred_time_2 | preferred_date_3 | preferred_time_3 | note`
   （與 `admin.html` 的 CSV 匯入相容）
2. Make 新增模組 **Google Sheets → Add a Row**，選該試算表與工作表，
   Table contains headers 選 Yes。
3. 欄位對應：`id`、`name`、`service`、`price_jpy`、`preferred_date`、
   `preferred_time`、`submitted_at`、`customer_email` 都對應 Webhook
   的同名字段；`status` 直接手打固定文字 `待確認`。

日後在其他裝置看紀錄：在試算表點「檔案 → 下載 → 逗號分隔值 (.csv)」，
再到 `admin.html` 點「匯入 CSV／JSON」，重複紀錄會自動略過。

### 步驟 4：同時寄兩封信——客人確認信＋店家通知信

一筆預約會寄兩封，順序是：**客人確認信（先）→ Router 分有圖／無圖
→ 店家通知信**。兩封分開寄，不要用 CC 塞在同一封，因為內容不同，
店家那封還要帶參考圖片附件。

表單有必填的客人 Email 欄位（`customer_email`）。在 Google Sheets 模組
後面、Router 前面加 **Gmail → Send an Email**：To 對應 Webhook 的
`customer_email`，主旨例如 `[預約確認] {{1.preferred_date}} {{1.preferred_time}}`，
內文寫已收到預約申請與預約明細。這封不用附件，客人有圖無圖都會收到；
店家通知信再由下面的 Router 分有圖／無圖寄到店家信箱。

#### 店家通知信（Router 之後，含參考圖片附件）

在客人確認信模組後加 **Flow Control → Router**，兩條路線各接一個
**Gmail → Send an Email**（或 Email → Send an Email），收件人填店家信箱。

- Subject 建議：`[新預約] {{1.preferred_date}} {{1.preferred_time}} - {{1.name}} ({{1.service}})`
  （`1` 是 Webhook 模組編號，依你的情境調整）
- Content 建議：

  ```text
  收到一筆新的美甲預約：
  預約編號：{{1.id}}
  客人名字：{{1.name}}
  客人 Email：{{1.customer_email}}
  美甲服務：{{1.service}}
  自訂金額：¥{{1.price_jpy}}
  希望日期：{{1.preferred_date}}
  希望時間：{{1.preferred_time}}
  送出時間：{{1.submitted_at}}
  ```

- Attachments：Add an attachment，
  File name 填 `{{1.reference_image.fileName}}`，
  Data 填 `{{1.reference_image.data}}`。

客人沒上傳圖片時，附件 Data 為空可能讓 Email 模組報錯。
最穩的做法是在 Email 前加 **Router** 分兩條路線：

- 路線 A（有附圖）：Filter 設 `1.reference_image.data` Exists，
  接「含附件的 Send an Email」。
- 路線 B（無附圖）：Filter 設 Fallback route
  （或 `1.reference_image.data` Does not exist），
  接「不含附件的 Send an Email」。

### 步驟 5：Webhook Response 與啟用

1. 兩條路線最後都加上 **Webhooks → Webhook response**
   （Status 200，Body `{"ok":true}`），讓表單收到明確的成功回應。
2. 左下角 Save 儲存情境，Scheduling 開關切到 ON
   （Immediately as data arrives）。
3. 把填好 `makeWebhookUrl` 的 `config.js` 與所有網頁檔案同步到 GitHub repo，
   正式上線測試：在 `admin.html` 各按一次有圖／無圖測試，確認試算表
   多兩列、客人確認信兩封、店家通知信兩封（有圖那封帶附件）。

> 注意：情境啟用後再按 `admin.html` 的測試按鈕，測試資料會真的寫進
> 試算表並寄出信件（名字標明「測試客人」），事後刪掉即可。
> 也不要在 Make 情境裡放任何密碼。

## 關閉某天不接受預約

1. 開 `admin.html`，在「關閉某天」選日期 → 按「關閉這一天」。
   這會立刻套用到**同一台裝置**開的表單，方便先測試。
2. 按「下載 closed-dates.json」，把下載的檔案放回 GitHub repo
   取代舊的 `closed-dates.json` 並 commit。
3. 之後所有客人開表單時，讀到的就是新清單，關閉的日期選了會被擋下。

也可以直接在 GitHub 網頁上編輯 `closed-dates.json`，格式是：

```json
{"closedDates": ["2026-12-25", "2027-01-01"]}
```

## 紀錄存在哪裡（重要）

GitHub Pages 是靜態網站，**沒有資料庫**，所以：

- `admin.html` 的紀錄存在**那台裝置的瀏覽器**（localStorage）裡，
  換裝置或清瀏覽器資料就看不到。請定期用「匯出 CSV／JSON」備份。
- 客人送出的預約，正式紀錄是 **Make 寄到信箱的信**（和你另外寫入的試算表）。
- 在客人裝置上送出時，表單也會在客人自己的瀏覽器留一份，
  那份店家看不到，不影響任何事。
- `admin.html` 沒有密碼保護（純靜態網站做不到真正的登入），
  它沒有連結在表單頁上、`robots` 也設了 noindex，
  但知道網址的人還是打得開。不要把網址分享給客人；
  想更保險可以把 `admin.html` 改成一個不好猜的檔名再上傳。

## 本機測試

不要直接用 `file://` 開（讀不到 `closed-dates.json`），在資料夾裡跑：

```bash
python3 -m http.server 8000
```

然後開 `http://localhost:8000/`（表單）和 `http://localhost:8000/admin.html`（紀錄）。
`makeWebhookUrl` 留空時是測試模式：送出後紀錄會直接出現在同一台裝置的紀錄頁。

## 美化版 Email 模板（HTML）

`email-templates/` 裡有兩份 HTML 模板：

- `customer-confirmation.html`：客人確認信（粉色系）
- `shop-notification.html`：店家通知信（深棕色系，Router 兩條路線都用同一份）

用法：在 Make 的 Gmail 模組把 **Body type** 選 **Raw HTML**，把模板檔案
內容整份貼進 Content 欄位即可，裡面的 `{{1.xxx}}` 變數會自動帶入
預約資料，不用再手動對應。改顏色或文字直接編輯模板再貼回 Make。

## 店家設定可預約日期範圍

在紀錄頁 `admin.html` 的「可預約日期範圍」可設定：
從今天起第幾天開始開放、開放幾天內的日期（預設今天起 60 天）。
儲存後同一台裝置的表單立刻生效；要同步給所有客人，
下載 `booking-settings.json` 放回 GitHub repo 取代舊檔並 commit。
也可以直接改 `assets/config.js` 的 `bookingStartOffsetDays`／`bookingWindowDays`。

## 線上改設定（GitHub 同步，免手動 commit）

紀錄頁「GitHub 線上同步」設定一次後，店家改日期範圍／關閉日期，
按同步就直接寫回 GitHub repo，客人表單重新整理即讀到新設定
（GitHub Pages 更新約需 1 分鐘）。

Token 建立方式：GitHub → Settings → Developer settings →
Fine-grained tokens → Generate new token，只選這個 repo，
Permissions 的 Contents 設 Read and write。Token 只存在店家裝置瀏覽器，
不要分享給客人，也不要把 admin.html 網址公開。
