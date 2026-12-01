/* Refonte visuelle (style du Bridge Commandes & Factures) :
   - police Inter, filets beige, boutons actifs bleu nuit #2a3f50 ;
   - 4 carrés en haut (CA HT, commandé, reçu / supposé reçu, facturé) avec une colonne par jour
     (période d'un mois ou moins) ou par mois, recalculés selon la période et les filtres ;
   - les anciennes tuiles (#metrics-row) sont masquées mais restent calculées en arrière-plan.
   Données : commandes déjà chargées (S.filtered), ventes du Sheet (cache tfb-ventes-v1, règles de
   window.__tfbCA), balance comptable Pennylane (route /api/facture-bridge, comme l'ancienne tuile). */
(function () {
  var LAB_CODES = { CF: 1, Lognes: 1 };
  var COUL = { lab: '#C8A17A', res: '#6B7C8C', ven: '#3D5A73', b2b: '#C8A17A', ev: '#8B7FD1' };
  var MOIS = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Aoû', 'Sep', 'Oct', 'Nov', 'Déc'];
  var facCache = {}, facEnCours = {}, derniereSig = '';
  var kpi = null, kpiT = 0;
  try { kpi = JSON.parse(localStorage.getItem('tfb-kpi-bridge') || 'null'); } catch (e) { kpi = null; }
  function chargerKpi() {
    if (Date.now() - kpiT < 10 * 60 * 1000) return;
    kpiT = Date.now();
    fetch('https://bridge-commandes-factures.netlify.app/api/kpi', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.mois) return;
        kpi = { at: j.at, mois: j.mois };
        try { localStorage.setItem('tfb-kpi-bridge', JSON.stringify(kpi)); } catch (e) {}
        derniereSig = ''; planifier();
      })
      .catch(function () {});
  }

  /* ---------- Style ---------- */
  var lk = document.createElement('link');
  lk.rel = 'stylesheet';
  lk.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap';
  document.head.appendChild(lk);
  var st = document.createElement('style');
  st.id = 'tfb-refonte-style';
  st.textContent =
    ':root{--sans:Inter,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;--bg:#F3F4F6;--bor:#E4E0D8;--bor2:#D4CFC5;' +
    '--tx:#1A1A18;--tx2:#585F68;--tx3:#9B9890;--brand:#2A3F50;--brand-hover:#1F3040;--brand-deep:#2A3F50;--gold:#2A3F50;--gdark:#2A3F50;--amber:#2A3F50}' +
    'html body{font-family:var(--sans);font-size:13px;letter-spacing:-.05px}' +
    '#metrics-row{display:none !important}' +
    '#tfb-kpi{flex:1 1 100%;width:100%;box-sizing:border-box;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:0 0 12px}' +
    '#tfb-kpi .tk{padding:12px 12px 10px}#tfb-kpi .tk-v{font-size:clamp(17px,1.5vw,25px)}#tfb-kpi .tk-t{font-size:10px;letter-spacing:.4px}#tfb-kpi .tk-s,#tfb-kpi .tk-l{font-size:10.5px}#tfb-kpi .tk-t,#tfb-kpi .tk-s{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.tk{background:#fff;border:1px solid var(--bor);border-radius:10px;padding:14px 16px 12px;min-width:0;display:flex;flex-direction:column}' +
    '.tk-t{font-size:10.5px;font-weight:700;letter-spacing:.7px;text-transform:uppercase;color:var(--tx3);display:flex;align-items:center;gap:6px}' +
    '.tk-t img{width:14px;height:14px;border-radius:3px}' +
    '.tk-v{font-size:25px;font-weight:700;letter-spacing:-.5px;color:var(--tx);margin:6px 0 2px;font-variant-numeric:tabular-nums}' +
    '.tk-s{font-size:11.5px;color:var(--tx2);min-height:16px}' +
    '.tk-s b{font-weight:600;color:var(--tx)}' +
    '.tk-g{display:flex;align-items:flex-end;gap:3px;height:104px;margin-top:12px;border-bottom:1px solid var(--bor)}' +
    '.tk-g{position:relative}' +
    '.tk-c{flex:1;min-width:0;height:100%;display:flex;align-items:flex-end;justify-content:center;cursor:default}' +
    '.tk-b{width:72%;max-width:34px;display:flex;flex-direction:column-reverse;border-radius:5px 5px 2px 2px;overflow:hidden}' +
    '.tk-b > div + div{border-bottom:1.5px solid #fff}' +
    '.tk-svg{position:absolute;left:0;top:0;width:100%;height:100%;overflow:visible;pointer-events:none}' +
    '.tk-p{position:absolute;width:8px;height:8px;margin:0 0 -4px -4px;border-radius:50%;background:#16A34A;border:1.5px solid #fff;box-sizing:border-box;z-index:2;pointer-events:auto;cursor:default}' +
    '.tk-p.encours{background:#9B9890}' +
    '.tk-ax{position:absolute;right:-2px;top:-14px;font-size:9.5px;color:#16A34A;font-weight:600}' +
    '.tk-fc{justify-content:flex-start}.tk-fc .tk-v{font-size:clamp(22px,2vw,32px) !important;color:#2A3F50;margin-top:10px}' +
    '.tk-fc .tk-r{display:flex;justify-content:space-between;gap:6px;font-size:10.5px;color:var(--tx2);margin-top:6px;white-space:nowrap}.tk-fc .tk-r b{font-weight:600;color:var(--tx)}' +
    '.tk-badge{display:inline-block;margin-top:8px;font-size:9.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#92400E;background:#FEF3C7;border-radius:4px;padding:2px 6px;align-self:flex-start}' +
    '.tk-kp{display:flex;align-items:center;gap:10px;margin-top:10px;padding:7px 10px;border-radius:8px;background:#E7F6EC}' +
    '.tk-kp b{font-size:18px;font-weight:700;color:#15803D;white-space:nowrap}' +
    '.tk-kp span{font-size:10.5px;line-height:1.35;color:#166534}' +
    '.tk-pl{position:absolute;transform:translate(-50%,0);margin-bottom:7px;font-size:9.5px;font-weight:600;color:#15803D;white-space:nowrap;z-index:2;pointer-events:none}' +
    '.tk-pca{background:#3D5A73}.tk-pca.vide{background:#fff;border:2px solid #3D5A73}' +
    '.tk-fcv{display:flex;align-items:baseline;gap:8px;margin:6px 0 2px}.tk-fcv span{font-size:clamp(22px,2vw,30px);font-weight:700;letter-spacing:-.6px;color:var(--tx)}' +
    '.tk-fcv em{font-style:normal;font-size:9.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#92400E;background:#FEF3C7;border-radius:4px;padding:2px 6px}' +
    '.tk-bar{height:7px;border-radius:4px;background:#F1EFEA;overflow:hidden;margin-top:3px}.tk-bar div{height:100%;border-radius:4px}' +
    '.tk-fcm{display:flex;align-items:flex-end;gap:3px;height:44px;margin-top:12px;border-bottom:1px solid var(--bor)}' +
    '.tk-fcm div{flex:1;min-width:0;height:100%;display:flex;align-items:flex-end;justify-content:center}.tk-fcm i{display:block;width:70%;max-width:14px;border-radius:3px 3px 1px 1px}' +
    '.tk-rb{margin-left:auto;font-size:13px;font-weight:700;letter-spacing:0;color:#15803D;background:#E7F6EC;border-radius:6px;padding:2px 8px;cursor:default}' +
    '.tk-gy{margin-left:40px}' +
    '.tk-gl{position:absolute;left:0;right:0;border-top:1px dashed #E4E0D8;pointer-events:none}' +
    '.tk-gl span{position:absolute;right:100%;margin-right:6px;transform:translateY(-50%);font-size:9.5px;color:var(--tx3);white-space:nowrap}' +
    '.tk-l i.ln{height:2px;width:12px;vertical-align:3px;background:#16A34A}' +
    '.tk-c:hover{opacity:.8}' +
    '.tk-wrap{display:flex;margin-top:12px}.tk-wrap .tk-g{flex:1;min-width:0;margin-top:0}.tk-gtx .tk-b{opacity:.55}.tk-gtx .tk-c{position:relative;z-index:1}' +
    '.tk-z{position:absolute;left:0;right:0;pointer-events:none}' +
    '.tk-ax{position:relative;width:30px;height:104px;margin-left:3px;border-left:1px solid rgba(22,163,74,.4)}' +
    '.tk-ax span{position:absolute;left:0;transform:translateY(50%);padding-left:6px;font-size:9.5px;font-weight:500;color:#15803D;white-space:nowrap;line-height:1}' +
    '.tk-ax span::before{content:"";position:absolute;left:0;top:50%;width:3px;border-top:1px solid rgba(22,163,74,.6)}' +
    '.tk-xl{margin-right:33px}' +
    '.tk-x{display:flex;gap:3px;margin-top:4px}' +
    '.tk-x span{flex:1;min-width:0;text-align:center;font-size:10px;color:var(--tx3);white-space:nowrap;overflow:visible}' +
    '.tk-l{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:8px;font-size:11px;color:var(--tx2)}' +
    '.tk-l i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:5px;vertical-align:0}' +
    '.tk-l b{font-weight:600;color:var(--tx);margin-left:3px}' +
    '.tk-vide{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;font-size:11.5px;color:var(--tx3);' +
    'border:1px dashed var(--bor);border-radius:8px;margin-top:12px;min-height:92px;padding:8px}' +
    /* tableau des commandes : la colonne Commandé HT (8e) redevient visible */
    '#tbl-cmd > colgroup > col:nth-child(8){visibility:visible !important}' +
    '#tbl-cmd:not(:has(> colgroup)) > * > tr > :nth-child(8):not([colspan]){display:table-cell !important}' +
    '#tbl-cmd td.tfb-nofac{color:var(--tx3)}' +
    /* tableau des commandes : 10 colonnes de même largeur */
    '#tbl-cmd{table-layout:fixed !important;width:100% !important;min-width:0 !important}' +
    '#tbl-cmd th,#tbl-cmd td{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#tbl-cmd > colgroup > col{width:10% !important}';
  (document.body || document.documentElement).appendChild(st);

  /* ---------- Outils ---------- */
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); }
  function eur(v) { return Math.round(v || 0).toLocaleString('fr-FR') + ' €'; }
  function jours(a, b) { var out = [], d = new Date(a + 'T00:00:00Z'), f = new Date(b + 'T00:00:00Z'); while (d <= f && out.length < 800) { out.push(iso(d)); d.setUTCDate(d.getUTCDate() + 1); } return out; }
  function periode() { try { var p = getPeriodDates(); return p && p.startDate && p.endDate ? p : null; } catch (e) { return null; } }
  function decoupe(p) {
    var js = jours(p.startDate, p.endDate);
    if (js.length <= 31) return { mode: 'j', cles: js, lbl: js.map(function (j, i) { var d = +j.slice(8); return (js.length <= 10 || i === 0 || d === 1 || d % 5 === 0) ? String(d) : ''; }) };
    var cles = [];
    js.forEach(function (j) { var m = j.slice(0, 7); if (cles[cles.length - 1] !== m) cles.push(m); });
    return { mode: 'm', cles: cles, lbl: cles.map(function (m) { return MOIS[+m.slice(5) - 1]; }) };
  }
  function bornes(cle, p) {
    if (cle.length === 10) return [cle, cle];
    var y = +cle.slice(0, 4), m = +cle.slice(5);
    var deb = cle + '-01', fin = iso(new Date(Date.UTC(y, m, 0)));
    if (deb < p.startDate) deb = p.startDate;
    if (fin > p.endDate) fin = p.endDate;
    return [deb, fin];
  }
  function indexDe(dateIso, dec) {
    if (!dateIso) return -1;
    var k = dec.mode === 'j' ? dateIso.slice(0, 10) : dateIso.slice(0, 7);
    var i = dec.cles.indexOf(k);
    if (i >= 0) return i;
    return k < dec.cles[0] ? 0 : dec.cles.length - 1;
  }
  function filtreAchats() {
    var site = (document.getElementById('f-site') || {}).value || 'all';
    var fourn = S.fournSel && Object.keys(S.fournSel).length;
    return { tout: S.group === 'all' && site === 'all' && !fourn };
  }

  /* ---------- Données ---------- */
  function achats(dec) {
    var cmd = dec.cles.map(function () { return [0, 0]; }), rec = dec.cles.map(function () { return [0, 0]; });
    var n = 0;
    (S.filtered || []).forEach(function (r) {
      if (r.isTransfer) return;
      var lab = LAB_CODES[r.siteCode] ? 0 : 1;
      n++;
      var i = indexDe(r.orderDate, dec);
      if (i >= 0) cmd[i][lab] += +r.total || 0;
      var j = indexDe(r.receptionDate || r.deliveryDate || r.orderDate, dec);
      if (j >= 0) rec[j][lab] += +(r.__recu != null ? r.__recu : r.total) || 0;
    });
    /* Suivi de réception : parmi les commandes livrées ce jour (ou ce mois), part réceptionnée
       dans Inpulse au plus tard 2 jours après la date de livraison. Livraisons futures exclues. */
    var auj = iso(new Date()), cpt = dec.cles.map(function () { return [0, 0, false]; }), totN = 0, totOk = 0;
    (S.filtered || []).forEach(function (r) {
      if (r.isTransfer || !r.deliveryDate) return;
      var dl = r.deliveryDate.slice(0, 10);
      if (dl > auj) return;
      var k = dec.mode === 'j' ? dl : dl.slice(0, 7), i = dec.cles.indexOf(k);
      if (i < 0) return;
      var d = new Date(dl + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 2);
      var limite = iso(d), rc = (r.receptionDate || '').slice(0, 10);
      var ok = !!rc && rc <= limite;
      cpt[i][0]++; if (ok) cpt[i][1]++;
      if (limite > auj) cpt[i][2] = true;
      totN++; if (ok) totOk++;
    });
    var rcp = cpt.map(function (c) { return c[0] ? { n: c[0], ok: c[1], pct: Math.round(c[1] / c[0] * 100), encours: c[2] } : null; });
    return { cmd: cmd, rec: rec, n: n, rcp: rcp, rcpPct: totN ? Math.round(totOk / totN * 100) : null };
  }
  function ventes(dec, p) {
    var d = null;
    try { d = JSON.parse(localStorage.getItem('tfb-ventes-v1') || 'null'); } catch (e) {}
    if (!d || !d.byCodeMonth || typeof window.__tfbCA !== 'function') return null;
    var orig = window.getPeriodDates, out = [], etat = [], lastDay = d.lastDay;
    try {
      dec.cles.forEach(function (cle) {
        var b = bornes(cle, p);
        if (lastDay && b[0] > lastDay) { out.push([0, 0, 0]); etat.push('vide'); return; }
        window.getPeriodDates = function () { return { startDate: b[0], endDate: b[1] }; };
        var r = window.__tfbCA(d) || { btq: 0, b2b: 0, ev: 0 };
        out.push([r.btq || 0, r.b2b || 0, r.ev || 0]); etat.push(lastDay && b[1] > lastDay ? 'partiel' : 'complet');
      });
    } finally { window.getPeriodDates = orig; }
    return { rows: out, etat: etat, lastDay: lastDay };
  }
  function facture(p) {
    var cle = p.startDate + '_' + p.endDate;
    if (!facCache[cle]) { try { var mem = JSON.parse(localStorage.getItem('tfb-refonte-fac-' + cle) || 'null'); if (mem && mem.jours) facCache[cle] = mem; } catch (e) {} }
    if (!facEnCours[cle] && (!facCache[cle] || Date.now() - (facCache[cle].t || 0) > 10 * 60 * 1000)) {
      facEnCours[cle] = true;
      fetch('/api/facture-bridge?start=' + encodeURIComponent(p.startDate) + '&end=' + encodeURIComponent(p.endDate))
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) throw new Error((j && j.error) || 'réponse vide');
          var v = { jours: j.jours || {}, lab: j.lab, reseau: j.reseau, total: j.total, t: Date.now() };
          facCache[cle] = v;
          try { localStorage.setItem('tfb-refonte-fac-' + cle, JSON.stringify(v)); } catch (e) {}
        })
        .catch(function (e) { if (!facCache[cle] || !facCache[cle].jours) facCache[cle] = { erreur: String(e.message || e), t: Date.now() }; })
        .then(function () { facEnCours[cle] = false; derniereSig = ''; planifier(); });
    }
    return facCache[cle] || null;
  }

  /* ---------- Rendu ---------- */
  function graph(rows, lbl, coul, titres, ligne) {
    var tots = rows.map(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); });
    var max = Math.max.apply(null, tots.concat([1]));
    var g = rows.map(function (r, i) {
      var h = Math.max(tots[i] > 0 ? 2 : 0, tots[i] / max * 100 * (ligne ? 0.62 : 1));
      return '<div class="tk-c" title="' + titres[i] + ' : ' + eur(tots[i]) + '"><div class="tk-b" style="height:' + h + '%">' +
        r.map(function (x, k) { return x > 0 ? '<div style="flex:' + x + ';background:' + coul[k] + '"></div>' : ''; }).join('') + '</div></div>';
    }).join('');
    var ov = '';
    if (ligne) {
      /* courbe d'un seul tenant : les jours sans livraison sont enjambés, tracé lissé (Catmull-Rom) */
      var n = ligne.length, P = [], pts = '';
      var vals = ligne.filter(Boolean).map(function (p) { return p.pct; });
      /* échelle fixe 0-100 % lue sur l'axe de droite */
      var yPct = function (v) { return 4 + (100 - v) * 0.96; };
      /* plus d'étiquettes : le détail reste au survol des points */
      ligne.forEach(function (p, i) {
        if (!p) return;
        var x = (i + 0.5) / n * 100, y = yPct(p.pct);
        P.push([x, y]);
        pts += '<span class="tk-p' + (p.encours ? ' encours' : '') + '" style="left:' + x + '%;bottom:' + (100 - y) + '%" title="' + titres[i] +
          ' : ' + (p.tip || (p.ok + ' / ' + p.n + ' commandes réceptionnées à J+2 (' + p.pct + ' %)')) + (p.encours ? ' · J+2 pas encore atteint' : '') + '"></span>';
      });
      var d = '';
      if (P.length > 1) {
        d = 'M' + P[0][0].toFixed(2) + ',' + P[0][1].toFixed(2);
        for (var q = 0; q < P.length - 1; q++) {
          var p0 = P[q - 1] || P[q], p1 = P[q], p2 = P[q + 1], p3 = P[q + 2] || p2;
          d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(2) + ',' + Math.min(100, Math.max(0, p1[1] + (p2[1] - p0[1]) / 6)).toFixed(2) +
            ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(2) + ',' + Math.min(100, Math.max(0, p2[1] - (p3[1] - p1[1]) / 6)).toFixed(2) +
            ' ' + p2[0].toFixed(2) + ',' + p2[1].toFixed(2);
        }
      }
      ov = '<svg class="tk-svg" viewBox="0 0 100 100" preserveAspectRatio="none">' + [d].filter(Boolean).map(function (dd) {
        return '<path d="' + dd + '" fill="none" stroke="#16A34A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
      }).join('') + '</svg>' + pts;
    }
    var xs = lbl.map(function (l) { return '<span>' + l + '</span>'; }).join('');
    if (!ligne) return '<div class="tk-g">' + g + ov + '</div><div class="tk-x">' + xs + '</div>';
    var zones = '<div class="tk-z" style="bottom:76.8%;height:23.2%;background:rgba(22,163,74,.08)"></div>' +
      '<div class="tk-z" style="bottom:48%;height:28.8%;background:rgba(239,159,39,.09)"></div>' +
      '<div class="tk-z" style="bottom:0;height:48%;background:rgba(226,75,74,.06)"></div>';
    var ax = [0, 50, 80, 100].map(function (p) { return '<span style="bottom:' + (p * 0.96) + '%">' + p + ' %</span>'; }).join('');
    return '<div class="tk-wrap"><div class="tk-g tk-gtx">' + zones + g + ov + '</div><div class="tk-ax">' + ax + '</div></div><div class="tk-x tk-xl">' + xs + '</div>';
  }
  function lisse(P) {
    if (P.length < 2) return '';
    var c = function (v) { return Math.min(100, Math.max(0, v)).toFixed(2); };
    var d = 'M' + P[0][0].toFixed(2) + ',' + P[0][1].toFixed(2);
    for (var q = 0; q < P.length - 1; q++) {
      var p0 = P[q - 1] || P[q], p1 = P[q], p2 = P[q + 1], p3 = P[q + 2] || p2;
      d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(2) + ',' + c(p1[1] + (p2[1] - p0[1]) / 6) + ' ' +
        (p2[0] - (p3[0] - p1[0]) / 6).toFixed(2) + ',' + c(p2[1] - (p3[1] - p1[1]) / 6) + ' ' + p2[0].toFixed(2) + ',' + p2[1].toFixed(2);
    }
    return d;
  }
  /* CA en courbe : total lissé sur fond léger ; dernier point en pointillé et vide s'il est incomplet */
  function courbe(vals, lbl, titres, etat, bud) {
    var n = vals.length, max = Math.max.apply(null, vals.concat(bud || [], [1])) * 1.05, P = [], idx = [];
    vals.forEach(function (v, i) { if (etat[i] === 'vide') return; P.push([(i + 0.5) / n * 100, 100 - v / max * 88]); idx.push(i); });
    var nComplet = P.length;
    if (nComplet && etat[idx[nComplet - 1]] === 'partiel') nComplet--;
    var plein = P.slice(0, nComplet), d = lisse(plein), pts = '';
    var aire = plein.length > 1 ? d + ' L' + plein[plein.length - 1][0].toFixed(2) + ',100 L' + plein[0][0].toFixed(2) + ',100 Z' : '';
    var tiret = (nComplet > 0 && nComplet < P.length) ? 'M' + P[nComplet - 1][0].toFixed(2) + ',' + P[nComplet - 1][1].toFixed(2) + ' L' + P[nComplet][0].toFixed(2) + ',' + P[nComplet][1].toFixed(2) : '';
    P.forEach(function (p, k) {
      var i = idx[k], part = etat[i] === 'partiel';
      pts += '<span class="tk-p tk-pca' + (part ? ' vide' : '') + '" style="left:' + p[0] + '%;bottom:' + (100 - p[1]) + '%" title="' + titres[i] + ' : ' + eur(vals[i]) + (part ? ' (incomplet)' : '') + '"></span>';
    });
    /* lignes de repère horizontales, à des montants ronds en milliers d'euros */
    var brut = max / 4, puis = Math.pow(10, Math.floor(Math.log10(Math.max(brut, 1)))), pas = puis;
    [1, 2, 2.5, 5, 10].some(function (m) { if (m * puis >= brut) { pas = m * puis; return true; } return false; });
    var rep = '';
    for (var g = pas; g < max; g += pas) {
      rep += '<div class="tk-gl" style="top:' + (100 - g / max * 88) + '%"><span>' + Math.round(g / 1000).toLocaleString('fr-FR') + ' k€</span></div>';
    }
    return '<div class="tk-g tk-gy">' + rep + '<svg class="tk-svg" viewBox="0 0 100 100" preserveAspectRatio="none">' +
      (aire ? '<path d="' + aire + '" fill="#3D5A73" fill-opacity=".1"/>' : '') +
      (d ? '<path d="' + d + '" fill="none" stroke="#3D5A73" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/>' : '') +
      (tiret ? '<path d="' + tiret + '" fill="none" stroke="#3D5A73" stroke-width="2" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>' : '') +
      (bud ? '<path d="' + lisse(bud.map(function (b, i) { return [(i + 0.5) / n * 100, 100 - b / max * 88]; })) + '" fill="none" stroke="' + COUL_BUD + '" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>' : '') +
      '</svg>' + pts +
      (bud ? bud.map(function (b, i) { return '<span class="tk-p tk-pbu" style="left:' + ((i + 0.5) / n * 100) + '%;bottom:' + (b / max * 88) + '%" title="B2627 · ' + titres[i] + ' : ' + eur(b) + '"></span>'; }).join('') : '') +
      '</div><div class="tk-x tk-gy">' + lbl.map(function (l) { return '<span>' + l + '</span>'; }).join('') + '</div>';
  }
  function legende(noms, coul, totaux) {
    return '<div class="tk-l">' + noms.map(function (n, k) {
      return '<span><i style="background:' + coul[k] + '"></i>' + n + '<b>' + eur(totaux[k]) + '</b></span>';
    }).join('') + '</div>';
  }
  function somme(rows, k) { return rows.reduce(function (a, r) { return a + (r[k] || 0); }, 0); }
  function logo(dom) { return '<img src="https://www.google.com/s2/favicons?sz=64&domain=' + dom + '" alt="">'; }
  function titresDe(dec) {
    return dec.cles.map(function (c) {
      return c.length === 10 ? c.slice(8) + '/' + c.slice(5, 7) + '/' + c.slice(0, 4) : MOIS[+c.slice(5) - 1] + ' ' + c.slice(0, 4);
    });
  }

  /* Budget B2627 : budget-b2627.json (onglets BUDGET walk-in + delivery du « Suivi du CA vs. Budget »),
     montants par code boutique (codes des ventes) et par jour depuis d0. */
  var COUL_BUD = '#E8892B', BUD = null;
  (function () {
    var st = document.createElement('style');
    st.textContent = '.tk-p.tk-pbu{opacity:0!important;width:14px;height:14px}';
    document.head.appendChild(st);
    fetch('/budget-b2627.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) { if (j && j.v) { BUD = j; try { rendre(); } catch (e) {} } }).catch(function () {});
  })();
  function budget(dec, p, jusqua) {
    if (!BUD) return null;
    var site = (document.getElementById('f-site') || {}).value || 'all', codes;
    if (site !== 'all') codes = [site];
    else { try { codes = perimeterSites().map(function (x) { return x.code; }); } catch (e) { codes = Object.keys(BUD.v); } }
    var vs = typeof VERS_SHEET !== 'undefined' ? VERS_SHEET : {};
    codes = codes.map(function (c) { return vs[c] || c; });
    var d0 = Date.parse(BUD.d0 + 'T00:00:00Z'), tot = 0, comp = 0, aDesValeurs = false;
    var iFin = jusqua ? Math.round((Date.parse(jusqua + 'T00:00:00Z') - d0) / 864e5) : Infinity;
    var vals = dec.cles.map(function (cle) {
      var b = bornes(cle, p), s = 0;
      var i0 = Math.round((Date.parse(b[0] + 'T00:00:00Z') - d0) / 864e5), i1 = Math.round((Date.parse(b[1] + 'T00:00:00Z') - d0) / 864e5);
      codes.forEach(function (c) { var a = BUD.v[c]; if (!a) return; for (var i = Math.max(0, i0); i <= i1 && i < a.length; i++) { s += a[i]; if (i <= iFin) comp += a[i]; } });
      if (s) aDesValeurs = true; tot += s; return s;
    });
    return aDesValeurs ? { vals: vals, tot: tot, comp: comp } : null;
  }

  function rendre() {
    var mr = document.getElementById('metrics-row');
    if (!mr || typeof S === 'undefined' || !S.filtered) return;
    var p = periode(); if (!p) return;
    var dec = decoupe(p), titres = titresDe(dec);
    var box = document.getElementById('tfb-kpi');
    if (!box) { box = document.createElement('div'); box.id = 'tfb-kpi'; mr.parentNode.insertBefore(box, mr); }

    chargerKpi();
    var a = achats(dec), v = ventes(dec, p), f = filtreAchats(), fac = f.tout ? facture(p) : null;
    var html = '', caTot = null, facTot = null, facRowsM = null;

    /* CA HT */
    if (v) {
      var tv = [somme(v.rows, 0), somme(v.rows, 1), somme(v.rows, 2)], bu = budget(dec, p, v.lastDay);
      caTot = tv[0] + tv[1] + tv[2];
      html += '<div class="tk"><div class="tk-t">Chiffre d\'affaires HT</div>' +
        '<div class="tk-v">' + eur(tv[0] + tv[1] + tv[2]) + '</div>' +
        '<div class="tk-s">' + (v.lastDay ? 'Ventes jusqu\'au ' + v.lastDay.slice(8) + '/' + v.lastDay.slice(5, 7) + '/' + v.lastDay.slice(0, 4) : '') + (bu && bu.comp ? (function () { var e = (tv[0] / bu.comp - 1) * 100; return ' · <b style="color:' + (e >= 0 ? '#16A34A' : '#DC2626') + '">' + (e >= 0 ? '+' : '−') + Math.abs(e).toFixed(1).replace('.', ',') + ' %</b> vs B2627'; })() : '') + '</div>' +
        courbe(v.rows.map(function (r) { return r[0] + r[1] + r[2]; }), dec.lbl, titres, v.etat, bu && bu.vals) +
        (function () { /* B2B et Événement n'apparaissent que s'il y en a sur la période et le périmètre choisis */ var noms = [], cl = [], vl = []; [['Ventes', COUL.ven], ['B2B', COUL.b2b], ['Événement', COUL.ev]].forEach(function (s, k) { if (k === 0 || Math.round(tv[k]) !== 0) { noms.push(s[0]); cl.push(s[1]); vl.push(tv[k]); } }); if (bu) { noms.push('B2627 à date'); cl.push(COUL_BUD); vl.push(bu.comp); } return legende(noms, cl, vl); })() + '</div>';
    } else {
      html += '<div class="tk"><div class="tk-t">Chiffre d\'affaires HT</div><div class="tk-v">—</div><div class="tk-s"></div><div class="tk-vide">Chargement des ventes…</div></div>';
    }

    /* Commandé et reçu */
    [['cmd', 'Total commandé HT', 'Inpulse + TFB OPS · date de commande'], ['rec', 'Total reçu / supposé reçu HT', 'Inpulse + TFB OPS · date de réception']].forEach(function (x) {
      var rows = a[x[0]], tl = somme(rows, 0), tr = somme(rows, 1);
      html += '<div class="tk"><div class="tk-t">' + logo('inpulse.ai') + x[1] +
        (x[0] === 'rec' && a.rcpPct != null ? '<span class="tk-rb" title="Livraisons pointées en réception dans Inpulse sous 48 h (au plus tard J+2 après la date de livraison)">' + a.rcpPct + ' %</span>' : '') + '</div>' +
        '<div class="tk-v">' + eur(tl + tr) + '</div>' +
        '<div class="tk-s"><b>' + a.n.toLocaleString('fr-FR') + '</b> commandes · ' + x[2] + '</div>' +
        graph(rows, dec.lbl, [COUL.lab, COUL.res], titres, x[0] === 'rec' ? a.rcp : null) +
        legende(['TFB LAB', 'TFB RÉSEAU'], [COUL.lab, COUL.res], [tl, tr]).replace('</div>', x[0] === 'rec' && a.rcpPct != null ?
          '<span><i class="ln"></i>% réceptionné sous 48 h</span></div>' : '</div>') + '</div>';
    });

    /* Facturé */
    var tFac = '<div class="tk"><div class="tk-t">' + logo('pennylane.com') + 'Total facturé HT</div>';
    if (!f.tout) {
      html += tFac + '<div class="tk-v">—</div><div class="tk-s">Balance comptable Pennylane</div>' +
        '<div class="tk-vide">Disponible uniquement pour tout le périmètre : la balance comptable ne se découpe ni par boutique ni par fournisseur.</div></div>';
    } else if (!fac || (!fac.jours && !fac.erreur)) {
      html += tFac + '<div class="tk-v">…</div><div class="tk-s">Balance comptable Pennylane</div><div class="tk-vide">Lecture de la balance comptable…</div></div>';
    } else if (!fac.jours) {
      html += tFac + '<div class="tk-v">—</div><div class="tk-s">Balance comptable Pennylane</div><div class="tk-vide">Lecture impossible : ' + fac.erreur + '</div></div>';
    } else {
      var mois = {}, ordre = [];
      Object.keys(fac.jours).sort().forEach(function (k) {
        var m = k.slice(0, 7); if (!mois[m]) { mois[m] = [0, 0]; ordre.push(m); }
        mois[m][0] += +fac.jours[k].lab || 0; mois[m][1] += +fac.jours[k].reseau || 0;
      });
      var rowsF, lblF, titF;
      if (dec.mode === 'm') {
        rowsF = dec.cles.map(function (c) { return mois[c] || [0, 0]; }); lblF = dec.lbl; titF = titres;
      } else {
        rowsF = ordre.map(function (m) { return mois[m]; });
        lblF = ordre.map(function (m) { return MOIS[+m.slice(5) - 1]; });
        titF = ordre.map(function (m) { return MOIS[+m.slice(5) - 1] + ' ' + m.slice(0, 4); });
      }
      var fl = somme(rowsF, 0), fr = somme(rowsF, 1);
      facTot = fl + fr;
      facRowsM = dec.mode === 'm' ? rowsF : null;
      /* % de factures Pennylane rapprochées à une commande (en €), publié par le Bridge (/api/kpi) */
      var clesF = dec.mode === 'm' ? dec.cles : ordre, ligneF = null, badgeF = '';
      if (kpi && kpi.mois) {
        var sT = 0, sO = 0;
        ligneF = clesF.map(function (c, i) {
          var m = kpi.mois[c];
          if (!m || !(m.t > 0)) return null;
          sT += m.t; sO += m.ok;
          return { pct: Math.round(m.ok / m.t * 100), ok: m.ok, n: m.t, encours: false,
            tip: Math.round(m.ok / m.t * 100) + ' % des factures rapprochées à une commande (' + eur(m.ok) + ' sur ' + eur(m.t) + ', ' + m.nok + ' / ' + m.nt + ' factures)' };
        });
        if (!ligneF.some(Boolean)) ligneF = null;
        if (sT > 0) badgeF = '<span class="tk-rb" title="Factures Pennylane (LAB + RÉSEAU) rapprochées à une commande Inpulse, en €, calcul du Bridge' +
          (kpi.at ? ' · mis à jour le ' + new Date(kpi.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '') + '">' + Math.round(sO / sT * 100) + ' %</span>';
      }
      html += tFac.replace('</div>', badgeF + '</div>') + '<div class="tk-v">' + eur(fl + fr) + '</div>' +
        '<div class="tk-s">Balance comptable Pennylane' + (dec.mode === 'j' ? ' · détail par mois uniquement' : '') + '</div>' +
        graph(rowsF, lblF, [COUL.lab, COUL.res], titF, ligneF) +
        legende(['TFB LAB', 'TFB RÉSEAU'], [COUL.lab, COUL.res], [fl, fr]).replace('</div>', ligneF ? '<span><i class="ln"></i>% rapproché à une commande</span></div>' : '</div>') + '</div>';
    }
    /* 5e tuile : Food Cost prévisionnel = achats facturés (balance comptable) / CA HT, sans variation de stock */
    var moisCourant = iso(new Date()).slice(0, 7), previ = p.endDate >= moisCourant + '-01';
    var fc = (caTot && facTot != null) ? facTot / caTot * 100 : null;
    var pc1 = function (x) { return x.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %'; };
    var fcH = '<div class="tk tk-fc"><div class="tk-t" title="Achats facturés (balance comptable Pennylane) / CA HT, hors variation de stock">Food cost prévisionnel</div>';
    if (fc == null) {
      fcH += '<div class="tk-v">—</div><div class="tk-vide">' + (f.tout ? 'En attente du CA ou du facturé' : 'Disponible uniquement pour tout le périmètre') + '</div>';
    } else {
      fcH += '<div class="tk-fcv"><span>' + pc1(fc) + '</span>' + (previ ? '<em>Prévisionnel</em>' : '') + '</div>' +
        '<div class="tk-s">Achats facturés ÷ CA HT · hors inventaire</div>' +
        '<div class="tk-r"><span>Achats facturés</span><b>' + eur(facTot) + '</b></div><div class="tk-bar"><div style="width:' + Math.min(100, fc) + '%;background:#2A3F50"></div></div>' +
        '<div class="tk-r"><span>CA HT</span><b>' + eur(caTot) + '</b></div><div class="tk-bar"><div style="width:100%;background:#C8A17A"></div></div>';
      if (facRowsM && v && dec.cles.length > 1) {
        var fm = dec.cles.map(function (c, i) {
          var ca = v.rows[i][0] + v.rows[i][1] + v.rows[i][2], fa = facRowsM[i][0] + facRowsM[i][1];
          return ca > 0 && fa > 0 ? fa / ca * 100 : null;
        });
        var okm = fm.filter(function (x) { return x != null; });
        if (okm.length) {
          var mn = Math.min.apply(null, okm), mx = Math.max.apply(null, okm), lo2 = Math.max(0, mn - 3);
          fcH += '<div class="tk-fcm">' + fm.map(function (x, i) {
            var enc = dec.cles[i] === moisCourant;
            return '<div title="' + titres[i] + ' : ' + (x == null ? '—' : pc1(x)) + (enc ? ' (mois en cours)' : '') + '"><i style="height:' +
              (x == null ? 0 : Math.max(8, (x - lo2) / Math.max(0.1, mx - lo2) * 100)) + '%;background:' + (enc ? '#D3D1C7' : '#2A3F50') + '"></i></div>';
          }).join('') + '</div><div class="tk-x">' + dec.lbl.map(function (l) { return '<span>' + l + '</span>'; }).join('') + '</div>' +
            '<div class="tk-s" style="margin-top:4px">Food cost par mois</div>';
        }
      }
    }
    html += fcH + '</div>';
    box.innerHTML = html;
  }

  /* ---------- Rafraîchissement : à chaque changement de période, filtre ou données ---------- */
  function signature() {
    var p = periode(); if (!p || typeof S === 'undefined' || !S.filtered) return '';
    var t = 0; for (var i = 0; i < S.filtered.length; i++) t += +S.filtered[i].total || 0;
    return [p.startDate, p.endDate, S.filtered.length, Math.round(t), S.group, (document.getElementById('f-site') || {}).value,
      S.fournSel ? Object.keys(S.fournSel).length : 0, localStorage.getItem('tfb-ventes-v1') ? 1 : 0].join('|');
  }
  var minut = null;
  function planifier() { clearTimeout(minut); minut = setTimeout(verifier, 150); }
  function verifier() {
    var s = signature();
    if (!s || s === derniereSig) return;
    derniereSig = s;
    try { rendre(); } catch (e) { console.error('tfb-refonte', e); }
  }
  setInterval(verifier, 1000);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', planifier); else planifier();
})();

/* Détail de commande : PDF Inpulse à gauche, récap à droite.
   Le contenu existant du détail (en-tête, infos, lignes) est déplacé tel quel dans la colonne de droite. */
(function () {
  var css = document.createElement('style');
  css.textContent =
    '.cdxp{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:16px;align-items:start}' +
    '.cdxp-pdf{position:sticky;top:8px;background:#fff;border:1px solid var(--bor,#E4E0D8);border-radius:8px;overflow:hidden;height:600px;display:flex;align-items:center;justify-content:center;color:#8A8680;font-size:12px}' +
    '.cdxp-pdf iframe{width:100%;height:100%;border:0;display:block}' +
    '.cdxp-r{min-width:0}' +
    '.cdxp-r .cdx-info{grid-template-columns:repeat(4,minmax(0,1fr))!important;row-gap:4px}' +
    '.cdxp-r .cdx-info .l:nth-child(-n+4){order:1}.cdxp-r .cdx-info .v:nth-child(-n+12){order:2}.cdxp-r .cdx-info .l:nth-child(n+5){order:3}.cdxp-r .cdx-info .v:nth-child(n+13){order:4}' +
    '.cdxp-r .cdx-info .v{overflow:hidden;text-overflow:ellipsis}' +
    '.cdxp-r table.cd-tbl thead th:nth-child(2),.cdxp-r table.cd-tbl thead th:nth-child(3),.cdxp-r table.cd-tbl tbody td:nth-child(2),.cdxp-r table.cd-tbl tbody td:nth-child(3){display:none}' +
    '.cdxp-r{overflow-x:auto}' +
    '.cdxp-r table.cd-tbl{table-layout:auto!important;width:100%!important}' +
    '.cdxp-r table.cd-tbl col,.cdxp-r table.cd-tbl th,.cdxp-r table.cd-tbl td{width:auto!important}' +
    '@media (max-width:1100px){.cdxp{grid-template-columns:1fr}.cdxp-pdf{position:static;height:480px}}';
  document.head.appendChild(css);
  var blobs = {};
  function urlPdf(c) {
    var a = c.querySelector('.cdx-act a.cdx-dl') || c.querySelector('.cdx-act a.cdx-view');
    return a ? a.getAttribute('href') : '';
  }
  function message(box, txt) {
    if (box.getAttribute('data-m') === txt) return;
    box.setAttribute('data-m', txt); box.removeAttribute('data-u');
    box.innerHTML = '<span>' + txt + '</span>';
  }
  /* ---- Commandes TFB OPS : le bon de commande n'existe pas dans Inpulse, il est reconstitué
     à partir de TFB OPS (même contenu que le BDC envoyé), avec les photos des bons de livraison ---- */
  var OPS = {}, PHOTOS = {};
  function esc(v) { return String(v == null ? '' : v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function e2(n) { return (+n || 0).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  function q(n) { return (+n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 3 }); }
  function dt(v) { if (!v) return '—'; var d = new Date(String(v).length === 10 ? v + 'T12:00:00' : v); return isNaN(d) ? String(v) : d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }); }
  function chargerOps(oid) {
    if (!OPS[oid]) OPS[oid] = fetch('/api/proxy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: '/tfbops/commande', body: { id: oid } }) })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function (e) { delete OPS[oid]; throw e; });
    return OPS[oid];
  }
  function bdcOps(c, pourImpression) {
    var port = +((c.montants || {}).frais_port_ht) || 0, tot = 0;
    var lignes = (c.lignes || []).map(function (l) {
      var t = (+l.qc || 0) * (+l.pu || 0); tot += t;
      return '<tr><td>' + esc(l.reference || '') + '</td><td>' + esc(l.designation || '') + '</td><td>' + esc(l.unite || '') + '</td><td class="n">' + q(l.qc) + '</td>' +
        '<td class="n">' + e2(l.pb != null ? l.pb : l.pu) + '</td><td class="n">' + ((+l.remise || 0) ? q(l.remise) + ' %' : '') + '</td><td class="n">' + e2(t) + '</td></tr>';
    }).join('');
    var f = c.fournisseur || {}, si = c.site || {};
    var photos = (c.fichiers || []).filter(function (x) { return x.format === 'image' || x.type === 'bon_livraison'; });
    return '<div class="opsbdc">' +
      '<div class="ob-h"><div><div class="ob-t">BON DE COMMANDE</div><div class="ob-n">' + esc(c.numero) + '</div></div>' +
      '<div class="ob-src">The French Bastards<br><span>TFB OPS</span></div></div>' +
      '<div class="ob-g"><div><b>Fournisseur</b>' + esc(f.nom || '—') + (f.code ? '<br><span>' + esc(f.code) + '</span>' : '') + '</div>' +
      '<div><b>Livraison</b>' + esc(si.nom || si.code || '—') + (c.profil ? '<br><span>' + esc(c.profil) + '</span>' : '') + '<br><span>Prévue le ' + dt(c.date_livraison_prevue) + '</span></div>' +
      '<div><b>Commandée le</b>' + dt(c.date_commande) + (c.passee_par ? '<br><span>par ' + esc(c.passee_par) + '</span>' : '') + '</div></div>' +
      '<table class="ob-t2"><thead><tr><th>Réf.</th><th>Désignation</th><th>Unité</th><th class="n">Qté</th><th class="n">PU HT</th><th class="n">Remise</th><th class="n">Total HT</th></tr></thead><tbody>' + lignes + '</tbody></table>' +
      '<div class="ob-tot">' + (port ? '<div><span>Frais de port HT</span><b>' + e2(port) + '</b></div>' : '') + '<div class="g"><span>Total HT</span><b>' + e2(tot + port) + '</b></div></div>' +
      (pourImpression ? '' : '<div class="ob-rec"><b>Réception</b> ' + (c.date_reception ? 'le ' + dt(c.date_reception) : 'pas encore saisie') +
        (photos.length ? '<div class="ob-ph">' + photos.map(function (x) { return '<a class="ob-p" data-f="' + x.id + '" href="#" title="Bon de livraison du ' + dt(x.date) + '"><span>Photo du BL…</span></a>'; }).join('') + '</div>' : (c.date_reception ? '<div class="ob-v">Aucune photo de bon de livraison dans TFB OPS.</div>' : '')) + '</div>') +
      '</div>';
  }
  function photo(a) {
    var id = a.getAttribute('data-f'); if (!id) return;
    if (!PHOTOS[id]) PHOTOS[id] = fetch('/api/proxy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ endpoint: '/tfbops/fichier', body: { id: +id } }) })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function (e) { delete PHOTOS[id]; throw e; });
    PHOTOS[id].then(function (f) {
      a.href = f.url; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = f.format === 'image' ? '<img alt="Bon de livraison" src="' + esc(f.url) + '">' : '<span>Ouvrir le fichier</span>';
    }).catch(function () { a.innerHTML = '<span>Photo indisponible</span>'; });
  }
  function afficherOps(box, oid) {
    if (box.getAttribute('data-ops') === oid) return;
    box.setAttribute('data-ops', oid); box.removeAttribute('data-u'); box.removeAttribute('data-m');
    box.classList.add('ops');
    box.innerHTML = '<span>Chargement du bon de commande TFB OPS…</span>';
    chargerOps(oid).then(function (c) {
      if (box.getAttribute('data-ops') !== oid) return;
      box.innerHTML = bdcOps(c, false);
      Array.prototype.forEach.call(box.querySelectorAll('a.ob-p'), photo);
    }).catch(function () {
      if (box.getAttribute('data-ops') === oid) box.innerHTML = '<span>Bon de commande TFB OPS indisponible pour le moment.</span>';
    });
  }
  function imprimerOps(oid) {
    chargerOps(oid).then(function (c) {
      var w = window.open('', '_blank'); if (!w) return;
      w.document.write('<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>' + esc(c.numero) + '</title><style>' + CSS_BDC + 'body{margin:24px}.opsbdc{border:0;padding:0}</style></head><body>' + bdcOps(c, true) + '</body></html>');
      w.document.close(); w.focus(); setTimeout(function () { w.print(); }, 300);
    });
  }
  var CSS_BDC =
    '.opsbdc{font-family:Inter,system-ui,sans-serif;color:#1a1a18;font-size:12px;padding:22px 24px;background:#fff}' +
    '.ob-h{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #2A3F50;padding-bottom:10px;margin-bottom:14px}' +
    '.ob-t{font-size:16px;font-weight:700;letter-spacing:.5px;color:#2A3F50}.ob-n{font-size:13px;font-weight:600;margin-top:2px}' +
    '.ob-src{text-align:right;font-weight:600;font-size:12px}.ob-src span{font-weight:500;color:#8A8680;font-size:11px}' +
    '.ob-g{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:16px}.ob-g b{display:block;font-size:10px;text-transform:uppercase;letter-spacing:.4px;color:#8A8680;margin-bottom:3px}.ob-g span{color:#6B675F}' +
    '.ob-t2{width:100%;border-collapse:collapse}.ob-t2 th{font-size:10px;text-transform:uppercase;letter-spacing:.3px;color:#6B675F;text-align:left;border-bottom:1px solid #D4CFC5;padding:6px 6px}' +
    '.ob-t2 td{padding:6px;border-bottom:1px solid #EEEAE2;vertical-align:top}.ob-t2 .n{text-align:right;white-space:nowrap}' +
    '.ob-tot{margin:10px 0 0 auto;width:240px}.ob-tot div{display:flex;justify-content:space-between;padding:3px 6px}.ob-tot .g{border-top:2px solid #2A3F50;font-size:13px;margin-top:4px;padding-top:6px}' +
    '.ob-rec{margin-top:18px;padding-top:12px;border-top:1px dashed #D4CFC5}.ob-v{color:#8A8680;margin-top:6px}' +
    '.ob-ph{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.ob-p{display:flex;align-items:center;justify-content:center;width:120px;height:120px;border:1px solid #E4E0D8;border-radius:6px;overflow:hidden;color:#8A8680;text-decoration:none;font-size:11px;background:#F7F5F0}.ob-p img{width:100%;height:100%;object-fit:cover}';
  css.textContent += CSS_BDC + '.cdxp-pdf.ops{display:block;overflow:auto;align-items:stretch}.cdxp-pdf.ops>span{display:flex;height:100%;align-items:center;justify-content:center}';
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a.cdx-ops-print'); if (!a) return;
    e.preventDefault(); e.stopPropagation(); imprimerOps(a.getAttribute('data-oid'));
  }, true);

  function afficher(c) {
    var box = c.querySelector('.cdxp-pdf'); if (!box) return;
    var tr = c.closest('tr.cmd-detail'), oid = tr ? tr.getAttribute('data-oid') || '' : '';
    if (/^ops-/.test(oid)) { afficherOps(box, oid); return; }
    if (box.getAttribute('data-ops')) { box.removeAttribute('data-ops'); box.classList.remove('ops'); }
    var u = urlPdf(c);
    if (!u) { message(box, 'Recherche du bon de commande Inpulse…'); return; }
    if (box.getAttribute('data-u') === u) return;
    box.setAttribute('data-u', u); box.removeAttribute('data-m');
    box.innerHTML = '<span>Chargement du PDF…</span>';
    var montrer = function (src) {
      if (box.getAttribute('data-u') !== u) return;
      box.innerHTML = '<iframe title="Bon de commande Inpulse" src="' + src + '#view=FitH"></iframe>';
    };
    if (blobs[u]) { montrer(blobs[u]); return; }
    /* passage par un blob : le PDF s'affiche dans la page même si le CDN interdit l'intégration */
    fetch(u).then(function (r) { if (!r.ok) throw 0; return r.blob(); })
      .then(function (b) { blobs[u] = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })); montrer(blobs[u]); })
      .catch(function () { montrer(u); });
  }
  function monter(c) {
    if (c.querySelector(':scope > .cdxp')) { afficher(c); return; }
    var g = document.createElement('div'); g.className = 'cdxp';
    var l = document.createElement('div'); l.className = 'cdxp-pdf';
    var r = document.createElement('div'); r.className = 'cdxp-r';
    while (c.firstChild) r.appendChild(c.firstChild);
    g.appendChild(l); g.appendChild(r); c.appendChild(g);
    afficher(c);
  }
  var tmr = null;
  new MutationObserver(function () {
    clearTimeout(tmr);
    tmr = setTimeout(function () { Array.prototype.forEach.call(document.querySelectorAll('div.cdx'), monter); }, 60);
  }).observe(document.body, { childList: true, subtree: true });
})();

