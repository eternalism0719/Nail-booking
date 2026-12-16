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
    choiceTabs: Array.prototype.slice.call(document.querySelectorAll(".choice-tab")),
    calPrev: document.getElementById("custCalPrev"),
    calNext: document.getElementById("custCalNext"),
    calTitle: document.getElementById("custCalTitle"),
    calGrid: document.getElementById("custCalGrid"),
    slotPanel: document.getElementById("custSlotPanel"),
    slotTitle: document.getElementById("custSlotTitle"),
    slotHint: document.getElementById("custSlotHint"),
    slotGrid: document.getElementById("custSlotGrid"),
    closedNote: document.getElementById("closedNote"),
    submitBtn: document.getElementById("submitBtn"),
    message: document.getElementById("formMessage")
  };

  function showMessage(text, kind) {
    els.message.textContent = text;
    els.message.className = "message show " + (kind || "info");
    els.message.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function clearMessage() {
    els.message.className = "message";
    els.message.textContent = "";
  }

  // ---------- 初期表示 ----------
  var SERVICE_EN = {
    "ワンカラー": "One Color",
    "シンプルアート": "Simple Art",
    "文字アート": "Lettering",
    "オフ＋ケア": "Off & Care",
    "未定": "Undecided"
  };

  document.getElementById("studioName").textContent = config.studioName || "イツコ’s nail";
  document.getElementById("studioSubtitle").textContent = config.studioSubtitle || "ご予約フォーム / Booking Form";
  document.title = (config.studioName || "イツコ’s nail") + "｜ご予約フォーム";

  (config.services || []).forEach(function (service, i) {
    var label = document.createElement("label");
    var radio = document.createElement("input");
    radio.type = "radio";
    radio.name = "service";
    radio.value = service;
    if (i === 0) radio.checked = true;
    label.appendChild(radio);
    var span = document.createElement("span");
    span.textContent = service;
    if (SERVICE_EN[service]) {
      var en = document.createElement("small");
      en.className = "en-sub";
      en.textContent = SERVICE_EN[service];
      span.appendChild(en);
    }
    label.appendChild(span);
    els.serviceGrid.appendChild(label);
  });

  // 料金：固定範囲内で自由に選択
  els.priceRange.min = config.priceMin;
  els.priceRange.max = config.priceMax;
  els.priceRange.step = config.priceStep || 100;
  els.priceRange.value = config.priceDefault || config.priceMin;
  els.priceHint.textContent =
    NB.formatPrice(config.priceMin) + "〜" + NB.formatPrice(config.priceMax) +
    " の範囲でお好きな金額をお選びください。 / Choose your price.";

  var quickButtons = [];
  function renderPrice() {
    var current = Number(els.priceRange.value);
    els.priceValue.textContent = NB.formatPrice(current);
    quickButtons.forEach(function (item) {
      var active = item.amount === current;
      item.btn.classList.toggle("active", active);
      item.btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }
  els.priceRange.addEventListener("input", renderPrice);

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
      quickButtons.push({ amount: amount, btn: btn });
    });
  renderPrice();

  // ---------- 予約日時カレンダー ----------
  var CHOICE_LABELS = ["第1希望", "第2希望", "第3希望"];
  var openWeekdays = config.openWeekdays || [1, 2, 3, 4, 5];

  var bookingSettings = {
    bookingStartOffsetDays: Number(config.bookingStartOffsetDays) || 0,
    bookingWindowDays: Number(config.bookingWindowDays) || 60
  };

  function pad2(n) { return String(n).padStart(2, "0"); }

  function addDaysStr(baseDateStr, offsetDays) {
    var p = baseDateStr.split("-");
    var d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + offsetDays));
    return d.getUTCFullYear() + "-" + pad2(d.getUTCMonth() + 1) + "-" + pad2(d.getUTCDate());
  }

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

  function dateRangeBounds() {
    var today = NB.todayString();
    var minDate = addDaysStr(today, Math.max(0, bookingSettings.bookingStartOffsetDays));
    var maxDate = addDaysStr(minDate, Math.max(1, bookingSettings.bookingWindowDays) - 1);
    return { minDate: minDate, maxDate: maxDate };
  }

  function dateProblem(value, timeValue) {
    if (!value) return "";
    if (openWeekdays.indexOf(weekdayOf(value)) === -1) {
      return NB.formatDate(value) + " は週末のため休業日です。平日をお選びください。 / Weekends are closed.";
    }
    if (closedDates.indexOf(value) !== -1) {
      return NB.formatDate(value) + " は休業日です。別の日付をお選びください。 / Closed date.";
    }
    if (availableTimesFor(value).length === 0) {
      return NB.formatDate(value) + " は満席または休業です。別の日付をお選びください。 / Fully booked.";
    }
    if (timeValue && isSlotLocked(value, timeValue)) {
      return NB.formatDate(value) + " " + timeValue + " はすでに予約済みまたは受付停止中です。 / Slot unavailable.";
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

  var jstNow = NB.todayString().split("-");
  var calYear = Number(jstNow[0]);
  var calMonth = Number(jstNow[1]) - 1;
  var activeChoice = 0;
  var selectedDate = "";

  function refreshChoiceTabs() {
    els.choiceTabs.forEach(function (tab, i) {
      var d = els.dates[i].value;
      var t = els.times[i].value;
      var valSpan = tab.querySelector(".ct-val");
      tab.classList.toggle("active", i === activeChoice);
      tab.classList.toggle("filled", Boolean(d && t));
      if (d && d.valueOf && t) {
        var p = d.split("-");
        valSpan.textContent = Number(p[1]) + "/" + Number(p[2]) + " " + t;
      } else {
        valSpan.textContent = "未選択";
      }
    });
  }

  function setActiveChoice(idx) {
    activeChoice = idx;
    var existingDate = els.dates[idx].value;
    if (existingDate) {
      selectedDate = existingDate;
      var p = existingDate.split("-");
      calYear = Number(p[0]);
      calMonth = Number(p[1]) - 1;
    }
    refreshChoiceTabs();
    renderCustomerCalendar();
    renderCustomerSlots();
  }

  els.choiceTabs.forEach(function (tab, i) {
    tab.addEventListener("click", function () {
      setActiveChoice(i);
    });
  });

  function renderCustomerCalendar() {
    els.calTitle.textContent = calYear + " 年 " + (calMonth + 1) + " 月";
    els.calGrid.innerHTML = "";

    var bounds = dateRangeBounds();
    var today = NB.todayString();
    var firstDay = new Date(calYear, calMonth, 1);
    var startWeekday = firstDay.getDay();
    var daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();

    for (var b = 0; b < startWeekday; b++) {
      var blank = document.createElement("div");
      blank.className = "cal-cell empty";
      els.calGrid.appendChild(blank);
    }

    for (var day = 1; day <= daysInMonth; day++) {
      var dateStr = calYear + "-" + pad2(calMonth + 1) + "-" + pad2(day);
      var dObj = new Date(calYear, calMonth, day);
      var inRange = dateStr >= bounds.minDate && dateStr <= bounds.maxDate;
      var isOpenWeekday = openWeekdays.indexOf(dObj.getDay()) !== -1;
      var isClosedDay = closedDates.indexOf(dateStr) !== -1;
      var availCount = availableTimesFor(dateStr).length;
      var selectable = inRange && isOpenWeekday && !isClosedDay && availCount > 0;

      var cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cal-cell cust-cal-cell";
      if (!selectable) {
        cell.disabled = true;
        cell.classList.add("disabled");
      }
      if (!isOpenWeekday) cell.classList.add("weekend");
      if (isClosedDay) cell.classList.add("closed");
      if (dateStr === today) cell.classList.add("today");
      if (dateStr === selectedDate) cell.classList.add("selected");

      var num = document.createElement("span");
      num.className = "cal-num";
      num.textContent = day;
      cell.appendChild(num);

      var badges = document.createElement("div");
      badges.className = "cal-dots";

      var pickedLabels = [];
      for (var c = 0; c < els.dates.length; c++) {
        if (els.dates[c].value === dateStr && els.times[c].value) {
          pickedLabels.push("希望" + (c + 1));
        }
      }

      if (pickedLabels.length) {
        pickedLabels.forEach(function (lbl) {
          var pTag = document.createElement("span");
          pTag.className = "cal-tag confirmed";
          pTag.textContent = lbl;
          badges.appendChild(pTag);
        });
      } else if (isClosedDay && inRange) {
        var rTag = document.createElement("span");
        rTag.className = "cal-tag closed";
        rTag.textContent = "休";
        badges.appendChild(rTag);
      } else if (inRange && isOpenWeekday && availCount === 0) {
        var fTag = document.createElement("span");
        fTag.className = "cal-tag closed";
        fTag.textContent = "満";
        badges.appendChild(fTag);
      } else if (selectable) {
        var dot = document.createElement("span");
        dot.className = "dot dot-open";
        dot.title = availCount + "枠空き / Available";
        badges.appendChild(dot);
      }
      cell.appendChild(badges);

      if (selectable) {
        (function (ds) {
          cell.addEventListener("click", function () {
            selectedDate = ds;
            renderCustomerCalendar();
            renderCustomerSlots();
          });
        })(dateStr);
      }

      els.calGrid.appendChild(cell);
    }
  }

  function renderCustomerSlots() {
    if (!selectedDate) {
      els.slotPanel.hidden = true;
      return;
    }
    els.slotPanel.hidden = false;
    els.slotTitle.textContent = NB.formatDate(selectedDate);
    els.slotHint.textContent = "「" + CHOICE_LABELS[activeChoice] + "」の時間を選択 / Select slot";
    els.slotGrid.innerHTML = "";

    var allSlots = config.timeSlots || [];
    allSlots.forEach(function (slot) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cust-slot-btn";

      var locked = isSlotLocked(selectedDate, slot);
      var takenByOther = -1;
      for (var i = 0; i < els.dates.length; i++) {
        if (i !== activeChoice && els.dates[i].value === selectedDate && els.times[i].value === slot) {
          takenByOther = i;
          break;
        }
      }
      var isCurrent = els.dates[activeChoice].value === selectedDate && els.times[activeChoice].value === slot;

      var tMain = document.createElement("strong");
      tMain.textContent = slot;
      btn.appendChild(tMain);

      var sub = document.createElement("span");
      if (locked) {
        btn.disabled = true;
        btn.classList.add("is-locked");
        sub.textContent = "満席・休";
      } else if (takenByOther !== -1) {
        btn.disabled = true;
        btn.classList.add("is-taken");
        sub.textContent = "第" + (takenByOther + 1) + "希望で選択済";
      } else if (isCurrent) {
        btn.classList.add("is-selected");
        sub.textContent = "選択中 / Selected";
      } else {
        sub.textContent = "予約可 / Open";
      }
      btn.appendChild(sub);

      if (!locked && takenByOther === -1) {
        btn.addEventListener("click", function () {
          els.dates[activeChoice].value = selectedDate;
          els.times[activeChoice].value = slot;
          checkClosed();

          // 自動跳到下一個尚未填寫的希望時間
          var nextEmpty = -1;
          for (var j = 0; j < els.dates.length; j++) {
            if (!els.dates[j].value || !els.times[j].value) {
              nextEmpty = j;
              break;
            }
          }
          if (nextEmpty !== -1) activeChoice = nextEmpty;

          refreshChoiceTabs();
          renderCustomerCalendar();
          renderCustomerSlots();
        });
      }

      els.slotGrid.appendChild(btn);
    });
  }

  els.calPrev.addEventListener("click", function () {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCustomerCalendar();
  });
  els.calNext.addEventListener("click", function () {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCustomerCalendar();
  });

  refreshChoiceTabs();
  renderCustomerCalendar();

  NB.fetchBookingSettings().then(function (settings) {
    bookingSettings = settings;
    renderCustomerCalendar();
  });

  NB.fetchScheduleLocks().then(function (locks) {
    closedDates = locks.closedDates || [];
    closedSlots = locks.closedSlots || {};
    bookedSlots = locks.bookedSlots || {};
    checkClosed();
    renderCustomerCalendar();
    renderCustomerSlots();
  });

  // ---------- 参考画像 ----------
  var previewUrl = "";
  var defaultUploadText = "タップして画像を選択 / Tap to choose an image";

  function resetImageUpload() {
    els.fileInput.value = "";
    els.preview.hidden = true;
    els.uploadBox.textContent = defaultUploadText;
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
      showMessage("画像ファイル（JPG・PNG・WEBPなど）をお選びください。 / Please select an image file.", "error");
      els.fileInput.value = "";
      return;
    }
    var maxMb = config.maxImageMb || 8;
    if (file.size > maxMb * 1024 * 1024) {
      showMessage("画像サイズが大きすぎます（" + maxMb + "MB以内）。 / Image too large.", "error");
      els.fileInput.value = "";
      return;
    }
    clearMessage();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    els.previewImg.src = previewUrl;
    els.preview.hidden = false;
    els.uploadBox.textContent = "選択済み：" + file.name + "（タップして変更）";
  });

  els.removeImage.addEventListener("click", resetImageUpload);

  // ---------- 送信 ----------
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

    if (!name) { showMessage("お名前をご入力ください。 / Please enter your name.", "error"); els.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      showMessage("正しいメールアドレスをご入力ください。 / Please enter a valid email.", "error");
      els.customerEmail.focus();
      return;
    }
    if (!service) { showMessage("メニューをお選びください。 / Please select a service.", "error"); return; }
    if (!(price >= config.priceMin && price <= config.priceMax)) {
      showMessage("料金は " + NB.formatPrice(config.priceMin) + "〜" +
        NB.formatPrice(config.priceMax) + " の範囲でお選びください。", "error");
      return;
    }
    for (var i = 0; i < choices.length; i++) {
      if (!choices[i].date || !choices[i].time) {
        showMessage("カレンダーから" + CHOICE_LABELS[i] + "の日時をお選びください。 / Please select " + CHOICE_LABELS[i] + ".", "error");
        setActiveChoice(i);
        els.calGrid.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      if (choices[i].date < NB.todayString()) {
        showMessage(CHOICE_LABELS[i] + "に過去の日付は選べません。 / Cannot select a past date.", "error");
        return;
      }
      var problem = dateProblem(choices[i].date, choices[i].time);
      if (problem) { showMessage(problem, "error"); return; }
    }
    var seen = {};
    for (var j = 0; j < choices.length; j++) {
      var key = choices[j].date + " " + choices[j].time;
      if (seen[key]) {
        showMessage("3つの希望日時が重複しています。別の日時をお選びください。 / Duplicate time choices.", "error");
        return;
      }
      seen[key] = true;
    }

    els.submitBtn.disabled = true;
    els.submitBtn.textContent = "空き状況を確認中… / Checking…";

    try {
      var latestLocks = (await NB.fetchRemoteLocksOnly()) || (await NB.fetchScheduleLocks());
      if (latestLocks) {
        closedDates = latestLocks.closedDates || [];
        closedSlots = latestLocks.closedSlots || {};
        bookedSlots = latestLocks.bookedSlots || {};
        renderCalendar();
        renderSlotGrid();
        for (var k = 0; k < choices.length; k++) {
          var latestProblem = dateProblem(choices[k].date, choices[k].time);
          if (latestProblem) {
            showMessage(CHOICE_LABELS[k] + "：" + latestProblem + " 別の日時をお選びください。", "error");
            setActiveChoice(k);
            els.submitBtn.disabled = false;
            els.submitBtn.textContent = "予約リクエストを送信 / Submit";
            return;
          }
        }
      }
    } catch (lockErr) {
      // 忽略網路錯誤，繼續送出
    }

    els.submitBtn.textContent = "送信中… / Submitting…";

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

        try { NB.addRecord(record); } catch (err) { /* 本機存不下就算了 */ }
        showMessage("ご予約を送信しました！確定日時をメールでお知らせいたします。 / Booking submitted!", "ok");
      } else {
        NB.addRecord(record);
        showMessage(
          "送信完了（テストモード：Make Webhook 未設定）。 / Submitted (Test mode).",
          "info"
        );
      }
      els.form.reset();
      els.dates.forEach(function (inp) { inp.value = ""; });
      els.times.forEach(function (inp) { inp.value = ""; });
      selectedDate = "";
      activeChoice = 0;
      refreshChoiceTabs();
      renderCustomerCalendar();
      renderCustomerSlots();
      els.priceRange.value = config.priceDefault || config.priceMin;
      renderPrice();
      resetImageUpload();
      var firstService = els.form.querySelector('input[name="service"]');
      if (firstService) firstService.checked = true;
    } catch (err) {
      showMessage("送信に失敗しました。通信環境をご確認のうえ再度お試しください。 / Submission failed.", "error");
    } finally {
      els.submitBtn.disabled = false;
      els.submitBtn.textContent = "予約を送信する / Submit Booking";
    }
  });
})();