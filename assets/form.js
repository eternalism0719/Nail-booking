// 預約表單頁邏輯
(function () {
  "use strict";

  var config = window.NAIL_BOOKING_CONFIG || {};
  var NB = window.NailBooking;
  var closedDates = [];
  var closedSlots = {};
  var bookedSlots = {};

  var els = {
    form: document.getElementById("bookingForm"),
    name: document.getElementById("name"),
    customerEmail: document.getElementById("customerEmail"),
    serviceGrid: document.getElementById("serviceGrid"),
    priceRange: document.getElementById("priceRange"),
    priceValue: document.getElementById("priceValue"),
    priceHint: document.getElementById("priceHint"),
    priceQuick: document.getElementById("priceQuick"),
    uploadBox: document.getElementById("uploadBox"),
    fileInput: document.getElementById("referenceImage"),
    preview: document.getElementById("uploadPreview"),
    previewImg: document.getElementById("previewImg"),
    removeImage: document.getElementById("removeImage"),
    dates: [
      document.getElementById("preferredDate"),
      document.getElementById("preferredDate2"),
      document.getElementById("preferredDate3")
    ],
    times: [
      document.getElementById("preferredTime"),
      document.getElementById("preferredTime2"),
      document.getElementById("preferredTime3")
    ],
    note: document.getElementById("note"),
    choiceBtns: Array.prototype.slice.call(document.querySelectorAll(".datetime-btn")),
    pickerBackdrop: document.getElementById("pickerBackdrop"),
    pickerSheet: document.getElementById("pickerSheet"),
    pickerTitle: document.getElementById("pickerTitle"),
    pickerCancel: document.getElementById("pickerCancel"),
    pickerDone: document.getElementById("pickerDone"),
    dateWheel: document.getElementById("dateWheel"),
    timeWheel: document.getElementById("timeWheel"),
    closedNote: document.getElementById("closedNote"),
    submitBtn: document.getElementById("submitBtn"),
    message: document.getElementById("formMessage")
  };

  function showMessage(text, kind) {
    els.message.textContent = text;
    els.message.className = "message show " + (kind || "info");
  }

  function clearMessage() {
    els.message.className = "message";
    els.message.textContent = "";
  }

  // ---------- 初始化畫面 ----------
  document.getElementById("studioName").textContent = config.studioName || "美甲工作室";
  document.getElementById("studioSubtitle").textContent = config.studioSubtitle || "預約表單";
  document.title = (config.studioName || "美甲工作室") + "｜預約表單";

  (config.services || []).forEach(function (service, i) {
    var label = document.createElement("label");
    var radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "service";
    radio.value = service;
    if (i === 0) radio.checked = true;
    label.appendChild(radio);
    label.appendChild(document.createTextNode(service));
    els.serviceGrid.appendChild(label);
  });

  // 價格：固定範圍內由客人自行決定
  els.priceRange.min = config.priceMin;
  els.priceRange.max = config.priceMax;
  els.priceRange.step = config.priceStep || 100;
  els.priceRange.value = config.priceDefault || config.priceMin;
  els.priceHint.textContent =
    "價格固定在 " + NB.formatPrice(config.priceMin) + "–" +
    NB.formatPrice(config.priceMax) + " 之間，請自行決定金額。";

  function renderPrice() {
    els.priceValue.textContent = NB.formatPrice(els.priceRange.value);
  }
  els.priceRange.addEventListener("input", renderPrice);
  renderPrice();

  [config.priceMin, Math.round((config.priceMin + config.priceMax) / 2), config.priceMax]
    .forEach(function (amount) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = NB.formatPrice(amount);
      btn.addEventListener("click", function () {
        els.priceRange.value = amount;
        renderPrice();
      });
      els.priceQuick.appendChild(btn);
    });

  // 日期：只開放週一至週五，關閉日期不能選
  var openWeekdays = config.openWeekdays || [1, 2, 3, 4, 5];
  function weekdayOf(value) {
    var parts = value.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getDay();
  }
  function isSlotLocked(dateStr, slot) {
    if (!dateStr || !slot) return false;
    var cs = closedSlots[dateStr] || [];
    var bs = bookedSlots[dateStr] || [];
    return cs.indexOf(slot) !== -1 || bs.indexOf(slot) !== -1;
  }
  function availableTimesFor(dateStr) {
    var all = config.timeSlots || [];
    if (!dateStr) return all.slice();
    return all.filter(function (slot) { return !isSlotLocked(dateStr, slot); });
  }
  function dateProblem(value, timeValue) {
    if (!value) return "";
    if (openWeekdays.indexOf(weekdayOf(value)) === -1) {
      return NB.formatDate(value) + " 是週末，店家只接受週一至週五的預約，請改選平日。";
    }
    if (closedDates.indexOf(value) !== -1) {
      return NB.formatDate(value) + " 店家休息，請改選其他日期。";
    }
    if (availableTimesFor(value).length === 0) {
      return NB.formatDate(value) + " 所有時段皆已額滿或關閉，請改選其他日期。";
    }
    if (timeValue && isSlotLocked(value, timeValue)) {
      return NB.formatDate(value) + " " + timeValue + " 已被預約或關閉，請改選其他時段。";
    }
    return "";
  }
  function checkClosed() {
    for (var i = 0; i < els.dates.length; i++) {
      var problem = dateProblem(els.dates[i].value, els.times[i].value);
      if (problem) {
        els.closedNote.textContent = problem;
        els.closedNote.hidden = false;
        return true;
      }
    }
    els.closedNote.hidden = true;
    return false;
  }

  // ---------- iOS 風格日期時間滾輪 ----------
  var WEEKDAY_LABELS = ["日", "一", "二", "三", "四", "五", "六"];
  var CHOICE_LABELS = ["第一希望", "第二希望", "第三希望"];
  var ITEM_H = 40;

  var bookingSettings = {
    bookingStartOffsetDays: Number(config.bookingStartOffsetDays) || 0,
    bookingWindowDays: Number(config.bookingWindowDays) || 60
  };
  NB.fetchBookingSettings().then(function (settings) {
    bookingSettings = settings;
  });

  function dateOptions() {
    var list = [];
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + Math.max(0, bookingSettings.bookingStartOffsetDays));
    var windowDays = Math.max(1, bookingSettings.bookingWindowDays);
    for (var i = 0; i < windowDays; i++) {
      var value = d.getFullYear() + "-" +
        String(d.getMonth() + 1).padStart(2, "0") + "-" +
        String(d.getDate()).padStart(2, "0");
      if (openWeekdays.indexOf(d.getDay()) !== -1 &&
          closedDates.indexOf(value) === -1 &&
          availableTimesFor(value).length > 0) {
        list.push({
          value: value,
          label: (d.getMonth() + 1) + "月" + d.getDate() + "日（" +
            WEEKDAY_LABELS[d.getDay()] + "）"
        });
      }
      d.setDate(d.getDate() + 1);
    }
    return list;
  }

  function buildWheel(wheel, items) {
    wheel.innerHTML = "";
    var pad = document.createElement("div");
    pad.className = "wheel-pad";
    wheel.appendChild(pad);
    items.forEach(function (item, idx) {
      var el = document.createElement("div");
      el.className = "wheel-item";
      el.textContent = item.label;
      el.dataset.value = item.value;
      el.addEventListener("click", function () {
        wheel.scrollTo({ top: idx * ITEM_H, behavior: "smooth" });
      });
      wheel.appendChild(el);
    });
    var pad2 = document.createElement("div");
    pad2.className = "wheel-pad";
    wheel.appendChild(pad2);
  }

  function wheelIndex(wheel, count) {
    var idx = Math.round(wheel.scrollTop / ITEM_H);
    return Math.max(0, Math.min(count - 1, idx));
  }

  function markWheel(wheel) {
    var idx = wheelIndex(wheel, wheel.querySelectorAll(".wheel-item").length);
    Array.prototype.forEach.call(wheel.querySelectorAll(".wheel-item"), function (el, i) {
      el.classList.toggle("selected", i === idx);
    });
  }

  var pickerChoice = 0;
  var pickerDates = [];
  var pickerTimes = [];
  var currentPickerDate = "";

  function updateTimeWheelForDate(dateStr, preferredTime) {
    currentPickerDate = dateStr || "";
    pickerTimes = availableTimesFor(currentPickerDate).map(function (slot) {
      return { value: slot, label: slot };
    });
    buildWheel(els.timeWheel, pickerTimes);
    var tIdx = preferredTime ? pickerTimes.findIndex(function (t) { return t.value === preferredTime; }) : 0;
    els.timeWheel.scrollTop = (tIdx >= 0 ? tIdx : 0) * ITEM_H;
    markWheel(els.timeWheel);
  }

  function openPicker(choiceIdx) {
    pickerChoice = choiceIdx;
    pickerDates = dateOptions();
    els.pickerTitle.textContent = CHOICE_LABELS[choiceIdx];
    buildWheel(els.dateWheel, pickerDates);
    var curDate = els.dates[choiceIdx].value;
    var curTime = els.times[choiceIdx].value;
    var dIdx = pickerDates.findIndex(function (d) { return d.value === curDate; });
    var initialDate = pickerDates[dIdx >= 0 ? dIdx : 0];
    updateTimeWheelForDate(initialDate ? initialDate.value : "", curTime);

    els.pickerBackdrop.hidden = false;
    els.pickerSheet.hidden = false;
    document.body.classList.add("picker-open");
    requestAnimationFrame(function () {
      els.pickerSheet.classList.add("show");
      els.dateWheel.scrollTop = (dIdx >= 0 ? dIdx : 0) * ITEM_H;
      markWheel(els.dateWheel);
    });
  }

  function closePicker() {
    els.pickerSheet.classList.remove("show");
    document.body.classList.remove("picker-open");
    setTimeout(function () {
      els.pickerBackdrop.hidden = true;
      els.pickerSheet.hidden = true;
    }, 260);
  }

  function refreshChoiceBtn(i) {
    var date = els.dates[i].value;
    var time = els.times[i].value;
    var btn = els.choiceBtns[i];
    if (date && time) {
      var opt = dateOptions().find(function (d) { return d.value === date; });
      btn.textContent = (opt ? opt.label : NB.formatDate(date)) + " " + time;
      btn.classList.remove("placeholder");
    } else {
      btn.textContent = "選擇日期時間";
      btn.classList.add("placeholder");
    }
  }

  els.choiceBtns.forEach(function (btn, i) {
    btn.addEventListener("click", function () { openPicker(i); });
  });
  [els.dateWheel, els.timeWheel].forEach(function (wheel) {
    var ticking = false;
    wheel.addEventListener("scroll", function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(function () {
          markWheel(wheel);
          if (wheel === els.dateWheel && pickerDates.length) {
            var d = pickerDates[wheelIndex(els.dateWheel, pickerDates.length)];
            if (d && d.value !== currentPickerDate) {
              var prevT = pickerTimes[wheelIndex(els.timeWheel, pickerTimes.length)];
              updateTimeWheelForDate(d.value, prevT ? prevT.value : "");
            }
          }
          ticking = false;
        });
      }
    });
  });
  els.pickerCancel.addEventListener("click", closePicker);
  els.pickerBackdrop.addEventListener("click", closePicker);
  els.pickerDone.addEventListener("click", function () {
    var d = pickerDates[wheelIndex(els.dateWheel, pickerDates.length)];
    var t = pickerTimes[wheelIndex(els.timeWheel, pickerTimes.length)];
    if (d) els.dates[pickerChoice].value = d.value;
    if (t) els.times[pickerChoice].value = t.value;
    refreshChoiceBtn(pickerChoice);
    checkClosed();
    closePicker();
  });

  NB.fetchScheduleLocks().then(function (locks) {
    closedDates = locks.closedDates || [];
    closedSlots = locks.closedSlots || {};
    bookedSlots = locks.bookedSlots || {};
    checkClosed();
  });

  // ---------- 參考圖片 ----------
  var previewUrl = "";
  var defaultUploadHtml = els.uploadBox.innerHTML;

  function resetImageUpload() {
    els.fileInput.value = "";
    els.preview.hidden = true;
    els.uploadBox.innerHTML = defaultUploadHtml;
    if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = ""; }
  }

  els.uploadBox.addEventListener("click", function () { els.fileInput.click(); });
  els.uploadBox.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); els.fileInput.click(); }
  });

  els.fileInput.addEventListener("change", function () {
    var file = els.fileInput.files[0];
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      showMessage("請選擇圖片檔案（JPG、PNG、WEBP 等）。", "error");
      els.fileInput.value = "";
      return;
    }
    var maxMb = config.maxImageMb || 8;
    if (file.size > maxMb * 1024 * 1024) {
      showMessage("圖片太大了，請選 " + maxMb + "MB 以內的圖片。", "error");
      els.fileInput.value = "";
      return;
    }
    clearMessage();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    els.previewImg.src = previewUrl;
    els.preview.hidden = false;
    els.uploadBox.textContent = "已選擇：" + file.name + "（點這裡可更換）";
  });

  els.removeImage.addEventListener("click", resetImageUpload);

  // ---------- 送出 ----------
  els.form.addEventListener("submit", async function (e) {
    e.preventDefault();
    clearMessage();

    var name = els.name.value.trim();
    var customerEmail = els.customerEmail.value.trim();
    var serviceEl = els.form.querySelector('input[name="service"]:checked');
    var service = serviceEl ? serviceEl.value : "";
    var price = Number(els.priceRange.value);
    var choices = els.dates.map(function (input, i) {
      return { date: input.value, time: els.times[i].value };
    });
    var note = els.note.value.trim();
    var file = els.fileInput.files[0] || null;

    if (!name) { showMessage("請填名字。", "error"); els.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      showMessage("請填正確的 Email，預約確認信會寄到這個信箱。", "error");
      els.customerEmail.focus();
      return;
    }
    if (!service) { showMessage("請選擇美甲服務。", "error"); return; }
    if (!(price >= config.priceMin && price <= config.priceMax)) {
      showMessage("金額需要在 " + NB.formatPrice(config.priceMin) + "–" +
        NB.formatPrice(config.priceMax) + " 之間。", "error");
      return;
    }
    var labels = ["第一希望", "第二希望", "第三希望"];
    for (var i = 0; i < choices.length; i++) {
      if (!choices[i].date) {
        showMessage("請選擇" + labels[i] + "的日期時間。", "error");
        openPicker(i);
        return;
      }
      if (choices[i].date < NB.todayString()) {
        showMessage(labels[i] + "不能選過去的日期。", "error");
        return;
      }
      var problem = dateProblem(choices[i].date, choices[i].time);
      if (problem) { showMessage(problem, "error"); return; }
      if (!choices[i].time) {
        showMessage("請選擇" + labels[i] + "的日期時間。", "error");
        openPicker(i);
        return;
      }
    }
    var seen = {};
    for (var j = 0; j < choices.length; j++) {
      var key = choices[j].date + " " + choices[j].time;
      if (seen[key]) {
        showMessage("三個希望時間有重複，請改選不同的日期或時間。", "error");
        return;
      }
      seen[key] = true;
    }

    els.submitBtn.disabled = true;
    els.submitBtn.textContent = "送出中…";

    var submittedAt = new Date().toISOString();
    var record = {
      id: NB.makeId(),
      name: name,
      customer_email: customerEmail,
      service: service,
      price_jpy: price,
      preferred_date: choices[0].date,
      preferred_time: choices[0].time,
      preferred_date_2: choices[1].date,
      preferred_time_2: choices[1].time,
      preferred_date_3: choices[2].date,
      preferred_time_3: choices[2].time,
      note: note,
      status: "待確認",
      submitted_at: submittedAt,
      image_data_url: await NB.fileToThumbnail(file)
    };

    try {
      if (config.makeWebhookUrl) {
        // 送到 Make：欄位名稱就是 Make 裡可以對應的變數名稱
        var body = new FormData();
        body.append("id", record.id);
        body.append("name", name);
        body.append("customer_email", customerEmail);
        body.append("service", service);
        body.append("price_jpy", String(price));
        body.append("preferred_date", choices[0].date);
        body.append("preferred_time", choices[0].time);
        body.append("preferred_date_2", choices[1].date);
        body.append("preferred_time_2", choices[1].time);
        body.append("preferred_date_3", choices[2].date);
        body.append("preferred_time_3", choices[2].time);
        body.append("note", note);
        body.append("submitted_at", submittedAt);
        if (file) body.append("reference_image", file, file.name);

        var res = await fetch(config.makeWebhookUrl, { method: "POST", body: body });
        if (!res.ok) throw new Error("webhook responded " + res.status);

        // 同一台裝置也留一份本機紀錄（客人裝置上的不影響店家）
        try { NB.addRecord(record); } catch (err) { /* 本機存不下就算了 */ }
        showMessage("預約已送出，謝謝你！店家會再與你確認時間。", "ok");
      } else {
        // 測試模式：還沒設定 Make webhook，先存在這台裝置的紀錄頁
        NB.addRecord(record);
        showMessage(
          "已送出（測試模式：尚未設定 Make webhook，這筆先存在這台裝置的紀錄頁 admin.html）。",
          "info"
        );
      }
      els.form.reset();
      els.choiceBtns.forEach(function (_, i) { refreshChoiceBtn(i); });
      els.priceRange.value = config.priceDefault || config.priceMin;
      renderPrice();
      resetImageUpload();
      var firstService = els.form.querySelector('input[name="service"]');
      if (firstService) firstService.checked = true;
    } catch (err) {
      showMessage("送出失敗，請檢查網路後再試一次，或直接聯絡店家。", "error");
    } finally {
      els.submitBtn.disabled = false;
      els.submitBtn.textContent = "送出預約";
    }
  });
})();
