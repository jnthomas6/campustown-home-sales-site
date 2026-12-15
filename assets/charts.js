/* Small SVG chart helpers: column, line and dot plot.
   Colours come from the CSS roles on :root, so light and dark modes both work.
   Each chart is drawn into a container and scales to its width. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  function node(tag, attrs, css) {
    var n = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    Object.keys(css || {}).forEach(function (k) { n.style.setProperty(k, css[k]); });
    return n;
  }

  function root(container, w, h, label) {
    while (container.firstChild) container.removeChild(container.firstChild);
    var svg = node('svg', { viewBox: '0 0 ' + w + ' ' + h, role: 'img', 'aria-label': label });
    svg.style.width = '100%';
    svg.style.height = 'auto';
    svg.style.display = 'block';
    container.appendChild(svg);
    return svg;
  }

  // Fill for mark i. With opts.highlight, answer marks use the accent and the rest are quiet.
  function colorFor(opts, i) {
    if (!opts.highlight) return 'var(--series-1)';
    return opts.highlight[i] ? 'var(--accent)' : 'var(--quiet)';
  }

  function label(svg, x, y, str, o) {
    o = o || {};
    var t = node('text', {
      x: x, y: y,
      'text-anchor': o.anchor || 'start',
      'dominant-baseline': o.baseline || 'middle'
    }, {
      fill: o.fill || 'var(--text-secondary)',
      'font-size': (o.size || 11) + 'px',
      'font-variant-numeric': 'tabular-nums'
    });
    if (o.rotate) t.setAttribute('transform', 'rotate(' + o.rotate + ' ' + x + ' ' + y + ')');
    t.textContent = str;
    svg.appendChild(t);
    return t;
  }

  // A "nice" axis: round low and high bounds to a step of 1, 2, 5 or 10 times a power of ten.
  function niceTicks(lo, hi, count) {
    if (hi === lo) hi = lo + 1;
    var raw = (hi - lo) / count;
    var mag = Math.pow(10, Math.floor(Math.log10(raw)));
    var step = mag * 10;
    [1, 2, 5, 10].some(function (c) {
      if (c * mag >= raw) { step = c * mag; return true; }
      return false;
    });
    var low = Math.floor(lo / step) * step;
    var high = Math.ceil(hi / step) * step;
    var list = [];
    for (var t = low; t <= high + step / 2; t += step) list.push(Math.round(t * 1e6) / 1e6);
    return { lo: low, hi: high, step: step, list: list };
  }

  // Column chart. Negative values hang below the zero line.
  // opts: format(v), valueLabels (bool), height, rotateLabels (bool), label (aria)
  function column(container, labels, values, opts) {
    opts = opts || {};
    var W = 640, H = opts.height || 300;
    var padL = 60, padR = 12, padT = 18;
    var padB = opts.rotateLabels ? 96 : 34;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var fmt = opts.format || String;
    var svg = root(container, W, H, opts.label || 'Column chart');

    var vmax = Math.max(0, Math.max.apply(null, values));
    var vmin = Math.min(0, Math.min.apply(null, values));
    var t = niceTicks(vmin, vmax, 4);
    function y(v) { return padT + (t.hi - v) / (t.hi - t.lo) * plotH; }

    t.list.forEach(function (tick) {
      svg.appendChild(node('line', {
        x1: padL, x2: W - padR, y1: y(tick), y2: y(tick),
        stroke: 'var(--gridline)', 'stroke-width': 1
      }));
      label(svg, padL - 8, y(tick), fmt(tick), { anchor: 'end' });
    });

    var n = values.length, band = plotW / n, bw = Math.min(band * 0.62, 40);
    values.forEach(function (v, i) {
      var cx = padL + i * band + band / 2;
      var top = Math.min(y(0), y(v)), h = Math.max(1, Math.abs(y(v) - y(0)));
      svg.appendChild(node('rect', {
        x: cx - bw / 2, y: top, width: bw, height: h, rx: 3
      }, { fill: colorFor(opts, i) }));
      if (opts.valueLabels) {
        var ly = v >= 0 ? top - 6 : top + h + 12;
        label(svg, cx, ly, fmt(v), { anchor: 'middle', size: 10, fill: 'var(--text-primary)' });
      }
      label(svg, cx, H - padB + 16, labels[i], {
        anchor: opts.rotateLabels ? 'end' : 'middle',
        rotate: opts.rotateLabels ? -35 : 0,
        size: 11,
        baseline: 'middle'
      });
    });
    svg.appendChild(node('line', {
      x1: padL, x2: W - padR, y1: y(0), y2: y(0),
      stroke: 'var(--text-muted)', 'stroke-width': 1
    }));
  }

  // Line chart with a marker at each point. Zero-based y axis.
  // opts: format(v), height, label (aria), labelMax (bool)
  function line(container, labels, values, opts) {
    opts = opts || {};
    var W = 640, H = opts.height || 260;
    var padL = 60, padR = 16, padT = 22, padB = 34;
    var plotW = W - padL - padR, plotH = H - padT - padB;
    var fmt = opts.format || String;
    var svg = root(container, W, H, opts.label || 'Line chart');

    var vmax = Math.max.apply(null, values);
    var t = niceTicks(0, vmax, 4);
    function y(v) { return padT + (t.hi - v) / (t.hi - t.lo) * plotH; }
    var n = values.length;
    function x(i) { return padL + (n > 1 ? i / (n - 1) : 0.5) * plotW; }

    t.list.forEach(function (tick) {
      svg.appendChild(node('line', {
        x1: padL, x2: W - padR, y1: y(tick), y2: y(tick),
        stroke: 'var(--gridline)', 'stroke-width': 1
      }));
      label(svg, padL - 8, y(tick), fmt(tick), { anchor: 'end' });
    });

    var d = values.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' ');
    svg.appendChild(node('path', {
      d: d, fill: 'none', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round'
    }, { stroke: 'var(--series-1)' }));

    values.forEach(function (v, i) {
      svg.appendChild(node('circle', {
        cx: x(i), cy: y(v), r: 4, 'stroke-width': 2
      }, { fill: 'var(--series-1)', stroke: 'var(--surface-1)' }));
      label(svg, x(i), H - padB + 16, labels[i], { anchor: 'middle', size: 11 });
    });

    if (opts.labelMax) {
      var best = 0;
      values.forEach(function (v, i) { if (v > values[best]) best = i; });
      label(svg, x(best), y(values[best]) - 10, fmt(values[best]), {
        anchor: 'middle', size: 11, fill: 'var(--text-primary)'
      });
    }
  }

  // Dot plot: one row per label, dot placed on a value axis.
  // opts: format(v), height, label (aria), axisMin
  function dot(container, labels, values, opts) {
    opts = opts || {};
    var W = 640, rowH = 24;
    var padL = 170, padR = 70, padT = 8, padB = 30;
    var H = padT + labels.length * rowH + padB;
    var plotW = W - padL - padR;
    var fmt = opts.format || String;
    var svg = root(container, W, H, opts.label || 'Dot plot');

    var lo = opts.axisMin !== undefined ? opts.axisMin : Math.min.apply(null, values);
    var hi = Math.max.apply(null, values);
    var t = niceTicks(lo, hi, 4);
    function x(v) { return padL + (v - t.lo) / (t.hi - t.lo) * plotW; }

    t.list.forEach(function (tick) {
      svg.appendChild(node('line', {
        x1: x(tick), x2: x(tick), y1: padT, y2: H - padB,
        stroke: 'var(--gridline)', 'stroke-width': 1
      }));
      label(svg, x(tick), H - padB + 14, fmt(tick), { anchor: 'middle', size: 10 });
    });

    labels.forEach(function (name, i) {
      var cy = padT + i * rowH + rowH / 2;
      label(svg, padL - 10, cy, name, { anchor: 'end', size: 11, fill: 'var(--text-primary)' });
      svg.appendChild(node('circle', {
        cx: x(values[i]), cy: cy, r: 5, 'stroke-width': 2
      }, { fill: colorFor(opts, i), stroke: 'var(--surface-1)' }));
      label(svg, x(values[i]) + 9, cy, fmt(values[i]), { anchor: 'start', size: 10, fill: 'var(--text-primary)' });
    });
  }

  window.SiteCharts = { column: column, line: line, dot: dot, niceTicks: niceTicks };
})();