/* Navigation : les onglets d'Achats bruts (Commandes, Matière, Fournisseur, Site, dashboards)
   passent en sous-menu dans la barre de gauche, le tableau récupère la largeur de la 2e colonne.
   Et un filtre de colonne sans résultat laisse le tableau et ses filtres en place. */
(function () {
  var css = document.createElement('style');
  css.textContent =
    '.pagenav .tabs.tfb-sub{display:flex!important;flex-direction:column;gap:1px;width:auto!important;min-width:0!important;margin:2px 0 8px 12px!important;padding:0 0 0 8px!important;border:0!important;border-left:1px solid var(--bor,#E4E0D8)!important;background:none!important;box-shadow:none!important;position:static!important}' +
    '.pagenav .tabs.tfb-sub .tab{display:flex;align-items:center;gap:6px;width:auto!important;padding:5px 8px!important;margin:0!important;font-size:12px!important;font-weight:500;color:#6B675F!important;background:none!important;border:0!important;border-radius:6px!important;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.pagenav .tabs.tfb-sub .tab:hover{background:#F3EFE8!important;color:#2A3F50!important}' +
    '.pagenav .tabs.tfb-sub .tab.active{background:#EFEAE0!important;color:#2A3F50!important;font-weight:600}' +
    '.pagenav .tabs.tfb-sub .tab i{font-size:13px}' +
    '#tbl-cmd tr.tfb-vide td{padding:28px 10px!important;text-align:center;color:#8A8680;font-size:12.5px;white-space:normal!important}';
  document.head.appendChild(css);
  function deplacer() {
    var nav = document.querySelector('.pagenav'), ab = nav && nav.querySelector('a.active');
    var tabs = document.querySelector('.section > .tabs');
    if (!nav || !ab || !tabs || ab.getAttribute('href') !== '/') return !!document.querySelector('.tabs.tfb-sub');
    tabs.classList.add('tfb-sub');
    ab.after(tabs);
    return true;
  }
  if (!deplacer()) {
    var n = 0, it = setInterval(function () { if (deplacer() || ++n > 40) clearInterval(it); }, 250);
  }
  function vide() {
    var tb = document.querySelector('#tbl-cmd tbody'); if (!tb || tb.rows.length) return;
    var nb = (document.querySelector('#tbl-cmd thead tr') || {}).cells; nb = nb ? nb.length : 10;
    var tr = document.createElement('tr'); tr.className = 'tfb-vide';
    tr.innerHTML = '<td colspan="' + nb + '">Aucune commande ne correspond à ce filtre — corrige ou efface la saisie ci-dessus.</td>';
    tb.appendChild(tr);
  }
  var bc = null, tm = null;
  (function brancher() {
    bc = document.getElementById('body-commandes');
    if (!bc) { setTimeout(brancher, 500); return; }
    new MutationObserver(function () { clearTimeout(tm); tm = setTimeout(vide, 30); }).observe(bc, { childList: true, subtree: true });
    vide();
  })();
})();

