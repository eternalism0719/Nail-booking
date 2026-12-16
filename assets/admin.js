// 紀錄頁邏輯（店家用）
(function () {
  "use strict";

  var config = window.NAIL_BOOKING_CONFIG || {};
  var NB = window.NailBooking;
  var STATUSES = ["待確認", "已確認", "已完成", "已取消"];

  var els = {
    list: document.getElementById("recordList"),
    empty: document.getElementById("emptyNote"),
    search: document.getElementById("searchInput"),
    statusFilter: document.getElementById("statusFilter"),
    message: document.getElementById("adminMessage"),
    statTotal: document.getElementById("statTotal"),
    statUpcoming: document.getElementById("statUpcoming"),
    statPending: document.getElementById("statPending"),
    closedList: document.getElementById("closedList"),
    closeDateInput: document.getElementById("closeDateInput")
  };

  document.getElementById("studioName").textContent = config.studioName || "美甲工作室";

  function showMessage(text, kind) {
    els.message.textContent = text;
    els.message.className = "message show " + (kind || "info");
  }

  // ---------- 紀錄列表 ----------
  function sortedRecords() {
    return NB.getRecords().slice().sort(function (a, b) {
      var ka = (a.preferred_date || "9999-99-99") + " " + (a.preferred_time || "");
      var kb = (b.preferred_date || "9999-99-99") + " " + (b.preferred_time || "");
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  }

  function renderStats() {
    var records = NB.getRecords();
    var today = NB.todayString();
    els.statTotal.textContent = records.length;
    els.statUpcoming.textContent = records.filter(function (r) {
      return r.preferred_date >= today && r.status !== "已取消";
    }).length;
    els.statPending.textContent = records.filter(function (r) {
      return r.status === "待確認";
    }).length;
  }

  function openImage(dataUrl) {
    var overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;background:rgba(0,0,0,.75);display:flex;" +
      "align-items:center;justify-content:center;z-index:99;cursor:zoom-out;padding:16px";
    var img = document.createElement("img");
    img.src = dataUrl;
    img.style.cssText = "max-width:100%;max-height:100%;border-radius:12px";
    overlay.appendChild(img);
    overlay.addEventListener("click", function () { overlay.remove(); });
    document.body.appendChild(overlay);
  }

  function renderRecords() {
    var keyword = els.search.value.trim();
    var status = els.statusFilter.value;
    var records = sortedRecords().filter(function (r) {
      if (status && r.status !== status) return false;
      if (keyword && (r.name + " " + r.service + " " + (r.customer_email || "")).indexOf(keyword) === -1) return false;
      return true;
    });

    els.list.innerHTML = "";
    els.empty.hidden = records.length > 0;

    records.forEach(function (record) {
      var row = document.createElement("div");
      row.className = "record";

      if (record.image_data_url) {
        var img = document.createElement("img");
        img.className = "thumb";
        img.src = record.image_data_url;
        img.alt = "參考圖片";
        img.title = "點圖放大";
        img.addEventListener("click", function () { openImage(record.image_data_url); });
        row.appendChild(img);
      }

      var main = document.createElement("div");
      main.className = "main";

      var title = document.createElement("div");
      title.className = "title";
      title.textContent = record.name || "（未填名字）";
      var badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = record.status || "待確認";
      title.appendChild(badge);
      main.appendChild(title);

      var meta = document.createElement("div");
      meta.className = "meta";
      meta.textContent =
        (record.service || "") + "・" + NB.formatPrice(record.price_jpy) +
        (record.customer_email ? "・" + record.customer_email : "");
      main.appendChild(meta);

      var choices = [
        [record.preferred_date, record.preferred_time],
        [record.preferred_date_2, record.preferred_time_2],
        [record.preferred_date_3, record.preferred_time_3]
      ].filter(function (c) { return c[0]; });
      if (choices.length) {
        var choiceMeta = document.createElement("div");
        choiceMeta.className = "meta";
        choiceMeta.textContent = "希望時間：" + choices.map(function (c, i) {
          return (i + 1) + ") " + NB.formatDate(c[0]) + " " + (c[1] || "");
        }).join("　");
        main.appendChild(choiceMeta);
      }
      if (record.note) {
        var noteMeta = document.createElement("div");
        noteMeta.className = "meta";
        noteMeta.textContent = "備註：" + record.note;
        main.appendChild(noteMeta);
      }

      if (record.submitted_at) {
        var sub = document.createElement("div");
        sub.className = "meta";
        sub.textContent = "送出時間：" + new Date(record.submitted_at).toLocaleString("zh-TW");
        main.appendChild(sub);
      }

      var actions = document.createElement("div");
      actions.className = "actions";

      var select = document.createElement("select");
      STATUSES.forEach(function (s) {
        var opt = document.createElement("option");
        opt.value = s;
        opt.textContent = s;
        if (s === record.status) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener("change", function () {
        var newStatus = select.value;
        var all = NB.getRecords();
        var target = all.find(function (r) { return r.id === record.id; });
        if (target) {
          target.status = newStatus;
          NB.saveRecords(all);
          renderRecords();
          renderStats();
          syncActionToCloud("update_status", { id: record.id, status: newStatus }, "已同步狀態至雲端。");
        }
      });
      actions.appendChild(select);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "small danger";
      del.textContent = "刪除";
      del.addEventListener("click", function () {
        if (!confirm("確定刪除 " + (record.name || "") + " 這筆紀錄？")) return;
        NB.saveRecords(NB.getRecords().filter(function (r) { return r.id !== record.id; }));
        renderRecords();
        renderStats();
        syncActionToCloud("delete", { id: record.id }, "已從雲端刪除該筆紀錄。");
      });
      actions.appendChild(del);

      main.appendChild(actions);
      row.appendChild(main);
      els.list.appendChild(row);
    });

    renderStats();
  }

  els.search.addEventListener("input", renderRecords);
  els.statusFilter.addEventListener("change", renderRecords);

  // ---------- 匯出／匯入 ----------
  function csvEscape(value) {
    var text = String(value == null ? "" : value);
    return /[",\n]/.test(text) ? '"' + text.replace(/"/g, '""') + '"' : text;
  }

  document.getElementById("exportCsv").addEventListener("click", function () {
    var headers = ["id", "name", "service", "price_jpy", "preferred_date",
      "preferred_time", "status", "submitted_at", "customer_email",
      "preferred_date_2", "preferred_time_2", "preferred_date_3",
      "preferred_time_3", "note"];
    var lines = [headers.join(",")];
    sortedRecords().forEach(function (r) {
      lines.push(headers.map(function (h) { return csvEscape(r[h]); }).join(","));
    });
    NB.download("nail-bookings.csv", "\uFEFF" + lines.join("\n"), "text/csv;charset=utf-8");
  });

  document.getElementById("exportJson").addEventListener("click", function () {
    NB.download("nail-bookings.json",
      JSON.stringify(NB.getRecords(), null, 2), "application/json");
  });

  function parseCsv(text) {
    var rows = [], row = [], cell = "", inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else if (ch === '"') inQuotes = true;
      else if (ch === ",") { row.push(cell); cell = ""; }
      else if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
      else if (ch !== "\r") cell += ch;
    }
    if (cell || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return c.trim(); }); });
  }

  function normalizeRecord(raw) {
    if (Array.isArray(raw) || (raw && raw["0"] !== undefined)) {
      var cols = [
        "id", "name", "service", "price_jpy", "preferred_date", "preferred_time",
        "status", "submitted_at", "customer_email",
        "preferred_date_2", "preferred_time_2",
        "preferred_date_3", "preferred_time_3", "note"
      ];
      var obj = {};
      cols.forEach(function (c, i) { obj[c] = raw[i]; });
      raw = obj;
    }
    function fixDate(v) {
      if (v && /^\d{5}(\.\d+)?$/.test(String(v))) {
        var d = new Date(Math.round((Number(v) - 25569) * 86400000));
        return d.toISOString().slice(0, 10);
      }
      return v || "";
    }
    function fixTime(v) {
      if (v && /^0\.\d+$/.test(String(v))) {
        var mins = Math.round(Number(v) * 1440);
        return String(Math.floor(mins / 60)).padStart(2, "0") + ":" + String(mins % 60).padStart(2, "0");
      }
      return v || "";
    }
    var statusVal = raw.status || raw["狀態"];
    return {
      id: raw.id || NB.makeId(),
      name: raw.name || raw["名字"] || "",
      service: raw.service || raw["服務"] || "",
      price_jpy: Number(raw.price_jpy || raw.price || raw["金額"] || 0),
      preferred_date: fixDate(raw.preferred_date || raw.date || raw["日期"]),
      preferred_time: fixTime(raw.preferred_time || raw.time || raw["時間"]),
      status: STATUSES.indexOf(statusVal) !== -1 ? statusVal : "待確認",
      submitted_at: raw.submitted_at || "",
      customer_email: raw.customer_email || raw.email || raw["Email"] || "",
      preferred_date_2: fixDate(raw.preferred_date_2),
      preferred_time_2: fixTime(raw.preferred_time_2),
      preferred_date_3: fixDate(raw.preferred_date_3),
      preferred_time_3: fixTime(raw.preferred_time_3),
      note: raw.note || raw["備註"] || "",
      image_data_url: raw.image_data_url || ""
    };
  }

  function importRecords(incoming) {
    var existing = NB.getRecords();
    var seen = new Set(existing.map(function (r) {
      return r.id + "|" + r.name + "|" + r.preferred_date + "|" +
        r.preferred_time + "|" + r.submitted_at;
    }));
    var added = 0;
    incoming.forEach(function (raw) {
      var record = normalizeRecord(raw);
      var key = record.id + "|" + record.name + "|" + record.preferred_date + "|" +
        record.preferred_time + "|" + record.submitted_at;
      if (!seen.has(key)) { existing.push(record); seen.add(key); added++; }
    });
    NB.saveRecords(existing);
    renderRecords();
    showMessage("匯入完成，新增 " + added + " 筆（重複的已略過）。", "ok");
  }

  var importFile = document.getElementById("importFile");
  document.getElementById("importBtn").addEventListener("click", function () {
    importFile.click();
  });
  importFile.addEventListener("change", async function () {
    var file = importFile.files[0];
    if (!file) return;
    try {
      var text = await file.text();
      if (file.name.toLowerCase().endsWith(".json")) {
        var data = JSON.parse(text);
        importRecords(Array.isArray(data) ? data : (data.records || []));
      } else {
        var rows = parseCsv(text.replace(/^\uFEFF/, ""));
        var headers = rows[0].map(function (h) { return h.trim(); });
        var records = rows.slice(1).map(function (row) {
          var obj = {};
          headers.forEach(function (h, i) { obj[h] = (row[i] || "").trim(); });
          return obj;
        });
        importRecords(records);
      }
    } catch (e) {
      showMessage("匯入失敗，請確認檔案格式是 CSV 或 JSON。", "error");
    }
    importFile.value = "";
  });

  // ---------- 手動新增 ----------
  var mService = document.getElementById("mService");
  (config.services || []).forEach(function (service) {
    var opt = document.createElement("option");
    opt.value = service;
    opt.textContent = service;
    mService.appendChild(opt);
  });
  var mTime = document.getElementById("mTime");
  (config.timeSlots || []).forEach(function (slot) {
    var opt = document.createElement("option");
    opt.value = slot;
    opt.textContent = slot;
    mTime.appendChild(opt);
  });
  var mPrice = document.getElementById("mPrice");
  mPrice.min = config.priceMin;
  mPrice.max = config.priceMax;
  mPrice.value = config.priceDefault || config.priceMin;

  document.getElementById("manualForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = document.getElementById("mName").value.trim();
    if (!name) return;
    var price = Number(mPrice.value);
    if (!(price >= config.priceMin && price <= config.priceMax)) {
      showMessage("金額需要在 " + NB.formatPrice(config.priceMin) + "–" +
        NB.formatPrice(config.priceMax) + " 之間。", "error");
      return;
    }
    var file = document.getElementById("mImage").files[0] || null;
    var newRecord = {
      id: NB.makeId(),
      name: name,
      customer_email: document.getElementById("mEmail").value.trim(),
      service: mService.value,
      price_jpy: price,
      note: document.getElementById("mNote").value.trim(),
      preferred_date: document.getElementById("mDate").value,
      preferred_time: mTime.value,
      status: "待確認",
      submitted_at: new Date().toISOString(),
      image_data_url: await NB.fileToThumbnail(file)
    };
    NB.addRecord(newRecord);
    e.target.reset();
    mPrice.value = config.priceDefault || config.priceMin;
    renderRecords();
    showMessage("已新增一筆紀錄。", "ok");
    syncActionToCloud("add", {
      id: newRecord.id,
      name: newRecord.name,
      customer_email: newRecord.customer_email,
      service: newRecord.service,
      price_jpy: String(newRecord.price_jpy),
      preferred_date: newRecord.preferred_date,
      preferred_time: newRecord.preferred_time,
      note: newRecord.note,
      status: newRecord.status,
      submitted_at: newRecord.submitted_at
    }, "已新增並同步至雲端。");
  });

  // ---------- 可預約日期範圍（店家設定） ----------
  var startOffsetInput = document.getElementById("bookingStartOffset");
  var windowInput = document.getElementById("bookingWindow");
  var settingsNote = document.getElementById("bookingSettingsNote");
  function currentBookingSettings() {
    return {
      bookingStartOffsetDays: Math.max(0, Number(startOffsetInput.value) || 0),
      bookingWindowDays: Math.max(1, Number(windowInput.value) || 60)
    };
  }
  function showBookingSettings(settings) {
    startOffsetInput.value = settings.bookingStartOffsetDays;
    windowInput.value = settings.bookingWindowDays;
    var start = new Date();
    start.setDate(start.getDate() + settings.bookingStartOffsetDays);
    var end = new Date(start);
    end.setDate(end.getDate() + settings.bookingWindowDays - 1);
    function fmt(d) {
      return d.getFullYear() + "/" + (d.getMonth() + 1) + "/" + d.getDate();
    }
    settingsNote.textContent =
      "目前開放範圍：" + fmt(start) + " ～ " + fmt(end) + "（週一至週五，關閉日除外）";
  }
  NB.fetchBookingSettings().then(showBookingSettings);
  document.getElementById("saveBookingSettings").addEventListener("click", function () {
    var settings = currentBookingSettings();
    NB.saveLocalBookingSettings(settings);
    showBookingSettings(settings);
    settingsNote.textContent += "。已儲存，這台裝置的表單立刻生效。";
  });
  document.getElementById("downloadBookingSettings").addEventListener("click", function () {
    var settings = currentBookingSettings();
    NB.saveLocalBookingSettings(settings);
    NB.download("booking-settings.json",
      JSON.stringify(settings, null, 2) + "\n", "application/json");
  });

  // ---------- 關閉日期 ----------
  var closedWorkingCopy = NB.getLocalClosedDates();

  function renderClosed() {
    els.closedList.innerHTML = "";
    if (!closedWorkingCopy.length) {
      var span = document.createElement("span");
      span.className = "note";
      span.textContent = "目前沒有關閉的日期。";
      els.closedList.appendChild(span);
      return;
    }
    closedWorkingCopy.forEach(function (date) {
      var chip = document.createElement("span");
      chip.className = "closed-chip";
      chip.appendChild(document.createTextNode(NB.formatDate(date)));
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = "×";
      btn.title = "取消關閉";
      btn.addEventListener("click", function () {
        closedWorkingCopy = NB.saveLocalClosedDates(
          closedWorkingCopy.filter(function (d) { return d !== date; })
        );
        renderClosed();
      });
      chip.appendChild(btn);
      els.closedList.appendChild(chip);
    });
  }

  // 第一次開啟時，把 closed-dates.json 的內容載入工作副本
  NB.fetchClosedDates().then(function (dates) {
    if (!closedWorkingCopy.length && dates.length) {
      closedWorkingCopy = NB.saveLocalClosedDates(dates);
    }
    renderClosed();
  });
  renderClosed();

  document.getElementById("addClosedDate").addEventListener("click", function () {
    var date = els.closeDateInput.value;
    if (!date) return;
    closedWorkingCopy = NB.saveLocalClosedDates(closedWorkingCopy.concat(date));
    els.closeDateInput.value = "";
    renderClosed();
    showMessage(NB.formatDate(date) + " 已關閉。記得下載 closed-dates.json 放回 GitHub，客人才會同步看到。", "info");
  });

  document.getElementById("downloadClosed").addEventListener("click", function () {
    NB.download("closed-dates.json",
      JSON.stringify({ closedDates: closedWorkingCopy }, null, 2) + "\n",
      "application/json");
  });

  var importClosedFile = document.getElementById("importClosedFile");
  document.getElementById("importClosedBtn").addEventListener("click", function () {
    importClosedFile.click();
  });
  importClosedFile.addEventListener("change", async function () {
    var file = importClosedFile.files[0];
    if (!file) return;
    try {
      var data = JSON.parse(await file.text());
      var list = Array.isArray(data) ? data : (data.closedDates || []);
      closedWorkingCopy = NB.saveLocalClosedDates(list);
      renderClosed();
      showMessage("已匯入 " + closedWorkingCopy.length + " 個關閉日期。", "ok");
    } catch (e) {
      showMessage("匯入失敗，請確認是 closed-dates.json 格式。", "error");
    }
    importClosedFile.value = "";
  });

  // ---------- GitHub 線上同步 ----------
  var GH_KEY = "nailBooking.githubSync.v1";
  var ghRepoInput = document.getElementById("ghRepo");
  var ghBranchInput = document.getElementById("ghBranch");
  var ghTokenInput = document.getElementById("ghToken");
  var ghSyncNote = document.getElementById("ghSyncNote");

  function loadGhConnection() {
    try {
      var raw = localStorage.getItem(GH_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      ghRepoInput.value = saved.repo || "";
      ghBranchInput.value = saved.branch || "main";
      ghTokenInput.value = saved.token || "";
    } catch (e) { /* 忽略 */ }
  }
  function saveGhConnection() {
    var conn = {
      repo: ghRepoInput.value.trim(),
      branch: ghBranchInput.value.trim() || "main",
      token: ghTokenInput.value.trim()
    };
    localStorage.setItem(GH_KEY, JSON.stringify(conn));
    return conn;
  }
  loadGhConnection();
  document.getElementById("saveGhConnection").addEventListener("click", function () {
    saveGhConnection();
    ghSyncNote.textContent = "連線設定已儲存在這台裝置。";
  });

  function toBase64(text) {
    var bytes = new TextEncoder().encode(text);
    var binary = "";
    bytes.forEach(function (b) { binary += String.fromCharCode(b); });
    return btoa(binary);
  }

  async function githubPutFile(conn, path, content, message) {
    var api = "https://api.github.com/repos/" + conn.repo + "/contents/" + path;
    var headers = {
      "Authorization": "Bearer " + conn.token,
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    var sha = null;
    var getRes = await fetch(api + "?ref=" + encodeURIComponent(conn.branch),
      { headers: headers });
    if (getRes.ok) {
      var existing = await getRes.json();
      sha = existing.sha || null;
    } else if (getRes.status !== 404) {
      throw new Error(path + " 讀取失敗（HTTP " + getRes.status + "），請確認 repo 名稱與 token 權限。");
    }
    var body = {
      message: message,
      content: toBase64(content),
      branch: conn.branch
    };
    if (sha) body.sha = sha;
    var putRes = await fetch(api, {
      method: "PUT",
      headers: Object.assign({ "Content-Type": "application/json" }, headers),
      body: JSON.stringify(body)
    });
    if (!putRes.ok) {
      var detail = "";
      try { detail = (await putRes.json()).message || ""; } catch (e) { /* 忽略 */ }
      throw new Error(path + " 同步失敗（HTTP " + putRes.status + "）" +
        (detail ? "：" + detail : ""));
    }
  }

  document.getElementById("syncOnline").addEventListener("click", async function () {
    var conn = saveGhConnection();
    if (!/^[^/\s]+\/[^/\s]+$/.test(conn.repo)) {
      ghSyncNote.textContent = "請先填 GitHub repo，格式 owner/repo。";
      return;
    }
    if (!conn.token) {
      ghSyncNote.textContent = "請先填 GitHub Token。";
      return;
    }
    var btn = this;
    btn.disabled = true;
    ghSyncNote.textContent = "同步中…";
    try {
      var settings = currentBookingSettings();
      NB.saveLocalBookingSettings(settings);
      await githubPutFile(conn, "booking-settings.json",
        JSON.stringify(settings, null, 2) + "\n",
        "Update booking date range from admin page");
      await githubPutFile(conn, "closed-dates.json",
        JSON.stringify({ closedDates: NB.getLocalClosedDates() }, null, 2) + "\n",
        "Update closed dates from admin page");
      ghSyncNote.textContent =
        "同步完成！GitHub Pages 約 1 分鐘後更新，客人重新整理表單就會讀到新設定。";
    } catch (err) {
      ghSyncNote.textContent = err.message || "同步失敗，請確認設定後再試。";
    } finally {
      btn.disabled = false;
    }
  });

  // ---------- Make 串聯檢查 ----------
  var webhookStatus = document.getElementById("webhookStatus");
  var makeMessage = document.getElementById("makeMessage");
  var sendTestBtn = document.getElementById("sendTestToMake");
  var sendTestNoImageBtn = document.getElementById("sendTestNoImageToMake");

  function showMakeMessage(text, kind) {
    makeMessage.textContent = text;
    makeMessage.className = "message show " + (kind || "info");
  }

  if (config.makeWebhookUrl) {
    var host = "";
    try { host = new URL(config.makeWebhookUrl).host; } catch (e) { host = ""; }
    webhookStatus.textContent =
      "Make webhook 已設定" + (host ? "（" + host + "）" : "") + "。";
  } else {
    webhookStatus.textContent =
      "Make webhook 尚未設定：請先把 Make 的 Custom webhook 網址填進 assets/config.js 的 makeWebhookUrl。";
    sendTestBtn.disabled = true;
    if (sendTestNoImageBtn) sendTestNoImageBtn.disabled = true;
  }

  function makeTestImage() {
    return new Promise(function (resolve) {
      var canvas = document.createElement("canvas");
      canvas.width = 400;
      canvas.height = 300;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fbe9ee";
      ctx.fillRect(0, 0, 400, 300);
      ctx.fillStyle = "#a94f6d";
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Make 測試圖片", 200, 145);
      ctx.font = "18px sans-serif";
      ctx.fillText("reference_image", 200, 180);
      if (canvas.toBlob) {
        canvas.toBlob(function (blob) { resolve(blob); }, "image/png");
      } else {
        resolve(null);
      }
    });
  }

  async function sendTestToMake(withImage, btn) {
    if (!config.makeWebhookUrl) return;
    var originalText = btn.textContent;
    sendTestBtn.disabled = true;
    if (sendTestNoImageBtn) sendTestNoImageBtn.disabled = true;
    btn.textContent = "送出中…";
    makeMessage.className = "message";

    function weekdayStr(offset) {
      var d = new Date();
      d.setDate(d.getDate() + offset);
      while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
      return d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
    }
    var slots = config.timeSlots || ["16:00", "17:00", "20:00"];

    var body = new FormData();
    body.append("id", "test-" + NB.makeId());
    body.append("name", withImage
      ? "測試客人（Make串聯檢查・有圖）"
      : "測試客人（Make串聯檢查・無圖）");
    body.append("customer_email", config.testCustomerEmail || "");
    body.append("service", (config.services || ["單色凝膠"])[0]);
    body.append("price_jpy", String(config.priceDefault || 1500));
    body.append("preferred_date", weekdayStr(1));
    body.append("preferred_time", slots[0]);
    body.append("preferred_date_2", weekdayStr(2));
    body.append("preferred_time_2", slots[1] || slots[0]);
    body.append("preferred_date_3", weekdayStr(3));
    body.append("preferred_time_3", slots[2] || slots[0]);
    body.append("note", "測試備註（特殊需求）");
    body.append("submitted_at", new Date().toISOString());
    if (withImage) {
      var imageBlob = await makeTestImage();
      if (imageBlob) body.append("reference_image", imageBlob, "test-reference.png");
    }

    try {
      var res = await fetch(config.makeWebhookUrl, { method: "POST", body: body });
      if (!res.ok) throw new Error("webhook responded " + res.status);
      showMakeMessage(withImage
        ? "有圖測試資料已送出。抓欄位時確認 14 個欄位都有被辨識；" +
          "情境啟用後則檢查試算表、客人確認信，以及店家通知信的附件。"
        : "無圖測試資料已送出。情境啟用後檢查試算表、客人確認信，" +
          "以及店家通知信（這封不應有附件，也不應報錯）。", "ok");
    } catch (e) {
      showMakeMessage(
        "送出失敗，請確認 config.js 裡的 makeWebhookUrl 正確、Make 情境有在等待或已啟用。", "error");
    } finally {
      sendTestBtn.disabled = false;
      if (sendTestNoImageBtn) sendTestNoImageBtn.disabled = false;
      btn.textContent = originalText;
    }
  }

  sendTestBtn.addEventListener("click", function () {
    sendTestToMake(true, sendTestBtn);
  });
  if (sendTestNoImageBtn) {
    sendTestNoImageBtn.addEventListener("click", function () {
      sendTestToMake(false, sendTestNoImageBtn);
    });
  }

  // ---------- 店家登入與雲端紀錄雙向同步（Make + Google 試算表） ----------
  var AUTH_KEY = "nailBooking.adminAuth.v1";
  var loginCard = document.getElementById("loginCard");
  var adminApp = document.getElementById("adminApp");
  var logoutBtn = document.getElementById("logoutBtn");
  var loginForm = document.getElementById("loginForm");
  var loginUsername = document.getElementById("loginUsername");
  var loginPassword = document.getElementById("loginPassword");
  var loginBtn = document.getElementById("loginBtn");
  var loginMessage = document.getElementById("loginMessage");
  var cloudSyncNote = document.getElementById("cloudSyncNote");

  function showLoginMessage(text, kind) {
    if (!loginMessage) return;
    loginMessage.textContent = text;
    loginMessage.className = "message show " + (kind || "error");
  }

  function loadAuth() {
    try {
      var raw = localStorage.getItem(AUTH_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && parsed.username && parsed.password ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function saveAuth(creds) {
    localStorage.setItem(AUTH_KEY, JSON.stringify({
      username: creds.username,
      password: creds.password
    }));
  }

  function clearAuth() {
    localStorage.removeItem(AUTH_KEY);
  }

  function setLoggedInUI(loggedIn) {
    if (loginCard) loginCard.hidden = loggedIn;
    if (adminApp) adminApp.hidden = !loggedIn;
    if (logoutBtn) logoutBtn.hidden = !loggedIn;
  }

  async function callCloudSync(action, payload, overrideCreds) {
    var url = config.cloudSyncWebhookUrl || "";
    var creds = overrideCreds || loadAuth();
    if (!url || !creds || !creds.username || !creds.password) return null;

    var body = new FormData();
    body.append("username", creds.username);
    body.append("password", creds.password);
    body.append("action", action);
    if (payload) {
      Object.keys(payload).forEach(function (k) {
        if (payload[k] !== undefined && payload[k] !== null) {
          body.append(k, String(payload[k]));
        }
      });
    }
    var res = await fetch(url, { method: "POST", body: body });
    if (res.status === 401 || res.status === 403) {
      throw new Error("帳號或密碼錯誤");
    }
    if (!res.ok) throw new Error("雲端同步回應 HTTP " + res.status);
    var text = await res.text();
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch (e) {
      // Make 若未設定 Fallback 回 401，驗證失敗時預設會回純文字 "Accepted"
      if (action === "list") {
        throw new Error("帳號或密碼錯誤（Make 驗證未通過）");
      }
      return { ok: true, raw: text };
    }
  }

  function syncActionToCloud(action, payload, okMsg) {
    if (!config.cloudSyncWebhookUrl || !loadAuth()) return;
    callCloudSync(action, payload).then(function () {
      if (okMsg) showMessage(okMsg, "ok");
    }).catch(function (err) {
      showMessage("本機已更新，但雲端同步失敗：" + (err.message || "請檢查 Make 設定"), "error");
    });
  }

  async function pullFromCloud(silent, overrideCreds) {
    if (!config.cloudSyncWebhookUrl) {
      if (!silent) showMessage("assets/config.js 尚未設定 cloudSyncWebhookUrl。", "info");
      return false;
    }
    if (!silent && cloudSyncNote) cloudSyncNote.textContent = "正在從雲端載入紀錄…";

    var data = await callCloudSync("list", {}, overrideCreds);
    var list = Array.isArray(data) ? data : (data && Array.isArray(data.records) ? data.records : null);
    if (!list) {
      throw new Error("帳號或密碼錯誤，或 Make 未回傳 { \"records\": [...] }");
    }

    var localById = {};
    NB.getRecords().forEach(function (r) {
      if (r.id) localById[r.id] = r.image_data_url || "";
    });

    var merged = list.map(function (raw) {
      var rec = normalizeRecord(raw);
      if (!rec.image_data_url && localById[rec.id]) {
        rec.image_data_url = localById[rec.id];
      }
      return rec;
    });
    NB.saveRecords(merged);
    renderRecords();
    var msg = "已從雲端同步 " + merged.length + " 筆紀錄。";
    if (cloudSyncNote) cloudSyncNote.textContent = msg;
    if (!silent) showMessage(msg, "ok");
    return true;
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (loginMessage) loginMessage.className = "message";
      var username = loginUsername.value.trim();
      var password = loginPassword.value;
      if (!username || !password) {
        showLoginMessage("請輸入帳號與密碼。", "error");
        return;
      }
      if (!config.cloudSyncWebhookUrl) {
        saveAuth({ username: username, password: password });
        setLoggedInUI(true);
        renderRecords();
        return;
      }
      loginBtn.disabled = true;
      loginBtn.textContent = "驗證中…";
      try {
        await pullFromCloud(true, { username: username, password: password });
        saveAuth({ username: username, password: password });
        setLoggedInUI(true);
        showMessage("登入成功，已載入雲端紀錄。", "ok");
      } catch (err) {
        showLoginMessage(err.message || "登入失敗，請確認帳號密碼與 Make 情境狀態。", "error");
      } finally {
        loginBtn.disabled = false;
        loginBtn.textContent = "登入";
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", function () {
      clearAuth();
      if (loginPassword) loginPassword.value = "";
      if (loginMessage) loginMessage.className = "message";
      setLoggedInUI(false);
    });
  }

  if (document.getElementById("pullCloudBtn")) {
    document.getElementById("pullCloudBtn").addEventListener("click", function () {
      pullFromCloud(false).catch(function (err) {
        var errMsg = "雲端載入失敗：" + (err.message || "請確認 Make 情境狀態。");
        if (cloudSyncNote) cloudSyncNote.textContent = errMsg;
        showMessage(errMsg, "error");
      });
    });
  }
  if (document.getElementById("pullCloudTop")) {
    document.getElementById("pullCloudTop").addEventListener("click", function () {
      pullFromCloud(false).catch(function (err) {
        var errMsg = "雲端載入失敗：" + (err.message || "請確認 Make 情境狀態。");
        if (cloudSyncNote) cloudSyncNote.textContent = errMsg;
        showMessage(errMsg, "error");
      });
    });
  }

  // 初始化登入狀態
  (async function initAuth() {
    var saved = loadAuth();
    if (!config.cloudSyncWebhookUrl) {
      setLoggedInUI(true);
      renderRecords();
      return;
    }
    if (!saved) {
      setLoggedInUI(false);
      return;
    }
    try {
      await pullFromCloud(true, saved);
      setLoggedInUI(true);
    } catch (err) {
      clearAuth();
      setLoggedInUI(false);
      if (loginUsername && saved.username) loginUsername.value = saved.username;
      showLoginMessage("登入憑證已失效或 Make 尚未啟用，請重新登入。", "error");
    }
  })();
})();
