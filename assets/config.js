// ============================================================
// 店家設定：上 GitHub 前只需要改這個檔案
// ============================================================
window.NAIL_BOOKING_CONFIG = {
  // 工作室名稱（顯示在表單頁上方）
  studioName: "Iイツコ’s nail",
  studioSubtitle: "ご予約フォーム / Booking Form",

  // Make 的 Custom webhook 網址。
  // 在 Make 建立情境：Custom webhook → Email，把 webhook 網址貼在這裡。
  // 留空 = 測試模式：送出後只會存在「同一台裝置」的紀錄頁，不會寄信。
  // 注意：這個網址會出現在公開網頁原始碼裡，不要在 Make 裡放任何密碼。
  makeWebhookUrl: "https://hook.us2.make.com/1dmxi6gaiww8pyasye0crsvwxkq8c3pi",

  // admin.html「Make 串聯檢查」測試資料的客人 Email：
  // 測試時客人確認信會寄到這裡，換店家／換信箱時改這裡就好。
  testCustomerEmail: "eternalframepj@gmail.com",

  // 價格固定範圍，金額由客人自行決定
  priceMin: 1000,
  priceMax: 2000,
  priceStep: 100,
  priceDefault: 1500,
  currencyLabel: "¥",

  // メニュー（価格はお客様ご自身でお決めいただけます）
  services: [
    "ワンカラー",
    "シンプルアート",
    "文字アート",
    "オフ＋ケア",
    "未定"
  ],

  // 可預約時段（整點開始）：週一至週五 16:00、17:00、20:00（18:00、21:00 為結束時間）
  timeSlots: ["16:00", "17:00", "20:00"],

  // 可預約星期（0=週日、1=週一、…、6=週六）：週一至週五
  openWeekdays: [1, 2, 3, 4, 5],

  // 可預約日期範圍（店家可在紀錄頁 admin.html 修改，再下載
  // booking-settings.json 放回 GitHub 同步給所有客人）
  bookingStartOffsetDays: 0, // 從今天起第幾天開始開放（0=今天）
  bookingWindowDays: 60,     // 開放幾天內的日期

  // 參考圖片大小上限（MB）
  maxImageMb: 8,

  // 關閉日期的備用清單（正式清單放在 closed-dates.json，可由紀錄頁匯出）
  closedDates: [],

  // 選填：遠端關閉日期來源（回傳 JSON 陣列或 { "closedDates": [...] } 的網址）
  // 例如 Make 另一個 webhook 或公開的 JSON。留空就只讀 closed-dates.json。
  remoteClosedDatesUrl: "",

  // admin.html 雲端雙向同步與登入驗證用的 Make Custom webhook 網址。
  // 帳號與密碼會在 Make 端驗證，不會寫在這個檔案裡。
  cloudSyncWebhookUrl: "https://hook.us2.make.com/gfcbtg99m71ivnkhxjzv9e7nme1mcljt"
};