/* Dashboard réception : barres aux angles arrondis et courbes lissées, comme les tuiles du haut. */
(function () {
  function estRc(ch) { return ch && ch.canvas && /^chart-rc-/.test(ch.canvas.id || ''); }
  function styler(ch) {
    var empile = !!(ch.options && ch.options.scales && ch.options.scales.x && ch.options.scales.x.stacked);
    (ch.data.datasets || []).forEach(function (d) {
      var type = d.type || ch.config.type;
      if (type === 'bar') {
        d.borderRadius = { topLeft: 5, topRight: 5, bottomLeft: 5, bottomRight: 5 }; d.borderSkipped = false;   /* objet : Chart.js arrondit alors chaque segment empilé, pas seulement le haut de la pile */
        if (empile) { d.borderColor = '#fff'; d.borderWidth = 1; }
      } else if (type === 'line') {
        d.tension = 0.4; d.cubicInterpolationMode = 'monotone';
      }
    });
  }
  function brancher() {
    if (!window.Chart || !Chart.register) return setTimeout(brancher, 300);
    Chart.register({ id: 'tfbArrondiRc', beforeUpdate: function (ch) { if (estRc(ch)) styler(ch); } });
    Object.values(Chart.instances || {}).forEach(function (ch) { if (estRc(ch)) { styler(ch); ch.update('none'); } });
  }
  brancher();
})();
