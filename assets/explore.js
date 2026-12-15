/* Explore section: shared filters, key numbers, map, histogram, sortable table,
   side-by-side comparison, shareable links, and the light/dark toggle.
   Filters here change only the Explore section. Q1 to Q6 never change, and Q7 to Q10
   keep their own controls. */
(function () {
  'use strict';

  var L = null;   // helpers from site.js (window.SiteLib)
  var C = null;   // charts from charts.js (window.SiteCharts)

  var rows = [], cityName = [], campusName = [], shortCampus = null;
  var years = [], bedOptions = [];
  var bounds = {};
  var S = {};
  var sortState = { key: 'city', dir: 1 };
  var ctrl = {};
  var map = null, markers = [], totals = [], centers = [];

  var FEATURE_OPTIONS = [
    { value: 'any', label: 'Any' }, { value: 'yes', label: 'Yes' },
    { value: 'no', label: 'No' }, { value: 'unknown', label: 'Unknown' }
  ];

  function featureValue(v) { return v === null ? 'unknown' : (v === 1 ? 'yes' : 'no'); }
  function featureOk(want, v) { return want === 'any' || featureValue(v) === want; }
  function rangeActive(lo, hi, b) { return lo > b.min || hi < b.max; }

  // Does a row pass the current filters? skip = 'city' or 'campus' ignores that location filter.
  function passes(r, skip) {
    if (S.campus !== null && skip !== 'campus' && r.u !== S.campus) return false;
    if (S.city !== null && skip !== 'city' && r.c !== S.city) return false;
    if (S.year !== null && r.y !== S.year) return false;
    if (S.beds !== null && r.b !== S.beds) return false;
    if (r.p === null || r.p < S.pLo || r.p > S.pHi) return false;
    if (rangeActive(S.aLo, S.aHi, bounds.area) &&
        (r.area === null || r.area < S.aLo || r.area > S.aHi)) return false;
    if (rangeActive(S.dLo, S.dHi, bounds.dist) && (r.mi < S.dLo || r.mi > S.dHi)) return false;
    if (rangeActive(S.yLo, S.yHi, bounds.built) &&
        (r.yb === null || r.yb < S.yLo || r.yb > S.yHi)) return false;
    return featureOk(S.garage, r.garage) && featureOk(S.base, r.base) && featureOk(S.fire, r.fire);
  }

  function defaults() {
    return {
      campus: null, city: null, year: null, beds: null,
      pLo: L.SCOPE_MIN, pHi: L.SCOPE_MAX,
      aLo: bounds.area.min, aHi: bounds.area.max,
      dLo: bounds.dist.min, dHi: bounds.dist.max,
      yLo: bounds.built.min, yHi: bounds.built.max,
      garage: 'any', base: 'any', fire: 'any',
      ctype: 'city', ca: 0, cb: 1
    };
  }

  function minMax(list) {
    var lo = Infinity, hi = -Infinity;
    list.forEach(function (v) {
      if (v === null) return;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    });
    return { min: lo, max: hi };
  }

  function el(tag, cls, text) { return L.el(tag, cls, text); }
  function clear(node) { L.clear(node); }

  function cssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  // ---------- URL: the filter settings live in the address, so a copied link shows the same view ----------
  function readUrl() {
    var q;
    try { q = new URLSearchParams(window.location.search); } catch (e) { return; }
    function number(key) {
      var v = q.get(key);
      if (v === null || v.trim() === '') return null;
      var n = Number(v);
      return isNaN(n) ? null : n;
    }
    function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

    var c = campusName.indexOf(q.get('campus'));
    if (c >= 0) S.campus = c;
    var city = cityName.indexOf(q.get('city'));
    if (city >= 0) S.city = city;
    var y = number('year');
    if (y !== null && years.indexOf(y) >= 0) S.year = y;
    var b = number('beds');
    if (b !== null && bedOptions.indexOf(b) >= 0) S.beds = b;

    var v;
    v = number('pmin'); if (v !== null) S.pLo = clamp(v, L.SCOPE_MIN, L.SCOPE_MAX);
    v = number('pmax'); if (v !== null) S.pHi = clamp(v, L.SCOPE_MIN, L.SCOPE_MAX);
    if (S.pLo > S.pHi) S.pHi = S.pLo;

    v = number('amin'); if (v !== null) S.aLo = clamp(v, bounds.area.min, bounds.area.max);
    v = number('amax'); if (v !== null) S.aHi = clamp(v, bounds.area.min, bounds.area.max);
    if (S.aLo > S.aHi) S.aHi = S.aLo;

    v = number('dmin'); if (v !== null) S.dLo = clamp(v, bounds.dist.min, bounds.dist.max);
    v = number('dmax'); if (v !== null) S.dHi = clamp(v, bounds.dist.min, bounds.dist.max);
    if (S.dLo > S.dHi) S.dHi = S.dLo;

    v = number('ymin'); if (v !== null) S.yLo = clamp(v, bounds.built.min, bounds.built.max);
    v = number('ymax'); if (v !== null) S.yHi = clamp(v, bounds.built.min, bounds.built.max);
    if (S.yLo > S.yHi) S.yHi = S.yLo;

    ['garage', 'base', 'fire'].forEach(function (key) {
      var f = q.get(key);
      if (FEATURE_OPTIONS.some(function (o) { return o.value === f; })) S[key] = f;
    });

    if (q.get('type') === 'campus') S.ctype = 'campus';
    var list = S.ctype === 'city' ? cityName : campusName;
    var a = list.indexOf(q.get('a')), bb = list.indexOf(q.get('b'));
    if (a >= 0) S.ca = a;
    if (bb >= 0) S.cb = bb;
  }

  function writeUrl() {
    var d = defaults();
    var q = new URLSearchParams();
    if (S.campus !== null) q.set('campus', campusName[S.campus]);
    if (S.city !== null) q.set('city', cityName[S.city]);
    if (S.year !== null) q.set('year', String(S.year));
    if (S.beds !== null) q.set('beds', String(S.beds));
    if (S.pLo !== d.pLo) q.set('pmin', String(S.pLo));
    if (S.pHi !== d.pHi) q.set('pmax', String(S.pHi));
    if (S.aLo !== d.aLo) q.set('amin', String(S.aLo));
    if (S.aHi !== d.aHi) q.set('amax', String(S.aHi));
    if (S.dLo !== d.dLo) q.set('dmin', String(S.dLo));
    if (S.dHi !== d.dHi) q.set('dmax', String(S.dHi));
    if (S.yLo !== d.yLo) q.set('ymin', String(S.yLo));
    if (S.yHi !== d.yHi) q.set('ymax', String(S.yHi));
    if (S.garage !== 'any') q.set('garage', S.garage);
    if (S.base !== 'any') q.set('base', S.base);
    if (S.fire !== 'any') q.set('fire', S.fire);
    if (S.ctype !== 'city') q.set('type', 'campus');
    var list = S.ctype === 'city' ? cityName : campusName;
    q.set('a', list[S.ca]);
    q.set('b', list[S.cb]);
    var qs = q.toString();
    try {
      window.history.replaceState(null, '', qs ? '?' + qs : window.location.pathname);
    } catch (e) { /* some file viewers do not allow history changes; the filters still work */ }
  }

  // ---------- Filter controls ----------
  function selectControl(id, labelText, options, value, onChange) {
    var wrap = el('div', 'field');
    var lab = el('label', '', labelText);
    lab.setAttribute('for', id);
    var s = el('select');
    s.id = id;
    options.forEach(function (o) {
      var op = el('option', '', o.label);
      op.value = String(o.value);
      s.appendChild(op);
    });
    s.value = value === null ? '' : String(value);
    s.addEventListener('change', function () { onChange(s.value); });
    wrap.appendChild(lab);
    wrap.appendChild(s);
    return { wrap: wrap, select: s };
  }

  function numberInput(id, label, opts) {
    var n = el('input');
    n.type = 'number';
    n.id = id;
    n.min = opts.min; n.max = opts.max; n.step = opts.step;
    n.setAttribute('aria-label', label);
    return n;
  }

  function sliderInput(id, label, opts) {
    var s = el('input');
    s.type = 'range';
    s.id = id;
    s.min = opts.min; s.max = opts.max; s.step = opts.step;
    s.setAttribute('aria-label', label);
    return s;
  }

  // A range filter: two sliders and two number inputs, kept in sync.
  // opts: label, min, max, step, get() -> [lo, hi], set(lo, hi), key
  function rangeControl(key, opts) {
    var fs = el('fieldset', 'range');
    fs.appendChild(el('legend', '', opts.label));
    var nLo = numberInput('ex-' + key + '-lo-num', opts.label + ' minimum', opts);
    var nHi = numberInput('ex-' + key + '-hi-num', opts.label + ' maximum', opts);
    var sLo = sliderInput('ex-' + key + '-lo', opts.label + ' minimum slider', opts);
    var sHi = sliderInput('ex-' + key + '-hi', opts.label + ' maximum slider', opts);

    var numbers = el('div', 'range-numbers');
    numbers.appendChild(el('span', 'range-word', 'From'));
    numbers.appendChild(nLo);
    numbers.appendChild(el('span', 'range-word', 'to'));
    numbers.appendChild(nHi);

    fs.appendChild(numbers);
    fs.appendChild(sLo);
    fs.appendChild(sHi);

    function show(lo, hi) {
      sLo.value = lo; sHi.value = hi;
      nLo.value = lo; nHi.value = hi;
    }
    function commit(lo, hi) {
      opts.set(lo, hi);
      show(lo, hi);
      changed();
    }
    sLo.addEventListener('input', function () {
      var lo = Number(sLo.value), hi = Number(sHi.value);
      if (lo > hi) hi = lo;
      commit(lo, hi);
    });
    sHi.addEventListener('input', function () {
      var lo = Number(sLo.value), hi = Number(sHi.value);
      if (hi < lo) lo = hi;
      commit(lo, hi);
    });
    function fromNumbers() {
      var lo = parseFloat(nLo.value), hi = parseFloat(nHi.value);
      if (isNaN(lo)) lo = opts.min;
      if (isNaN(hi)) hi = opts.max;
      lo = Math.min(opts.max, Math.max(opts.min, lo));
      hi = Math.min(opts.max, Math.max(opts.min, hi));
      if (lo > hi) lo = hi;
      commit(lo, hi);
    }
    nLo.addEventListener('change', fromNumbers);
    nHi.addEventListener('change', fromNumbers);

    return {
      wrap: fs,
      refresh: function () { var v = opts.get(); show(v[0], v[1]); }
    };
  }

  function buildFilters() {
    var box = document.getElementById('ex-filters');
    clear(box);

    var campusOpts = [{ value: '', label: 'All campus areas' }].concat(campusName.map(function (n, i) {
      return { value: i, label: n };
    }));
    ctrl.campus = selectControl('ex-campus', 'Campus area', campusOpts, S.campus, function (v) {
      S.campus = v === '' ? null : Number(v);
      changed();
    });

    var cityOpts = [{ value: '', label: 'All cities' }].concat(cityName.map(function (n, i) {
      return { value: i, label: n };
    }));
    ctrl.city = selectControl('ex-city', 'City', cityOpts, S.city, function (v) {
      S.city = v === '' ? null : Number(v);
      changed();
    });

    var yearOpts = [{ value: '', label: 'All years' }].concat(years.map(function (y) {
      return { value: y, label: String(y) };
    }));
    ctrl.year = selectControl('ex-year', 'Year sold', yearOpts, S.year, function (v) {
      S.year = v === '' ? null : Number(v);
      changed();
    });

    var bedOpts = [{ value: '', label: 'Any' }].concat(bedOptions.map(function (b) {
      return { value: b, label: b + (b === 1 ? ' bedroom' : ' bedrooms') };
    }));
    ctrl.beds = selectControl('ex-beds', 'Bedrooms', bedOpts, S.beds, function (v) {
      S.beds = v === '' ? null : Number(v);
      changed();
    });

    ctrl.price = rangeControl('price', {
      label: 'Sale price', min: L.SCOPE_MIN, max: L.SCOPE_MAX, step: 10000,
      get: function () { return [S.pLo, S.pHi]; },
      set: function (lo, hi) { S.pLo = lo; S.pHi = hi; }
    });
    ctrl.area = rangeControl('area', {
      label: 'Living area (sq ft)', min: bounds.area.min, max: bounds.area.max, step: 1,
      get: function () { return [S.aLo, S.aHi]; },
      set: function (lo, hi) { S.aLo = lo; S.aHi = hi; }
    });
    ctrl.dist = rangeControl('dist', {
      label: 'Distance to campus (miles)', min: bounds.dist.min, max: bounds.dist.max, step: 0.1,
      get: function () { return [S.dLo, S.dHi]; },
      set: function (lo, hi) { S.dLo = lo; S.dHi = hi; }
    });
    ctrl.built = rangeControl('built', {
      label: 'Year built', min: bounds.built.min, max: bounds.built.max, step: 1,
      get: function () { return [S.yLo, S.yHi]; },
      set: function (lo, hi) { S.yLo = lo; S.yHi = hi; }
    });

    ctrl.garage = selectControl('ex-garage', 'Garage', FEATURE_OPTIONS, S.garage, function (v) {
      S.garage = v; changed();
    });
    ctrl.base = selectControl('ex-base', 'Basement', FEATURE_OPTIONS, S.base, function (v) {
      S.base = v; changed();
    });
    ctrl.fire = selectControl('ex-fire', 'Fireplace', FEATURE_OPTIONS, S.fire, function (v) {
      S.fire = v; changed();
    });

    var features = el('div', 'feature-note');
    features.textContent = 'Unknown means the listing did not report the feature. It is not the same as No.';

    [ctrl.campus, ctrl.city, ctrl.year, ctrl.beds, ctrl.price.wrap, ctrl.area.wrap,
     ctrl.dist.wrap, ctrl.built.wrap, ctrl.garage, ctrl.base, ctrl.fire].forEach(function (c) {
      box.appendChild(c.wrap || c);
    });
    box.appendChild(features);

    var reset = el('button', 'reset-btn', 'Reset filters');
    reset.type = 'button';
    reset.addEventListener('click', function () {
      S = defaults();
      syncControls();
      changed();
    });
    box.appendChild(reset);
  }

  function syncControls() {
    ctrl.campus.select.value = S.campus === null ? '' : String(S.campus);
    ctrl.city.select.value = S.city === null ? '' : String(S.city);
    ctrl.year.select.value = S.year === null ? '' : String(S.year);
    ctrl.beds.select.value = S.beds === null ? '' : String(S.beds);
    ctrl.garage.select.value = S.garage;
    ctrl.base.select.value = S.base;
    ctrl.fire.select.value = S.fire;
    ctrl.price.refresh();
    ctrl.area.refresh();
    ctrl.dist.refresh();
    ctrl.built.refresh();
    buildCompareControls();
  }

  // ---------- Key numbers ----------
  function tile(parent, label, value, sub) {
    var t = el('div', 'tile');
    t.appendChild(el('p', 'tile-label', label));
    t.appendChild(el('p', 'tile-value', value));
    t.appendChild(el('p', 'tile-sub', sub));
    parent.appendChild(t);
  }

  function renderKeys(matched) {
    var box = document.getElementById('ex-keys');
    clear(box);
    var prices = matched.map(function (r) { return r.p; });
    var days = matched.filter(function (r) { return r.d !== null; }).map(function (r) { return r.d; });
    var miles = matched.map(function (r) { return r.mi; });
    tile(box, 'Sales', L.num(matched.length), 'of ' + L.num(rows.length) + ' sales in the data');
    tile(box, 'Median sale price', matched.length ? L.usd(L.median(prices)) : '—',
      matched.length ? 'Mean ' + L.usd(L.mean(prices)) : 'No sales match these filters');
    tile(box, 'Median days on market', days.length ? L.dec(L.median(days)) : '—',
      days.length ? L.num(days.length) + ' sales with both dates' : 'No sales with both dates');
    tile(box, 'Median distance to campus', miles.length ? L.dec(L.median(miles)) + ' mi' : '—',
      'Straight-line miles');
  }

  // ---------- Histogram of prices, log-spaced bins ----------
  function renderHist(matched) {
    var box = document.getElementById('ex-hist');
    clear(box);
    if (!matched.length) {
      box.appendChild(el('p', 'empty', 'No sales match these filters.'));
      return;
    }
    var prices = matched.map(function (r) { return r.p; });
    var lo = Math.max(1, Math.min.apply(null, prices));
    var hi = Math.max.apply(null, prices);
    if (hi <= lo) hi = lo * 1.01;
    var bins = 20;
    var counts = [];
    for (var i = 0; i < bins; i++) counts.push(0);
    var ratio = Math.log(hi / lo);
    prices.forEach(function (p) {
      var k = Math.floor(Math.log(Math.max(lo, p) / lo) / ratio * bins);
      counts[Math.min(bins - 1, Math.max(0, k))] += 1;
    });
    var labels = counts.map(function (c, idx) {
      return '$' + L.num(Math.round(lo * Math.exp(ratio * idx / bins) / 1000)) + 'K';
    });
    C.column(box, labels, counts, {
      format: L.num, rotateLabels: true, height: 300,
      label: 'Histogram of sale prices for the filtered sales, bins evenly spaced on a log scale'
    });
    box.appendChild(el('p', 'chart-caption', 'Bins are evenly spaced on a log scale, so each bar covers the same percentage range of price.'));
  }

  // ---------- Sortable results table, one row per city ----------
  function compareBy(key, dir) {
    return function (a, b) {
      var x = a[key], y = b[key];
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      var r = typeof x === 'string' ? x.localeCompare(y) : x - y;
      return r * dir;
    };
  }

  function renderTable(matched) {
    var box = document.getElementById('ex-table');
    clear(box);
    var groups = L.groupBy(matched, function (r) { return r.c; });
    var items = Object.keys(groups).map(function (k) {
      var g = groups[k];
      var pr = g.map(function (r) { return r.p; });
      var dd = g.filter(function (r) { return r.d !== null; }).map(function (r) { return r.d; });
      return {
        city: cityName[+k], n: g.length,
        median: L.median(pr), mean: L.mean(pr),
        days: dd.length ? L.median(dd) : null,
        miles: L.median(g.map(function (r) { return r.mi; }))
      };
    });
    if (!items.length) {
      box.appendChild(el('p', 'empty', 'No sales match these filters.'));
      return;
    }
    items.sort(compareBy(sortState.key, sortState.dir));

    var cols = [
      { key: 'city', label: 'City' },
      { key: 'n', label: 'Sales' },
      { key: 'median', label: 'Median sale price' },
      { key: 'mean', label: 'Mean sale price' },
      { key: 'days', label: 'Median days on market' },
      { key: 'miles', label: 'Median miles to campus' }
    ];
    var wrap = el('div', 'table-wrap');
    var t = el('table', 'data-table');
    var thead = el('thead');
    var headRow = el('tr');
    cols.forEach(function (c, i) {
      var th = el('th', i > 0 ? 'num' : '');
      var active = sortState.key === c.key;
      th.setAttribute('aria-sort', active ? (sortState.dir === 1 ? 'ascending' : 'descending') : 'none');
      var btn = el('button', 'sort-btn', c.label + (active ? (sortState.dir === 1 ? ' ▲' : ' ▼') : ''));
      btn.type = 'button';
      btn.addEventListener('click', function () {
        if (sortState.key === c.key) {
          sortState.dir = -sortState.dir;
        } else {
          sortState.key = c.key;
          sortState.dir = c.key === 'city' ? 1 : -1;
        }
        renderTable(matched);
      });
      th.appendChild(btn);
      headRow.appendChild(th);
    });
    thead.appendChild(headRow);
    t.appendChild(thead);

    var tbody = el('tbody');
    items.forEach(function (it) {
      var tr = el('tr');
      tr.appendChild(el('td', '', it.city));
      tr.appendChild(el('td', 'num', L.num(it.n)));
      tr.appendChild(el('td', 'num', L.usd(it.median)));
      tr.appendChild(el('td', 'num', L.usd(it.mean)));
      tr.appendChild(el('td', 'num', it.days === null ? '—' : L.dec(it.days)));
      tr.appendChild(el('td', 'num', L.dec(it.miles)));
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);
    wrap.appendChild(t);
    box.appendChild(wrap);
  }

  // ---------- Comparison: two cities or two campus areas ----------
  function buildCompareControls() {
    var box = document.getElementById('ex-compare-controls');
    if (!box) return;
    clear(box);
    var list = S.ctype === 'city' ? cityName : campusName;
    var typeOpts = [{ value: 'city', label: 'Cities' }, { value: 'campus', label: 'Campus areas' }];
    var typeCtl = selectControl('ex-compare-type', 'Compare', typeOpts, S.ctype, function (v) {
      S.ctype = v;
      S.ca = 0;
      S.cb = 1;
      buildCompareControls();
      changed();
    });
    var optsList = list.map(function (n, i) { return { value: i, label: n }; });
    var aCtl = selectControl('ex-compare-a', 'First', optsList, S.ca, function (v) {
      S.ca = Number(v); changed();
    });
    var bCtl = selectControl('ex-compare-b', 'Second', optsList, S.cb, function (v) {
      S.cb = Number(v); changed();
    });
    box.appendChild(typeCtl.wrap);
    box.appendChild(aCtl.wrap);
    box.appendChild(bCtl.wrap);
  }

  function metricsFor(idx) {
    var type = S.ctype;
    var g = rows.filter(function (r) {
      return passes(r, type) && (type === 'city' ? r.c === idx : r.u === idx);
    });
    var prices = g.map(function (r) { return r.p; });
    var days = g.filter(function (r) { return r.d !== null; }).map(function (r) { return r.d; });
    return {
      n: g.length,
      price: g.length ? L.median(prices) : null,
      days: days.length ? L.median(days) : null,
      miles: g.length ? L.median(g.map(function (r) { return r.mi; })) : null
    };
  }

  function diffText(a, b, fmt) {
    if (a === null || b === null) return '—';
    var d = a - b;
    var sign = d > 0 ? '+' : (d < 0 ? '-' : '');
    return sign + fmt(Math.abs(d));
  }

  function renderCompare() {
    var box = document.getElementById('ex-compare');
    clear(box);
    var list = S.ctype === 'city' ? cityName : campusName;
    if (S.ca === S.cb) {
      box.appendChild(el('p', 'empty', 'Choose two different places to compare.'));
      return;
    }
    var a = metricsFor(S.ca), b = metricsFor(S.cb);
    var wrap = el('div', 'table-wrap');
    var t = el('table', 'data-table');
    var head = el('tr');
    ['Measure', list[S.ca], list[S.cb], 'Difference (first minus second)'].forEach(function (h, i) {
      head.appendChild(el('th', i > 0 ? 'num' : '', h));
    });
    var thead = el('thead');
    thead.appendChild(head);
    t.appendChild(thead);

    var body = el('tbody');
    var rowsOut = [
      ['Sales', L.num(a.n), L.num(b.n), a.n - b.n === 0 ? '0' : (a.n - b.n > 0 ? '+' : '-') + L.num(Math.abs(a.n - b.n))],
      ['Median sale price', a.price === null ? '—' : L.usd(a.price), b.price === null ? '—' : L.usd(b.price),
        diffText(a.price, b.price, L.usd)],
      ['Median days on market', a.days === null ? '—' : L.dec(a.days), b.days === null ? '—' : L.dec(b.days),
        diffText(a.days, b.days, L.dec)],
      ['Median miles to campus', a.miles === null ? '—' : L.dec(a.miles), b.miles === null ? '—' : L.dec(b.miles),
        diffText(a.miles, b.miles, L.dec)]
    ];
    rowsOut.forEach(function (cells) {
      var tr = el('tr');
      cells.forEach(function (c, i) { tr.appendChild(el('td', i > 0 ? 'num' : '', c)); });
      body.appendChild(tr);
    });
    t.appendChild(body);
    wrap.appendChild(t);
    box.appendChild(wrap);
  }

  // ---------- Map: one marker per city, at the median coordinates of its sales ----------
  function initMap() {
    var box = document.getElementById('ex-map');
    if (!window.L || !window.L.map) {
      box.textContent = 'The map needs an internet connection to load its base map. The city filter still works.';
      box.classList.add('map-fallback');
      return;
    }
    var groups = L.groupBy(rows, function (r) { return r.c; });
    centers = cityName.map(function (n, i) {
      var g = groups[i] || [];
      totals[i] = g.length;
      return {
        lat: L.median(g.map(function (r) { return r.lat; })),
        lon: L.median(g.map(function (r) { return r.lon; }))
      };
    });

    map = window.L.map(box, { scrollWheelZoom: false }).setView([39.5, -94], 4);
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    markers = cityName.map(function (name, i) {
      var m = window.L.circleMarker([centers[i].lat, centers[i].lon], {
        radius: 6 + Math.sqrt(totals[i]) / 4, weight: 2
      }).addTo(map);
      m.bindTooltip(name + ' (' + L.num(totals[i]) + ' sales)');
      m.on('click', function () { setCity(S.city === i ? null : i); });
      return m;
    });
    var group = window.L.featureGroup(markers);
    map.fitBounds(group.getBounds(), { padding: [24, 24] });
    updateMap();
  }

  function updateMap() {
    if (!map) return;
    var series = cssVar('--series-1');
    var surface = cssVar('--surface-1');
    var counts = cityName.map(function () { return 0; });
    rows.forEach(function (r) { if (passes(r, 'city')) counts[r.c] += 1; });
    markers.forEach(function (m, i) {
      var selected = S.city === i;
      m.setStyle({
        color: selected ? series : surface,
        fillColor: series,
        weight: selected ? 3 : 2,
        fillOpacity: selected ? 0.95 : (counts[i] === 0 ? 0.15 : 0.6)
      });
    });
  }

  function setCity(i) {
    S.city = i;
    syncControls();
    changed();
  }

  // ---------- Page-wide refresh ----------
  function renderExplore() {
    var matched = rows.filter(function (r) { return passes(r, null); });
    renderKeys(matched);
    renderHist(matched);
    renderTable(matched);
    renderCompare();
    updateMap();
  }

  function changed() {
    writeUrl();
    renderExplore();
  }

  // ---------- Methods section: counts computed from the data ----------
  function buildMethods() {
    function set(id, text) {
      var n = document.getElementById(id);
      if (n) n.textContent = text;
    }
    var scope = rows.filter(function (r) { return r.p >= L.SCOPE_MIN && r.p <= L.SCOPE_MAX; }).length;
    var low = rows.filter(function (r) { return r.p < L.SCOPE_MIN; }).length;
    var high = rows.filter(function (r) { return r.p > L.SCOPE_MAX; }).length;
    var zero = rows.filter(function (r) { return r.p === 0; }).length;
    var dom = rows.filter(function (r) { return r.d !== null; }).length;
    set('m-total', L.num(rows.length));
    set('m-scope', L.num(scope));
    set('m-low', L.num(low));
    set('m-zero', L.num(zero));
    set('m-high', L.num(high));
    set('m-dom', L.num(dom));
    set('m-dom-pct', L.pctText(dom / rows.length * 100));
    set('m-area-unknown', L.num(rows.filter(function (r) { return r.area === null; }).length));
    set('m-built-unknown', L.num(rows.filter(function (r) { return r.yb === null; }).length));
    set('m-garage-unknown', L.num(rows.filter(function (r) { return r.garage === null; }).length));
    set('m-base-unknown', L.num(rows.filter(function (r) { return r.base === null; }).length));
    set('m-fire-unknown', L.num(rows.filter(function (r) { return r.fire === null; }).length));
  }

  // ---------- Theme: light or dark, remembered for this viewer ----------
  function initTheme() {
    var root = document.documentElement;
    var btn = document.getElementById('theme-toggle');
    var saved = null;
    try { saved = window.localStorage.getItem('theme'); } catch (e) { saved = null; }
    if (saved === 'dark' || saved === 'light') root.setAttribute('data-theme', saved);

    function isDark() {
      var t = root.getAttribute('data-theme');
      if (t) return t === 'dark';
      return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    function apply() {
      var dark = isDark();
      root.classList.toggle('is-dark', dark);
      btn.setAttribute('aria-pressed', String(dark));
      btn.textContent = dark ? 'Light mode' : 'Dark mode';
      updateMap();
    }
    btn.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { window.localStorage.setItem('theme', next); } catch (e) { /* not remembered */ }
      apply();
    });
    apply();
  }

  function init(data) {
    L = window.SiteLib;
    C = window.SiteCharts;
    rows = data.rows;
    cityName = data.cityName;
    campusName = data.campusName;
    shortCampus = data.shortCampus;

    bounds.area = minMax(rows.map(function (r) { return r.area; }));
    bounds.dist = minMax(rows.map(function (r) { return r.mi; }));
    bounds.built = minMax(rows.map(function (r) { return r.yb; }));

    var ys = {}, bs = {};
    rows.forEach(function (r) {
      if (r.y !== null) ys[r.y] = true;
      if (r.b !== null) bs[r.b] = true;
    });
    years = Object.keys(ys).map(Number).sort(function (a, b) { return a - b; });
    bedOptions = Object.keys(bs).map(Number).sort(function (a, b) { return a - b; });

    S = defaults();
    readUrl();
    buildFilters();
    syncControls();
    buildMethods();
    initMap();
    changed();
  }

  initTheme();
  window.SiteReady.then(init);
})();
