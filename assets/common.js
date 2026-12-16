// 共用工具：紀錄與關閉日期的本機儲存、日期格式化、圖片縮圖
(function () {
  "use strict";

  var RECORDS_KEY = "nailBooking.records.v1";
  var CLOSED_KEY = "nailBooking.closedDates.v1";
  var SETTINGS_KEY = "nailBooking.bookingSettings.v1";

  function loadJson(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function getRecords() {
    var records = loadJson(RECORDS_KEY, []);
    return Array.isArray(records) ? records : [];
  }

  function saveRecords(records) {
    saveJson(RECORDS_KEY, records);
  }

  function addRecord(record) {
    var records = getRecords();
    records.unshift(record);
    saveRecords(records);
    return records;
  }

  function getLocalClosedDates() {
    var dates = loadJson(CLOSED_KEY, []);
    return Array.isArray(dates) ? dates : [];
  }

  function saveLocalClosedDates(dates) {
    var unique = Array.from(new Set(dates)).sort();
    saveJson(CLOSED_KEY, unique);
    return unique;
  }

  // 讀取正式關閉日期：closed-dates.json（GitHub repo 裡的檔案）
  // ＋ config 備用清單 ＋ 本機紀錄頁設定的日期（同一台裝置測試用）
  // ＋ 選填的遠端 JSON。
  async function fetchClosedDates() {
    var config = window.NAIL_BOOKING_CONFIG || {};
    var all = new Set(config.closedDates || []);
    getLocalClosedDates().forEach(function (d) { all.add(d); });

    try {
      var res = await fetch("closed-dates.json", { cache: "no-store" });
      if (res.ok) {
        var data = await res.json();
        var list = Array.isArray(data) ? data : (data.closedDates || []);
        list.forEach(function (d) { all.add(d); });
      }
    } catch (e) { /* 用 file:// 開啟時讀不到，改用上面的清單 */ }

    if (config.remoteClosedDatesUrl) {
      try {
        var res2 = await fetch(config.remoteClosedDatesUrl, { cache: "no-store" });
        if (res2.ok) {
          var data2 = await res2.json();
          var list2 = Array.isArray(data2) ? data2 : (data2.closedDates || []);
          list2.forEach(function (d) { all.add(d); });
        }
      } catch (e) { /* 遠端讀不到就忽略 */ }
    }

    return Array.from(all).sort();
  }

  // 可預約日期範圍設定：config 預設 ＋ booking-settings.json（GitHub 同步）
  // ＋ 本機紀錄頁設定（同一台裝置立即生效）
  function getLocalBookingSettings() {
    var s = loadJson(SETTINGS_KEY, null);
    return s && typeof s === "object" ? s : null;
  }
  function saveLocalBookingSettings(settings) {
    saveJson(SETTINGS_KEY, settings);
    return settings;
  }
  async function fetchBookingSettings() {
    var config = window.NAIL_BOOKING_CONFIG || {};
    var settings = {
      bookingStartOffsetDays: Number(config.bookingStartOffsetDays) || 0,
      bookingWindowDays: Number(config.bookingWindowDays) || 60
    };
    try {
      var res = await fetch("booking-settings.json", { cache: "no-store" });
      if (res.ok) {
        var data = await res.json();
        if (data && typeof data === "object") {
          if (data.bookingStartOffsetDays != null) {
            settings.bookingStartOffsetDays = Number(data.bookingStartOffsetDays) || 0;
          }
          if (data.bookingWindowDays != null) {
            settings.bookingWindowDays = Number(data.bookingWindowDays) || 60;
          }
        }
      }
    } catch (e) { /* file:// 讀不到就用 config */ }
    var local = getLocalBookingSettings();
    if (local) {
      if (local.bookingStartOffsetDays != null) {
        settings.bookingStartOffsetDays = Number(local.bookingStartOffsetDays) || 0;
      }
      if (local.bookingWindowDays != null) {
        settings.bookingWindowDays = Number(local.bookingWindowDays) || 60;
      }
    }
    settings.bookingStartOffsetDays = Math.max(0, settings.bookingStartOffsetDays);
    settings.bookingWindowDays = Math.max(1, settings.bookingWindowDays);
    return settings;
  }

  function todayString() {
    var now = new Date();
    var m = String(now.getMonth() + 1).padStart(2, "0");
    var d = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + m + "-" + d;
  }

  function formatDate(dateStr) {
    if (!dateStr) return "";
    var parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    var weekdays = ["日", "一", "二", "三", "四", "五", "六"];
    return parts[0] + "/" + parts[1] + "/" + parts[2] + "（週" + weekdays[date.getDay()] + "）";
  }

  function formatPrice(price) {
    var config = window.NAIL_BOOKING_CONFIG || {};
    var label = config.currencyLabel || "¥";
    return label + Number(price || 0).toLocaleString("ja-JP");
  }

  function makeId() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  // 把圖片縮成小圖存進本機紀錄，避免 localStorage 爆掉。
  // 送到 Make 的是原始檔案，不受這裡影響。
  function fileToThumbnail(file, maxSize) {
    return new Promise(function (resolve) {
      if (!file) { resolve(""); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var scale = Math.min(1, (maxSize || 900) / Math.max(img.width, img.height));
        var canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = function () { URL.revokeObjectURL(url); resolve(""); };
      img.src = url;
    });
  }

  function download(filename, content, type) {
    var blob = new Blob([content], { type: type || "application/octet-stream" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  window.NailBooking = {
    getRecords: getRecords,
    saveRecords: saveRecords,
    addRecord: addRecord,
    getLocalClosedDates: getLocalClosedDates,
    saveLocalClosedDates: saveLocalClosedDates,
    fetchClosedDates: fetchClosedDates,
    getLocalBookingSettings: getLocalBookingSettings,
    saveLocalBookingSettings: saveLocalBookingSettings,
    fetchBookingSettings: fetchBookingSettings,
    todayString: todayString,
    formatDate: formatDate,
    formatPrice: formatPrice,
    makeId: makeId,
    fileToThumbnail: fileToThumbnail,
    download: download,
    escapeHtml: escapeHtml
  };
})();
