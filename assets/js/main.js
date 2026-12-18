(function () {
  'use strict';

  var header = document.querySelector('.site-header');
  var menuBtn = document.querySelector('.menu-btn');
  var nav = document.getElementById('site-nav');

  // Footer year
  var year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();

  // Header border once the page scrolls
  function onScroll() {
    header.classList.toggle('is-scrolled', window.scrollY > 8);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mobile menu
  function setMenu(open) {
    header.setAttribute('data-open', String(open));
    menuBtn.setAttribute('aria-expanded', String(open));
  }
  menuBtn.addEventListener('click', function () {
    setMenu(menuBtn.getAttribute('aria-expanded') !== 'true');
  });
  nav.addEventListener('click', function (e) {
    if (e.target.closest('a')) setMenu(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && menuBtn.getAttribute('aria-expanded') === 'true') {
      setMenu(false);
      menuBtn.focus();
    }
  });

  // Mark the nav link for the section in view
  var links = Array.prototype.slice.call(nav.querySelectorAll('a[href^="#"]'));
  var targets = links
    .map(function (a) { return document.querySelector(a.getAttribute('href')); })
    .filter(Boolean);

  if ('IntersectionObserver' in window && targets.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        links.forEach(function (a) {
          if (a.getAttribute('href') === '#' + entry.target.id) {
            a.setAttribute('aria-current', 'true');
          } else {
            a.removeAttribute('aria-current');
          }
        });
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    targets.forEach(function (t) { io.observe(t); });
  }

  // Google Analytics events (same event names as the previous version of the site)
  function track(name, params) {
    if (typeof window.gtag === 'function') window.gtag('event', name, params);
  }
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-track]');
    if (!el) return;
    var params = {};
    if (el.dataset.category) params.event_category = el.dataset.category;
    if (el.dataset.label) params.event_label = el.dataset.label;
    if (el.dataset.cert) params.certificate_name = el.dataset.cert;
    track(el.dataset.track, params);
  });

  // Contact form: send in the page and report the result
  var form = document.getElementById('contact-form');
  if (form) {
    var status = form.querySelector('.form__status');
    var submit = form.querySelector('button[type="submit"]');

    form.addEventListener('submit', function (e) {
      if (!window.fetch || !window.FormData) return; // fall back to a normal post
      e.preventDefault();
      if (!validateContact()) return;

      submit.disabled = true;
      status.removeAttribute('data-state');
      status.textContent = 'Sending…';

      fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { Accept: 'application/json' }
      })
        .then(function (res) {
          if (!res.ok) throw new Error('Request failed with status ' + res.status);
          form.reset();
          status.textContent = 'Message sent. I will reply by email.';
          track('message_submit', { event_category: 'form', event_label: 'Send Me Form' });
        })
        .catch(function () {
          status.setAttribute('data-state', 'error');
          status.textContent = 'Your message was not sent. Check your connection and try again, or email mohannellore17@gmail.com.';
        })
        .then(function () {
          submit.disabled = false;
        });
    });
  }

  /* ------------------------------------------------------------------
     Interactive layer. Everything below is an enhancement: without
     JavaScript the page is still complete, and the controls stay hidden.
     ------------------------------------------------------------------ */
  var root = document.documentElement;
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function all(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector));
  }

  // Theme toggle (the saved or system theme was already applied before first paint)
  var themeBtn = document.querySelector('.theme-btn');
  function currentTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }
  function applyTheme(theme, save) {
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0B1220' : '#F4F6FA');
    if (themeBtn) {
      themeBtn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    }
    if (save) {
      try { localStorage.setItem('theme', theme); } catch (err) { /* storage can be blocked */ }
    }
  }
  if (themeBtn) {
    themeBtn.hidden = false;
    applyTheme(currentTheme(), false);
    themeBtn.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      applyTheme(next, true);
      track('theme_toggle', { event_category: 'engagement', event_label: next });
    });
  }

  // Reading progress bar under the header
  var bar = document.querySelector('.progress');
  if (bar) {
    var ticking = false;
    var updateProgress = function () {
      ticking = false;
      var max = root.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = 'scaleX(' + p + ')';
    };
    var requestProgress = function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(updateProgress);
      }
    };
    updateProgress();
    window.addEventListener('scroll', requestProgress, { passive: true });
    window.addEventListener('resize', requestProgress);
  }

  // Sections fade in as they scroll into view
  var revealEls = all('.reveal');
  if ('IntersectionObserver' in window && revealEls.length && !reduceMotion) {
    root.classList.add('reveal-ready');
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        revealIO.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    revealEls.forEach(function (el) { revealIO.observe(el); });
  }

  // The 30% and 25% results count up once, when they first scroll into view
  function countUp(el) {
    var end = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(end)) return;
    // Hold the final width so the text around the number does not shift while it counts.
    var width = el.getBoundingClientRect().width;
    el.style.display = 'inline-block';
    el.style.minWidth = width + 'px';
    var start = null;
    var duration = 900;
    function tick(now) {
      if (start === null) start = now;
      var k = Math.min(1, (now - start) / duration);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + '%';
      if (k < 1) window.requestAnimationFrame(tick);
    }
    el.textContent = '0%';
    window.requestAnimationFrame(tick);
  }
  var counters = all('[data-count]');
  if ('IntersectionObserver' in window && counters.length && !reduceMotion) {
    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        countIO.unobserve(entry.target);
        countUp(entry.target);
      });
    }, { threshold: 1 });
    counters.forEach(function (el) { countIO.observe(el); });
  }

  // Tabs (arrow keys, Home and End move between them). Returns the tabs and a function that selects one.
  function initTabs(root) {
    var tabs = all('[role="tab"]', root);
    var select = function (tab, focus) {
      tabs.forEach(function (t) {
        var on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach(function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var next = null;
        if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
        else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
        else if (e.key === 'Home') next = tabs[0];
        else if (e.key === 'End') next = tabs[tabs.length - 1];
        if (next) {
          e.preventDefault();
          select(next, true);
        }
      });
    });
    return { tabs: tabs, select: select };
  }

  // Pipeline explorer and quality-gate demo
  var lab = document.querySelector('.project__lab');
  if (lab) {
    lab.hidden = false;

    var tabCtl = initTabs(lab);
    var tabs = tabCtl.tabs;
    var selectTab = tabCtl.select;

    // Pipeline steps
    var stepBtns = all('.step', lab);
    var diagramNodes = all('.project__thumb [data-step]');
    var detail = document.getElementById('step-detail');
    var prevBtn = lab.querySelector('[data-dir="-1"]');
    var nextBtn = lab.querySelector('[data-dir="1"]');

    var showStep = function (index, fromUser) {
      index = Math.max(0, Math.min(stepBtns.length - 1, index));
      stepBtns.forEach(function (btn, k) {
        if (k === index) btn.setAttribute('aria-current', 'step');
        else btn.removeAttribute('aria-current');
      });
      diagramNodes.forEach(function (node) {
        node.classList.toggle('is-on', Number(node.getAttribute('data-step')) === index);
      });
      var source = lab.querySelector('[data-step-text="' + index + '"]');
      detail.innerHTML = source ? source.innerHTML : '';
      prevBtn.disabled = index === 0;
      nextBtn.disabled = index === stepBtns.length - 1;
      lab.setAttribute('data-step', String(index));
      if (fromUser) {
        track('pipeline_step', {
          event_category: 'engagement',
          event_label: stepBtns[index].textContent.replace(/^\d+/, '')
        });
      }
    };
    var currentStep = function () { return Number(lab.getAttribute('data-step')) || 0; };

    stepBtns.forEach(function (btn, k) {
      btn.addEventListener('click', function () { showStep(k, true); });
    });
    prevBtn.addEventListener('click', function () { showStep(currentStep() - 1, true); });
    nextBtn.addEventListener('click', function () { showStep(currentStep() + 1, true); });

    // Clicking a box in the diagram jumps to that step (the buttons are the keyboard route)
    var owner = lab.closest('.project');
    var thumb = owner ? owner.querySelector('.project__thumb') : null;
    if (thumb) {
      thumb.addEventListener('click', function (e) {
        var node = e.target.closest ? e.target.closest('[data-step]') : null;
        if (!node) return;
        selectTab(tabs[0], false);
        showStep(Number(node.getAttribute('data-step')), true);
        lab.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    }
    showStep(0, false);

    // Quality-gate demo: made-up rows, three rules, a gate that blocks the load
    var SAMPLE = [
      { id: 1, date: '2025-01-05', city: 'Hyderabad', aqi: 112 },
      { id: 2, date: '2025-01-05', city: 'Delhi', aqi: 287 },
      { id: 3, date: '2025-01-06', city: 'Mumbai', aqi: 96 },
      { id: 4, date: '2025-01-06', city: 'Mumbai', aqi: 96 },
      { id: 5, date: '2025-01-07', city: 'Chennai', aqi: -45 },
      { id: 6, date: '2025-02-30', city: 'Delhi', aqi: 201 },
      { id: 7, date: '2025-01-08', city: 'Bengaluru', aqi: 78 },
      { id: 8, date: '2025-01-09', city: 'Hyderabad', aqi: 104 }
    ];

    var gateBody = document.getElementById('gate-rows');
    var gateChecks = all('#gate-checks .check');
    var verdict = document.getElementById('gate-verdict');
    var runBtn = document.getElementById('gate-run');
    var fixBtn = document.getElementById('gate-fix');
    var resetBtn = document.getElementById('gate-reset');
    var rows = SAMPLE.slice();
    var result = null;

    var isRealDate = function (text) {
      var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
      if (!m) return false;
      var y = Number(m[1]);
      var mo = Number(m[2]);
      var d = Number(m[3]);
      var dt = new Date(Date.UTC(y, mo - 1, d));
      return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
    };

    var evaluate = function (list) {
      var seen = {};
      var flags = {};
      var counts = { duplicates: 0, negative: 0, dates: 0 };
      var failing = 0;
      list.forEach(function (r) {
        var f = [];
        var key = r.date + '|' + r.city + '|' + r.aqi;
        if (seen[key]) { f.push('duplicate row'); counts.duplicates++; } else { seen[key] = true; }
        if (r.aqi < 0) { f.push('negative AQI'); counts.negative++; }
        if (!isRealDate(r.date)) { f.push('invalid date'); counts.dates++; }
        if (f.length) failing++;
        flags[r.id] = f;
      });
      return { flags: flags, counts: counts, failing: failing };
    };

    var setVerdict = function (state, text) {
      verdict.setAttribute('data-state', state);
      verdict.textContent = text;
    };

    var renderGate = function () {
      gateBody.textContent = '';
      rows.forEach(function (r) {
        var tr = document.createElement('tr');
        var flags = result ? result.flags[r.id] : null;
        if (flags && flags.length) tr.className = 'is-bad';

        var th = document.createElement('th');
        th.scope = 'row';
        th.textContent = r.id;
        tr.appendChild(th);

        [r.date, r.city].forEach(function (value) {
          var td = document.createElement('td');
          td.textContent = value;
          tr.appendChild(td);
        });

        var aqi = document.createElement('td');
        aqi.className = 'num';
        aqi.textContent = r.aqi;
        tr.appendChild(aqi);

        var out = document.createElement('td');
        if (!flags) {
          out.textContent = 'Not checked';
        } else if (!flags.length) {
          out.textContent = 'OK';
        } else {
          flags.forEach(function (name, k) {
            var tag = document.createElement('span');
            tag.className = 'flag';
            tag.textContent = name;
            if (k) out.appendChild(document.createTextNode(' '));
            out.appendChild(tag);
          });
        }
        tr.appendChild(out);
        gateBody.appendChild(tr);
      });

      gateChecks.forEach(function (li) {
        var res = li.querySelector('.check__res');
        if (!result) {
          li.setAttribute('data-state', 'idle');
          res.textContent = 'Not run';
          return;
        }
        var n = result.counts[li.getAttribute('data-check')];
        li.setAttribute('data-state', n ? 'fail' : 'pass');
        res.textContent = n ? 'Fail (' + n + ')' : 'Pass';
      });

      fixBtn.disabled = !(result && result.failing);
    };

    runBtn.addEventListener('click', function () {
      result = evaluate(rows);
      renderGate();
      if (result.failing) {
        setVerdict('fail', 'Quality gate failed: ' + result.failing + (result.failing === 1 ? ' row breaks' : ' rows break') +
          ' the rules, so the load to BigQuery is blocked.');
      } else {
        setVerdict('pass', 'Quality gate passed: every row follows the rules, so the load to BigQuery can go ahead.');
      }
      track('quality_gate_run', { event_category: 'engagement', event_label: result.failing ? 'failed' : 'passed' });
    });

    fixBtn.addEventListener('click', function () {
      if (!result) return;
      var flags = result.flags;
      rows = rows.filter(function (r) { return !flags[r.id].length; });
      result = null;
      renderGate();
      setVerdict('idle', 'Failing rows removed. Run the quality check again before loading.');
      runBtn.focus();
    });

    resetBtn.addEventListener('click', function () {
      rows = SAMPLE.slice();
      result = null;
      renderGate();
      setVerdict('idle', 'Press Run quality check to test these rows.');
    });

    renderGate();
  }

  // Banking platform: step explorer and incremental-load demo
  var bankLab = document.querySelector('[data-lab="bank"]');
  if (bankLab) {
    bankLab.hidden = false;
    var bankTabs = initTabs(bankLab);

    // Platform steps
    var bStepBtns = all('.step', bankLab);
    var bThumb = bankLab.closest('.project').querySelector('.project__thumb');
    var bNodes = all('[data-bstep]', bThumb);
    var bDetail = bankLab.querySelector('[data-bank-detail]');
    var bPrev = bankLab.querySelector('[data-bdir="-1"]');
    var bNext = bankLab.querySelector('[data-bdir="1"]');
    var bCurrent = 0;

    var showBankStep = function (index, fromUser) {
      index = Math.max(0, Math.min(bStepBtns.length - 1, index));
      bCurrent = index;
      bStepBtns.forEach(function (btn, k) {
        if (k === index) btn.setAttribute('aria-current', 'step');
        else btn.removeAttribute('aria-current');
      });
      bNodes.forEach(function (node) {
        node.classList.toggle('is-on', Number(node.getAttribute('data-bstep')) === index);
      });
      var source = bankLab.querySelector('[data-bstep-text="' + index + '"]');
      bDetail.innerHTML = source ? source.innerHTML : '';
      bPrev.disabled = index === 0;
      bNext.disabled = index === bStepBtns.length - 1;
      if (fromUser) {
        track('banking_step', {
          event_category: 'engagement',
          event_label: bStepBtns[index].textContent.replace(/^\d+/, '')
        });
      }
    };

    bStepBtns.forEach(function (btn, k) {
      btn.addEventListener('click', function () { showBankStep(k, true); });
    });
    bPrev.addEventListener('click', function () { showBankStep(bCurrent - 1, true); });
    bNext.addEventListener('click', function () { showBankStep(bCurrent + 1, true); });

    // Clicking a box in the diagram jumps to that step (the buttons are the keyboard route)
    bThumb.addEventListener('click', function (e) {
      var node = e.target.closest ? e.target.closest('[data-bstep]') : null;
      if (!node) return;
      bankTabs.select(bankTabs.tabs[0], false);
      showBankStep(Number(node.getAttribute('data-bstep')), true);
      bankLab.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
    });
    showBankStep(0, false);

    // Incremental-load demo: made-up customers, a watermark, and a run that can fail
    var BATCHES = [
      [
        { id: 1, name: 'Amit', kyc: 'PENDING' },
        { id: 2, name: 'Priya', kyc: 'VERIFIED' },
        { id: 3, name: 'Rahul', kyc: 'PENDING' },
        { id: 4, name: 'Neha', kyc: 'VERIFIED' }
      ],
      [
        { id: 5, name: 'Suresh', kyc: 'PENDING' },
        { id: 1, name: 'Amit', kyc: 'VERIFIED' }
      ],
      [
        { id: 6, name: 'Kiran', kyc: 'VERIFIED' },
        { id: 3, name: 'Rahul', kyc: 'VERIFIED' }
      ]
    ];

    var cdc = function (name) { return bankLab.querySelector('[data-cdc="' + name + '"]'); };
    var cdcWatermark = cdc('watermark');
    var cdcFileCount = cdc('filecount');
    var cdcRows = cdc('rows');
    var cdcFiles = cdc('files');
    var cdcMessage = cdc('message');
    var cdcAdd = cdc('add');
    var cdcRun = cdc('run');
    var cdcFail = cdc('fail');
    var cdcReset = cdc('reset');
    var cdcState = null;

    var plural = function (n, one, many) { return n + ' ' + (n === 1 ? one : many); };

    // Write a batch into the "Cloud SQL" table: new IDs are inserted, known IDs are updated.
    // Returns how many rows were new and how many were updated.
    var applyBatch = function (state, batch) {
      var added = 0;
      var changed = 0;
      batch.forEach(function (change) {
        var existing = null;
        state.rows.forEach(function (r) { if (r.id === change.id) existing = r; });
        if (existing) {
          existing.kyc = change.kyc;
          existing.updated = state.day;
          changed++;
        } else {
          state.rows.push({ id: change.id, name: change.name, kyc: change.kyc, updated: state.day });
          added++;
        }
      });
      state.rows.sort(function (a, b) { return a.id - b.id; });
      return { added: added, changed: changed };
    };

    var freshCdcState = function () {
      var state = { day: 1, watermark: 0, batches: 1, rows: [], files: [], failNext: false };
      applyBatch(state, BATCHES[0]);
      return state;
    };

    var setCdcMessage = function (kind, text) {
      cdcMessage.setAttribute('data-state', kind);
      cdcMessage.textContent = text;
    };

    var renderCdc = function () {
      var state = cdcState;
      cdcWatermark.textContent = state.watermark ? 'Day ' + state.watermark : 'Not set yet';
      cdcFileCount.textContent = plural(state.files.length, 'file', 'files');

      cdcRows.textContent = '';
      state.rows.forEach(function (r) {
        var next = r.updated > state.watermark;
        var tr = document.createElement('tr');
        if (next) tr.className = 'is-next';

        var th = document.createElement('th');
        th.scope = 'row';
        th.textContent = r.id;
        tr.appendChild(th);

        [['Name', r.name], ['KYC status', r.kyc], ['Updated', 'Day ' + r.updated]].forEach(function (cell) {
          var td = document.createElement('td');
          td.setAttribute('data-label', cell[0]);
          td.textContent = cell[1];
          tr.appendChild(td);
        });

        var last = document.createElement('td');
        last.setAttribute('data-label', 'Next load');
        var badge = document.createElement('span');
        badge.className = 'cdc__badge';
        badge.setAttribute('data-state', next ? 'next' : 'done');
        badge.textContent = next ? 'Will load' : 'Already loaded';
        last.appendChild(badge);
        tr.appendChild(last);
        cdcRows.appendChild(tr);
      });

      cdcFiles.textContent = '';
      if (!state.files.length) {
        var empty = document.createElement('li');
        empty.className = 'is-empty';
        empty.textContent = 'No files yet';
        cdcFiles.appendChild(empty);
      }
      state.files.forEach(function (f) {
        var li = document.createElement('li');
        li.textContent = 'ingestion_date=Day ' + f.day + ' · ' + plural(f.rows, 'row', 'rows');
        cdcFiles.appendChild(li);
      });

      var allAdded = state.batches >= BATCHES.length;
      cdcAdd.disabled = allAdded;
      cdcAdd.textContent = allAdded ? 'All 3 batches added' : 'Add batch ' + (state.batches + 1) + ' to Cloud SQL';
      cdcFail.setAttribute('aria-pressed', String(state.failNext));
    };

    var resetCdc = function () {
      cdcState = freshCdcState();
      renderCdc();
      setCdcMessage('idle', 'Batch 1 is in Cloud SQL and no watermark is set yet. Press Run load to do the first load.');
    };

    cdcAdd.addEventListener('click', function () {
      var state = cdcState;
      if (state.batches >= BATCHES.length) return;
      state.day++;
      var result = applyBatch(state, BATCHES[state.batches]);
      state.batches++;
      renderCdc();
      setCdcMessage('idle', 'Day ' + state.day + ': batch ' + state.batches + ' was written to Cloud SQL (' +
        plural(result.added, 'new customer', 'new customers') + ', ' +
        plural(result.changed, 'updated customer', 'updated customers') + '). These rows are newer than the watermark, so the next load will read them.');
      track('banking_load_demo', { event_category: 'engagement', event_label: 'add_batch' });
    });

    cdcFail.addEventListener('click', function () {
      cdcState.failNext = !cdcState.failNext;
      renderCdc();
      setCdcMessage('idle', cdcState.failNext
        ? 'The next load will fail, like a Cloud SQL instance that is stopped. Press Run load.'
        : 'The next load will run normally.');
      track('banking_load_demo', { event_category: 'engagement', event_label: 'toggle_failure' });
    });

    cdcRun.addEventListener('click', function () {
      var state = cdcState;
      if (state.failNext) {
        state.failNext = false;
        renderCdc();
        setCdcMessage('fail', 'The load failed: Cloud SQL could not be reached, for example because the instance is stopped. No data was read and the watermark stayed at ' +
          (state.watermark ? 'Day ' + state.watermark : 'not set') + ', so no change is skipped. Fix the problem and run the load again.');
        track('banking_load_demo', { event_category: 'engagement', event_label: 'run_failed' });
        return;
      }

      var before = state.watermark;
      var changed = state.rows.filter(function (r) { return r.updated > before; });
      if (!changed.length) {
        setCdcMessage('idle', 'Nothing has changed since the last successful load (Day ' + before + '), so no file is written.');
        track('banking_load_demo', { event_category: 'engagement', event_label: 'run_nothing' });
        return;
      }

      state.files.push({ day: state.day, rows: changed.length });
      state.watermark = state.day;
      renderCdc();
      setCdcMessage('pass', (before
        ? 'Loaded ' + plural(changed.length, 'changed row', 'changed rows') + ' (updated after Day ' + before + ') and saved them to Cloud Storage.'
        : 'First load: no watermark was set, so all ' + plural(changed.length, 'row', 'rows') + ' were read and saved to Cloud Storage.') +
        ' The watermark moved to Day ' + state.day + ' only after the load succeeded.');
      track('banking_load_demo', { event_category: 'engagement', event_label: 'run_success' });
    });

    cdcReset.addEventListener('click', function () {
      resetCdc();
      track('banking_load_demo', { event_category: 'engagement', event_label: 'reset' });
    });

    resetCdc();
  }

  /* ------------------------------------------------------------------
     Whole-page interactions: hero numbers, skills explorer, CGPA bars,
     experience detail, contact helpers, back to top.
     ------------------------------------------------------------------ */

  // Hero numbers count up once, when they scroll into view (the final numbers are already in the HTML)
  var glance = document.querySelector('.glance');
  if (glance && 'IntersectionObserver' in window && !reduceMotion) {
    var glanceIO = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      glanceIO.disconnect();
      all('[data-glance]', glance).forEach(function (el) {
        var end = parseInt(el.getAttribute('data-glance'), 10);
        var suffix = el.getAttribute('data-suffix') || '';
        if (isNaN(end)) return;
        var width = el.getBoundingClientRect().width;
        el.style.display = 'inline-block';
        el.style.minWidth = width + 'px';
        var start = null;
        var tick = function (now) {
          if (start === null) start = now;
          var k = Math.min(1, (now - start) / 900);
          el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3))) + suffix;
          if (k < 1) window.requestAnimationFrame(tick);
        };
        el.textContent = '0' + suffix;
        window.requestAnimationFrame(tick);
      });
    }, { threshold: 0.6 });
    glanceIO.observe(glance);
  }

  // Skills explorer: filter by project, select a skill to see where I used it
  var facts = document.querySelector('.facts');
  var skillBar = document.querySelector('.skillbar');
  var skillNote = document.getElementById('skill-note');
  if (facts && skillBar && skillNote) {
    var WHERE = {
      aq: { label: 'the air-quality pipeline', short: 'Air-quality pipeline', href: '#project-airquality' },
      bank: { label: 'the banking platform', short: 'Banking platform', href: '#project-banking' },
      intern: { label: 'my internship', short: 'Internship', href: '#internship' }
    };
    var DEFAULT_NOTE = 'Pick a project to filter the skills, or select a skill to see where I used it.';
    var skillFilter = 'all';
    var picked = null;
    var chips = [];

    all('li[data-note]', facts).forEach(function (li) {
      var name = li.textContent.trim();
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = name;
      li.textContent = '';
      li.appendChild(btn);
      var chip = {
        li: li,
        btn: btn,
        name: name,
        uses: li.getAttribute('data-uses').split(' ').filter(Boolean),
        note: li.getAttribute('data-note')
      };
      chips.push(chip);
      btn.addEventListener('click', function () {
        picked = picked === chip ? null : chip;
        if (picked) track('skill_select', { event_category: 'engagement', event_label: name });
        renderSkills();
      });
    });

    var renderSkills = function () {
      chips.forEach(function (c) {
        var match = skillFilter === 'all' || c.uses.indexOf(skillFilter) !== -1;
        c.li.setAttribute('data-dim', match ? 'false' : 'true');
        c.btn.setAttribute('aria-pressed', String(picked === c));
      });
      all('[data-skill-filter]', skillBar).forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.getAttribute('data-skill-filter') === skillFilter));
      });

      skillNote.textContent = '';
      if (picked) {
        var strong = document.createElement('strong');
        strong.textContent = picked.name + '. ';
        skillNote.appendChild(strong);
        skillNote.appendChild(document.createTextNode(picked.note));
        if (picked.uses.length) {
          var links = document.createElement('span');
          links.className = 'skillnote__links';
          links.appendChild(document.createTextNode('See: '));
          picked.uses.forEach(function (u, i) {
            if (i) links.appendChild(document.createTextNode(', '));
            var a = document.createElement('a');
            a.href = WHERE[u].href;
            a.textContent = WHERE[u].short;
            links.appendChild(a);
          });
          skillNote.appendChild(links);
        }
      } else if (skillFilter !== 'all') {
        var count = chips.filter(function (c) { return c.uses.indexOf(skillFilter) !== -1; }).length;
        skillNote.textContent = count + ' of the skills above were used in ' + WHERE[skillFilter].label + '. Select one to see how.';
      } else {
        skillNote.textContent = DEFAULT_NOTE;
      }
    };

    all('[data-skill-filter]', skillBar).forEach(function (b) {
      b.addEventListener('click', function () {
        skillFilter = b.getAttribute('data-skill-filter');
        if (picked && skillFilter !== 'all' && picked.uses.indexOf(skillFilter) === -1) picked = null;
        track('skill_filter', { event_category: 'engagement', event_label: skillFilter });
        renderSkills();
      });
    });

    facts.classList.add('facts--live');
    skillBar.hidden = false;
    skillNote.hidden = false;
    renderSkills();
  }

  // Education: a bar under each CGPA that fills in when the table scrolls into view
  var cgpaCells = all('td[data-label="CGPA"]');
  if (cgpaCells.length) {
    var eduTable = cgpaCells[0].closest('table');
    cgpaCells.forEach(function (td) {
      var v = parseFloat(td.textContent);
      if (isNaN(v)) return;
      var bar = document.createElement('span');
      bar.className = 'cgpa';
      bar.setAttribute('aria-hidden', 'true');
      var fill = document.createElement('i');
      fill.style.setProperty('--w', Math.max(0, Math.min(100, Math.round(v * 100) / 10)) + '%');
      bar.appendChild(fill);
      td.appendChild(bar);
    });
    if ('IntersectionObserver' in window && !reduceMotion) {
      var eduIO = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        eduIO.disconnect();
        eduTable.classList.add('bars-in');
      }, { threshold: 0.4 });
      eduIO.observe(eduTable);
    } else {
      eduTable.classList.add('bars-in');
    }
  }

  // Experience: count opens of the project detail, and open every detail before printing
  all('.more').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) track('experience_detail', { event_category: 'engagement', event_label: 'Water Quality Analysis' });
    });
  });
  window.addEventListener('beforeprint', function () {
    all('.more').forEach(function (d) { d.open = true; });
  });

  // Contact: field checks that explain what is wrong next to the field
  function fieldMessage(f) {
    var v = f.value.trim();
    if (!v) {
      if (f.name === 'name') return 'Enter your name.';
      if (f.name === 'email') return 'Enter your email address.';
      return 'Write a message.';
    }
    if (f.name === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter a valid email address, like name@example.com.';
    return '';
  }
  function setFieldError(f, msg) {
    var id = f.id + '-err';
    var el = document.getElementById(id);
    if (msg) {
      if (!el) {
        el = document.createElement('p');
        el.id = id;
        el.className = 'field__error';
        f.parentNode.appendChild(el);
      }
      el.textContent = msg;
      f.setAttribute('aria-invalid', 'true');
      f.setAttribute('aria-describedby', id);
    } else {
      if (el) el.parentNode.removeChild(el);
      f.removeAttribute('aria-invalid');
      f.removeAttribute('aria-describedby');
    }
  }
  function validateContact() {
    var formEl = document.getElementById('contact-form');
    var statusEl = formEl ? formEl.querySelector('.form__status') : null;
    var firstBad = null;
    all('#f-name, #f-email, #f-message', formEl).forEach(function (f) {
      var msg = fieldMessage(f);
      setFieldError(f, msg);
      if (msg && !firstBad) firstBad = f;
    });
    if (firstBad) {
      statusEl.setAttribute('data-state', 'error');
      statusEl.textContent = 'Check the fields marked above.';
      firstBad.focus();
      return false;
    }
    return true;
  }
  if (form && window.fetch && window.FormData) {
    form.noValidate = true;
    all('#f-name, #f-email, #f-message', form).forEach(function (f) {
      f.addEventListener('blur', function () {
        if (f.value.trim() || f.hasAttribute('aria-invalid')) setFieldError(f, fieldMessage(f));
      });
      f.addEventListener('input', function () {
        if (f.hasAttribute('aria-invalid')) setFieldError(f, fieldMessage(f));
      });
    });
  }

  // Contact: starter lines for the message
  var starters = document.querySelector('.starters');
  var messageBox = document.getElementById('f-message');
  if (starters && messageBox) {
    var STARTERS = {
      role: "Hi Mohan, I'm reaching out about an entry-level data engineer or data analyst role on our team. ",
      project: 'Hi Mohan, I looked at your projects and have a question about ',
      hello: 'Hi Mohan, '
    };
    var isStarter = function (v) {
      return Object.keys(STARTERS).some(function (k) { return STARTERS[k] === v; });
    };
    all('[data-starter]', starters).forEach(function (b) {
      b.addEventListener('click', function () {
        if (!messageBox.value.trim() || isStarter(messageBox.value)) {
          messageBox.value = STARTERS[b.getAttribute('data-starter')];
          if (messageBox.hasAttribute('aria-invalid')) setFieldError(messageBox, '');
        }
        messageBox.focus();
        messageBox.setSelectionRange(messageBox.value.length, messageBox.value.length);
        track('message_starter', { event_category: 'form', event_label: b.getAttribute('data-starter') });
      });
    });
    starters.hidden = false;
  }

  // Contact: local time in Hyderabad
  var clockHost = document.querySelector('[data-localtime]');
  if (clockHost && window.Intl && Intl.DateTimeFormat) {
    try {
      var clockFmt = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: clockHost.getAttribute('data-localtime') });
      var clockEl = document.createElement('span');
      clockEl.className = 'localtime';
      clockHost.appendChild(clockEl);
      var tickClock = function () {
        clockEl.textContent = 'Local time ' + clockFmt.format(new Date()).toUpperCase() + ' (IST)';
      };
      tickClock();
      window.setInterval(tickClock, 30000);
    } catch (err) {}
  }

  // Back to top, shown once the page has scrolled a long way
  var toTop = document.createElement('button');
  toTop.type = 'button';
  toTop.className = 'to-top';
  toTop.hidden = true;
  toTop.setAttribute('aria-label', 'Back to top');
  toTop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
  document.body.appendChild(toTop);
  var toTopTicking = false;
  var updateToTop = function () {
    toTopTicking = false;
    // Hidden near the top, and again at the very bottom where the footer has its own link
    var y = window.pageYOffset || document.documentElement.scrollTop;
    var nearBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 140;
    toTop.hidden = y < 900 || nearBottom;
  };
  window.addEventListener('scroll', function () {
    if (toTopTicking) return;
    toTopTicking = true;
    window.requestAnimationFrame(updateToTop);
  }, { passive: true });
  toTop.addEventListener('click', function () {
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    var h1 = document.getElementById('name');
    if (h1) {
      h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
    }
    track('back_to_top', { event_category: 'engagement', event_label: 'Floating button' });
  });
  updateToTop();

  /* ------------------------------------------------------------------
     Hero stage: a pipeline you can run, plus pointer effects and the side rail.
     ------------------------------------------------------------------ */
  var canHover = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);

  var flow = document.querySelector('[data-flow]');
  var flowCanvas = flow ? flow.querySelector('.flow__canvas') : null;
  var flowCtx = flowCanvas && flowCanvas.getContext ? flowCanvas.getContext('2d') : null;
  if (flow && flowCtx) {
    (function () {
      var ctx = flowCtx;
      var stage = flow.querySelector('.flow__stage');
      var nodes = all('.flow__node', flow);
      var dots = all('.flow__dot', flow);
      var runBtn = flow.querySelector('[data-flow-run]');
      var badBtn = flow.querySelector('[data-flow-bad]');
      var tip = document.getElementById('flow-tip');
      var logEl = flow.querySelector('.flow__log');
      var TIPS = [
        'Raw CSV. A CSV of daily city air-quality readings in Cloud Storage. The data is synthetic, with deliberate errors such as duplicates, negative values and invalid dates.',
        'Clean with PySpark. One PySpark job on Dataproc Serverless parses the dates, removes duplicate city-days, standardizes city names and calculates missing AQI from PM2.5.',
        'Quality check. Six data-quality rules run before anything is loaded. If one fails, the job stops, so unreliable records never reach the warehouse.',
        'Cloud Storage. The clean data is saved as a CSV next to a JSON quality report.',
        'BigQuery. The clean table is loaded with explicit types, partitioned by reading date and clustered by city.'
      ];
      var STEP = reduceMotion ? 450 : 1100;
      var YELLOW = '#F2C811', BLUE = '#8DB0FF', RED = '#FF9A90';
      var W = 1, H = 1, pts = [];
      var segLit = [false, false, false, false];
      var running = false, bad = false;
      var ambient = [], burst = [], timers = [];
      var pointer = null, visible = true, raf = 0, last = 0;
      var gx = 0, gy = 0;

      // Position along the pipe: u = 0 is stage 1, u = 4 is stage 5
      function posAt(u, oy) {
        var k = Math.floor(u);
        if (k < 0) k = 0;
        if (k > 3) k = 3;
        var f = u - k;
        if (f < 0) f = 0;
        if (f > 1) f = 1;
        var a = pts[k], b = pts[k + 1];
        gx = a.x + (b.x - a.x) * f;
        gy = a.y + (b.y - a.y) * f + oy;
      }
      function place(p, u) {
        posAt(u, p.oy);
        p.x = gx;
        p.y = gy;
      }

      function dot(x, y, r, color, a) {
        ctx.fillStyle = color;
        ctx.globalAlpha = a * 0.16;
        ctx.beginPath();
        ctx.arc(x, y, r * 3.2, 0, 6.2832);
        ctx.fill();
        ctx.globalAlpha = a;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, 6.2832);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      function draw() {
        ctx.clearRect(0, 0, W, H);
        if (pts.length < 5) return;
        var k, p;
        ctx.lineWidth = 2;
        for (k = 0; k < 4; k++) {
          ctx.beginPath();
          ctx.moveTo(pts[k].x + pts[k].r + 4, pts[k].y);
          ctx.lineTo(pts[k + 1].x - pts[k + 1].r - 4, pts[k + 1].y);
          ctx.strokeStyle = segLit[k] ? 'rgba(242, 200, 17, 0.8)' : 'rgba(141, 176, 255, 0.25)';
          ctx.stroke();
        }
        if (reduceMotion) return;
        for (k = 0; k < ambient.length; k++) {
          p = ambient[k];
          dot(p.x, p.y + p.off, p.r, bad && p.red ? RED : BLUE, 0.55);
        }
        for (k = 0; k < burst.length; k++) {
          p = burst[k];
          if (p.on) dot(p.x, p.y + p.off, p.r, p.red ? RED : YELLOW, p.a);
        }
      }

      function layout() {
        var sr = stage.getBoundingClientRect();
        if (sr.width < 1 || sr.height < 1) return;
        W = Math.round(sr.width);
        H = Math.round(sr.height);
        var dpr = Math.min(2, window.devicePixelRatio || 1);
        flowCanvas.width = Math.round(W * dpr);
        flowCanvas.height = Math.round(H * dpr);
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        pts = dots.map(function (d) {
          var r = d.getBoundingClientRect();
          return { x: r.left - sr.left + r.width / 2, y: r.top - sr.top + r.height / 2, r: r.width / 2 };
        });
        var i;
        if (!ambient.length) {
          var n = W < 600 ? 16 : 34;
          for (i = 0; i < n; i++) {
            ambient.push({ u: Math.random() * 4, v: 0.25 + Math.random() * 0.3, oy: (Math.random() * 2 - 1) * 12, off: 0, r: 1.3 + Math.random() * 1.5, red: i % 7 === 3, x: 0, y: 0 });
          }
        }
        for (i = 0; i < ambient.length; i++) place(ambient[i], ambient[i].u);
        draw();
      }

      // Particles near the pointer are pushed aside and settle back
      function repel(p, dt) {
        if (pointer) {
          var dx = p.x - pointer.x, dy = p.y + p.off - pointer.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 80 && d > 0.01) p.off += (dy / d) * (1 - d / 80) * 260 * dt;
        }
        p.off *= Math.max(0, 1 - 3 * dt);
        if (p.off > 40) p.off = 40;
        else if (p.off < -40) p.off = -40;
      }

      function update(t, dt) {
        var i, p, u;
        for (i = 0; i < ambient.length; i++) {
          p = ambient[i];
          p.u += p.v * dt;
          if (p.u >= 4) p.u -= 4;
          place(p, p.u);
          repel(p, dt);
        }
        for (i = 0; i < burst.length; i++) {
          p = burst[i];
          u = (t - p.birth) / STEP;
          if (u < 0) { p.on = false; continue; }
          p.on = true;
          p.a = 1;
          if (bad && u >= 1.88) {
            // The quality check stops the load: the rows pile up and fade
            if (!p.stop) p.stop = t;
            u = 1.88;
            p.a = Math.max(0, 1 - (t - p.stop) / 600);
            p.off += (Math.random() - 0.5) * 3;
            if (p.a <= 0) p.on = false;
          } else if (u > 3.85) {
            p.a = Math.max(0, 1 - (u - 3.85) / 0.25);
            if (u >= 4.1) p.on = false;
          }
          place(p, u);
          repel(p, dt);
        }
      }

      function frame(t) {
        raf = 0;
        if (!visible || document.hidden) return;
        var dt = Math.min(0.05, (t - last) / 1000);
        if (!(dt > 0)) dt = 0.016;
        last = t;
        update(t, dt);
        draw();
        raf = window.requestAnimationFrame(frame);
      }
      function start() {
        if (raf || reduceMotion || !visible || document.hidden) return;
        last = performance.now();
        raf = window.requestAnimationFrame(frame);
      }

      // Stage states and the log
      function st(i, s) {
        nodes[i].setAttribute('data-state', s);
      }
      function lit(k) {
        segLit[k] = true;
        if (reduceMotion) draw();
      }
      function pad(s, n) {
        while (s.length < n) s += ' ';
        return s;
      }
      function row(what, cls, name, detail) {
        var d = document.createElement('div');
        d.className = 'flow__line';
        [[cls, pad(what, 7)], ['', pad(name, 16)], ['dim', detail]].forEach(function (pr) {
          var s = document.createElement('span');
          if (pr[0]) s.className = pr[0];
          s.textContent = pr[1];
          d.appendChild(s);
        });
        logEl.appendChild(d);
        while (logEl.children.length > 9) logEl.removeChild(logEl.firstChild);
      }
      function later(fn, ms) {
        timers.push(window.setTimeout(fn, ms));
      }
      function finish() {
        running = false;
        runBtn.removeAttribute('aria-disabled');
        badBtn.removeAttribute('aria-disabled');
        runBtn.textContent = 'Run again';
        logEl.removeAttribute('data-busy');
        later(function () { burst = []; if (reduceMotion) draw(); }, 1200);
      }

      function run() {
        if (running) return;
        running = true;
        bad = badBtn.getAttribute('aria-pressed') === 'true';
        runBtn.setAttribute('aria-disabled', 'true');
        badBtn.setAttribute('aria-disabled', 'true');
        logEl.setAttribute('data-busy', 'true');
        logEl.textContent = '';
        timers.forEach(function (id) { window.clearTimeout(id); });
        timers = [];
        segLit = [false, false, false, false];
        nodes.forEach(function (n, i) { st(i, 'idle'); });

        var t0 = performance.now();
        var count = W < 600 ? 26 : 42;
        burst = [];
        for (var i = 0; i < count; i++) {
          burst.push({ birth: t0 + i * (reduceMotion ? 0 : 38), oy: (Math.random() * 2 - 1) * 10, off: 0, r: 1.8 + Math.random() * 1.4, red: bad && i % 4 === 1, on: false, a: 1, x: 0, y: 0, stop: 0 });
        }
        track('pipeline_run', { event_category: 'engagement', event_label: bad ? 'bad data' : 'clean data' });

        var head = document.createElement('div');
        head.className = 'flow__line';
        head.innerHTML = '<span class="dim">$ </span>run pipeline' + (bad ? ' (with bad data)' : '');
        logEl.appendChild(head);

        st(0, 'active');
        row('read', 'k', 'raw CSV', '4,445 rows');
        later(function () {
          st(0, 'done'); lit(0); st(1, 'active');
          row('clean', 'k', 'PySpark', 'duplicates and bad values removed');
        }, STEP);
        later(function () {
          st(1, 'done'); lit(1);
          if (bad) {
            st(2, 'fail');
            row('check', 'bad', 'quality check', 'FAILED, a rule did not pass');
            row('stop', 'bad', 'load cancelled', 'nothing reached BigQuery');
            row('save', 'k', 'quality report', 'written to Cloud Storage, shows the failed rule');
            finish();
          } else {
            st(2, 'active');
            row('check', 'k', 'quality check', 'all 6 rules passed');
          }
        }, 2 * STEP);
        if (!bad) {
          later(function () {
            st(2, 'done'); lit(2); st(3, 'active');
            row('save', 'k', 'Cloud Storage', 'clean CSV and quality report');
          }, 3 * STEP);
          later(function () {
            st(3, 'done'); lit(3); st(4, 'active');
            row('load', 'ok', 'BigQuery', '4,272 rows loaded');
          }, 4 * STEP);
          later(function () {
            st(4, 'done');
            row('done', 'ok', '', 'pipeline finished');
            finish();
          }, Math.round(4.7 * STEP));
        }
      }

      runBtn.addEventListener('click', run);
      badBtn.addEventListener('click', function () {
        if (running) return;
        badBtn.setAttribute('aria-pressed', String(badBtn.getAttribute('aria-pressed') !== 'true'));
        bad = badBtn.getAttribute('aria-pressed') === 'true';
      });
      nodes.forEach(function (n, i) {
        var show = function () { tip.textContent = TIPS[i]; };
        n.addEventListener('mouseenter', show);
        n.addEventListener('focus', show);
        n.addEventListener('click', show);
      });
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        pointer = { x: e.clientX - r.left, y: e.clientY - r.top };
      });
      stage.addEventListener('pointerleave', function () { pointer = null; });

      flow.hidden = false;
      layout();
      if ('ResizeObserver' in window) new ResizeObserver(layout).observe(stage);
      else window.addEventListener('resize', layout);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          visible = entries[0].isIntersecting;
          if (visible) start();
        }).observe(stage);
      }
      document.addEventListener('visibilitychange', start);
      start();
    })();
  }

  // Technology strip scrolls on its own and pauses under the pointer
  var ticker = document.querySelector('.ticker');
  if (ticker) {
    var tickTrack = ticker.querySelector('.ticker__track');
    all('span', tickTrack).forEach(function (s) {
      var c = s.cloneNode(true);
      c.className = 'ticker__clone';
      tickTrack.appendChild(c);
    });
    ticker.classList.add('ticker--live');
  }

  // Portrait leans toward the pointer
  var portraitEl = document.querySelector('.portrait');
  if (portraitEl && canHover && !reduceMotion) {
    portraitEl.setAttribute('data-tilt', '');
    portraitEl.addEventListener('pointermove', function (e) {
      var r = portraitEl.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      portraitEl.style.setProperty('--ry', (x * 14).toFixed(2) + 'deg');
      portraitEl.style.setProperty('--rx', (-y * 14).toFixed(2) + 'deg');
    });
    portraitEl.addEventListener('pointerleave', function () {
      portraitEl.style.setProperty('--ry', '0deg');
      portraitEl.style.setProperty('--rx', '0deg');
    });
  }

  // A soft yellow spotlight follows the pointer over cards
  if (canHover && !reduceMotion) {
    all('.form, .project__lab, .skillnote').forEach(function (el) {
      el.classList.add('glow');
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        el.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  // Side rail: the page as the stages of a pipeline. A convenience for mouse users, so it is hidden from assistive technology.
  var RAIL = [['top', 'Intro'], ['about', 'About'], ['education', 'Education'], ['certifications', 'Certifications'], ['projects', 'Projects'], ['experience', 'Experience'], ['contact', 'Contact']];
  var railEl = document.createElement('div');
  railEl.className = 'rail';
  railEl.setAttribute('aria-hidden', 'true');
  var railFill = document.createElement('div');
  railFill.className = 'rail__fill';
  railEl.appendChild(railFill);
  var railDots = RAIL.map(function (item, i) {
    var a = document.createElement('a');
    a.className = 'rail__dot';
    a.href = '#' + item[0];
    a.tabIndex = -1;
    a.style.top = (i / (RAIL.length - 1) * 100) + '%';
    var s = document.createElement('span');
    s.textContent = item[1];
    a.appendChild(s);
    railEl.appendChild(a);
    return a;
  });
  document.body.appendChild(railEl);
  var railTicking = false;
  var updateRail = function () {
    railTicking = false;
    var y = window.pageYOffset || document.documentElement.scrollTop;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    railEl.style.setProperty('--p', max > 0 ? Math.min(1, Math.max(0, y / max)).toFixed(4) : '0');
    var active = 0;
    RAIL.forEach(function (item, i) {
      var el = document.getElementById(item[0]);
      if (el && el.getBoundingClientRect().top <= window.innerHeight * 0.4) active = i;
    });
    railDots.forEach(function (d, i) { d.setAttribute('data-on', String(i === active)); });
    // The header is dark while it sits over the dark hero
    var heroEl = document.getElementById('top');
    if (heroEl && header) header.setAttribute('data-hero', String(heroEl.getBoundingClientRect().bottom > 64));
  };
  window.addEventListener('scroll', function () {
    if (railTicking) return;
    railTicking = true;
    window.requestAnimationFrame(updateRail);
  }, { passive: true });
  window.addEventListener('resize', updateRail);
  updateRail();

  // Copy buttons next to the email address and phone number
  var liveRegion = document.createElement('span');
  liveRegion.className = 'sr-only';
  liveRegion.setAttribute('role', 'status');
  document.body.appendChild(liveRegion);

  function copyFallback(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return copyFallback(text); });
    }
    return Promise.resolve(copyFallback(text));
  }

  all('.contact__list a[href^="mailto:"], .contact__list a[href^="tel:"]').forEach(function (link) {
    var isMail = link.getAttribute('href').indexOf('mailto:') === 0;
    var noun = isMail ? 'email address' : 'phone number';
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy';
    btn.textContent = 'Copy';
    btn.setAttribute('aria-label', 'Copy ' + noun);
    var timer = null;

    btn.addEventListener('click', function () {
      copyText(link.textContent.trim()).then(function (ok) {
        btn.textContent = ok ? 'Copied' : 'Copy failed';
        liveRegion.textContent = ok ? 'Copied ' + noun : 'Could not copy ' + noun;
        if (ok) {
          btn.setAttribute('data-done', 'true');
          track('contact_copy', { event_category: 'contact', event_label: isMail ? 'Email' : 'Phone' });
        }
        window.clearTimeout(timer);
        timer = window.setTimeout(function () {
          btn.textContent = 'Copy';
          btn.removeAttribute('data-done');
          liveRegion.textContent = '';
        }, 1800);
      });
    });

    link.parentNode.appendChild(btn);
  });
})();
