/* Answers to Q1-Q10, computed in the browser from data/site_rows.json.
   Every number on the page comes from that file. Nothing is typed in by hand. */
(function () {
  'use strict';

  var SCOPE_MIN = 10000;
  var SCOPE_MAX = 5000000;
  var MILLION = 1000000;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
    'August', 'September', 'October', 'November', 'December'];

  var money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  var whole = new Intl.NumberFormat('en-US');
  var tenths = new Intl.NumberFormat('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  function usd(x) { return money.format(Math.round(x)); }
  function num(x) { return whole.format(x); }
  function dec(x) { return tenths.format(x); }
  function pctText(x) { return dec(x) + '%'; }
  function signedPct(x) { return (x > 0 ? '+' : '') + dec(x) + '%'; }

  function median(values) {
    if (!values.length) return null;
    var s = values.slice().sort(function (a, b) { return a - b; });
    var mid = s.length >> 1;
    return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  }
  function mean(values) {
    var total = 0;
    for (var i = 0; i < values.length; i++) total += values[i];
    return total / values.length;
  }
  function sum(values) {
    var total = 0;
    for (var i = 0; i < values.length; i++) total += values[i];
    return total;
  }

  // "A", "A and B", "A, B and C"
  function joinNames(names) {
    if (names.length <= 1) return names.join('');
    if (names.length === 2) return names[0] + ' and ' + names[1];
    return names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1];
  }

  function groupBy(list, keyFn) {
    var groups = {};
    list.forEach(function (r) {
      var k = keyFn(r);
      if (!groups[k]) groups[k] = [];
      groups[k].push(r);
    });
    return groups;
  }

  // Every item tied for the best value. higher=true means the maximum wins.
  function bestOf(items, higher) {
    var best = null;
    items.forEach(function (it) {
      if (best === null || (higher ? it.value > best : it.value < best)) best = it.value;
    });
    return items.filter(function (it) { return it.value === best; });
  }

  // Competition ranking: 1 + the number of items with a higher value. Ties share a rank.
  function rankMap(items) {
    var out = {};
    items.forEach(function (it) {
      out[it.name] = 1 + items.filter(function (o) { return o.value > it.value; }).length;
    });
    return out;
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }
  function setText(id, text) { document.getElementById(id).textContent = text; }

  // headers: array of strings. body: array of arrays of strings. numericFrom: first numeric column index.
  function table(headers, body, numericFrom, highlights) {
    var wrap = el('div', 'table-wrap');
    var t = el('table', 'data-table');
    var thead = el('thead');
    var headRow = el('tr');
    headers.forEach(function (h, i) {
      headRow.appendChild(el('th', i >= numericFrom ? 'num' : '', h));
    });
    thead.appendChild(headRow);
    t.appendChild(thead);
    var tbody = el('tbody');
    body.forEach(function (cells, rowIndex) {
      var tr = el('tr', highlights && highlights[rowIndex] ? 'is-answer' : '');
      cells.forEach(function (c, i) {
        tr.appendChild(el('td', i >= numericFrom ? 'num' : '', c));
      });
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);
    wrap.appendChild(t);
    return wrap;
  }

  // Horizontal bars. items: [{label, value, text}]. Longest bar is 62% of the track.
  function bars(container, items) {
    clear(container);
    var max = Math.max.apply(null, items.map(function (i) { return i.value; }));
    var list = el('ol', 'bars');
    items.forEach(function (it) {
      var li = el('li', 'bar-row');
      li.appendChild(el('span', 'bar-name', it.label));
      var track = el('span', 'bar-track');
      var width = max > 0 ? it.value / max * 62 : 0;
      var fill = el('span', 'bar-fill' + (it.accent === undefined ? '' : (it.accent ? ' is-accent' : ' is-quiet')));
      fill.style.width = width.toFixed(2) + '%';
      var value = el('span', 'bar-value', it.text);
      value.style.left = 'calc(' + width.toFixed(2) + '% + 0.5rem)';
      track.appendChild(fill);
      track.appendChild(value);
      li.appendChild(track);
      list.appendChild(li);
    });
    container.appendChild(list);
  }

  function control(labelText, node) {
    var wrap = el('div');
    var label = el('label', '', labelText);
    label.setAttribute('for', node.id);
    wrap.appendChild(label);
    wrap.appendChild(node);
    return wrap;
  }
  function select(id, options, selected) {
    var s = el('select');
    s.id = id;
    options.forEach(function (o) {
      var opt = el('option', '', o.label);
      opt.value = o.value;
      if (String(o.value) === String(selected)) opt.selected = true;
      s.appendChild(opt);
    });
    return s;
  }

  // Helpers shared with explore.js and the charts
  window.SiteLib = {
    SCOPE_MIN: SCOPE_MIN, SCOPE_MAX: SCOPE_MAX, MILLION: MILLION, MONTHS: MONTHS,
    usd: usd, num: num, dec: dec, pctText: pctText, signedPct: signedPct,
    median: median, mean: mean, sum: sum, joinNames: joinNames,
    groupBy: groupBy, bestOf: bestOf, rankMap: rankMap,
    el: el, clear: clear, table: table, bars: bars
  };

  // Short campus names for chart labels
  function shortCampus(name) {
    return name.replace(/^The /, '').replace(/^University of /, '')
      .replace(' University', '').replace('Pennsylvania State', 'Penn State');
  }

  var resolveReady;
  window.SiteReady = new Promise(function (resolve) { resolveReady = resolve; });

  var DATA = null;
  var rows = [];
  var cityName = [];
  var campusName = [];

  function inScope(r) { return r.p !== null && r.p >= SCOPE_MIN && r.p <= SCOPE_MAX; }

  // ---------- Q1: median sale price of every city, price scope ----------
  function renderQ1() {
    var groups = groupBy(rows.filter(inScope), function (r) { return r.c; });
    var items = Object.keys(groups).map(function (k) {
      return { name: cityName[+k], value: median(groups[k].map(function (r) { return r.p; })) };
    }).sort(function (a, b) { return b.value - a.value; });
    var top = bestOf(items, true);
    setText('a1', joinNames(top.map(function (t) { return t.name; })) +
      (top.length > 1 ? ' tie for' : ' has') + ' the highest median sale price: ' + usd(top[0].value) + '.');
    bars(document.getElementById('v1'), items.map(function (it) {
      return { label: it.name, value: it.value, text: usd(it.value), accent: top.indexOf(it) >= 0 };
    }));
  }

  // ---------- Q2: mean vs median, all rows ----------
  function renderQ2() {
    var all = rows.filter(function (r) { return r.p !== null; });
    var groups = groupBy(all, function (r) { return r.c; });
    var items = Object.keys(groups).map(function (k) {
      var prices = groups[k].map(function (r) { return r.p; });
      var m = mean(prices);
      var md = median(prices);
      return {
        name: cityName[+k], key: +k, value: (m - md) / md * 100,
        mean: m, median: md, sales: prices.length
      };
    }).sort(function (a, b) { return b.value - a.value; });

    var top = items[0];
    var topRows = groups[top.key];
    var topPrices = topRows.map(function (r) { return r.p; });
    var big = topPrices.filter(function (p) { return p >= MILLION; });
    var share = sum(big) / sum(topPrices) * 100;
    var largest = Math.max.apply(null, topPrices);

    setText('a2', top.name + ' has the largest gap: its mean sale price (' + usd(top.mean) +
      ') is ' + pctText(top.value) + ' above its median (' + usd(top.median) + ').');
    setText('e2', num(big.length) + ' sales of $1 million or more make up ' + pctText(share) +
      ' of ' + top.name + "'s total sale dollars, and its largest sale, " + usd(largest) +
      ', pulls the mean well above the median.');

    document.getElementById('v2').replaceChildren(table(
      ['City', 'Sales', 'Mean', 'Median', 'Gap above median'],
      items.map(function (it) {
        return [it.name, num(it.sales), usd(it.mean), usd(it.median), pctText(it.value)];
      }), 1, items.map(function (it, i) { return i === 0; })));
  }

  // ---------- Q3: rank by mean, all rows vs price scope ----------
  function renderQ3() {
    var all = rows.filter(function (r) { return r.p !== null; });
    var meanAll = Object.entries(groupBy(all, function (r) { return r.c; })).map(function (e) {
      return { name: cityName[+e[0]], value: mean(e[1].map(function (r) { return r.p; })) };
    });
    var meanScope = Object.entries(groupBy(all.filter(inScope), function (r) { return r.c; })).map(function (e) {
      return { name: cityName[+e[0]], value: mean(e[1].map(function (r) { return r.p; })) };
    });
    var rankA = rankMap(meanAll);
    var rankS = rankMap(meanScope);
    var meanS = {};
    meanScope.forEach(function (it) { meanS[it.name] = it.value; });

    var changed = meanAll.filter(function (it) { return rankA[it.name] !== rankS[it.name]; })
      .sort(function (a, b) { return rankA[a.name] - rankA[b.name]; });
    var parts = changed.map(function (it) {
      var a = rankA[it.name], s = rankS[it.name], n = Math.abs(s - a);
      return it.name + ' moves from rank ' + a + ' to rank ' + s + ' (' + n +
        (n === 1 ? ' position ' : ' positions ') + (s > a ? 'down' : 'up') + ')';
    });
    setText('a3', changed.length === 0 ? 'No city changes rank.'
      : (changed.length === 1 ? '1 city changes rank: ' : num(changed.length) + ' cities change rank: ') +
        parts.join('; ') + '.');

    var sorted = meanAll.slice().sort(function (a, b) { return b.value - a.value; });
    document.getElementById('v3').replaceChildren(table(
      ['City', 'Rank, all rows', 'Rank, $10,000 to $5,000,000', 'Change'],
      sorted.map(function (it) {
        var a = rankA[it.name], s = rankS[it.name];
        var change = a === s ? 'No change' : (Math.abs(s - a) + (Math.abs(s - a) === 1 ? ' position ' : ' positions ') +
          (s > a ? 'down' : 'up'));
        return [it.name, String(a), String(s), change];
      }), 1, sorted.map(function (it) { return rankA[it.name] !== rankS[it.name]; })));
  }

  // ---------- Q4: change in median sale price, campus area, 2024 to 2025 ----------
  function renderQ4() {
    var scope = rows.filter(inScope);
    var byCampus = groupBy(scope, function (r) { return r.u; });
    var items = [];
    Object.keys(byCampus).forEach(function (k) {
      var list = byCampus[k];
      var y24 = list.filter(function (r) { return r.y === 2024; }).map(function (r) { return r.p; });
      var y25 = list.filter(function (r) { return r.y === 2025; }).map(function (r) { return r.p; });
      if (!y24.length || !y25.length) return;
      var m24 = median(y24), m25 = median(y25);
      items.push({ name: campusName[+k], n24: y24.length, m24: m24, n25: y25.length, m25: m25,
        value: (m25 - m24) / m24 * 100 });
    });
    items.sort(function (a, b) { return b.value - a.value; });

    var largest = items[0];
    var decreases = items.filter(function (it) { return it.value < 0; });
    var decText = decreases.length === 0 ? 'No campus area had a decrease.'
      : (decreases.length === 1 ? 'One campus area had a decrease: ' : 'Campus areas with a decrease: ') +
        decreases.map(function (d) { return d.name + ' (' + signedPct(d.value) + ')'; }).join('; ') + '.';
    setText('a4', largest.name + ' had the largest increase, ' + signedPct(largest.value) +
      ' (median ' + usd(largest.m24) + ' in 2024, ' + usd(largest.m25) + ' in 2025). ' + decText);

    window.SiteCharts.column(document.getElementById('c4'), items.map(function (it) {
      return shortCampus(it.name);
    }), items.map(function (it) { return it.value; }), {
      format: function (v) { return dec(v) + '%'; },
      highlight: items.map(function (it, i) { return i === 0 || it.value < 0; }),
      valueLabels: true,
      rotateLabels: true,
      height: 320,
      label: 'Column chart of the percent change in median sale price by campus area, 2024 to 2025'
    });
    document.getElementById('v4').replaceChildren(table(
      ['Campus area', 'Sales 2024', 'Median 2024', 'Sales 2025', 'Median 2025', 'Change'],
      items.map(function (it) {
        return [it.name, num(it.n24), usd(it.m24), num(it.n25), usd(it.m25), signedPct(it.value)];
      }), 1, items.map(function (it, i) { return i === 0 || it.value < 0; })));
  }

  // ---------- Q5: median days on market, campus area ----------
  function renderQ5() {
    var withDays = rows.filter(function (r) { return inScope(r) && r.d !== null; });
    var groups = groupBy(withDays, function (r) { return r.u; });
    var items = Object.keys(groups).map(function (k) {
      return { name: campusName[+k], value: median(groups[k].map(function (r) { return r.d; })), n: groups[k].length };
    }).sort(function (a, b) { return b.value - a.value; });

    var slow = bestOf(items, true);
    var fast = bestOf(items, false);
    setText('a5', 'Slowest: ' + joinNames(slow.map(function (s) { return s.name; })) +
      ' (median ' + dec(slow[0].value) + ' days). Fastest: ' +
      joinNames(fast.map(function (f) { return f.name; })) + ' (median ' + dec(fast[0].value) + ' days).');

    document.getElementById('v5').replaceChildren(table(
      ['Campus area', 'Sales used', 'Median days on market'],
      items.map(function (it) { return [it.name, num(it.n), dec(it.value)]; }), 1,
      items.map(function (it) { return slow.indexOf(it) >= 0 || fast.indexOf(it) >= 0; })));
  }

  // ---------- Q6: annual tax as a share of sale price, campus area ----------
  function renderQ6() {
    var scope = rows.filter(inScope);
    var valid = scope.filter(function (r) { return r.t !== null && r.t > 0 && r.t < 0.1 * r.p; });
    var groups = groupBy(valid, function (r) { return r.u; });
    var items = Object.keys(groups).map(function (k) {
      var list = groups[k];
      return {
        name: campusName[+k],
        value: sum(list.map(function (r) { return r.t; })) / sum(list.map(function (r) { return r.p; })) * 100
      };
    }).sort(function (a, b) { return b.value - a.value; });

    var high = bestOf(items, true);
    var low = bestOf(items, false);
    setText('a6', 'Highest tax burden: ' + joinNames(high.map(function (h) { return h.name; })) +
      ' (' + pctText(high[0].value) + '). Lowest: ' + joinNames(low.map(function (l) { return l.name; })) +
      ' (' + pctText(low[0].value) + ').');
    setText('n6', 'Uses ' + num(valid.length) + ' of ' + num(scope.length) +
      ' sales in the price scope. Left out: a missing tax amount, or a tax of $0 or 10% or more of the sale price.');
    bars(document.getElementById('v6'), items.map(function (it) {
      return { label: it.name, value: it.value, text: pctText(it.value),
        accent: high.indexOf(it) >= 0 || low.indexOf(it) >= 0 };
    }));
  }

  // ---------- Q7: lowest median price for a bedroom count ----------
  function renderQ7() {
    var beds = Number(document.getElementById('q7-beds').value);
    var list = rows.filter(function (r) { return inScope(r) && r.b === beds; });
    var groups = groupBy(list, function (r) { return r.c; });
    var items = Object.keys(groups).map(function (k) {
      return { name: cityName[+k], value: median(groups[k].map(function (r) { return r.p; })), n: groups[k].length };
    }).sort(function (a, b) { return a.value - b.value; });

    if (!items.length) {
      setText('a7', 'No sales with ' + beds + ' bedrooms in the price scope.');
      document.getElementById('v7').replaceChildren();
      return;
    }
    var low = bestOf(items, false);
    setText('a7', 'For ' + beds + '-bedroom sales, the lowest median sale price is ' +
      joinNames(low.map(function (l) { return l.name; })) + ': ' + usd(low[0].value) + '.');
    window.SiteCharts.dot(document.getElementById('c7'), items.map(function (it) { return it.name; }),
      items.map(function (it) { return it.value; }), {
        format: usd,
        highlight: items.map(function (it) { return low.indexOf(it) >= 0; }),
        label: 'Dot plot of median sale price by city for ' + beds + '-bedroom sales'
      });
    document.getElementById('v7').replaceChildren(table(
      ['City', 'Sales', 'Median sale price'],
      items.map(function (it) { return [it.name, num(it.n), usd(it.value)]; }), 1,
      items.map(function (it) { return low.indexOf(it) >= 0; })));
  }

  // ---------- Q8: shortest median days on market for a price range ----------
  function renderQ8() {
    var minEl = document.getElementById('q8-min');
    var maxEl = document.getElementById('q8-max');
    var lo = Number(minEl.value), hi = Number(maxEl.value);
    if (lo > hi) { lo = hi; minEl.value = lo; }
    document.getElementById('q8-min-out').textContent = usd(lo);
    document.getElementById('q8-max-out').textContent = usd(hi);

    var list = rows.filter(function (r) {
      return inScope(r) && r.d !== null && r.p >= lo && r.p <= hi;
    });
    var groups = groupBy(list, function (r) { return r.c; });
    var items = Object.keys(groups).map(function (k) {
      return { name: cityName[+k], value: median(groups[k].map(function (r) { return r.d; })), n: groups[k].length };
    }).sort(function (a, b) { return a.value - b.value; });

    if (!items.length) {
      setText('a8', 'No sales with days on market in this price range.');
      document.getElementById('v8').replaceChildren();
      return;
    }
    var short = bestOf(items, false);
    setText('a8', 'For sales from ' + usd(lo) + ' to ' + usd(hi) + ', the shortest median days on market is ' +
      joinNames(short.map(function (s) { return s.name; })) + ': ' + dec(short[0].value) + ' days (' +
      num(short[0].n) + ' sales used).');
    document.getElementById('v8').replaceChildren(table(
      ['City', 'Sales used', 'Median days on market'],
      items.map(function (it) { return [it.name, num(it.n), dec(it.value)]; }), 1,
      items.map(function (it) { return short.indexOf(it) >= 0; })));
  }

  // ---------- Q9: sales by month, one city and year, all rows with a sale date ----------
  function renderQ9() {
    var city = Number(document.getElementById('q9-city').value);
    var year = Number(document.getElementById('q9-year').value);
    var list = rows.filter(function (r) { return r.c === city && r.y === year; });
    var counts = [];
    for (var m = 1; m <= 12; m++) counts.push(0);
    list.forEach(function (r) { counts[r.m - 1] += 1; });
    var items = counts.map(function (n, i) { return { name: MONTHS[i], value: n, text: num(n) }; });

    if (!list.length) {
      setText('a9', 'No sales with a sale date in ' + cityName[city] + ' in ' + year + '.');
      document.getElementById('v9').replaceChildren();
      return;
    }
    var top = bestOf(items, true);
    setText('a9', cityName[city] + ' had ' + num(list.length) + ' sales in ' + year +
      '. The month with the most sales ' + (top.length > 1 ? 'are ' : 'is ') +
      joinNames(top.map(function (t) { return t.name; })) + ', with ' + num(top[0].value) + '.');
    window.SiteCharts.line(document.getElementById('v9'), MONTHS.map(function (m) { return m.slice(0, 3); }),
      counts, {
        format: num,
        labelMax: true,
        label: 'Line chart of sales per month in ' + cityName[city] + ' in ' + year
      });
  }

  // ---------- Q10: median distance to campus for a campus, budget and bedrooms ----------
  function renderQ10() {
    var campus = Number(document.getElementById('q10-campus').value);
    var budget = Number(document.getElementById('q10-budget').value);
    var minBeds = Number(document.getElementById('q10-beds').value);
    document.getElementById('q10-budget-out').textContent = usd(budget);

    var list = rows.filter(function (r) {
      return inScope(r) && r.u === campus && r.p <= budget && r.b !== null && r.b >= minBeds;
    });
    if (!list.length) {
      setText('a10', 'No sales meet these conditions.');
      return;
    }
    setText('a10', 'Median distance to campus: ' + dec(median(list.map(function (r) { return r.mi; }))) +
      ' miles, from ' + num(list.length) + ' sales in ' + campusName[campus] + ' priced from $10,000 to ' +
      usd(budget) + ' with at least ' + minBeds + ' bedrooms.');
  }

  function fillOptions() {
    var beds = [];
    rows.forEach(function (r) { if (r.b !== null && beds.indexOf(r.b) < 0) beds.push(r.b); });
    beds.sort(function (a, b) { return a - b; });
    var years = [];
    rows.forEach(function (r) { if (r.y !== null && years.indexOf(r.y) < 0) years.push(r.y); });
    years.sort(function (a, b) { return a - b; });

    var defaultBeds = beds.indexOf(3) >= 0 ? 3 : beds[0];
    var defaultYear = years.indexOf(2025) >= 0 ? 2025 : years[years.length - 1];

    var q7 = document.getElementById('q7-controls');
    clear(q7);
    q7.appendChild(control('Bedrooms',
      select('q7-beds', beds.map(function (b) { return { value: b, label: b + (b === 1 ? ' bedroom' : ' bedrooms') }; }), defaultBeds)));

    var q9 = document.getElementById('q9-controls');
    clear(q9);
    var cityOptions = cityName.map(function (name, i) { return { value: i, label: name }; });
    q9.appendChild(control('City', select('q9-city', cityOptions, 0)));
    q9.appendChild(control('Year sold', select('q9-year',
      years.map(function (y) { return { value: y, label: String(y) }; }), defaultYear)));

    var q10 = document.getElementById('q10-controls');
    clear(q10);
    var campusOptions = campusName.map(function (name, i) { return { value: i, label: name }; });
    q10.appendChild(control('Campus area', select('q10-campus', campusOptions, 0)));
    var budget = el('input');
    budget.type = 'range';
    budget.id = 'q10-budget';
    budget.min = SCOPE_MIN; budget.max = SCOPE_MAX; budget.step = 10000; budget.value = 1000000;
    var budgetWrap = el('div');
    var budgetLabel = el('label', '', 'Maximum budget');
    budgetLabel.setAttribute('for', 'q10-budget');
    var budgetOut = el('output'); budgetOut.id = 'q10-budget-out';
    budgetLabel.appendChild(document.createTextNode(' '));
    budgetLabel.appendChild(budgetOut);
    budgetWrap.appendChild(budgetLabel);
    budgetWrap.appendChild(budget);
    q10.appendChild(budgetWrap);
    q10.appendChild(control('Minimum bedrooms', select('q10-beds',
      beds.map(function (b) { return { value: b, label: String(b) }; }), beds.indexOf(3) >= 0 ? 3 : beds[0])));

    var q8 = document.getElementById('q8-controls');
    clear(q8);
    q8.appendChild(rangeControl('q8-min', 'Lowest price', SCOPE_MIN, 'q8-min-out', SCOPE_MIN));
    q8.appendChild(rangeControl('q8-max', 'Highest price', SCOPE_MAX, 'q8-max-out', SCOPE_MAX));
  }

  function rangeControl(id, labelText, value, outId, min) {
    var wrap = el('div');
    var label = el('label', '', labelText);
    label.setAttribute('for', id);
    var out = el('output'); out.id = outId;
    label.appendChild(document.createTextNode(' '));
    label.appendChild(out);
    var input = el('input');
    input.type = 'range';
    input.id = id;
    input.min = SCOPE_MIN; input.max = SCOPE_MAX; input.step = 10000;
    input.value = value;
    wrap.appendChild(label);
    wrap.appendChild(input);
    return wrap;
  }

  // ---------- P1 (Insights): effect of the price rule ----------
  function renderP1() {
    var all = rows.filter(function (r) { return r.p !== null; });
    var scope = all.filter(inScope);
    var lowCount = all.filter(function (r) { return r.p < SCOPE_MIN; }).length;
    var highCount = all.filter(function (r) { return r.p > SCOPE_MAX; }).length;
    var maxSale = Math.max.apply(null, all.map(function (r) { return r.p; }));
    var gAll = groupBy(all, function (r) { return r.c; });
    var gScope = groupBy(scope, function (r) { return r.c; });

    var cities = Object.keys(gAll).map(function (k) {
      var pa = gAll[k].map(function (r) { return r.p; });
      var ps = (gScope[k] || []).map(function (r) { return r.p; });
      return {
        name: cityName[+k], rowsAll: gAll[k],
        meanAll: mean(pa), meanScope: mean(ps),
        medAll: median(pa), medScope: median(ps)
      };
    });
    cities.forEach(function (c) {
      c.change = (c.meanScope - c.meanAll) / c.meanAll * 100;
      c.medGap = Math.abs(c.medScope - c.medAll);
    });

    var rankAll = rankMap(cities.map(function (c) { return { name: c.name, value: c.meanAll }; }));
    var rankScope = rankMap(cities.map(function (c) { return { name: c.name, value: c.meanScope }; }));
    var rankChanges = cities.filter(function (c) { return rankAll[c.name] !== rankScope[c.name]; }).length;

    var byMedian = cities.slice().sort(function (a, b) { return b.medGap - a.medGap; })[0];
    var byMean = cities.slice().sort(function (a, b) { return a.change - b.change; })[0];

    // The single largest sale in the city with the biggest mean change, and the mean without it
    var athMax = Math.max.apply(null, byMean.rowsAll.map(function (r) { return r.p; }));
    var withoutMax = byMean.rowsAll.filter(function (r) { return r.p !== athMax; }).map(function (r) { return r.p; });
    var meanWithoutMax = mean(withoutMax);

    var zeroCount = all.filter(function (r) { return r.p === 0; }).length;
    var excludedCount = lowCount + highCount;
    var textBox = document.getElementById('p1-text');
    clear(textBox);
    [
      'The problem is that some prices are impossible. The data has ' + num(lowCount) +
        ' sales under $10,000, ' + num(zeroCount) + ' of them at $0, and ' + num(highCount) +
        ' sales over $5,000,000, up to ' + usd(maxSale) + '. Together those ' + num(excludedCount) +
        ' rows are ' + pctText(excludedCount / all.length * 100) + ' of all sales. I used sales from $10,000 to $5,000,000 for every question that does not say otherwise, and Q2 and Q3 show all rows as their question asks.',
      'Medians barely move. The largest change in any city\'s median is ' + usd(byMedian.medGap) + ', in ' +
        byMedian.name + ', from ' + usd(byMedian.medAll) + ' to ' + usd(byMedian.medScope) +
        '. A median depends on the middle sale, so ' + num(excludedCount) + ' extreme sales cannot shift it much.',
      'Means move a lot where an extreme sale sits. ' + byMean.name + '\'s mean falls from ' + usd(byMean.meanAll) +
        ' with all rows to ' + usd(byMean.meanScope) + ' in scope, a change of ' + signedPct(byMean.change) +
        '. Removing its single largest sale alone brings the mean to ' + usd(meanWithoutMax) + '.',
      'The rule also changes rankings. ' + num(rankChanges) + ' cities change rank when the rule is applied. ' +
        byMean.name + ' moves from rank ' + rankAll[byMean.name] + ' to rank ' + rankScope[byMean.name] +
        ' by mean, so a ranking built on all rows would place it ahead of cities that it trails in scope.',
      'The cap is a scope decision, not proof that these sales are wrong. Some sales above $5,000,000 may be real luxury homes. The rule is stated at the top of the page and applied the same way to every question.'
    ].forEach(function (text) { textBox.appendChild(el('p', '', text)); });

    var top = cities.slice().sort(function (a, b) { return Math.abs(b.change) - Math.abs(a.change); }).slice(0, 5);
    document.getElementById('p1-table').replaceChildren(table(
      ['City', 'Mean, all rows', 'Mean, in scope', 'Change in mean', 'Median, all rows', 'Median, in scope'],
      top.map(function (c) {
        return [c.name, usd(c.meanAll), usd(c.meanScope), signedPct(c.change), usd(c.medAll), usd(c.medScope)];
      }), 1));
  }

  function renderAll() {
    renderP1();
    renderQ1();
    renderQ2();
    renderQ3();
    renderQ4();
    renderQ5();
    renderQ6();
    renderQ7();
    renderQ8();
    renderQ9();
    renderQ10();
  }

  function wireControls() {
    document.getElementById('q7-controls').addEventListener('change', renderQ7);
    document.getElementById('q8-controls').addEventListener('input', renderQ8);
    document.getElementById('q9-controls').addEventListener('change', renderQ9);
    document.getElementById('q10-controls').addEventListener('input', renderQ10);
    document.getElementById('q10-controls').addEventListener('change', renderQ10);
  }

  function showError(message) {
    for (var i = 1; i <= 10; i++) {
      var a = document.getElementById('a' + i);
      if (a) a.textContent = message;
    }
  }

  fetch('data/site_rows.json')
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (json) {
      DATA = json;
      cityName = json.cities.map(function (c) { return c.city + ', ' + c.state; });
      campusName = json.campuses;
      rows = json.rows.map(function (r) {
        return {
          c: r[0], u: r[1], p: r[2], b: r[3], d: r[4], y: r[5], m: r[6], mi: r[7], t: r[8],
          lat: r[9], lon: r[10], area: r[11], yb: r[12], garage: r[13], base: r[14], fire: r[15]
        };
      });
      fillOptions();
      wireControls();
      renderAll();
      resolveReady({
        rows: rows, cityName: cityName, campusName: campusName,
        cities: DATA.cities, campuses: DATA.campuses, shortCampus: shortCampus
      });
    })
    .catch(function (err) {
      showError('The data could not be loaded (' + err.message + ').');
    });
})();
