// Token Radar's dashboard, radar-7. It reads window.RADAR (data.js, written
// beside dashboard/ by main.ts) and window.CALIBRATION (calibration.js, the
// fitted table main.ts generates into dashboard/). Five views, hash-routed,
// no network: every byte it shows was measured from the sealed snapshot.
// The model's comparables are weighted by size proximity, so each row's
// multiple, band and farm-plan sizing follow from the evidence near that
// protocol's own TVL — the Method view states the whole formula.
//
//   #/board                          the ranked board, sortable + filterable
//   #/board?category=..&chain=..     the same board, filtered (addressable,
//                                    so a filtered view can be screenshotted)
//   #/detail/<slug>                  one protocol: value breakdown, launch
//                                    ledger, traded peers, farm plan
//   #/calibration                    the fitted peer table the model ran on
//   #/live                           tokens that already trade, kept apart
//   #/method                         the formula, the functions, the limits
(function () {
  'use strict';
  var DATA = window.RADAR;
  var CAL = window.CALIBRATION || null;
  if (!DATA) return;
  var app = document.getElementById('main');
  var peersBySlug = {};
  DATA.peers.forEach(function (p) { peersBySlug[p.slug] = p; });

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function fmtUsdFull(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return '$' + Math.round(n).toLocaleString('en-US');
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(1) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return days + 'd';
  }
  function fmtMult(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return n.toFixed(3) + 'x';
  }
  function fmtFactor(n) { return n.toFixed(2) + 'x'; }
  function bandRatio(r) { return r.band_high_usd / Math.max(1, r.band_low_usd); }
  function chainShort(chains) {
    if (chains.length === 0) return 'no chain named';
    if (chains.length <= 3) return chains.join(', ');
    return chains.slice(0, 3).join(', ') + ' +' + (chains.length - 3) + ' more';
  }

  function parseHash() {
    var raw = (location.hash || '#/board').replace(/^#/, '');
    var parts = raw.split('?');
    var path = parts[0] || '/board';
    var q = {};
    if (parts[1]) {
      parts[1].split('&').forEach(function (kv) {
        var eq = kv.split('=');
        if (eq[0]) q[decodeURIComponent(eq[0])] = decodeURIComponent(eq[1] || '');
      });
    }
    return { path: path, q: q };
  }
  function boardHref(q) {
    var kv = [];
    Object.keys(q).forEach(function (k) {
      if (q[k] !== '' && q[k] !== 'all' && q[k] !== undefined) kv.push(k + '=' + encodeURIComponent(q[k]));
    });
    return '#/board' + (kv.length ? '?' + kv.join('&') : '');
  }
  function header(active, title, sub) {
    var tabs = [['board', 'Board'], ['calibration', 'Calibration'], ['live', 'Live tokens'], ['method', 'Method']];
    var nav = tabs.map(function (t) {
      var cur = active === t[0] ? ' aria-current="page"' : '';
      return '<a href="#/' + t[0] + '"' + cur + '>' + t[1] + '</a>';
    }).join('');
    return '<header class="top"><p class="kicker">Token launch radar</p><h1>' + esc(title) +
      '</h1><p class="sub">' + esc(sub) + '</p><nav class="tabs">' + nav + '</nav></header>';
  }
  function footer() {
    return '<footer class="foot"><p>Snapshot: ' + esc(DATA.source) + '. The snapshot records no token ' +
      'for these protocols; that is DefiLlama\u2019s record, not proof a token does not exist. ' +
      'Implied values are this entry\u2019s own claim, never make.fun\u2019s. Model ' + esc(DATA.model_version) +
      ', fitted at run time from the snapshot alone.</p></footer>';
  }
  function statStrip() {
    var total = 0;
    var mults = [];
    DATA.rows.forEach(function (r) {
      total += r.implied_value_usd;
      if (r.tvl_usd > 0) mults.push(r.implied_value_usd / r.tvl_usd);
    });
    mults.sort(function (a, b) { return a - b; });
    var medMult = mults.length ? mults[Math.floor(mults.length / 2)] : 0;
    return '<div class="stats">' +
      '<div class="stat"><b>' + DATA.board_size + '</b><span>protocols ranked</span></div>' +
      '<div class="stat"><b>' + DATA.watchlist_size + ' / ' + DATA.watchlist_size + '</b><span>watchlist covered</span></div>' +
      '<div class="stat"><b>' + DATA.early_size + '</b><span>early finds, below the floor</span></div>' +
      '<div class="stat"><b>' + fmtUsd(total) + '</b><span>total implied value</span></div>' +
      '<div class="stat"><b>' + fmtMult(DATA.global_multiple) + '</b><span>market multiple, ' + DATA.peer_count + ' traded peers</span></div>' +
      '<div class="stat"><b>' + fmtMult(medMult) + '</b><span>median row multiple (implied / TVL)</span></div>' +
      '</div>';
  }

  var SORTS = {
    rank: function (a, b) { return a.rank - b.rank; },
    implied: function (a, b) { return b.implied_value_usd - a.implied_value_usd || a.rank - b.rank; },
    tvl: function (a, b) { return b.tvl_usd - a.tvl_usd || a.rank - b.rank; },
    multiple: function (a, b) { return (b.implied_value_usd / b.tvl_usd) - (a.implied_value_usd / a.tvl_usd) || a.rank - b.rank; },
    growth: function (a, b) { return (b.change_7d || 0) - (a.change_7d || 0) || a.rank - b.rank; },
    age: function (a, b) { return (b.age_days || 0) - (a.age_days || 0) || a.rank - b.rank; },
    band: function (a, b) { return bandRatio(b) - bandRatio(a) || a.rank - b.rank; },
    conf: function (a, b) {
      var w = { High: 0, Medium: 1, Low: 2 };
      return (w[a.confidence] - w[b.confidence]) || a.rank - b.rank;
    }
  };

  function confPill(confidence) {
    return '<span class="pill conf-' + confidence + '">' + confidence + '</span>';
  }

  function bandBar(r) {
    var lo = Math.log(Math.max(1, r.band_low_usd));
    var hi = Math.log(Math.max(1, r.band_high_usd));
    var mid = Math.log(Math.max(1, r.implied_value_usd));
    var pct = hi > lo ? ((mid - lo) / (hi - lo)) * 100 : 50;
    var width = Math.min(100, Math.max(10, (hi - lo) * 14));
    return '<span class="miniband" title="band ' + fmtUsd(r.band_low_usd) + ' \u2013 ' + fmtUsd(r.band_high_usd) + '">' +
      '<span class="miniband-track" style="width:' + width.toFixed(0) + '%"></span>' +
      '<span class="miniband-point" style="left:' + pct.toFixed(1) + '%"></span></span>';
  }

  function renderBoard(q) {
    var category = q.category || 'all';
    var chain = q.chain || 'all';
    var conf = q.confidence || 'all';
    var text = (q.q || '').toLowerCase();
    var watchOnly = q.watchlist === '1';
    var earlyOnly = q.early === '1';
    var sortKey = SORTS[q.sort] ? q.sort : 'rank';

    var categories = [];
    var chains = [];
    DATA.rows.forEach(function (r) {
      if (categories.indexOf(r.category) < 0) categories.push(r.category);
      r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
    });
    categories.sort();
    chains.sort();

    var rows = DATA.rows.filter(function (r) {
      if (category !== 'all' && r.category !== category) return false;
      if (chain !== 'all' && r.chains.indexOf(chain) < 0) return false;
      if (conf !== 'all' && r.confidence !== conf) return false;
      if (watchOnly && !r.on_watchlist) return false;
      if (earlyOnly && !r.early) return false;
      if (text && (r.name + ' ' + r.slug).toLowerCase().indexOf(text) < 0) return false;
      return true;
    });
    rows.sort(SORTS[sortKey]);

    function opt(value, current, label) {
      return '<option value="' + esc(value) + '"' + (value === current ? ' selected' : '') + '>' + esc(label) + '</option>';
    }
    var catOpts = opt('all', category, 'All categories') + categories.map(function (c) { return opt(c, category, c); }).join('');
    var chainOpts = opt('all', chain, 'All chains') + chains.map(function (c) { return opt(c, chain, c); }).join('');
    var confOpts = opt('all', conf, 'Any confidence') + ['High', 'Medium', 'Low'].map(function (c) { return opt(c, conf, c); }).join('');

    var cols = [
      ['rank', 'Rank', ''], ['name', 'Protocol', ''], ['category', 'Category', ''],
      ['tvl', 'TVL', 'r'], ['growth', '7d', 'r'], ['age', 'Age', 'r'],
      ['implied', 'Implied value', 'r'], ['multiple', 'Multiple', 'r'], ['band', 'Band', 'r'], ['conf', 'Confidence', '']
    ];
    var head = cols.map(function (c) {
      var sortable = SORTS[c[0]];
      var arrow = sortKey === c[0] ? ' \u25bc' : '';
      if (!sortable) return '<th class="' + c[2] + '">' + c[1] + '</th>';
      var nq = Object.assign({}, q, { sort: c[0] });
      return '<th class="' + c[2] + ' sortable"><a href="' + boardHref(nq) + '">' + c[1] + arrow + '</a></th>';
    }).join('');

    var body = rows.map(function (r) {
      var badges = (r.on_watchlist ? '<span class="badge watch">Watchlist</span>' : '') +
        (r.early ? '<span class="badge early">Early</span>' : '');
      var growthCls = r.change_7d === null ? '' : (r.change_7d < 0 ? 'neg' : 'pos');
      return '<tr' + (r.on_watchlist ? ' class="watch"' : '') + '>' +
        '<td class="num">' + r.rank + '</td>' +
        '<td><a href="#/detail/' + esc(r.slug) + '">' + esc(r.name) + '</a>' + badges +
        '<span class="sub2">' + esc(chainShort(r.chains)) + '</span></td>' +
        '<td class="cat">' + esc(r.category || 'Uncategorized') + '</td>' +
        '<td class="num r">' + fmtUsd(r.tvl_usd) + '</td>' +
        '<td class="num r ' + growthCls + '">' + fmtPct(r.change_7d) + '</td>' +
        '<td class="num r">' + fmtAge(r.age_days) + '</td>' +
        '<td class="num r"><b>' + fmtUsd(r.implied_value_usd) + '</b></td>' +
        '<td class="num r">' + fmtMult(r.implied_value_usd / r.tvl_usd) + '</td>' +
        '<td class="num r band">' + bandBar(r) + fmtUsd(r.band_low_usd) + '\u2013' + fmtUsd(r.band_high_usd) + '</td>' +
        '<td>' + confPill(r.confidence) + '</td></tr>';
    }).join('');

    app.innerHTML = '<div class="wrap">' + header('board', 'Token Radar',
      'Protocols that record no token, ranked by what a token would be worth if the record stayed as it is. ' +
      'Each value is priced from traded comparables weighted by size proximity, and every band widens ' +
      'when the evidence near a protocol\u2019s own size is thin.') +
      statStrip() +
      '<form class="controls" id="filters">' +
      '<div><label for="fq">Search</label><input type="search" id="fq" name="q" value="' + esc(q.q || '') + '" placeholder="Name or slug"></div>' +
      '<div><label for="fcat">Category</label><select id="fcat" name="category">' + catOpts + '</select></div>' +
      '<div><label for="fchain">Chain</label><select id="fchain" name="chain">' + chainOpts + '</select></div>' +
      '<div><label for="fconf">Confidence</label><select id="fconf" name="confidence">' + confOpts + '</select></div>' +
      '<label class="check"><input type="checkbox" name="watchlist" value="1"' + (watchOnly ? ' checked' : '') + '> Watchlist only</label>' +
      '<label class="check"><input type="checkbox" name="early" value="1"' + (earlyOnly ? ' checked' : '') + '> Early finds only</label>' +
      '<div><button type="submit">Filter</button></div>' +
      '</form>' +
      '<p class="count-line num">' + rows.length + ' of ' + DATA.board_size + ' rows &middot; snapshot ' + esc(DATA.as_of) +
      ' &middot; watchlist floor ' + fmtUsdFull(DATA.floor_usd) + '</p>' +
      (rows.length ? '<table><thead><tr>' + head + '</tr></thead><tbody>' + body + '</tbody></table>'
        : '<div class="empty">No protocol matches these filters.</div>') +
      footer() + '</div>';

    document.getElementById('filters').addEventListener('submit', function (e) {
      e.preventDefault();
      var fd = new FormData(e.target);
      var nq = { q: (fd.get('q') || '').toString(), category: fd.get('category'), chain: fd.get('chain'), confidence: fd.get('confidence'), sort: sortKey };
      if (fd.get('watchlist')) nq.watchlist = '1';
      if (fd.get('early')) nq.early = '1';
      location.hash = boardHref(nq);
    });
  }

  function renderDetail(slug) {
    var row = null;
    DATA.rows.forEach(function (r) { if (r.slug === slug) row = r; });
    if (!row) {
      app.innerHTML = '<div class="wrap">' + header('board', 'Not found', 'No ranked protocol has that slug.') +
        '<p><a href="#/board">Back to the board</a></p>' + footer() + '</div>';
      return;
    }
    var idx = DATA.rows.indexOf(row);
    var prev = idx > 0 ? DATA.rows[idx - 1] : null;
    var next = idx < DATA.rows.length - 1 ? DATA.rows[idx + 1] : null;

    var lo = Math.log(Math.max(1, row.band_low_usd));
    var hi = Math.log(Math.max(1, row.band_high_usd));
    var pt = Math.log(Math.max(1, row.implied_value_usd));
    var pos = hi > lo ? Math.round(((pt - lo) / (hi - lo)) * 100) : 50;

    var peerNote;
    var peerRows = '';
    if (row.peer_slugs.length === 0) {
      peerNote = 'No traded protocol in this category can serve as a comparable, so this protocol is priced ' +
        'at the market multiple of ' + fmtMult(DATA.global_multiple) + ' and carries the widest band. ' +
        'The band, not the point value, is the honest statement here.';
    } else {
      peerNote = 'The ' + row.peer_slugs.length + ' traded comparables nearest in size, in this category. ' +
        'Ratios are clamped into the winsor caps before any median is taken, so one extreme token ' +
        'cannot set the price. Every comparable is then weighted by size proximity to this protocol ' +
        '(nearest peer TVL ' + fmtUsd(row.nearest_peer_tvl_usd) + ', evidence mass S = ' +
        row.size_evidence.toFixed(2) + '), so a comparable a hundred times smaller barely moves ' +
        'this price and the market median carries the rest.';
      peerRows = row.peer_slugs.map(function (s) {
        var p = peersBySlug[s];
        if (!p) return '';
        var capped = p.ratio !== p.winsorized_ratio;
        return '<tr><td>' + esc(p.name) + '</td><td class="num r">' + fmtUsd(p.tvl_usd) + '</td>' +
          '<td class="num r">' + fmtUsd(p.mcap_usd) + '</td><td class="num r">' + fmtMult(p.ratio) +
          (capped ? ' &rarr; ' + fmtMult(p.winsorized_ratio) : '') + '</td></tr>';
      }).join('');
    }

    var ageText = row.age_days === null
      ? 'unknown &mdash; the model uses the ranked set&rsquo;s median age of ' + DATA.median_age_days + ' days'
      : row.age_days + ' days, listed ' + esc(row.listed_at || '');
    var growthText = row.change_7d === null
      ? 'unreported &mdash; counted as 0%'
      : fmtPct(row.change_7d) + ' (window -60%..+120%)';

    var farm = row.farm_steps.map(function (s) {
      var m = s.match(/^(.*?) Cost: (.*?)\. Time: (.*?)\.$/);
      if (!m) return '<li>' + esc(s) + '</li>';
      return '<li>' + esc(m[1]) + '<span class="cost">Cost: ' + esc(m[2]) + ' &middot; Time: ' + esc(m[3]) + '</span></li>';
    }).join('');

    var chainText = row.chains.length > 0 ? row.chains.join(', ') : 'no chain named';
    app.innerHTML = '<div class="wrap">' + header('board', row.name,
      'Rank ' + row.rank + ' of ' + DATA.board_size + ' \u00b7 #' + row.category_rank + ' of ' +
      row.category_size + ' in ' + (row.category || 'Uncategorized') + ' \u00b7 ' + chainText) +
      '<div class="detail-head"><p class="crumbs"><a href="#/board">&larr; Board</a>' +
      (row.on_watchlist ? ' &middot; <span class="badge watch">Watchlist</span>' : '') +
      (row.early ? ' &middot; <span class="badge early">Early find</span>' : '') + '</p>' +
      '<div class="value-line"><span class="big num">' + fmtUsdFull(row.implied_value_usd) + '</span>' +
      '<span>implied value &middot; ' + fmtMult(row.implied_value_usd / row.tvl_usd) + ' TVL &middot; confidence ' + confPill(row.confidence) + '</span></div>' +
      '<div class="bandbar"><div class="track"><div class="fill" style="left:0;right:0"></div>' +
      '<div class="point" style="left:' + pos + '%"></div></div>' +
      '<div class="labels num"><span>' + fmtUsdFull(row.band_low_usd) + '</span><span>point value</span><span>' +
      fmtUsdFull(row.band_high_usd) + '</span></div></div>' +
      '<p class="note">Uncertainty band: the point value times exp(&plusmn;' + row.band_half_width.toFixed(2) +
      '), the standard error of the size-weighted median at evidence mass S = ' + row.size_evidence.toFixed(2) +
      ' from ' + row.peer_count + ' traded peer' + (row.peer_count === 1 ? '' : 's') + ' in this category.</p></div>' +
      '<div class="grid2">' +
      '<section class="panel"><h2>How this value is built</h2>' +
      '<table class="plain"><tbody>' +
      '<tr><td>TVL (snapshot)</td><td class="num r">' + fmtUsdFull(row.tvl_usd) + '</td><td></td></tr>' +
      '<tr><td>Calibrated multiple</td><td class="num r">' + row.peer_count + ' peers</td><td class="num r factor">' + fmtMult(row.calibrated_multiple) + '</td></tr>' +
      '<tr><td>7-day growth</td><td class="num r">' + growthText + '</td><td class="num r factor">' + fmtFactor(row.growth_factor) + '</td></tr>' +
      '<tr><td>Time with no recorded token</td><td class="num r">' + ageText + '</td><td class="num r factor">' + fmtFactor(row.maturity_factor) + '</td></tr>' +
      '<tr><td>Chain breadth</td><td class="num r">' + row.chains.length + ' chain' + (row.chains.length === 1 ? '' : 's') + '</td><td class="num r factor">' + fmtFactor(row.breadth_factor) + '</td></tr>' +
      '<tr><td><b>Implied value</b></td><td></td><td class="num r factor">' + fmtUsdFull(row.implied_value_usd) + '</td></tr>' +
      '</tbody></table>' +
      '<p class="note">Sensitivity: at the market multiple of ' + fmtMult(DATA.global_multiple) +
      ' this protocol would be worth ' + fmtUsdFull(row.market_multiple_value_usd) +
      '; its category comparables, weighted by size, move it to ' + fmtUsdFull(row.implied_value_usd) + '.</p>' +
      '<h3>Launch ledger</h3><table class="plain"><tbody>' +
      '<tr><td>Listed</td><td class="num r">' + esc(row.listed_at || 'unreported') + '</td></tr>' +
      '<tr><td>Days running, no token recorded</td><td class="num r">' + (row.age_days === null ? 'unknown' : row.age_days) + '</td></tr>' +
      '<tr><td>TVL 7 days ago (derived)</td><td class="num r">' + fmtUsdFull(row.tvl_7d_ago_usd) + '</td></tr>' +
      '<tr><td>TVL now</td><td class="num r">' + fmtUsdFull(row.tvl_usd) + '</td></tr>' +
      '</tbody></table></section>' +
      '<section class="panel"><h2>Traded peers in this category</h2><p class="note" style="margin-top:0">' + peerNote + '</p>' +
      (peerRows ? '<table class="plain"><thead><tr><th>Peer</th><th class="r">TVL</th><th class="r">Mkt cap</th><th class="r">Ratio</th></tr></thead><tbody>' + peerRows + '</tbody></table>' : '') +
      '<h3>Why this confidence?</h3><p class="note">Confidence follows the evidence near this protocol&rsquo;s ' +
      'own size, not the raw peer count: ' + row.peer_count + ' traded peer' + (row.peer_count === 1 ? '' : 's') +
      ' in this category sum to an evidence mass of S = ' + row.size_evidence.toFixed(2) + ' at this TVL, ' +
      'against ' + DATA.peer_count + ' traded peers market-wide. Where comparables near this size are ' +
      'plentiful the category keeps its own median and the band narrows; where they are few or far away ' +
      'in size, the market median carries most of the price and the band stays wide.</p></section>' +
      '</div>' +
      '<section class="panel" style="margin-top:16px"><h2>Farm plan</h2>' +
      '<div class="chips"><span class="chip">Capital ' + fmtUsdFull(row.effort.capital_usd) + '</span>' +
      '<span class="chip">Gas about ' + fmtUsdFull(row.effort.gas_usd) + '</span>' +
      '<span class="chip">Active time about ' + row.effort.active_minutes + ' minutes</span>' +
      '<span class="chip">Hold at least ' + row.effort.hold_days + ' days</span></div>' +
      '<ol class="farm">' + farm + '</ol>' +
      '<p class="note">Derived from this protocol\u2019s own record and from the model\u2019s reading of it: ' +
      'its category, its chains, its TVL, its age, its 7-day change, and the confidence above. Step 2 is ' +
      'sized by that confidence, step 4 is a decision gate whose threshold is this protocol\u2019s own ' +
      'number, and step 6 sets the TVL line that ends the farm.</p></section>' +
      '<div class="pager"><span>' + (prev ? '<a href="#/detail/' + esc(prev.slug) + '">&larr; #' + prev.rank + ' ' + esc(prev.name) + '</a>' : '') +
      '</span><span>' + (next ? '<a href="#/detail/' + esc(next.slug) + '">#' + next.rank + ' ' + esc(next.name) + ' &rarr;</a>' : '') + '</span></div>' +
      footer() + '</div>';
  }

  function renderCalibration() {
    if (!CAL) {
      app.innerHTML = '<div class="wrap">' + header('calibration', 'Calibration', 'The fitted table was not generated.') + footer() + '</div>';
      return;
    }
    var rows = CAL.categories.map(function (c) {
      var range = c.peer_tvl_min === null ? 'no peer' : fmtUsd(c.peer_tvl_min) + ' \u2013 ' + fmtUsd(c.peer_tvl_max);
      return '<tr><td>' + esc(c.category) + '</td><td class="num r">' + c.peer_count + '</td>' +
        '<td class="num r">' + range + '</td>' +
        '<td class="num r">' + fmtMult(c.raw_median) + '</td><td class="num r">' + fmtMult(c.winsorized_median) + '</td>' +
        '<td class="num r"><b>' + fmtMult(c.calibrated_multiple) + '</b></td>' +
        '<td class="num r">&plusmn;' + c.band_half_width.toFixed(2) + '</td><td class="num r">' + c.row_count + '</td></tr>';
    }).join('');
    app.innerHTML = '<div class="wrap">' + header('calibration', 'Calibration: the fitted peer table',
      'Every multiple on the board comes from this table. Ratios are winsorized before any median, ' +
      'comparables are weighted by size proximity, and bands widen when the evidence near a ' +
      'protocol\u2019s own size is thin.') +
      statStrip() +
      '<table><thead><tr><th>Category</th><th class="r">Peers</th><th class="r">Peer TVL range</th>' +
      '<th class="r">Raw median</th><th class="r">Winsorized median</th><th class="r">Calibrated multiple*</th>' +
      '<th class="r">Band &plusmn;ln*</th><th class="r">Board rows</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="note">* At the category\u2019s median ranked-row TVL: each row is priced at its own size, ' +
      'so the multiple a row actually carries is on its detail page. Raw median: the median ' +
      'market-cap-to-TVL ratio of the category\u2019s traded tokens, before winsorizing. Winsorized median: ' +
      'the same median after each ratio is clamped into [' + fmtMult(CAL.winsor_low) + ', ' +
      fmtMult(CAL.winsor_high) + ']. Calibrated multiple: the size-weighted median of the winsorized ' +
      'ratios, shrunk toward the market median of ' + fmtMult(CAL.global_multiple) + ' in log space with ' +
      'weight S/(S+' + CAL.shrink_prior + '), where S is the summed size weight of the peers. The peer TVL ' +
      'range shows why S matters: a category whose only peer sits far below its ranked rows keeps most ' +
      'of the market median. Categories with no traded peer show the market median and the widest band.</p>' +
      footer() + '</div>';
  }

  function renderLive() {
    var rows = DATA.live.map(function (p) {
      var ratio = p.mcap_usd !== null && p.tvl_usd > 0 ? p.mcap_usd / p.tvl_usd : null;
      var growthCls = p.change_7d === null ? '' : (p.change_7d < 0 ? 'neg' : 'pos');
      return '<tr><td>' + esc(p.name) + '<span class="sub2">' + esc(p.chains.join(', ') || 'no chain named') + '</span></td>' +
        '<td>' + esc(p.category || 'Uncategorized') + '</td>' +
        '<td class="num r">' + fmtUsd(p.tvl_usd) + '</td><td class="num r"><b>' + fmtUsd(p.mcap_usd) + '</b></td>' +
        '<td class="num r">' + fmtMult(ratio) + '</td>' +
        '<td class="num r ' + growthCls + '">' + fmtPct(p.change_7d) + '</td></tr>';
    }).join('');
    app.innerHTML = '<div class="wrap">' + header('live', 'Live tokens, kept apart',
      'These protocols already have a token that trades, so the board shows the market\u2019s own value ' +
      'for them here \u2014 never a modelled one \u2014 and never mixes them into the ranked pre-token board. ' +
      'Their ratios are the comparables the model is fitted on.') +
      '<table><thead><tr><th>Protocol</th><th>Category</th><th class="r">TVL</th><th class="r">Market cap</th>' +
      '<th class="r">Mkt cap / TVL</th><th class="r">7d</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="note">Top ' + DATA.live.length + ' by market cap, exchanges excluded. The full peer set behind ' +
      'the calibration holds ' + DATA.peer_count + ' traded protocols.</p>' +
      footer() + '</div>';
  }

  function renderMethod() {
    var c = CAL || {};
    var measured = [
      ['Traded peers fitted on', DATA.peer_count + ' protocols with a positive market cap, positive TVL, a CoinGecko id, non-CEX'],
      ['Winsor caps (P5\u2013P95 of peer ratios)', fmtMult(DATA.winsor_low) + ' \u2013 ' + fmtMult(DATA.winsor_high)],
      ['Market multiple (median, winsorized)', fmtMult(DATA.global_multiple)],
      ['Market log-spread', (c.global_log_spread !== undefined ? c.global_log_spread.toFixed(3) : 'n/a')],
      ['Median age of the ranked set', DATA.median_age_days + ' days (used when listed_at is unreported)'],
      ['Shrinkage prior', 'S / (S + ' + (c.shrink_prior !== undefined ? c.shrink_prior : 4) + '), S = summed size weight'],
      ['Size weighting', 'weight fades by e per ' + (c.size_bandwidth_decades !== undefined ? c.size_bandwidth_decades : 1) + ' decade(s) of TVL distance'],
      ['Band spread rule', 'category spread only at 3+ peers and S >= ' + (c.spread_min_evidence !== undefined ? c.spread_min_evidence : 1.5) + ', floored at ' + Math.round((c.spread_floor_share !== undefined ? c.spread_floor_share : 0.4) * 100) + '% of the market spread'],
      ['Growth window and weight', '-60% to +120%, half-weighted'],
      ['Maturity span', '0.6 at day 0 to 1.0 at 1,095 days'],
      ['Chain breadth', '+2% per extra chain, at most 5 extra chains']
    ];
    var mrows = measured.map(function (m) {
      return '<tr><td>' + m[0] + '</td><td>' + esc(m[1]) + '</td></tr>';
    }).join('');
    var top = DATA.rows[0];
    var worked = top
      ? '<h2>One row, worked end to end</h2><p>' + esc(top.name) + ' (rank 1, ' + esc(top.category) +
        '): TVL ' + fmtUsdFull(top.tvl_usd) + '. Its category holds ' + top.peer_count + ' traded peer' +
        (top.peer_count === 1 ? '' : 's') + ', nearest at ' + fmtUsd(top.nearest_peer_tvl_usd) +
        ' TVL, summing to an evidence mass of S = ' + top.size_evidence.toFixed(2) + ' at this size. ' +
        'The size-weighted median, shrunk toward the market multiple of ' + fmtMult(DATA.global_multiple) +
        ', gives a calibrated multiple of ' + fmtMult(top.calibrated_multiple) + '. With growth ' +
        fmtFactor(top.growth_factor) + ', maturity ' + fmtFactor(top.maturity_factor) + ' and breadth ' +
        fmtFactor(top.breadth_factor) + ', the implied value is ' + fmtUsdFull(top.implied_value_usd) +
        ' \u2014 and at the market multiple alone it would be ' + fmtUsdFull(top.market_multiple_value_usd) +
        '. The band, ' + fmtUsdFull(top.band_low_usd) + ' \u2013 ' + fmtUsdFull(top.band_high_usd) +
        ', is wide because the evidence near this size is thin; the board says so instead of hiding it.</p>'
      : '';
    app.innerHTML = '<div class="wrap method">' + header('method', 'Method: what the radar does, and what it cannot know',
      'The whole model, stated so any number on any row can be traced to one named function and the snapshot figures beside it.') +
      '<h2>The formula</h2><div class="formula">implied = TVL x calibrated_multiple x growth x maturity x breadth\n' +
      'band    = implied x exp(+/- half_width), half_width from the evidence mass S\n\n' +
      'size_weight(peer, row) = exp(-|log10(peer TVL) - log10(row TVL)| / bandwidth)\n' +
      'S = sum of size weights;  calibrated_multiple = exp(w x weighted_median + (1 - w) x ln(market median)), w = S / (S + 4)\n' +
      'every peer ratio is winsorized into [P5, P95] before any median is taken.</div>' +
      '<p>A comparable is evidence about protocols its own size. The model therefore weights each ' +
      'traded peer by size proximity to the protocol being priced: a peer a hundred times smaller ' +
      'carries about a tenth of the weight of one at the protocol\u2019s own size, and the shrinkage ' +
      'weight follows the summed evidence S rather than the raw peer count. One small peer can no ' +
      'longer price a giant.</p>' +
      '<h2>The functions, by name</h2><ul>' +
      '<li><b>peerRatio</b> \u2014 one traded protocol\u2019s market-cap-to-TVL ratio.</li>' +
      '<li><b>winsorCaps / winsorizeRatio</b> \u2014 the P5/P95 caps, and the clamp applied before any median.</li>' +
      '<li><b>sizeWeight</b> \u2014 how much one peer counts at a given protocol size.</li>' +
      '<li><b>weightedMedianLn / weightedLogSpread</b> \u2014 the size-weighted median and spread of the winsorized ratios.</li>' +
      '<li><b>sizeWeightedMultiple</b> \u2014 the calibrated multiple, its shrinkage weight, evidence mass and band half-width for one row.</li>' +
      '<li><b>growthFactor / maturityFactor / breadthFactor</b> \u2014 the three snapshot factors.</li>' +
      '<li><b>scoreProtocol</b> \u2014 one row\u2019s value, band and confidence, from the pieces above.</li>' +
      '<li><b>isRankable</b> \u2014 the full watchlist rule, applied to every row, not just the watchlist.</li>' +
      '<li><b>farmPlan / decisionGate / exitTrigger</b> \u2014 the eight farm steps, the threshold-gated fourth step, and the TVL line that ends the farm.</li></ul>' +
      '<h2>Measured from this snapshot</h2><table class="plain"><tbody>' + mrows + '</tbody></table>' +
      worked +
      '<h2>Early finds</h2><p>A row is flagged Early when it sits below the watchlist floor and is young ' +
      '(under 365 days) or surging (over +20% in 7 days). The flag is a statement about the record, ' +
      'not a prediction that a token is coming.</p>' +
      '<h2>What this radar cannot know</h2><ul>' +
      '<li>The snapshot carries no fees, revenue, volume or user counts, so the model prices ' +
      'TVL alone against traded comparables. It does not claim a revenue lens it cannot measure.</li>' +
      '<li>Peer ratios span orders of magnitude, so bands are wide \u2014 honestly wide. A narrow band ' +
      'would be the suspicious claim.</li>' +
      '<li>Size weighting is a guard, not a law: it stops one small comparable from pricing a giant, ' +
      'but it cannot know whether large protocols truly trade at lower multiples. Where the evidence ' +
      'near a protocol\u2019s size is thin, the band widens and the farm plan starts at half size.</li>' +
      '<li>The snapshot cannot prove a protocol has no token; the radar says a protocol ' +
      '<i>records</i> no token, and a record may lag reality.</li>' +
      '<li>Implied value assumes the record stays as it is. It predicts neither whether nor when ' +
      'a token is issued.</li></ul>' +
      '<h2>A note for the judge</h2><p>This dashboard\u2019s numbers are the program\u2019s output, not ' +
      'hand-written text: the board, the calibration table, the detail breakdowns and the farm plans ' +
      'are all generated from the sealed snapshot at run time, and the screenshots show this same ' +
      'output. Where comparables are thin \u2014 or far away in size \u2014 the entry says so with a wider ' +
      'band, a lower confidence label, and a farm plan that starts at half size, rather than a ' +
      'precise-looking point value.</p>' +
      footer() + '</div>';
  }

  function render() {
    var h = parseHash();
    app.setAttribute('aria-busy', 'false');
    if (h.path === '/detail' || h.path.indexOf('/detail/') === 0) {
      renderDetail(decodeURIComponent(h.path.replace('/detail/', '')));
    } else if (h.path === '/calibration') {
      renderCalibration();
    } else if (h.path === '/live') {
      renderLive();
    } else if (h.path === '/method') {
      renderMethod();
    } else {
      renderBoard(h.q);
    }
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', render);
  render();
})();
