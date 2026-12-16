// 紀錄頁邏輯（店家用）
(function () {
  "use strict";

  var config = window.NAIL_BOOKING_CONFIG || {};
  var NB = window.NailBooking;
  var STATUSES = ["待確認", "已確認", "已完成", "已取消"];
  var STATUS_CLASS = {
    "待確認": "badge-pending",
    "已確認": "badge-confirmed",
    "已完成": "badge-done",
    "已取消": "badge-cancelled"
  };

  var CONFIRMED_CHOICE_KEY = "nailBooking.confirmedChoices.v1";

  var els = {
    list: document.getElementById("recordList"),
    empty: document.getElementById("emptyNote"),
    search: document.getElementById("searchInput"),
    statusFilter: document.getElementById("statusFilter"),
    message: document.getElementById("adminMessage"),
    statTotal: document.getElementById("statTotal"),
    statUpcoming: document.getElementById("statUpcoming"),
    statPending: document.getElementById("statPending"),
    calTitle: document.getElementById("calTitle"),
    calGrid: document.getElementById("calGrid"),
    calPrev: document.getElementById("calPrev"),
    calNext: document.getElementById("calNext"),
    calToday: document.getElementById("calToday"),
    dayPanel: document.getElementById("dayPanel"),
    dayPanelTitle: document.getElementById("dayPanelTitle"),
    dayPanelSub: document.getElementById("dayPanelSub"),
    toggleDayCloseBtn: document.getElementById("toggleDayCloseBtn"),
    daySlotList: document.getElementById("daySlotList"),
    calendarMessage: document.getElementById("calendarMessage"),
    alertBackdrop: document.getElementById("alertBackdrop"),
    alertModal: document.getElementById("alertModal"),
    alertTitle: document.getElementById("alertTitle"),
    alertBody: document.getElementById("alertBody"),
    alertCloseBtn: document.getElementById("alertCloseBtn"),
    pastList: document.getElementById("pastRecordList"),
    pastEmpty: document.getElementById("pastEmptyNote"),
    jstClockNote: document.getElementById("jstClockNote"),
    revTotal: document.getElementById("revTotal"),
    revMonth: document.getElementById("revMonth"),
    revMonthLabel: document.getElementById("revMonthLabel"),
    revCount: document.getElementById("revCount"),
    revAvgLabel: document.getElementById("revAvgLabel"),
    revBreakdown: document.getElementById("revBreakdown")
  };

  document.getElementById("studioName").textContent = config.studioName || "美甲工作室";

  function showMessage(text, kind) {
    els.message.textContent = text;
    els.message.className = "message show " + (kind || "info");
  }

  function showCalMessage(text, kind) {
    if (!els.calendarMessage) return;
    els.calendarMessage.textContent = text;
    els.calendarMessage.className = "message show " + (kind || "info");
  }

  // ---------- 錯誤／提醒彈窗 ----------
  function showAlertModal(title, body) {
    els.alertTitle.textContent = title || "提醒";
    els.alertBody.textContent = body || "";
    els.alertBackdrop.hidden = false;
    els.alertModal.hidden = false;
    els.alertCloseBtn.focus();
  }

  function closeAlertModal() {
    els.alertBackdrop.hidden = true;
    els.alertModal.hidden = true;
  }

  els.alertCloseBtn.addEventListener("click", closeAlertModal);
  els.alertBackdrop.addEventListener("click", closeAlertModal);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !els.alertModal.hidden) closeAlertModal();
  });

  // ---------- 3 個希望時間的選中管理 ----------
  function getConfirmedChoicesMap() {
    try {
      var raw = localStorage.getItem(CONFIRMED_CHOICE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function saveConfirmedChoicesMap(map) {
    localStorage.setItem(CONFIRMED_CHOICE_KEY, JSON.stringify(map || {}));
  }

  function getChoiceIndexFor(record) {
    var map = getConfirmedChoicesMap();
    if (map[record.id] != null) return Number(map[record.id]) || 0;
    return 0;
  }

  function setChoiceIndexFor(recordId, idx) {
    var map = getConfirmedChoicesMap();
    map[recordId] = idx;
    saveConfirmedChoicesMap(map);
  }

  function getChoicesArray(record) {
    return [
      { date: record.preferred_date || "", time: record.preferred_time || "" },
      { date: record.preferred_date_2 || "", time: record.preferred_time_2 || "" },
      { date: record.preferred_date_3 || "", time: record.preferred_time_3 || "" }
    ];
  }

  function getActiveSlot(record) {
    var choices = getChoicesArray(record);
    var idx = getChoiceIndexFor(record);
    var chosen = choices[idx];
    if (chosen && chosen.date && chosen.time) return chosen;
    for (var i = 0; i < choices.length; i++) {
      if (choices[i].date && choices[i].time) return choices[i];
    }
    return { date: record.preferred_date || "", time: record.preferred_time || "" };
  }

  // ---------- 排班鎖定狀態（closedDates + closedSlots + bookedSlots） ----------
  var closedWorkingCopy = NB.getLocalClosedDates();
  var closedSlotsCopy = NB.getLocalClosedSlots();
  var bookedSlotsCopy = NB.getLocalBookedSlots();

  function recomputeBookedSlots() {
    var map = {};
    NB.getRecords().forEach(function (r) {
      if (r.status !== "已確認") return;
      var slot = getActiveSlot(r);
      if (!slot.date || !slot.time) return;
      if (!map[slot.date]) map[slot.date] = [];
      if (map[slot.date].indexOf(slot.time) === -1) map[slot.date].push(slot.time);
    });
    bookedSlotsCopy = NB.saveLocalBookedSlots(map);
    return bookedSlotsCopy;
  }

  function findConfirmedBookingsOn(dateStr, timeStr) {
    return NB.getRecords().filter(function (r) {
      if (r.status !== "已確認") return false;
      var slot = getActiveSlot(r);
      if (slot.date !== dateStr) return false;
      if (timeStr && slot.time !== timeStr) return false;
      return true;
    });
  }

  function findPendingBookingsOn(dateStr, timeStr) {
    return NB.getRecords().filter(function (r) {
      if (r.status !== "待確認") return false;
      return getChoicesArray(r).some(function (c) {
        if (c.date !== dateStr) return false;
        if (timeStr && c.time !== timeStr) return false;
        return true;
      });
    });
  }

  function isSlotClosed(dateStr, slot) {
    var list = closedSlotsCopy[dateStr] || [];
    return list.indexOf(slot) !== -1;
  }

  function isSlotBooked(dateStr, slot) {
    var list = bookedSlotsCopy[dateStr] || [];
    return list.indexOf(slot) !== -1;
  }

  // ---------- 行事曆渲染 ----------
  var now = new Date();
  var calYear = now.getFullYear();
  var calMonth = now.getMonth();
  var selectedCalDate = NB.todayString();

  function pad2(n) { return String(n).padStart(2, "0"); }

  function renderCalendar() {
    if (!els.calGrid) return;
    els.calTitle.textContent = calYear + " 年 " + (calMonth + 1) + " 月";
    els.calGrid.innerHTML = "";

    var openWeekdays = config.openWeekdays || [1, 2, 3, 4, 5];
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
      var isWeekend = openWeekdays.indexOf(dObj.getDay()) === -1;
      var isDayClosed = closedDatesCopyHas(dateStr);
      var confirmedList = findConfirmedBookingsOn(dateStr);
      var pendingList = findPendingBookingsOn(dateStr);
      var closedSlotCount = (closedSlotsCopy[dateStr] || []).length;

      var cell = document.createElement("button");
      cell.type = "button";
      cell.className = "cal-cell";
      if (isWeekend) cell.classList.add("weekend");
      if (isDayClosed) cell.classList.add("closed");
      if (dateStr === today) cell.classList.add("today");
      if (dateStr === selectedCalDate) cell.classList.add("selected");

      var num = document.createElement("span");
      num.className = "cal-num";
      num.textContent = day;
      cell.appendChild(num);

      var badges = document.createElement("div");
      badges.className = "cal-dots";

      if (isDayClosed) {
        var restTag = document.createElement("span");
        restTag.className = "cal-tag closed";
        restTag.textContent = "休";
        badges.appendChild(restTag);
      } else {
        if (confirmedList.length) {
          var cTag = document.createElement("span");
          cTag.className = "cal-tag confirmed";
          cTag.textContent = confirmedList.length + " 預約";
          badges.appendChild(cTag);
        }
        if (pendingList.length) {
          var pDot = document.createElement("span");
          pDot.className = "dot dot-pending";
          pDot.title = pendingList.length + " 筆待確認";
          badges.appendChild(pDot);
        }
        if (closedSlotCount > 0) {
          var sDot = document.createElement("span");
          sDot.className = "dot dot-closed";
          sDot.title = "已關閉 " + closedSlotCount + " 個時段";
          badges.appendChild(sDot);
        }
      }
      cell.appendChild(badges);

      (function (ds) {
        cell.addEventListener("click", function () {
          selectedCalDate = ds;
          renderCalendar();
          renderDayPanel();
        });
      })(dateStr);

      els.calGrid.appendChild(cell);
    }
  }

  function closedDatesCopyHas(dateStr) {
    return closedWorkingCopy.indexOf(dateStr) !== -1;
  }

  function renderDayPanel() {
    if (!els.dayPanel || !selectedCalDate) return;
    els.dayPanel.hidden = false;
    els.dayPanelTitle.textContent = NB.formatDate(selectedCalDate);

    var openWeekdays = config.openWeekdays || [1, 2, 3, 4, 5];
    var parts = selectedCalDate.split("-");
    var dObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    var isWeekend = openWeekdays.indexOf(dObj.getDay()) === -1;
    var isDayClosed = closedDatesCopyHas(selectedCalDate);
    var confirmedAll = findConfirmedBookingsOn(selectedCalDate);

    if (isDayClosed) {
      els.dayPanelSub.textContent = "目前狀態：整天已關閉（不接受預約）";
      els.toggleDayCloseBtn.textContent = "開放這一天";
      els.toggleDayCloseBtn.className = "small";
    } else if (isWeekend) {
      els.dayPanelSub.textContent = "週末（預設非營業日，仍可查看或關閉）";
      els.toggleDayCloseBtn.textContent = "關閉整天";
      els.toggleDayCloseBtn.className = "small danger";
    } else {
      els.dayPanelSub.textContent = confirmedAll.length
        ? "當日共有 " + confirmedAll.length + " 筆已確認預約"
        : "當日目前無已確認預約";
      els.toggleDayCloseBtn.textContent = "關閉整天";
      els.toggleDayCloseBtn.className = "small danger";
    }

    els.daySlotList.innerHTML = "";
    var slots = config.timeSlots || ["16:00", "17:00", "20:00"];
    slots.forEach(function (slot) {
      var row = document.createElement("div");
      row.className = "slot-row";

      var confirmedHere = findConfirmedBookingsOn(selectedCalDate, slot);
      var pendingHere = findPendingBookingsOn(selectedCalDate, slot);
      var slotClosed = isSlotClosed(selectedCalDate, slot);

      var timeEl = document.createElement("strong");
      timeEl.className = "slot-time";
      timeEl.textContent = slot;
      row.appendChild(timeEl);

      var info = document.createElement("div");
      info.className = "slot-info";

      if (confirmedHere.length) {
        row.classList.add("is-booked");
        var b = confirmedHere[0];
        var pill = document.createElement("span");
        pill.className = "badge badge-confirmed";
        pill.textContent = "已確認（已鎖定）";
        info.appendChild(pill);
        var txt = document.createElement("span");
        txt.className = "slot-detail";
        txt.textContent = (b.name || "客人") + "・" + (b.service || "") + "・" + NB.formatPrice(b.price_jpy);
        info.appendChild(txt);
      } else if (isDayClosed || slotClosed) {
        row.classList.add("is-closed");
        var cPill = document.createElement("span");
        cPill.className = "badge badge-cancelled";
        cPill.textContent = isDayClosed ? "整天已關閉" : "此時段已關閉";
        info.appendChild(cPill);
      } else {
        var oPill = document.createElement("span");
        oPill.className = "badge badge-open";
        oPill.textContent = "可預約";
        info.appendChild(oPill);
        if (pendingHere.length) {
          var pNote = document.createElement("span");
          pNote.className = "slot-detail";
          pNote.textContent = "待確認希望：" + pendingHere.map(function (p) { return p.name; }).join("、");
          info.appendChild(pNote);
        }
      }
      row.appendChild(info);

      var actionBtn = document.createElement("button");
      actionBtn.type = "button";
      actionBtn.className = "small";
      if (isDayClosed) {
        actionBtn.textContent = "整天已關閉";
        actionBtn.disabled = true;
      } else if (slotClosed) {
        actionBtn.textContent = "重新開放";
        actionBtn.addEventListener("click", function () {
          var next = Object.assign({}, closedSlotsCopy);
          next[selectedCalDate] = (next[selectedCalDate] || []).filter(function (s) { return s !== slot; });
          closedSlotsCopy = NB.saveLocalClosedSlots(next);
          renderCalendar();
          renderDayPanel();
          showCalMessage("已重新開放 " + NB.formatDate(selectedCalDate) + " " + slot + "。", "ok");
          autoSyncLocksToGithub();
        });
      } else {
        actionBtn.textContent = "關閉此時段";
        actionBtn.classList.add("danger");
        actionBtn.addEventListener("click", function () {
          var booked = findConfirmedBookingsOn(selectedCalDate, slot);
          if (booked.length) {
            showAlertModal(
              "此時段已有預約",
              NB.formatDate(selectedCalDate) + " " + slot + " 已有「" +
              (booked[0].name || "客人") + "」的已確認預約，無法關閉！"
            );
            return;
          }
          var next = Object.assign({}, closedSlotsCopy);
          var list = (next[selectedCalDate] || []).slice();
          if (list.indexOf(slot) === -1) list.push(slot);
          next[selectedCalDate] = list;
          closedSlotsCopy = NB.saveLocalClosedSlots(next);
          renderCalendar();
          renderDayPanel();
          showCalMessage("已關閉 " + NB.formatDate(selectedCalDate) + " " + slot + "。", "info");
          autoSyncLocksToGithub();
        });
      }
      row.appendChild(actionBtn);
      els.daySlotList.appendChild(row);
    });
  }

  els.toggleDayCloseBtn.addEventListener("click", function () {
    if (!selectedCalDate) return;
    if (closedDatesCopyHas(selectedCalDate)) {
      closedWorkingCopy = NB.saveLocalClosedDates(
        closedWorkingCopy.filter(function (d) { return d !== selectedCalDate; })
      );
      renderCalendar();
      renderDayPanel();
      showCalMessage("已重新開放 " + NB.formatDate(selectedCalDate) + "。", "ok");
      autoSyncLocksToGithub();
      return;
    }

    var bookedOnDay = findConfirmedBookingsOn(selectedCalDate);
    if (bookedOnDay.length) {
      var detail = bookedOnDay.map(function (b) {
        var s = getActiveSlot(b);
        return s.time + " " + (b.name || "客人");
      }).join("、");
      showAlertModal(
        "此時段已有預約",
        NB.formatDate(selectedCalDate) + " 已有已確認的預約（" + detail + "），無法關閉這一天！"
      );
      return;
    }

    closedWorkingCopy = NB.saveLocalClosedDates(closedWorkingCopy.concat(selectedCalDate));
    renderCalendar();
    renderDayPanel();
    showCalMessage("已關閉整天：" + NB.formatDate(selectedCalDate) + "。", "info");
    autoSyncLocksToGithub();
  });

  els.calPrev.addEventListener("click", function () {
    calMonth--;
    if (calMonth < 0) { calMonth = 11; calYear--; }
    renderCalendar();
  });
  els.calNext.addEventListener("click", function () {
    calMonth++;
    if (calMonth > 11) { calMonth = 0; calYear++; }
    renderCalendar();
  });
  els.calToday.addEventListener("click", function () {
    var t = new Date();
    calYear = t.getFullYear();
    calMonth = t.getMonth();
    selectedCalDate = NB.todayString();
    renderCalendar();
    renderDayPanel();
  });

  // ---------- 紀錄列表與 3 個時間選項 ----------
  function sortedRecords() {
    return NB.getRecords().slice().sort(function (a, b) {
      var sa = getActiveSlot(a);
      var sb = getActiveSlot(b);
      var ka = (sa.date || "9999-99-99") + " " + (sa.time || "");
      var kb = (sb.date || "9999-99-99") + " " + (sb.time || "");
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  }

  function renderStats() {
    var records = NB.getRecords();
    var today = NB.todayString();
    els.statTotal.textContent = records.length;
    els.statUpcoming.textContent = records.filter(function (r) {
      var s = getActiveSlot(r);
      return r.status === "已確認" && s.date >= today;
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
    function closeOverlay() {
      overlay.remove();
      document.removeEventListener("keydown", onKeyDown);
    }
    function onKeyDown(e) {
      if (e.key === "Escape") closeOverlay();
    }
    overlay.addEventListener("click", closeOverlay);
    document.addEventListener("keydown", onKeyDown);
    document.body.appendChild(overlay);
  }

  function updateRecordStatus(record, newStatus) {
    var all = NB.getRecords();
    var target = all.find(function (r) { return r.id === record.id; });
    if (!target) return;
    var active = getActiveSlot(target);

    if (newStatus === "已確認" && active.date && active.time) {
      var conflict = findConfirmedBookingsOn(active.date, active.time).filter(function (r) {
        return r.id !== target.id;
      });
      if (conflict.length) {
        showAlertModal(
          "此時段已有預約",
          NB.formatDate(active.date) + " " + active.time + " 已有「" +
          (conflict[0].name || "其他客人") + "」的已確認預約，請改選其他希望時間！"
        );
        renderRecords();
        return;
      }
      if (closedDatesCopyHas(active.date) || isSlotClosed(active.date, active.time)) {
        showAlertModal(
          "此時段已關閉",
          NB.formatDate(active.date) + " " + active.time + " 目前為關閉狀態，請先在行事曆重新開放或改選其他希望時間！"
        );
        renderRecords();
        return;
      }
    }

    target.status = newStatus;
    NB.saveRecords(all);
    recomputeBookedSlots();
    renderRecords();
    renderCalendar();
    renderDayPanel();

    syncActionToCloud("update_status", {
      id: target.id,
      status: newStatus,
      confirmed_date: active.date,
      confirmed_time: active.time
    }, "已更新狀態並同步至雲端。");
    autoSyncLocksToGithub();
  }

  function isPastInJst(record) {
    var active = getActiveSlot(record);
    if (!active.date) return false;
    var jst = NB.nowJst();
    if (active.date < jst.date) return true;
    if (active.date === jst.date && active.time && active.time <= jst.time) return true;
    return false;
  }

  function renderPastAndRevenue() {
    if (!els.pastList) return;
    var jst = NB.nowJst();
    if (els.jstClockNote) {
      els.jstClockNote.textContent = "目前日本時間：" + jst.date.replace(/-/g, "/") + " " + jst.time;
    }

    var completed = NB.getRecords().filter(function (r) {
      return r.status === "已完成";
    }).sort(function (a, b) {
      var sa = getActiveSlot(a);
      var sb = getActiveSlot(b);
      var ka = (sa.date || "0000-00-00") + " " + (sa.time || "");
      var kb = (sb.date || "0000-00-00") + " " + (sb.time || "");
      return ka > kb ? -1 : ka < kb ? 1 : 0;
    });

    var totalRev = 0;
    var monthRev = 0;
    var monthCount = 0;
    var byService = {};

    completed.forEach(function (r) {
      var price = Number(r.price_jpy || 0);
      totalRev += price;
      var slot = getActiveSlot(r);
      if (slot.date && slot.date.indexOf(jst.month) === 0) {
        monthRev += price;
        monthCount++;
      }
      var svc = r.service || "其他";
      if (!byService[svc]) byService[svc] = { revenue: 0, count: 0 };
      byService[svc].revenue += price;
      byService[svc].count += 1;
    });

    var avg = completed.length ? Math.round(totalRev / completed.length) : 0;
    els.revTotal.textContent = NB.formatPrice(totalRev);
    els.revMonth.textContent = NB.formatPrice(monthRev);
    els.revMonthLabel.textContent = jst.month.replace("-", " 年 ") + " 月收入（" + monthCount + " 筆）";
    els.revCount.textContent = completed.length + " 筆";
    els.revAvgLabel.textContent = "平均客單價 " + NB.formatPrice(avg);

    if (els.revBreakdown) {
      els.revBreakdown.innerHTML = "";
      var svcNames = Object.keys(byService).sort(function (a, b) {
        return byService[b].revenue - byService[a].revenue;
      });
      if (svcNames.length) {
        var heading = document.createElement("div");
        heading.className = "rev-subhead";
        heading.textContent = "各服務收入統計";
        els.revBreakdown.appendChild(heading);

        svcNames.forEach(function (svc) {
          var item = byService[svc];
          var pct = totalRev > 0 ? Math.round((item.revenue / totalRev) * 100) : 0;
          var line = document.createElement("div");
          line.className = "rev-bar-row";

          var metaRow = document.createElement("div");
          metaRow.className = "rev-bar-meta";
          var left = document.createElement("span");
          left.textContent = svc + "（" + item.count + " 筆）";
          var right = document.createElement("strong");
          right.textContent = NB.formatPrice(item.revenue) + "（" + pct + "%）";
          metaRow.appendChild(left);
          metaRow.appendChild(right);
          line.appendChild(metaRow);

          var track = document.createElement("div");
          track.className = "rev-bar-track";
          var fill = document.createElement("div");
          fill.className = "rev-bar-fill";
          fill.style.width = pct + "%";
          track.appendChild(fill);
          line.appendChild(track);

          els.revBreakdown.appendChild(line);
        });
      }
    }

    els.pastList.innerHTML = "";
    els.pastEmpty.hidden = completed.length > 0;

    completed.forEach(function (record) {
      var row = document.createElement("div");
      row.className = "record past-record";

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
      badge.className = "badge badge-done";
      badge.textContent = "已完成";
      title.appendChild(badge);
      main.appendChild(title);

      var slot = getActiveSlot(record);
      var meta = document.createElement("div");
      meta.className = "meta";
      meta.textContent =
        (record.service || "") + "・" + NB.formatPrice(record.price_jpy) +
        (slot.date ? "・" + NB.formatDate(slot.date) + " " + (slot.time || "") : "");
      main.appendChild(meta);

      if (record.note) {
        var noteMeta = document.createElement("div");
        noteMeta.className = "meta";
        noteMeta.textContent = "備註：" + record.note;
        main.appendChild(noteMeta);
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
        updateRecordStatus(record, select.value);
      });
      actions.appendChild(select);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "small danger";
      del.textContent = "刪除";
      del.addEventListener("click", function () {
        if (!confirm("確定刪除 " + (record.name || "") + " 這筆紀錄？")) return;
        NB.saveRecords(NB.getRecords().filter(function (r) { return r.id !== record.id; }));
        recomputeBookedSlots();
        renderRecords();
        renderCalendar();
        renderDayPanel();
        syncActionToCloud("delete", { id: record.id }, "已從雲端刪除該筆紀錄。");
        autoSyncLocksToGithub();
      });
      actions.appendChild(del);

      main.appendChild(actions);
      row.appendChild(main);
      els.pastList.appendChild(row);
    });
  }

  function renderRecords() {
    var keyword = els.search.value.trim().toLowerCase();
    var status = els.statusFilter.value;
    var records = sortedRecords().filter(function (r) {
      if (r.status === "已完成") return false;
      if (status && r.status !== status) return false;
      if (keyword) {
        var hay = [r.id, r.name, r.service, r.customer_email, r.preferred_date].join(" ").toLowerCase();
        if (hay.indexOf(keyword) === -1) return false;
      }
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
      var statusText = record.status || "待確認";
      badge.className = "badge " + (STATUS_CLASS[statusText] || "badge-pending");
      badge.textContent = statusText;
      title.appendChild(badge);
      if (record.status === "已確認" && isPastInJst(record)) {
        var overdueBadge = document.createElement("span");
        overdueBadge.className = "badge badge-overdue";
        overdueBadge.textContent = "已過預約時間（JST）";
        title.appendChild(overdueBadge);
      }
      main.appendChild(title);

      var meta = document.createElement("div");
      meta.className = "meta";
      meta.textContent =
        (record.service || "") + "・" + NB.formatPrice(record.price_jpy) +
        (record.customer_email ? "・" + record.customer_email : "");
      main.appendChild(meta);

      // 3 個希望時間選項（可點選決定要確認哪一個時段）
      var choices = getChoicesArray(record);
      var selectedIdx = getChoiceIndexFor(record);
      var hasAnyChoice = choices.some(function (c) { return c.date; });
      if (hasAnyChoice) {
        var choicesWrap = document.createElement("div");
        choicesWrap.className = "choice-options";

        choices.forEach(function (c, idx) {
          if (!c.date) return;
          var label = document.createElement("label");
          label.className = "choice-pill";
          if (idx === selectedIdx) label.classList.add("is-selected");

          var radio = document.createElement("input");
          radio.type = "radio";
          radio.name = "choice-" + record.id;
          radio.value = String(idx);
          radio.checked = idx === selectedIdx;

          radio.addEventListener("change", function () {
            setChoiceIndexFor(record.id, idx);
            if (record.status === "已確認") {
              updateRecordStatus(record, "已確認");
            } else {
              renderRecords();
            }
          });

          label.appendChild(radio);
          var textSpan = document.createElement("span");
          textSpan.textContent = "希望" + (idx + 1) + "：" + NB.formatDate(c.date) + " " + (c.time || "");
          label.appendChild(textSpan);

          if (c.date && c.time) {
            var otherBooked = findConfirmedBookingsOn(c.date, c.time).some(function (r) {
              return r.id !== record.id;
            });
            if (otherBooked) {
              var warn = document.createElement("em");
              warn.className = "pill-warn";
              warn.textContent = "已滿";
              label.appendChild(warn);
            } else if (closedDatesCopyHas(c.date) || isSlotClosed(c.date, c.time)) {
              var closedEm = document.createElement("em");
              closedEm.className = "pill-warn";
              closedEm.textContent = "休";
              label.appendChild(closedEm);
            }
          }
          choicesWrap.appendChild(label);
        });
        main.appendChild(choicesWrap);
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

      if (record.status === "待確認" && hasAnyChoice) {
        var confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = "small confirm-btn";
        confirmBtn.textContent = "確認此時段";
        confirmBtn.addEventListener("click", function () {
          updateRecordStatus(record, "已確認");
        });
        actions.appendChild(confirmBtn);
      } else if (record.status === "已確認" && isPastInJst(record)) {
        var doneBtn = document.createElement("button");
        doneBtn.type = "button";
        doneBtn.className = "small complete-btn";
        doneBtn.textContent = "標記已完成";
        doneBtn.addEventListener("click", function () {
          updateRecordStatus(record, "已完成");
        });
        actions.appendChild(doneBtn);
      }

      var select = document.createElement("select");
      STATUSES.forEach(function (s) {
        var opt = document.createElement("option");
        opt.value = s;
        opt.textContent = s;
        if (s === record.status) opt.selected = true;
        select.appendChild(opt);
      });
      select.addEventListener("change", function () {
        updateRecordStatus(record, select.value);
      });
      actions.appendChild(select);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "small danger";
      del.textContent = "刪除";
      del.addEventListener("click", function () {
        if (!confirm("確定刪除 " + (record.name || "") + " 這筆紀錄？")) return;
        NB.saveRecords(NB.getRecords().filter(function (r) { return r.id !== record.id; }));
        recomputeBookedSlots();
        renderRecords();
        renderCalendar();
        renderDayPanel();
        syncActionToCloud("delete", { id: record.id }, "已從雲端刪除該筆紀錄。");
        autoSyncLocksToGithub();
      });
      actions.appendChild(del);

      main.appendChild(actions);
      row.appendChild(main);
      els.list.appendChild(row);
    });

    renderStats();
    renderPastAndRevenue();
  }

  els.search.addEventListener("input", renderRecords);
  els.statusFilter.addEventListener("change", renderRecords);

  // ---------- 匯出 CSV & 解析 ----------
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
    renderCalendar();
    renderDayPanel();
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

  // ---------- GitHub 線上同步（closed-dates.json 含整天公休＋關閉時段＋已確認預約） ----------
  var GH_KEY = "nailBooking.githubSync.v1";
  var ghRepoInput = document.getElementById("ghRepo");
  var ghBranchInput = document.getElementById("ghBranch");
  var ghTokenInput = document.getElementById("ghToken");
  var ghSyncNote = document.getElementById("ghSyncNote");

  function loadGhConnection() {
    try {
      var raw = localStorage.getItem(GH_KEY);
      if (!raw) return { repo: "", branch: "main", token: "" };
      var saved = JSON.parse(raw);
      if (ghRepoInput) ghRepoInput.value = saved.repo || "";
      if (ghBranchInput) ghBranchInput.value = saved.branch || "main";
      if (ghTokenInput) ghTokenInput.value = saved.token || "";
      return {
        repo: saved.repo || "",
        branch: saved.branch || "main",
        token: saved.token || ""
      };
    } catch (e) {
      return { repo: "", branch: "main", token: "" };
    }
  }

  function saveGhConnection() {
    var conn = {
      repo: ghRepoInput ? ghRepoInput.value.trim() : "",
      branch: (ghBranchInput ? ghBranchInput.value.trim() : "") || "main",
      token: ghTokenInput ? ghTokenInput.value.trim() : ""
    };
    localStorage.setItem(GH_KEY, JSON.stringify(conn));
    return conn;
  }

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
    var getRes = await fetch(api + "?ref=" + encodeURIComponent(conn.branch), { headers: headers });
    if (getRes.ok) {
      sha = (await getRes.json()).sha || null;
    } else if (getRes.status !== 404) {
      throw new Error(path + " 讀取失敗（HTTP " + getRes.status + "）");
    }
    var body = { message: message, content: toBase64(content), branch: conn.branch };
    if (sha) body.sha = sha;
    var putRes = await fetch(api, {
      method: "PUT",
      headers: Object.assign({ "Content-Type": "application/json" }, headers),
      body: JSON.stringify(body)
    });
    if (!putRes.ok) {
      var detail = "";
      try { detail = (await putRes.json()).message || ""; } catch (e) { /* 忽略 */ }
      throw new Error(path + " 同步失敗（HTTP " + putRes.status + "）" + (detail ? "：" + detail : ""));
    }
  }

  function buildLocksJson() {
    return JSON.stringify({
      closedDates: closedWorkingCopy,
      closedSlots: closedSlotsCopy,
      bookedSlots: bookedSlotsCopy
    }, null, 2) + "\n";
  }

  async function syncLocksToGithub(manual) {
    var conn = manual ? saveGhConnection() : loadGhConnection();
    if (!/^[^/\s]+\/[^/\s]+$/.test(conn.repo) || !conn.token) {
      if (manual && ghSyncNote) ghSyncNote.textContent = "請先填寫 GitHub repo（owner/repo）與 Token。";
      return;
    }
    if (ghSyncNote) ghSyncNote.textContent = "正在同步鎖定時段到 GitHub…";
    try {
      await githubPutFile(conn, "closed-dates.json", buildLocksJson(), "Update schedule locks from admin page");
      if (ghSyncNote) {
        ghSyncNote.textContent = "已同步鎖定時段至 GitHub（約 1 分鐘後新客戶表單會同步鎖定）。";
      }
    } catch (err) {
      if (ghSyncNote) ghSyncNote.textContent = err.message || "GitHub 同步失敗。";
    }
  }

  function autoSyncLocksToGithub() {
    syncLocksToGithub(false);
  }

  loadGhConnection();
  document.getElementById("saveGhConnection").addEventListener("click", function () {
    saveGhConnection();
    ghSyncNote.textContent = "連線設定已儲存在這台裝置。";
  });
  document.getElementById("syncOnline").addEventListener("click", function () {
    syncLocksToGithub(true);
  });
  document.getElementById("downloadClosed").addEventListener("click", function () {
    NB.download("closed-dates.json", buildLocksJson(), "application/json");
  });

  // 初次載入合併 closed-dates.json
  NB.fetchScheduleLocks().then(function (locks) {
    if (!closedWorkingCopy.length && locks.closedDates.length) {
      closedWorkingCopy = NB.saveLocalClosedDates(locks.closedDates);
    }
    if (!Object.keys(closedSlotsCopy).length && Object.keys(locks.closedSlots).length) {
      closedSlotsCopy = NB.saveLocalClosedSlots(locks.closedSlots);
    }
    recomputeBookedSlots();
    renderCalendar();
    renderDayPanel();
  });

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
    recomputeBookedSlots();
    renderRecords();
    renderCalendar();
    renderDayPanel();
    if (!silent) showMessage("已從雲端同步 " + merged.length + " 筆紀錄。", "ok");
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
        recomputeBookedSlots();
        renderRecords();
        renderCalendar();
        renderDayPanel();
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

  document.getElementById("pullCloudTop").addEventListener("click", function () {
    pullFromCloud(false).catch(function (err) {
      showMessage("雲端載入失敗：" + (err.message || "請確認 Make 情境狀態。"), "error");
    });
  });

  (async function initAuth() {
    var saved = loadAuth();
    if (!config.cloudSyncWebhookUrl) {
      setLoggedInUI(true);
      recomputeBookedSlots();
      renderRecords();
      renderCalendar();
      renderDayPanel();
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