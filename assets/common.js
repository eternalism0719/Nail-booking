// 共用工具：紀錄與關閉日期的本機儲存、日期格式化、圖片縮圖
(function () {
  "use strict";

  var RECORDS_KEY = "nailBooking.records.v1";
  var CLOSED_KEY = "nailBooking.closedDates.v1";
  var CLOSED_SLOTS_KEY = "nailBooking.closedSlots.v1";
  var BOOKED_SLOTS_KEY = "nailBooking.bookedSlots.v1";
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

  function getLocalClosedSlots() {
    var map = loadJson(CLOSED_SLOTS_KEY, {});
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  }

  function saveLocalClosedSlots(map) {
    var clean = {};
    Object.keys(map || {}).forEach(function (date) {
      var arr = Array.from(new Set(map[date] || [])).sort();
      if (arr.length) clean[date] = arr;
    });
    saveJson(CLOSED_SLOTS_KEY, clean);
    return clean;
  }

  function getLocalBookedSlots() {
    var map = loadJson(BOOKED_SLOTS_KEY, {});
    return map && typeof map === "object" && !Array.isArray(map) ? map : {};
  }

  function saveLocalBookedSlots(map) {
    var clean = {};
    Object.keys(map || {}).forEach(function (date) {
      var arr = Array.from(new Set(map[date] || [])).sort();
      if (arr.length) clean[date] = arr;
    });
    saveJson(BOOKED_SLOTS_KEY, clean);
    return clean;
  }

  function mergeSlotMap(target, incoming) {
    if (!incoming || typeof incoming !== "object" || Array.isArray(incoming)) return;
    Object.keys(incoming).forEach(function (date) {
      var list = Array.isArray(incoming[date]) ? incoming[date] : [];
      if (!target[date]) target[date] = new Set();
      list.forEach(function (slot) { target[date].add(slot); });
    });
  }

  // 讀取完整排班鎖定狀態：closedDates（整天公休）、closedSlots（單一時段關閉）、bookedSlots（已確認預約）
  async function fetchScheduleLocks() {
    var config = window.NAIL_BOOKING_CONFIG || {};
    var closedDatesSet = new Set(config.closedDates || []);
    getLocalClosedDates().forEach(function (d) { closedDatesSet.add(d); });

    var closedSlotsSetMap = {};
    mergeSlotMap(closedSlotsSetMap, getLocalClosedSlots());

    var bookedSlotsSetMap = {};
    mergeSlotMap(bookedSlotsSetMap, getLocalBookedSlots());

    function applyLockData(data) {
      if (!data) return;
      var list = Array.isArray(data) ? data : (data.closedDates || []);
      list.forEach(function (d) { closedDatesSet.add(d); });
      if (!Array.isArray(data)) {
        mergeSlotMap(closedSlotsSetMap, data.closedSlots);
        mergeSlotMap(bookedSlotsSetMap, data.bookedSlots);
      }
    }

    async function loadFrom(url, options) {
      try {
        var res = await fetch(url, options || { cache: "no-store" });
        if (!res.ok) return;
        var text = await res.text();
        if (!text) return;
        applyLockData(JSON.parse(text));
      } catch (e) { /* 忽略 */ }
    }

    await loadFrom("closed-dates.json");
    if (config.remoteClosedDatesUrl) {
      await loadFrom(config.remoteClosedDatesUrl);
    } else if (config.cloudSyncWebhookUrl) {
      var lockBody = new FormData();
      lockBody.append("action", "public_locks");
      await loadFrom(config.cloudSyncWebhookUrl, { method: "POST", body: lockBody });
    }

    var closedSlots = {};
    Object.keys(closedSlotsSetMap).forEach(function (d) {
      closedSlots[d] = Array.from(closedSlotsSetMap[d]).sort();
    });
    var bookedSlots = {};
    Object.keys(bookedSlotsSetMap).forEach(function (d) {
      bookedSlots[d] = Array.from(bookedSlotsSetMap[d]).sort();
    });

    return {
      closedDates: Array.from(closedDatesSet).sort(),
      closedSlots: closedSlots,
      bookedSlots: bookedSlots
    };
  }

  // 僅讀取遠端最新鎖定狀態（不與本機快取合併，用於送出前檢查與多裝置存檔前同步）
  async function fetchRemoteLocksOnly() {
    var config = window.NAIL_BOOKING_CONFIG || {};
    var targetUrl = config.remoteClosedDatesUrl || config.cloudSyncWebhookUrl || "";
    if (!targetUrl) return null;
    try {
      var res;
      if (config.remoteClosedDatesUrl) {
        res = await fetch(config.remoteClosedDatesUrl, { cache: "no-store" });
      } else {
        var lockBody = new FormData();
        lockBody.append("action", "public_locks");
        res = await fetch(config.cloudSyncWebhookUrl, { method: "POST", body: lockBody });
      }
      if (!res.ok) return null;
      var text = await res.text();
      if (!text) return null;
      var data = JSON.parse(text);
      if (!data || Array.isArray(data)) return null;
      return {
        closedDates: Array.isArray(data.closedDates) ? data.closedDates : [],
        closedSlots: data.closedSlots && typeof data.closedSlots === "object" ? data.closedSlots : {},
        bookedSlots: data.bookedSlots && typeof data.bookedSlots === "object" ? data.bookedSlots : {}
      };
    } catch (e) {
      return null;
    }
  }

  // 讀取正式關閉日期（向下相容）
  async function fetchClosedDates() {
    var locks = await fetchScheduleLocks();
    return locks.closedDates;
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

  function nowJst() {
    var jst = new Date(Date.now() + 9 * 3600 * 1000);
    var y = jst.getUTCFullYear();
    var m = String(jst.getUTCMonth() + 1).padStart(2, "0");
    var d = String(jst.getUTCDate()).padStart(2, "0");
    var hh = String(jst.getUTCHours()).padStart(2, "0");
    var mm = String(jst.getUTCMinutes()).padStart(2, "0");
    return {
      date: y + "-" + m + "-" + d,
      time: hh + ":" + mm,
      month: y + "-" + m
    };
  }

  function todayString() {
    return nowJst().date;
  }

  function formatDate(dateStr) {
    if (!dateStr) return "";
    var parts = dateStr.split("-");
    if (parts.length !== 3) return dateStr;
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    var weekdays = ["日", "月", "火", "水", "木", "金", "土"];
    return parts[0] + "/" + parts[1] + "/" + parts[2] + "（" + weekdays[date.getDay()] + "）";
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
    getLocalClosedSlots: getLocalClosedSlots,
    saveLocalClosedSlots: saveLocalClosedSlots,
    getLocalBookedSlots: getLocalBookedSlots,
    saveLocalBookedSlots: saveLocalBookedSlots,
    fetchScheduleLocks: fetchScheduleLocks,
    fetchRemoteLocksOnly: fetchRemoteLocksOnly,
    fetchClosedDates: fetchClosedDates,
    getLocalBookingSettings: getLocalBookingSettings,
    saveLocalBookingSettings: saveLocalBookingSettings,
    fetchBookingSettings: fetchBookingSettings,
    nowJst: nowJst,
    todayString: todayString,
    formatDate: formatDate,
    formatPrice: formatPrice,
    makeId: makeId,
    fileToThumbnail: fileToThumbnail,
    download: download,
    escapeHtml: escapeHtml
  };
})();
