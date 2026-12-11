(function () {
  var EMAIL = "work.rehankamboh@gmail.com";
  var HOST = "Asia/Karachi";
  var state = {
    byDay: new Map(),
    months: [],
    month: 0,
    day: null,
    time: null,
    fmt: "12",
    stage: "date"
  };

  function pad(n) {
    return String(n).padStart(2, "0");
  }

  function localKey(ts) {
    var d = new Date(ts);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function pktDay(ts) {
    var parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: HOST,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    }).formatToParts(new Date(ts));
    var o = {};
    parts.forEach(function (part) {
      if (part.type !== "literal") o[part.type] = Number(part.value);
    });
    return o;
  }

  function buildSlots() {
    var now = Date.now();
    var map = new Map();
    var seen = {};
    for (var i = 0; i < 28; i++) {
      var day = pktDay(now + i * 86400000);
      var id = day.year + "-" + day.month + "-" + day.day;
      if (seen[id]) continue;
      seen[id] = true;
      for (var mins = 12 * 60; mins <= 20 * 60; mins += 30) {
        var utc = Date.UTC(day.year, day.month - 1, day.day, Math.floor(mins / 60) - 5, mins % 60, 0);
        if (utc <= now + 30 * 60 * 1000) continue;
        var key = localKey(utc);
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(utc);
      }
    }
    state.byDay = map;
    var keys = [...map.keys()].sort();
    var months = [];
    keys.forEach(function (key) {
      var ym = key.slice(0, 7);
      if (!months.length || months[months.length - 1] !== ym) months.push(ym);
    });
    state.months = months;
    state.month = 0;
    state.day = keys[0] || null;
    state.time = null;
    state.stage = state.day ? "time" : "date";
  }

  function monthLabel(ym) {
    var parts = ym.split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric"
    });
  }

  function dayTitle(ts) {
    return new Date(ts).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "long"
    });
  }

  function timeLabel(ts) {
    return new Date(ts).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: state.fmt === "12"
    });
  }

  function zoneName() {
    try {
      return (Intl.DateTimeFormat().resolvedOptions().timeZone || HOST).split("/").pop().replace(/_/g, " ");
    } catch (e) {
      return "your time zone";
    }
  }

  function deliver(name, email, note) {
    var when = dayTitle(state.time) + ", " + timeLabel(state.time);
    return fetch("/api/book", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name: name,
        email: email,
        note: note || "",
        startMs: state.time,
        website: ""
      })
    })
      .then(function (res) {
        return res.json().then(function (data) {
          return { status: res.status, data: data || {} };
        });
      })
      .then(function (result) {
        if (result.data && result.data.ok) {
          return {
            sent: true,
            meetLink: result.data.meetLink || "",
            via: "calendar"
          };
        }
        return formSubmitFallback(name, email, note, when).then(function (sent) {
          return { sent: sent, meetLink: "", via: "email" };
        });
      })
      .catch(function () {
        return formSubmitFallback(name, email, note, when).then(function (sent) {
          return { sent: sent, meetLink: "", via: "email" };
        });
      });
  }

  function formSubmitFallback(name, email, note, when) {
    return fetch("https://formsubmit.co/ajax/" + EMAIL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        _subject: "Call request — " + when,
        _template: "table",
        _captcha: "false",
        _replyto: email,
        Name: name,
        Email: email,
        Time: when + " (" + zoneName() + ")",
        Note: note || "—"
      })
    })
      .then(function (res) {
        return res.json();
      })
      .then(function (data) {
        return String(data && data.success) === "true";
      })
      .catch(function () {
        return false;
      });
  }

  function mailto(name, email, note) {
    var when = dayTitle(state.time) + ", " + timeLabel(state.time);
    var body = [
      "Name: " + name,
      "Email: " + email,
      "Time: " + when + " (" + zoneName() + ")",
      "Note: " + (note || "—")
    ].join("\n");
    return (
      "mailto:" +
      EMAIL +
      "?subject=" +
      encodeURIComponent("Call request — " + when) +
      "&body=" +
      encodeURIComponent(body)
    );
  }

  function el(html) {
    var wrap = document.createElement("div");
    wrap.innerHTML = html.trim();
    return wrap.firstElementChild;
  }

  function dialogHtml() {
    return (
      '<dialog class="bk" aria-labelledby="bk-title">' +
      '<div class="bk-panel" data-stage="date">' +
      '<div class="bk-grab" aria-hidden="true"><span></span></div>' +
      '<header class="bk-head">' +
      '<span class="bk-pic"><img src="assets/avatar.png" alt="" width="88" height="88"></span>' +
      '<div class="bk-ttl">' +
      '<p class="bk-kicker"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>Video call · 30 min</p>' +
      '<h2 id="bk-title">Book a call with Rehan</h2>' +
      "</div>" +
      '<button class="bk-x" type="button" data-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"></path></svg></button>' +
      "</header>" +
      '<ol class="bk-steps" aria-hidden="true"><li data-s="date"><b>01</b>Date</li><li data-s="time"><b>02</b>Time</li><li data-s="form"><b>03</b>Details</li></ol>' +
      '<div class="bk-body">' +
      '<section class="bk-pane bk-date">' +
      '<div class="bk-bar"><p class="bk-month"></p><div class="bk-navs">' +
      '<button type="button" class="bk-nav" data-prev aria-label="Previous month"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m15 6-6 6 6 6"></path></svg></button>' +
      '<button type="button" class="bk-nav" data-next aria-label="Next month"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m9 6 6 6-6 6"></path></svg></button>' +
      "</div></div>" +
      '<div class="bk-wd" aria-hidden="true"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>' +
      '<div class="bk-days"></div>' +
      "</section>" +
      '<section class="bk-pane bk-time">' +
      '<div class="bk-bar">' +
      '<button type="button" class="bk-nav bk-back" data-go="date" aria-label="Back to dates"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="m15 6-6 6 6 6"></path></svg></button>' +
      '<p class="bk-dayname">Pick a date</p>' +
      '<div class="bk-fmt" role="group" aria-label="Time format"><button type="button" data-fmt="12" aria-pressed="true">12h</button><button type="button" data-fmt="24" aria-pressed="false">24h</button></div>' +
      "</div>" +
      '<div class="bk-times"></div>' +
      '<p class="bk-tz"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>Times in <b></b></p>' +
      "</section>" +
      '<section class="bk-pane bk-details">' +
      '<div class="bk-sum"><div class="bk-pick"><span class="bk-pick-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"></rect><path d="M3 9.5h18M8 2.5v4M16 2.5v4"></path></svg></span><div><b data-when>—</b><span data-span>—</span></div><button type="button" class="bk-change" data-go="time">Change</button></div>' +
      '<ul class="bk-expect"><li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg>30 minutes</li>' +
      '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"></rect><path d="m3.5 6.5 8.5 6.5 8.5-6.5"></path></svg>I confirm the time by email</li>' +
      '<li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 6h16M4 12h10M4 18h7"></path></svg>Need another time? Just email me</li></ul></div>' +
      '<form class="bk-form" novalidate>' +
      '<label class="bk-field"><span>Your name</span><input name="name" autocomplete="name" required minlength="2" maxlength="80"></label>' +
      '<label class="bk-field"><span>Email</span><input name="email" type="email" autocomplete="email" required maxlength="254"></label>' +
      '<label class="bk-field"><span>What should we talk about? <i>Optional</i></span><textarea name="note" rows="3" maxlength="500" placeholder="A line or two about your project"></textarea><small data-count>0 / 500</small></label>' +
      '<div class="bk-hp" aria-hidden="true"><label>Leave this field empty <input name="website" tabindex="-1" autocomplete="off"></label></div>' +
      '<p class="bk-err" data-err role="alert" hidden></p>' +
      '<button type="submit" class="btn btn--primary btn--lg bk-submit">Request this time</button>' +
      '<p class="bk-fine">This books a 30-minute Google Meet and emails both of you.</p>' +
      "</form></section>" +
      '<section class="bk-pane bk-done">' +
      '<span class="bk-tick" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M20 6 9 17l-5-5"></path></svg></span>' +
      '<h3 id="bk-done-h" tabindex="-1">Request ready.</h3>' +
      '<p class="bk-done-when" data-done-when></p>' +
      '<p class="bk-done-note">Send the email and I’ll confirm this time. It goes to <b>' + EMAIL + "</b>.</p>" +
      '<div class="bk-done-acts"><a class="btn btn--primary btn--lg" data-mail href="#">Open email</a><button type="button" class="btn btn--ghost btn--lg" data-close>Close</button></div>' +
      "</section></div></div></dialog>"
    );
  }

  var dlg;
  var generation = 0;

  function q(sel) {
    return dlg.querySelector(sel);
  }

  function setStage(stage) {
    state.stage = stage;
    q(".bk-panel").setAttribute("data-stage", stage);
  }

  function paintDays() {
    var ym = state.months[state.month];
    var days = q(".bk-days");
    var month = q(".bk-month");
    if (!ym) {
      month.textContent = "No open times";
      days.innerHTML = '<p class="bk-empty">Email me and I’ll send you a time.</p>';
      return;
    }
    month.textContent = monthLabel(ym);
    q("[data-prev]").disabled = state.month === 0;
    q("[data-next]").disabled = state.month === state.months.length - 1;
    var parts = ym.split("-");
    var y = Number(parts[0]);
    var m = Number(parts[1]) - 1;
    var first = new Date(y, m, 1);
    var lead = (first.getDay() + 6) % 7;
    var count = new Date(y, m + 1, 0).getDate();
    var today = localKey(Date.now());
    var html = "";
    for (var i = 0; i < lead; i++) html += '<span class="bk-day blank"></span>';
    for (var d = 1; d <= count; d++) {
      var key = y + "-" + pad(m + 1) + "-" + pad(d);
      var avail = state.byDay.has(key);
      var cls = "bk-day" + (avail ? " avail" : "") + (key === today ? " today" : "");
      html +=
        '<button type="button" class="' +
        cls +
        '" data-day="' +
        key +
        '"' +
        (avail ? "" : " disabled") +
        (key === state.day ? ' aria-pressed="true"' : "") +
        ">" +
        d +
        "</button>";
    }
    days.innerHTML = html;
  }

  function paintTimes() {
    var name = q(".bk-dayname");
    var box = q(".bk-times");
    q(".bk-tz b").textContent = zoneName();
    if (!state.day || !state.byDay.has(state.day)) {
      name.textContent = "Pick a date";
      box.innerHTML = '<p class="bk-empty">Choose a day to see open times.</p>';
      return;
    }
    var list = state.byDay.get(state.day);
    name.textContent = dayTitle(list[0]);
    box.innerHTML = list
      .map(function (ts, i) {
        return (
          '<button type="button" class="bk-slot" data-time="' +
          ts +
          '" style="--i:' +
          i +
          '"' +
          (ts === state.time ? ' aria-pressed="true"' : "") +
          ">" +
          timeLabel(ts) +
          "</button>"
        );
      })
      .join("");
  }

  function paint() {
    paintDays();
    paintTimes();
    setStage(state.stage);
    if (state.time) {
      q("[data-when]").textContent = dayTitle(state.time);
      q("[data-span]").textContent = timeLabel(state.time) + " · " + zoneName();
    }
  }

  function showError(msg, field) {
    var err = q("[data-err]");
    err.hidden = !msg;
    err.textContent = msg || "";
    q(".bk-form").querySelectorAll("[aria-invalid]").forEach(function (node) {
      node.removeAttribute("aria-invalid");
    });
    if (field) {
      var input = q('.bk-form [name="' + field + '"]');
      if (input) input.setAttribute("aria-invalid", "true");
    }
  }

  function lockPage(on) {
    document.documentElement.classList.toggle("is-scroll-locked", on);
    var api = window.veraScroll;
    if (!api) return;
    if (on) api.pause();
    else api.resume();
  }

  function openDialog(topic) {
    generation += 1;
    buildSlots();
    var note = q('[name="note"]');
    if (topic && !note.value) note.value = topic;
    q("[data-count]").textContent = note.value.length + " / 500";
    showError("");
    paint();
    if (!dlg.open) dlg.showModal();
    if (window.veraCursor) window.veraCursor.lift();
    lockPage(true);
    requestAnimationFrame(function () {
      dlg.classList.add("in");
    });
  }

  function closeDialog() {
    if (!dlg.open) return;
    generation += 1;
    var mine = generation;
    dlg.classList.remove("in");
    window.setTimeout(function () {
      if (mine !== generation) return;
      if (dlg.open) dlg.close();
      if (location.hash === "#book") history.replaceState(null, "", location.pathname + location.search);
      lockPage(false);
    }, 320);
  }

  function mount() {
    dlg = el(dialogHtml());
    document.body.appendChild(dlg);
    dlg.addEventListener("click", function (event) {
      if (event.target === dlg) closeDialog();
      var day = event.target.closest("[data-day]");
      if (day && !day.disabled) {
        state.day = day.getAttribute("data-day");
        state.time = null;
        state.stage = "time";
        paint();
        return;
      }
      var slot = event.target.closest("[data-time]");
      if (slot) {
        state.time = Number(slot.getAttribute("data-time"));
        state.stage = "form";
        paint();
        q('[name="name"]').focus({ preventScroll: true });
        return;
      }
      if (event.target.closest("[data-prev]") && state.month > 0) {
        state.month -= 1;
        paintDays();
      }
      if (event.target.closest("[data-next]") && state.month < state.months.length - 1) {
        state.month += 1;
        paintDays();
      }
      var fmt = event.target.closest("[data-fmt]");
      if (fmt) {
        state.fmt = fmt.getAttribute("data-fmt");
        q("[data-fmt='12']").setAttribute("aria-pressed", state.fmt === "12" ? "true" : "false");
        q("[data-fmt='24']").setAttribute("aria-pressed", state.fmt === "24" ? "true" : "false");
        paintTimes();
        if (state.time) q("[data-span]").textContent = timeLabel(state.time) + " · " + zoneName();
      }
      var go = event.target.closest("[data-go]");
      if (go) {
        state.stage = go.getAttribute("data-go");
        setStage(state.stage);
      }
      if (event.target.closest("[data-close]")) closeDialog();
    });
    dlg.addEventListener("cancel", function (event) {
      event.preventDefault();
      closeDialog();
    });
    q('[name="note"]').addEventListener("input", function (event) {
      q("[data-count]").textContent = event.target.value.length + " / 500";
    });
    q(".bk-form").addEventListener("submit", function (event) {
      event.preventDefault();
      if (q('[name="website"]').value) return;
      var name = q('[name="name"]').value.trim();
      var email = q('[name="email"]').value.trim();
      var note = q('[name="note"]').value.trim();
      if (name.length < 2) return showError("Please enter your name.", "name");
      if (!q('[name="email"]').checkValidity() || !email) return showError("That email doesn’t look right.", "email");
      if (note.length > 500) return showError("Please keep the note under 500 characters.", "note");
      if (!state.time) return showError("Pick a time first.");
      var submitBtn = q(".bk-submit");
      if (submitBtn.disabled) return;
      submitBtn.disabled = true;
      deliver(name, email, note).then(function (result) {
        submitBtn.disabled = false;
        var sent = !!(result && result.sent);
        var meetLink = (result && result.meetLink) || "";
        var via = (result && result.via) || "email";
        var link = mailto(name, email, note);
        var mailBtn = q("[data-mail]");
        mailBtn.href = meetLink || link;
        var mailLabel = mailBtn.querySelector(".roll > span");
        var mailText = meetLink ? "Open Meet link" : "Open email";
        if (mailLabel) {
          mailLabel.textContent = mailText;
          mailLabel.dataset.text = mailText;
        }
        mailBtn.hidden = sent && !!meetLink;
        q("[data-done-when]").textContent = dayTitle(state.time) + " · " + timeLabel(state.time);
        q("#bk-done-h").textContent = meetLink ? "You’re booked." : sent ? "Request sent." : "Request ready.";
        q(".bk-done-note").textContent = meetLink
          ? "A Google Meet invite is on its way to both of you. Link: " + meetLink
          : sent
            ? "It’s on its way to " + EMAIL + ". I’ll confirm this time by email."
            : "The site could not send it. Open the email and press Send. It goes to " + EMAIL + ".";
        setStage("done");
        if (sent && via === "calendar") return;
        if (sent) return;
        var jump = document.createElement("a");
        jump.href = link;
        jump.hidden = true;
        dlg.appendChild(jump);
        jump.click();
        jump.remove();
      });
    });
  }

  function boot() {
    mount();
    document.addEventListener("click", function (event) {
      var trigger = event.target.closest("[data-book]");
      if (!trigger || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      var topic = trigger.getAttribute("data-topic") || "";
      openDialog(topic);
    });
    if (location.hash === "#book") openDialog("");
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
