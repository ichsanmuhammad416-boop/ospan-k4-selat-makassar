// Dashboard Kelompok 4 – semua angka dibaca dari data/dashboard.json dan data/prediksi_b1.json
const MON = ["Jan","Feb","Mar","Apr","Mei","Jun","Jul","Agu","Sep","Okt","Nov","Des"];
const fmt = (x, d = 1) => (x === null || x === undefined || isNaN(x)) ? "–" :
  Number(x).toLocaleString("id-ID", {minimumFractionDigits: d, maximumFractionDigits: d});
const sgn = (x, d = 1) => (x > 0 ? "+" : "") + fmt(x, d);
const PL = {displaylogo: false, responsive: true};
const LAY = (t, extra = {}) => Object.assign({title: {text: t, font: {size: 14}}, margin: {l: 60, r: 60, t: 40, b: 40},
  paper_bgcolor: "#fff", plot_bgcolor: "#fff", font: {size: 12}, legend: {orientation: "h", y: -0.18}}, extra);
let DB, PRED, R;
const SP = (tr, i) => Object.assign(tr, {xaxis: i > 1 ? 'x' + i : 'x', yaxis: i > 1 ? 'y' + i : 'y'});
const V12 = o => MON.map(m => o[m]);
const mean = a => { const v = a.filter(x => x !== null && !isNaN(x)); return v.reduce((p, q) => p + q, 0) / v.length; };
const argmax = a => a.reduce((bi, v, i) => v > a[bi] ? i : bi, 0), argmin = a => a.reduce((bi, v, i) => v < a[bi] ? i : bi, 0);
const JJA = "JJA (musim timur)", DJF = "DJF (musim barat)", SON = "SON (peralihan II)";
const runs = arr => { // rentang bulan berurutan bernilai true (melingkar)
  const on = arr.map(Boolean); if (on.every(x => x)) return "sepanjang tahun"; if (!on.some(x => x)) return "tidak ada";
  let s = on.findIndex((x, i) => x && !on[(i + 11) % 12]); let e = s; while (on[(e + 1) % 12]) e = (e + 1) % 12;
  return `${MON[s]}–${MON[e]}`; };

// ---------- tab ----------
const drawn = {};
function showTab(id) {
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("active", b.dataset.tab === id));
  document.querySelectorAll(".tab").forEach(s => s.classList.toggle("active", s.id === id));
  history.replaceState(null, "", "#" + id);
  if (!drawn[id]) { drawn[id] = true; RENDER[id] && RENDER[id](); }
  window.dispatchEvent(new Event("resize"));
  if (id === "peta" && MAP) setTimeout(() => MAP.invalidateSize(), 50);
  if (id === "stasiun" && MAP2) setTimeout(() => MAP2.invalidateSize(), 50);
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => showTab(b.dataset.tab));

// ---------- angka kunci yang dipakai beberapa tab ----------
function K() {
  const ek = R.ekman_klim, Ms = V12(ek.selatan_M_off), Mb = V12(ek.barat_M_off);
  const kl = R.klim, sst = V12(kl.pantai_selatan.sst), sstU = V12(kl.selat_utara.sst), chl = V12(kl.pantai_selatan.chl);
  const iMin = argmin(sst), iChl = argmax(chl);
  const bs = R.budget_panas_C_per_bulan.selat_selatan.musim, bp = R.budget_panas_C_per_bulan.pantai_selatan.musim;
  return {Ms, Mb, sst, sstU, chl, iMin, iChl, musimSel: runs(Ms.map(x => x > 1)), musimBar: runs(Mb.map(x => x > 0.5)),
    dT: sst[iMin] - sstU[iMin], chlRat: chl[iChl] / Math.min(...chl), bs, bp, ap: R.arlindo_penampang};
}

// ---------- 1 ringkasan ----------
function renderRingkasan() {
  const k = K(), e = R.ekman_musim[JJA], ap = k.ap;
  const warmAdv = k.bs[JJA].adv_h_meridional > 0;
  document.getElementById("sum-text").innerHTML = `
  <p><b>Musim ikan pelagis kecil di Spermonde dan pantai selatan Sulawesi Selatan dikendalikan angin musim timur, bukan oleh air yang “mengalir turun” dari Pasifik.</b></p>
  <p>Mulai sekitar ${MON[k.Ms.findIndex(x => x > 1)]}, angin timur–tenggara bertiup kencang (rata-rata ${fmt(e.U_selatan)} m/s pada Juni–Agustus). Karena bumi berputar, angin ini menyeret air permukaan menjauhi pantai selatan, dan air yang lebih dingin serta kaya hara naik dari kedalaman puluhan meter menggantikannya.</p>
  <p>Satelit melihat hasilnya: pada ${MON[k.iMin]} laut dekat pantai selatan ${fmt(Math.abs(k.dT))} °C lebih dingin daripada Selat Makassar di utaranya, dan klorofil (tanda makanan ikan) naik sampai ${fmt(k.chlRat)} kali dibanding bulan paling miskin. Arus Lintas Indonesia memang mengalir ke selatan hampir sepanjang tahun, tetapi air permukaan yang dibawanya dari utara ${warmAdv ? "lebih hangat, sehingga justru sedikit menghangatkan" : "tidak cukup dingin untuk menjelaskan"} perairan selatan pada musim timur.</p>
  <p><b>Bisa diprakirakan?</b> Sebagian. Waktu musim mengikuti kalender angin monsun, jadi musim ikan hampir selalu jatuh pada Juni–Oktober. Kekuatannya berubah dari tahun ke tahun: tahun dengan angin timur lebih kencang, seperti 2015 saat El Niño dan IOD positif, lebih dingin dan lebih subur. Pantau sejak April–Mei: prakiraan angin musim timur, prakiraan El Niño dan IOD, serta suhu laut dan citra klorofil di pantai selatan.</p>`;
  document.getElementById("sum-kpi").innerHTML = [
    [k.musimSel, "musim upwelling pantai selatan (transpor Ekman ke laut > 1 m²/s)"],
    [`${sgn(e.M_off_selatan)} m²/s`, "transpor Ekman menjauhi pantai selatan, Jun–Agu"],
    [`${fmt(k.dT)} °C`, `SST pantai selatan − selat tengah (${MON[k.iMin]})`],
    [`${fmt(k.chlRat)}×`, `klorofil pantai selatan ${MON[k.iChl]} dibanding bulan terendah`]].map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join("");
  Plotly.newPlot("sum-chart", [
    {x: MON, y: k.Ms, type: "bar", name: "Transpor Ekman lintas pantai selatan (m²/s)", marker: {color: k.Ms.map(v => v > 0 ? "#1f77b4" : "#d62728")}},
    {x: MON, y: k.chl, yaxis: "y2", mode: "lines+markers", name: "Klorofil pantai selatan (mg/m³)", line: {color: "#2ca02c", width: 3}},
    {x: MON, y: k.sst, yaxis: "y3", mode: "lines", name: "SST pantai selatan (°C)", line: {color: "#d62728", dash: "dot"}}],
    LAY("Angin menyeret air menjauhi pantai ↔ laut mendingin, klorofil naik", {yaxis: {title: "M (m²/s), + = ke laut"},
      yaxis2: {title: "Chl (mg/m³)", overlaying: "y", side: "right"}, yaxis3: {overlaying: "y", side: "right", visible: false},
      xaxis: {domain: [0, .92]}}), PL);
}

// ---------- 2 peta ----------
let MAP, OVER, VEC, BOXL, CUR = {layer: "sst_anom", t: 7}, TIMER;
const BASEMAP = "https://server.arcgisonline.com/ArcGIS/rest/services/Ocean/World_Ocean_Base/MapServer/tile/{z}/{y}/{x}";
function renderPeta() {
  MAP = L.map("map", {zoomSnap: .25}).setView([-5.0, 118.75], 8);
  L.tileLayer(BASEMAP, {attribution: "Basemap © Esri, GEBCO, NOAA", maxZoom: 13}).addTo(MAP);
  MAP.createPane("vec"); MAP.getPane("vec").style.zIndex = 450;
  fetch("data/coast.geojson").then(r => r.json()).then(g => L.geoJSON(g, {style: f => ({color: f.properties.level === 0 ? "#111" : "#3b6ea8", weight: f.properties.level === 0 ? 1.2 : .8, dashArray: f.properties.level === 0 ? null : "3 3"})}).addTo(MAP));
  L.rectangle([[-6.5, 117.5], [-3.5, 120]], {color: "#ff7f0e", weight: 1.5, fill: false, dashArray: "6 4"}).addTo(MAP).bindTooltip("Kotak kartu kasus: 117,5–120° BT, 3,5–6,5° LS");
  const a = DB.ambang;
  L.marker([a.lat, a.lon], {icon: L.divIcon({html: "★", className: "", iconSize: [18, 18], iconAnchor: [9, 9]})}).addTo(MAP).bindTooltip(`Ambang Dewakang ±${fmt(a.kedalaman_m, 0)} m`);
  const ap = R.arlindo_penampang;
  L.polyline([[ap.lat, ap.lon_barat], [ap.lat, ap.lon_timur]], {color: "#e377c2", weight: 3}).addTo(MAP).bindTooltip(`Penampang transpor ${fmt(Math.abs(ap.lat), 2)}° LS`);
  BOXL = L.layerGroup();
  DB.points.forEach(p => L.rectangle(p.box, {color: "#000", weight: 1, fill: false}).addTo(BOXL).bindTooltip(p.name));
  const sel = document.getElementById("layer");
  Object.entries(DB.layers).forEach(([k, v]) => sel.add(new Option(v.title, k)));
  sel.value = CUR.layer;
  sel.onchange = () => { CUR.layer = sel.value; const n = DB.layers[CUR.layer].frames.length;
    const s = document.getElementById("tslider"); s.max = n - 1; if (CUR.t > n - 1) CUR.t = 0; s.value = CUR.t; drawLayer(); };
  const s = document.getElementById("tslider");
  s.oninput = () => { CUR.t = +s.value; drawLayer(); };
  document.getElementById("play").onclick = (ev) => {
    if (TIMER) { clearInterval(TIMER); TIMER = null; ev.target.textContent = "▶"; return; }
    ev.target.textContent = "⏸";
    TIMER = setInterval(() => { CUR.t = (CUR.t + 1) % DB.layers[CUR.layer].frames.length; s.value = CUR.t; drawLayer(); }, 700);
  };
  document.getElementById("showwind").onchange = drawLayer; document.getElementById("showcur").onchange = drawLayer;
  document.getElementById("showbox").onchange = ev => ev.target.checked ? BOXL.addTo(MAP) : MAP.removeLayer(BOXL);
  MAP.on("mousemove", ev => {
    const ly = DB.layers[CUR.layer], g = ly.grid;
    const i = nearestIdx(g.lat, ev.latlng.lat), j = nearestIdx(g.lon, ev.latlng.lng);
    const fr = g.val[Math.min(CUR.t, g.val.length - 1)];
    const v = fr && fr[i] ? fr[i][j] : null;
    document.getElementById("cursor").textContent = `${ev.latlng.lat.toFixed(2)}°, ${ev.latlng.lng.toFixed(2)}° → ${v === null ? "–" : fmt(v, 2)} ${ly.unit}`;
  });
  drawLayer();
  renderSection();
}
const nearestIdx = (arr, x) => arr.reduce((bi, v, i) => Math.abs(v - x) < Math.abs(arr[bi] - x) ? i : bi, 0);
function drawLayer() {
  const ly = DB.layers[CUR.layer];
  if (OVER) MAP.removeLayer(OVER);
  OVER = L.imageOverlay("data/" + ly.frames[CUR.t], ly.bounds, {opacity: .85}).addTo(MAP);
  document.getElementById("tlabel").textContent = ly.labels[CUR.t];
  document.getElementById("legend").src = "data/" + ly.legend;
  document.getElementById("layerinfo").textContent = ly.note;
  if (VEC) MAP.removeLayer(VEC);
  VEC = L.layerGroup().addTo(MAP);
  const m = ly.frames.length === 12 ? CUR.t : (ly.frames.length === 1 ? 7 : monthOf(ly.labels[CUR.t]));
  if (document.getElementById("showwind").checked) arrows(DB.vectors.wind, m, "#111", 1);
  if (document.getElementById("showcur").checked) arrows(DB.vectors.cur, m, "#fff", 1);
}
const ENM = {Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11};
const monthOf = lbl => ENM[lbl.slice(0, 3)] ?? 0;
function arrows(V, m, color, w) {
  V.frames[m].forEach(([la, lo, u, v]) => {
    const s = V.scale, lat2 = la + v * s, lon2 = lo + u * s;
    const ang = Math.atan2(v, u), h = 0.25 * Math.hypot(u, v) * s;
    L.polyline([[la, lo], [lat2, lon2]], {color, weight: w + .3, pane: "vec", interactive: false}).addTo(VEC);
    L.polyline([[lat2 - h * Math.sin(ang - .5), lon2 - h * Math.cos(ang - .5)], [lat2, lon2], [lat2 - h * Math.sin(ang + .5), lon2 - h * Math.cos(ang + .5)]],
      {color, weight: w + .3, pane: "vec", interactive: false}).addTo(VEC);
  });
}
function renderSection() {
  const S = DB.section, ap = R.arlindo_penampang;
  Plotly.newPlot("sec-hov", [{x: S.lon, y: MON, z: MON.map(m => S.v[m].map(v => v === null ? null : v * 100)), type: "heatmap", colorscale: "RdBu", zmid: 0,
    colorbar: {title: "v (cm/s)"}}], LAY(`Arus meridional permukaan pada ${fmt(Math.abs(ap.lat), 2)}° LS (biru = ke selatan)`,
    {xaxis: {title: "bujur (° BT)"}, yaxis: {autorange: "reversed"}}), PL);
  Plotly.newPlot("sec-tr", [{x: MON, y: V12(ap.Tr_0_50_klim_Sv), type: "bar", name: "0–50 m (asumsi v seragam)", marker: {color: "#1f77b4"}},
    {x: MON, y: V12(ap.Tr_ML_klim_Sv), type: "bar", name: "lapisan campuran (v·MLD)", marker: {color: "#9edae5"}}],
    LAY("Transpor lapisan atas melintasi penampang (Sv, − = ke selatan)", {barmode: "group", yaxis: {title: "Sv"}}), PL);
  document.getElementById("sec-note").innerHTML = `<p>Penampang ${fmt(Math.abs(ap.lat), 2)}° LS dari ${fmt(ap.lon_barat, 2)}° BT sampai pantai Sulawesi (${fmt(ap.lebar_km, 0)} km), mencakup kanal dalam Selat Makassar. Transpor lapisan 0–50 m ke selatan pada ${ap.bulan_ke_selatan} dari 12 bulan klimatologi; rata-rata JJA ${fmt(ap.Tr_0_50_musim[JJA], 2)} Sv dan DJF ${fmt(ap.Tr_0_50_musim[DJF], 2)} Sv. Arus permukaan selat melemah dan bahkan berbalik ke utara pada Des–Jan, sesuai “sumbat” air tawar Laut Jawa pada musim barat (Gordon dkk., 2003).</p>
  <p><b>Batasan:</b> ${ap.catatan} Sebagai pembanding, pengukuran mooring INSTANT di kanal Labani (2004–2006) memberi transpor total ≈ 11,6 Sv ke selatan, sebagian besar di lapisan termoklin (Gordon dkk., 2008).</p>`;
}

// ---------- 3 stasiun & deret ----------
let MAP2;
function renderStasiun() {
  MAP2 = L.map("map2").setView([-5.0, 118.75], 7.5);
  L.tileLayer(BASEMAP, {attribution: "Basemap © Esri, GEBCO, NOAA", maxZoom: 13}).addTo(MAP2);
  DB.points.forEach(p => {
    L.rectangle(p.box, {color: "#0b6e99", weight: 1, fillOpacity: .08}).addTo(MAP2).on("click", () => pointChart(p));
    L.circleMarker([p.lat, p.lon], {radius: 7, color: "#0b6e99", fillColor: "#1f77b4", fillOpacity: .9}).addTo(MAP2).bindTooltip(p.name).on("click", () => pointChart(p));
  });
  const A = DB.argo.profil;
  A.lat.forEach((la, i) => L.circleMarker([la, A.lon[i]], {radius: 2.5, color: "#c9a400", fillOpacity: 1, weight: 1}).addTo(MAP2)
    .bindTooltip(`Argo ${A.id[i]} · ${A.time[i]} · D20 ${fmt(A.D20[i], 0)} m`));
  const a = DB.ambang;
  L.marker([a.lat, a.lon], {icon: L.divIcon({html: "★", className: "", iconSize: [18, 18], iconAnchor: [9, 9]})}).addTo(MAP2).bindTooltip("Ambang Dewakang");
  pointChart(DB.points[0]);
  const S = DB.series;
  Plotly.newPlot("coastts", [
    SP({x: S.time, y: S.sst_pantai_selatan, name: "SST pantai selatan (°C)", line: {color: "#d62728"}}, 1),
    SP({x: S.time, y: S.sst_selat_utara, name: "SST selat tengah (°C)", line: {color: "#ff9896"}}, 1),
    SP({x: S.time, y: S.chl_pantai_selatan, name: "Chl pantai selatan (mg/m³)", line: {color: "#2ca02c"}}, 2),
    SP({x: S.time, y: S.chl_spermonde, name: "Chl Spermonde (mg/m³)", line: {color: "#98df8a"}}, 2),
    SP({x: S.time, y: S.M_off_selatan, name: "M lintas pantai selatan (m²/s)", type: "bar", marker: {color: "#1f77b4"}}, 3),
    SP({x: S.time, y: S.Tr_0_50, name: "Transpor 0–50 m penampang (Sv)", line: {color: "#9467bd"}}, 4),
    SP({x: S.time, y: S.oni, name: "ONI (°C)", line: {color: "#444", dash: "dot"}}, 5),
    SP({x: S.time, y: S.dmi, name: "DMI (°C)", line: {color: "#8c564b"}}, 5)],
    LAY("Deret bulanan Selat Makassar selatan", {grid: {rows: 5, columns: 1, pattern: "independent"},
      yaxis: {title: "SST"}, yaxis2: {title: "Chl", type: "log"}, yaxis3: {title: "M"}, yaxis4: {title: "Sv"}, yaxis5: {title: "indeks"},
      xaxis2: {matches: "x"}, xaxis3: {matches: "x"}, xaxis4: {matches: "x"}, xaxis5: {matches: "x"}, height: 760, margin: {l: 60, r: 30, t: 40, b: 110}}), PL);
  const kl = R.klim, ek = R.ekman_klim;
  Plotly.newPlot("seasonal", [
    SP({x: MON, y: V12(ek.selatan_M_off), type: "bar", name: "M_off pantai selatan", marker: {color: "#1f77b4"}}, 1),
    SP({x: MON, y: V12(ek.barat_M_off), type: "bar", name: "M_off pantai barat", marker: {color: "#aec7e8"}}, 1),
    SP({x: MON, y: V12(kl.pantai_selatan.sst), name: "SST pantai selatan", line: {color: "#d62728"}}, 2),
    SP({x: MON, y: V12(kl.selat_utara.sst), name: "SST selat tengah", line: {color: "#ff9896"}}, 2),
    SP({x: MON, y: V12(kl.flores.sst), name: "SST Laut Flores", line: {color: "#ff7f0e", dash: "dot"}}, 2),
    SP({x: MON, y: V12(kl.pantai_selatan.chl), name: "Chl pantai selatan", line: {color: "#2ca02c"}}, 3),
    SP({x: MON, y: V12(kl.spermonde.chl), name: "Chl Spermonde", line: {color: "#98df8a"}}, 3),
    SP({x: MON, y: V12(kl.selat_utara.v).map(v => v * 100), type: "bar", name: "v selat tengah (cm/s, − = ke selatan)", marker: {color: "#9467bd"}}, 4),
    SP({x: MON, y: V12(R.argo.D20_bulanan), name: "D20 Argo (m)", line: {color: "#000"}}, 5)],
    LAY("Klimatologi 2013–2017", {grid: {rows: 5, columns: 1, pattern: "independent"}, height: 760, margin: {l: 60, r: 30, t: 40, b: 110},
      yaxis: {title: "M (m²/s)"}, yaxis2: {title: "SST"}, yaxis3: {title: "Chl"}, yaxis4: {title: "v (cm/s)"}, yaxis5: {title: "D20 (m)", autorange: "reversed"}}), PL);
  const LC = R.lagkorelasi;
  Plotly.newPlot("lagcorr", Object.entries(LC.r).map(([k, v]) => ({x: LC.lags, y: v, name: k, mode: "lines+markers", line: {dash: k.includes("ONI") ? "dot" : "solid"}})),
    LAY("Korelasi anomali bulanan (lag positif = indeks mendahului)", {xaxis: {title: "lag (bulan)"}, yaxis: {title: "r", range: [-1, 1]}, legend: {orientation: "h", y: -0.3}}), PL);
  renderArgo(); renderTide();
}
function pointChart(p) {
  const s = DB.series, k = p.id;
  Plotly.newPlot("ptchart", [SP({x: s.time, y: s["sst_" + k], name: "SST (°C)", line: {color: "#d62728"}}, 1),
    SP({x: s.time, y: s["chl_" + k], name: "Chl (mg/m³)", line: {color: "#2ca02c"}}, 2),
    SP({x: s.time, y: s["wE_" + k], name: "w_E (m/hari)", type: "bar", marker: {color: "#1f77b4"}}, 3),
    SP({x: s.time, y: s["v_" + k].map(v => v === null ? null : v * 100), name: "v permukaan (cm/s)", line: {color: "#9467bd"}}, 4)],
    LAY(`${p.name}`, {grid: {rows: 4, columns: 1, pattern: "independent"}, height: 460,
      xaxis2: {matches: "x"}, xaxis3: {matches: "x"}, xaxis4: {matches: "x"}, yaxis2: {type: "log"}}), PL);
}
function renderArgo() {
  const A = DB.argo, z = A.z, cols = ["#08306b", "#2171b5", "#6baed6", "#c6dbef", "#fdae6b", "#f16913", "#d94801", "#7f2704", "#a50f15", "#fb6a4a", "#525252", "#252525"];
  const sel = ["Feb", "Mei", "Agu", "Nov"];
  Plotly.newPlot("argo-T", sel.map((m, i) => ({x: A.T[m], y: z, name: m, mode: "lines", line: {width: 2, color: ["#1f77b4", "#2ca02c", "#d62728", "#ff7f0e"][i]}}))
    .concat([{x: [R.kedalaman_asal_air_dingin_m.sst_min, R.kedalaman_asal_air_dingin_m.sst_min], y: [0, 300], mode: "lines", name: `SST min. pantai selatan (${R.kedalaman_asal_air_dingin_m.bulan})`, line: {dash: "dash", color: "#000"}}]),
    LAY("Profil suhu Argo rata-rata bulanan (0–300 m)", {xaxis: {title: "T (°C)"}, yaxis: {title: "kedalaman (m)", range: [300, 0]}}), PL);
  Plotly.newPlot("argo-N2", [{x: A.N2.map(v => v * 1e4), y: z, mode: "lines", name: "N² (×10⁻⁴ s⁻²)"},
    {x: A.S_rata, y: z, mode: "lines", name: "S rata-rata (psu)", xaxis: "x2", line: {color: "#2ca02c"}}],
    LAY("Stratifikasi rata-rata: N² dan salinitas", {xaxis: {title: "N² (×10⁻⁴ s⁻²)"}, xaxis2: {title: "S (psu)", overlaying: "x", side: "top"},
      yaxis: {title: "kedalaman (m)", range: [500, 0]}}), PL);
  const g = R.argo, ka = R.kedalaman_asal_air_dingin_m;
  document.getElementById("argo-note").innerHTML = `<p>${R.status_data.D9.profil} profil Argo (float ${R.status_data.D9.float.join(", ")}, ${R.status_data.D9.periode.join(" s.d. ")}) semuanya di kanal selat 117,7–118,9° BT. Isoterm 20 °C (D20) rata-rata di ${fmt(g.D20_m, 0)} m dan paling dangkal pada ${MON[argmin(V12(g.D20_bulanan))]} (${fmt(Math.min(...V12(g.D20_bulanan)), 0)} m). Suhu 50 m turun dari ${fmt(g.T_50m_bulanan.Mei, 1)} °C (Mei) ke ${fmt(g.T_50m_bulanan.Agu, 1)} °C (Agu): termoklin terangkat pada musim timur. N² maksimum ${fmt(g.N2_maks * 1e4, 1)}×10⁻⁴ s⁻² di ${fmt(g.z_N2_maks, 0)} m. Dari profil rata-rata: g′ = ${fmt(g.gprime, 4)} m/s², c dua-lapis = ${fmt(g.c_2lapis_ms, 2)} m/s, c₁ mode-1 = ${fmt(g.c1_SL_ms, 2)} m/s → R = ${fmt(g.R_2lapis_km, 0)}–${fmt(g.R_SL_km, 0)} km di 5° LS.</p>
  <p>SST terendah pantai selatan (${fmt(ka.sst_min, 2)} °C, ${ka.bulan}) setara suhu Argo bulan yang sama pada kedalaman ≈ ${fmt(ka.z_m, 0)} m${ka.z_m < 15 ? " (suhu permukaan Argo bulan itu sama dinginnya: seluruh lapisan atas selat ikut mendingin)" : ""}. Massa air ini adalah lapisan atas termoklin selat, yaitu air Arlindo yang sudah ada di bawah permukaan, lalu diangkat oleh angin.</p>`;
}
function renderTide() {
  const T = DB.tide, P = R.pasut;
  if (!T) {
    document.getElementById("st-note").innerHTML = `<p class="warn">Berkas arus pasut model (utide/vtide, 84 MB per berkas) belum diolah. Jalankan ulang <code>scripts/s1_olah.py</code> setelah berkas ada di <code>RAW/D2_Pasut/</code>. Kartu kasus K4 tidak meminta stasiun pasut D1; deret waktu “stasiun” pada tab ini memakai titik ambang Dewakang dari model.</p>`;
    ["st-hourly", "st-spec", "st-daily"].forEach(id => document.getElementById(id).style.display = "none"); return;
  }
  const a = P.ambang;
  document.getElementById("st-note").innerHTML = `<p><b>Titik ambang Dewakang</b> (${fmt(Math.abs(DB.ambang.lat), 2)}° LS, ${fmt(DB.ambang.lon, 2)}° BT, h = ${fmt(a.h_m, 0)} m). Sumber: ${P.sumber}, ${P.periode.join(" s.d. ")} (${P.n_jam} jam). Harmonik kuadrat terkecil 8 konstituen. Formzahl arus F = ${fmt(a.formzahl, 2)} → ${a.formzahl < .25 ? "harian ganda" : a.formzahl < 1.5 ? "campuran condong harian ganda" : a.formzahl < 3 ? "campuran condong harian tunggal" : "harian tunggal"}. Arus maksimum ${fmt(a.U_maks_ms * 100, 0)} cm/s; U setara ${fmt(a.U_eff_ms * 100, 0)} cm/s → log10(h/U³) = ${fmt(a.log10_hU3, 2)}.</p>`;
  Plotly.newPlot("st-hourly", [{x: T.time, y: T.v, name: "v model (mentah)", line: {width: 1}}, {x: T.time, y: T.v_pred, name: "prediksi harmonik", line: {width: 1}},
    {x: T.time, y: T.resid, name: "residu", line: {width: 1, color: "#999"}}], LAY("Arus pasut utara–selatan, 30 hari pertama (m/s)", {yaxis: {title: "m/s"}}), PL);
  Plotly.newPlot("st-spec", [{x: T.spec.cpd, y: T.spec.psd, mode: "lines"}], LAY("Spektrum Welch arus v", {xaxis: {title: "siklus/hari", type: "log"}, yaxis: {title: "PSD", type: "log"}}), PL);
  Plotly.newPlot("st-daily", [{x: T.daily.time, y: T.daily.resid, mode: "lines", line: {width: 1}}], LAY("Residu harian (rata-rata 24 jam, cm/s)", {yaxis: {title: "cm/s"}}), PL);
  document.getElementById("st-cons").innerHTML = "<table><tr><th>Konstituen</th><th>Amp u (cm/s)</th><th>Amp v (cm/s)</th><th>Fase u (°)</th><th>Fase v (°)</th></tr>" +
    a.konstituen.map(c => `<tr><td>${c.nama}</td><td class="num">${fmt(c.amp_u_cms, 2)}</td><td class="num">${fmt(c.amp_v_cms, 2)}</td><td class="num">${fmt(c.fase_u, 0)}</td><td class="num">${fmt(c.fase_v, 0)}</td></tr>`).join("") + "</table>";
}

// ---------- 4 prediksi ----------
function renderPrediksi() {
  const k = K(), e = R.ekman_musim, g = R.argo, ap = k.ap, P = R.pasut;
  const wc = e[JJA].M_off_selatan / (R.lebar_pita_upwelling_km * 1e3) * 86400;
  const D = {
    musim: [k.musimSel, `M lintas pantai selatan > 1 m²/s pada ${k.musimSel}; pantai barat (Spermonde) > 0,5 m²/s pada ${k.musimBar}.`],
    M_sel: [e[JJA].M_off_selatan, `Angin JJA ERA5 ${fmt(e[JJA].U_selatan)} m/s dari ${fmt(e[JJA].arah_datang_selatan, 0)}°; τ dihitung dari |U|U per jam lalu dirata-rata, sehingga lebih besar dari τ angin rata-rata.`],
    M_bar: [e[JJA].M_off_barat, "Pantai barat hampir utara–selatan; angin musim timur dominan dari timur sehingga komponen sejajar pantainya kecil. Transpor lebih kecil dari prediksi."],
    wE: [e[JJA].wE_selat_mday !== undefined ? R.klim.selat_selatan.wE && mean([R.klim.selat_selatan.wE.Jun, R.klim.selat_selatan.wE.Jul, R.klim.selat_selatan.wE.Agu]) : null,
      `Curl angin kuat di sel dekat pantai selatan (${sgn(e[JJA].wE_pantai_selatan_mday)} m/hari) tetapi negatif di Laut Flores (${sgn(e[JJA].wE_flores_mday)} m/hari); rata-rata kotak menutupi kontras ini.`],
    R: [g.R_2lapis_km, `Argo: D20 = ${fmt(g.D20_m, 0)} m (lebih dalam dari asumsi 100 m), g′ = ${fmt(g.gprime, 3)} m/s²; mode-1 Sturm–Liouville memberi ${fmt(g.R_SL_km, 0)} km.`],
    w_pantai: [wc, `M_off JJA dibagi lebar R = ${fmt(R.lebar_pita_upwelling_km, 0)} km.`],
    hU3: [P ? P.ambang.log10_hU3 : null, P ? `U setara ${fmt(P.ambang.U_eff_ms * 100, 0)} cm/s, h = ${fmt(P.ambang.h_m, 0)} m dari GEBCO. Jauh di atas 2,7: ambang tidak teraduk pasut permukaan.` : "Belum dihitung: berkas arus pasut belum diolah."],
    Tr: [ap.Tr_0_50_musim[JJA], "Hanya arus 0,5 m yang tersedia, diasumsikan seragam 0–50 m. Arus permukaan model lebih lemah dari asumsi 0,3 m/s."],
    Tr_djf: [ap.Tr_0_50_musim[DJF], "Sesuai arah: arus permukaan selat melemah/berbalik pada musim barat."],
    amp: [R.sst_amplitudo_musiman.pantai_selatan, `Minimum pada ${R.bulan_sst_minimum.pantai_selatan}.`],
    advv: [k.bs[JJA].adv_h_meridional, k.bs[JJA].adv_h_meridional > 0 ? "Tanda sesuai: arus ke selatan membawa air lebih hangat dari utara." : "Tanda berbeda dari prediksi; lihat tab 5."],
    advz: [k.bs[JJA].adv_vertikal, "Orde besaran; w dari Ekman pumping + pantai, lompatan suhu dari Argo."]
  };
  const rows = PRED.baris.map(b => {
    const [val, why] = D[b.key];
    const num = typeof val === "number" && typeof b.prediksi === "number";
    const f = x => typeof x === "number" ? fmt(x, Math.abs(x) >= 10 ? 0 : 2) : (x ?? "–");
    const diff = num ? sgn(val - b.prediksi, Math.abs(val) >= 10 ? 0 : 2) : "–";
    return `<tr><td>${b.besaran}</td><td class="num">${f(b.prediksi)}</td><td class="num">${f(val)}</td><td class="num">${diff}</td><td>${b.satuan}</td><td>${why}</td></tr>`;
  }).join("");
  document.getElementById("predtable").innerHTML = `<table><tr><th>Besaran</th><th>Prediksi B1</th><th>Dari data</th><th>Selisih</th><th>Satuan</th><th>Penjelasan</th></tr>${rows}</table>
    <p class="small">Asumsi B1: U₁₀ = ${PRED.asumsi.U10_ms} m/s dari ${PRED.asumsi.arah_datang_deg}°, τ = ${PRED.asumsi.tau_Nm2} N/m², f = ${PRED.asumsi.f_s} s⁻¹, g′ = ${PRED.asumsi.gprime} m/s², H₁ = ${PRED.asumsi.H1_m} m, U pasut = ${PRED.asumsi.U_pasut_ambang_ms} m/s.</p>`;
  const bp = k.bp[JJA];
  document.getElementById("gagal").innerHTML = `
  <p><b>1. Ekman 2-D tidak menutup budget di pantai selatan.</b> Teori pantai lurus memprediksi kecepatan naik ≈ ${fmt(wc, 1)} m/hari di pita selebar R, ditambah Ekman pumping ${fmt(e[JJA].wE_pantai_selatan_mday, 1)} m/hari. Bila semua itu mengangkat air termoklin, pendinginan seharusnya ${fmt(bp.adv_vertikal, 1)} °C/bulan, jauh lebih besar dari perubahan SST terukur (${fmt(bp.dTdt, 2)} °C/bulan). Penyeimbangnya adalah adveksi lokal skala kecil (${sgn(bp.adv_lokal, 1)} °C/bulan): air dingin yang baru naik langsung terbawa arus pantai ke barat dan ke laut lepas. Upwelling di sini tiga dimensi, bukan keseimbangan 2-D angin ↔ Ekman.</p>
  <p><b>2. R sebanding dengan lebar selat.</b> R = ${fmt(g.R_2lapis_km, 0)} km lebih besar dari lebar Selat Makassar di 5° LS dan lebih panjang dari pantai selatan Sulawesi di kotak ini. Teori pantai tak berhingga mengandaikan pantai jauh lebih panjang dari R.</p>
  <p><b>3. h/U³ tidak menangkap pengadukan di ambang.</b> ${P ? `Di ambang Dewakang log10(h/U³) = ${fmt(P.ambang.log10_hU3, 1)}, artinya menurut Simpson–Hunter perairan tetap berlapis.` : "Kriteria Simpson–Hunter dihitung dari arus pasut permukaan."} Kriteria ini hanya untuk gesekan dasar pasut barotropik di perairan dangkal. Di ambang ratusan meter, pengadukan terjadi oleh pasut internal dan aliran Arlindo yang melimpas ambang, yang tidak terlihat dari h/U³.</p>
  <p><b>4. Kedalaman Ekman.</b> Dengan A_z = 0,01 m²/s, D_E = ${fmt(R.kedalaman_ekman_m["Az=0,01"], 0)} m, padahal lapisan campuran GLORYS hanya ${fmt(Math.min(...V12(R.klim.pantai_selatan.mld)), 0)}–${fmt(Math.max(...V12(R.klim.pantai_selatan.mld)), 0)} m.</p>`;
  const bsel = document.getElementById("bbox");
  const BN = {pantai_selatan: "Pantai selatan Sulawesi Selatan", selat_selatan: "Selat Makassar selatan (kotak besar)", selat_utara: "Selat tengah (jalur masuk Arlindo)"};
  Object.entries(BN).forEach(([k, v]) => bsel.add(new Option(v, k)));
  bsel.value = "selat_selatan"; bsel.onchange = drawBudget; drawBudget();
}
const TERMS = [["Q", "fluks panas udara–laut", "#ff7f0e"], ["adv_h_meridional", "adveksi utara–selatan (arah Arlindo)", "#9467bd"],
  ["adv_h_zonal", "adveksi timur–barat (arus monsun)", "#17becf"], ["adv_lokal", "adveksi lokal skala kecil", "#bcbd22"],
  ["adv_vertikal", "adveksi vertikal (upwelling)", "#1f77b4"], ["residu", "residu (pengadukan, galat)", "#7f7f7f"]];
function drawBudget() {
  const b = document.getElementById("bbox").value, B = R.budget_panas_C_per_bulan[b];
  Plotly.newPlot("budget", TERMS.map(([k, n, c]) => ({x: MON, y: V12(B[k]), name: n, type: "bar", marker: {color: c}}))
    .concat([{x: MON, y: V12(B.dTdt), name: "dT/dt terukur", mode: "lines+markers", line: {color: "#000", width: 3}}]),
    LAY("Suku budget panas bulanan (°C/bulan)", {barmode: "relative", yaxis: {title: "°C/bulan"}, legend: {orientation: "h", y: -0.3}}), PL);
  const ss = [DJF, JJA];
  Plotly.newPlot("budget-season", TERMS.concat([["dTdt", "dT/dt terukur", "#000"]]).map(([k, n, c]) => ({x: ss.map(s => s.split(" ")[0]), y: ss.map(s => B.musim[s][k]), name: n, type: "bar", marker: {color: c}})),
    LAY("Musim barat (DJF) vs musim timur (JJA)", {barmode: "group", yaxis: {title: "°C/bulan"}, legend: {orientation: "h", y: -0.3}}), PL);
  document.getElementById("budget-note").innerHTML = `<p>dT/dt = suku fluks panas + adveksi horizontal (utara–selatan, timur–barat, lokal) + suku vertikal + residu; setiap suku bertanda + bila memanaskan lapisan campuran. Suku fluks panas = Q_net′/(ρ₀c_p h), dengan Q_net′ = (ssr + str + slhf + sshf ERA5) dikurangi radiasi surya yang menembus dasar lapisan campuran (Paulson &amp; Simpson 1977, tipe I). h = MLD GLORYS. Adveksi skala besar dari arus GLORYS dan SST yang dihaluskan ke 0,5°; “lokal” = adveksi resolusi penuh 1/12° dikurangi skala besar. Suku vertikal = −w ΔT/h, w = Ekman pumping${b === "pantai_selatan" ? " + M_off/R" : ""} (hanya bila naik), ΔT = lompatan suhu di dasar lapisan campuran dari profil Argo bulan yang sama. Semua suku adalah orde besaran dari data bulanan; residu memuat pengadukan turbulen dan galat.</p>${b === "pantai_selatan" ? `<p>Di kotak pantai, adveksi utara–selatan JJA (${sgn(B.musim[JJA].adv_h_meridional, 2)} °C/bulan) adalah air upwelling dingin dari tepi pantai yang didorong ke selatan menjauhi pantai oleh transpor Ekman, bukan air dari Selat Makassar di utara: kotak selat tengah ${sgn(R.beda_sst_selatan_minus_utara.Agu * -1, 1)} °C lebih hangat pada Agustus.</p>` : ""}`;
}

// ---------- 5 klaim ----------
function renderKlaim() {
  const k = K(), bs = k.bs, ap = k.ap, e = R.ekman_musim, kl = R.klim;
  const merid = bs[JJA].adv_h_meridional, vert = bs[JJA].adv_vertikal, zon = bs[JJA].adv_h_zonal;
  const cooler = k.dT < 0;
  document.getElementById("verdict").innerHTML = `<span class="badge amber">BENAR SEBAGIAN</span> <b>Sebagai mekanisme, klaim ini salah</b>: air permukaan yang dibawa Arlindo dari utara ${merid > 0 ? "lebih hangat dan justru menghangatkan" : "tidak mendinginkan"} selatan selat pada musim timur, sedangkan pendinginan musiman datang dari angin musim timur yang mengangkat termoklin. Bagian yang benar: air yang terangkat itu memang air termoklin asal Pasifik yang dialirkan Arlindo di bawah permukaan sepanjang tahun. Arlindo menyediakan “gudang” air dingin, angin yang membuka pintunya.`;
  const ev = [
    ["Arlindo konstan, pendinginan musiman", `Transpor 0–50 m ke selatan pada ${ap.bulan_ke_selatan} dari 12 bulan (JJA ${fmt(ap.Tr_0_50_musim[JJA], 2)} Sv, SON ${fmt(ap.Tr_0_50_musim[SON], 2)} Sv), tetapi SST hanya turun pada ${MON[k.iMin - 2]}–${MON[(k.iMin + 1) % 12]}. SON transpor sama kuat dengan JJA, namun laut sudah memanas kembali. Yang berubah bersama pendinginan adalah angin: transpor Ekman pantai selatan ${sgn(e[JJA].M_off_selatan)} m²/s (JJA) vs ${sgn(e[DJF].M_off_selatan)} m²/s (DJF).`, "peta"],
    ["Air dari utara lebih hangat", `Pada ${MON[k.iMin]} pantai selatan ${fmt(Math.abs(k.dT), 2)} °C ${cooler ? "lebih dingin" : "lebih hangat"} daripada selat tengah, dan Laut Flores juga dingin (${fmt(kl.flores.sst[MON[k.iMin]], 2)} °C vs ${fmt(kl.selat_utara.sst[MON[k.iMin]], 2)} °C di utara). Air terdingin ada di hilir Arlindo, bukan di hulunya. Pada budget panas JJA kotak selatan, adveksi utara–selatan bernilai ${sgn(merid, 2)} °C/bulan (${merid > 0 ? "memanaskan" : "mendinginkan"}), sedangkan suku vertikal ${sgn(vert, 2)} °C/bulan dan adveksi timur–barat dari Laut Flores ${sgn(zon, 2)} °C/bulan.`, "prediksi"],
    ["Termoklin terangkat lokal", `Argo: suhu 50 m turun dari ${fmt(R.argo.T_50m_bulanan.Mei, 1)} °C (Mei) ke ${fmt(R.argo.T_50m_bulanan.Agu, 1)} °C (Agu). Klorofil pantai selatan memuncak pada ${MON[k.iChl]} (${fmt(k.chlRat, 1)}× minimum), bersamaan puncak Ekman pumping di pantai selatan (${sgn(e[JJA].wE_pantai_selatan_mday, 1)} m/hari, JJA). Hara datang dari bawah, bukan dari utara: Chl selat tengah memuncak pada ${R.bulan_chl_maksimum.selat_utara}.`, "stasiun"]];
  document.getElementById("evidence").innerHTML = ev.map(([h, t, tab]) => `<div class="card"><h3>${h}</h3><p>${t}</p><a onclick="showTab('${tab}')">Lihat bukti →</a></div>`).join("");
  Plotly.newPlot("klaim-chart", [
    {x: MON, y: V12(ap.Tr_0_50_klim_Sv).map(v => -v), name: "transpor Arlindo 0–50 m ke selatan (Sv)", type: "bar", marker: {color: "#9467bd"}},
    {x: MON, y: V12(R.ekman_klim.selatan_M_off), name: "transpor Ekman pantai selatan (m²/s)", type: "bar", marker: {color: "#1f77b4"}},
    {x: MON, y: V12(R.beda_sst_selatan_minus_utara), name: "SST selatan − utara (°C)", yaxis: "y2", mode: "lines+markers", line: {color: "#d62728", width: 3}}],
    LAY("Pendinginan mengikuti angin, bukan transpor Arlindo", {barmode: "group", yaxis: {title: "Sv / m²/s"}, yaxis2: {title: "ΔSST (°C)", overlaying: "y", side: "right"}}), PL);
  Plotly.newPlot("klaim-chart2", [{x: ["adveksi utara–selatan<br>(arah Arlindo)", "adveksi timur–barat", "adveksi lokal", "vertikal (upwelling)", "fluks panas", "dT/dt terukur"],
    y: [merid, zon, bs[JJA].adv_lokal, vert, bs[JJA].Q, bs[JJA].dTdt], type: "bar",
    marker: {color: ["#9467bd", "#17becf", "#bcbd22", "#1f77b4", "#ff7f0e", "#000"]}}],
    LAY("Budget panas JJA, kotak Selat Makassar selatan (°C/bulan)", {yaxis: {title: "°C/bulan, + = memanaskan"}, margin: {l: 60, r: 30, t: 40, b: 90}}), PL);
}

// ---------- 6 kalkulator ----------
function renderKalkulator() {
  const e = R.ekman_musim[JJA], g = R.argo, P = R.pasut;
  const Pm = [
    ["U", "Kecepatan angin U₁₀ (m/s)", 0, 15, .1, e.U_selatan],
    ["dir", "Arah datang angin (°, 0 = utara)", 0, 359, 1, e.arah_datang_selatan],
    ["lat", "Lintang (° LS)", .5, 12, .1, 5.8],
    ["coast", "Azimut garis pantai, laut di kanan (°)", 0, 359, 1, R.pantai.selatan.azimut_sejajar],
    ["H1", "Kedalaman termoklin H₁ (m)", 20, 250, 1, g.D20_m],
    ["gp", "g′ (m/s²)", .005, .08, .001, g.gprime],
    ["Utd", "Arus pasut U (m/s)", .02, 1.5, .01, P ? P.ambang.U_eff_ms : 0.25],
    ["h", "Kedalaman air h (m)", 5, 1000, 1, P ? P.ambang.h_m : R.ambang_dewakang.kedalaman_m]];
  document.getElementById("calc-in").innerHTML = Pm.map(([k, l, mi, ma, st, v]) =>
    `<label>${l}<input type="number" id="n_${k}" value="${(+v).toFixed(st < 1 ? 3 : 0)}" step="${st}"><input type="range" id="r_${k}" min="${mi}" max="${ma}" step="${st}" value="${v}"></label>`).join("");
  Pm.forEach(([k]) => { const n = document.getElementById("n_" + k), r = document.getElementById("r_" + k);
    n.oninput = () => { r.value = n.value; calc(); }; r.oninput = () => { n.value = r.value; calc(); }; });
  document.getElementById("calc-src").textContent = `Nilai bawaan dari data lokasi: angin JJA rata-rata ERA5 di pantai selatan, azimut pantai selatan dari GEBCO (${fmt(R.pantai.selatan.azimut_sejajar, 0)}°), D20 dan g′ dari profil Argo, U dan h ${P ? "di ambang Dewakang dari arus pasut model dan GEBCO" : "bawaan (berkas arus pasut belum diolah)"}. Coba: termoklin dangkal 30 m, angin berbalik dari barat laut, atau lintang lebih dekat ekuator.`;
  calc();
}
function calc() {
  const g = k => +document.getElementById("n_" + k).value;
  const U = g("U"), dir = g("dir") * Math.PI / 180, lat = -g("lat"), coast = g("coast") * Math.PI / 180;
  const u = -U * Math.sin(dir), v = -U * Math.cos(dir);
  const tx = 1.22 * 1.3e-3 * U * u, ty = 1.22 * 1.3e-3 * U * v;
  const f = 2 * 7.2921e-5 * Math.sin(lat * Math.PI / 180);
  const ea = [Math.sin(coast), Math.cos(coast)], eoff = [ea[1], -ea[0]];   // laut di kanan arah azimut
  const Mx = ty / (1025 * f), My = -tx / (1025 * f);
  const Moff = Mx * eoff[0] + My * eoff[1];
  const H1 = g("H1"), c = Math.sqrt(g("gp") * H1 * 2000 / (H1 + 2000));
  const Rk = c / Math.abs(f) / 1e3, w = Moff / (Rk * 1e3) * 86400;
  const hU3 = Math.log10(g("h") / Math.pow(g("Utd"), 3));
  const tal = tx * ea[0] + ty * ea[1];
  document.getElementById("calc-out").innerHTML = [
    [`${sgn(Moff, 2)} m²/s`, Moff > 0 ? "transpor Ekman MENJAUHI pantai → upwelling" : "transpor Ekman MENUJU pantai → downwelling"],
    [`${sgn(w, 2)} m/hari`, `kecepatan naik rata-rata di pita selebar R`],
    [`${fmt(Rk, 0)} km`, `R = c/|f| (c = ${fmt(c, 2)} m/s); τ sejajar pantai ${sgn(tal, 3)} N/m²`],
    [`${fmt(hU3, 2)}`, `log10(h/U³): ${hU3 < 2.7 ? "TERADUK pasut (< 2,7)" : "BERLAPIS (> 2,7)"}`]].map(([b, s]) => `<div class="kpi"><b>${b}</b><span>${s}</span></div>`).join("");
  const Us = Array.from({length: 31}, (_, i) => i * 0.4);
  Plotly.react("calc-chart", [{x: Us, y: Us.map(x => Moff * (x * x) / Math.max(U * U, 1e-6)), name: "M_off untuk arah yang sama", mode: "lines"},
    {x: [U], y: [Moff], mode: "markers", marker: {size: 12, color: "red"}, name: "pilihan"}],
    LAY("Transpor Ekman lintas pantai vs kecepatan angin (∝ U²)", {xaxis: {title: "U₁₀ (m/s)"}, yaxis: {title: "M_off (m²/s)"}}), PL);
}

// ---------- 7 skenario ----------
function renderSkenario() {
  const Y = R.musim_timur_per_tahun, rg = R.regresi_indeks, S = DB.series;
  const y15 = Y.find(y => y.tahun === 2015), y16 = Y.find(y => y.tahun === 2016);
  const clim = (arr, m) => { const v = arr.filter((x, i) => +S.time[i].slice(5, 7) === m && x !== null); return v.reduce((a, b) => a + b, 0) / v.length; };
  const dmi = 0.5, oni = 1.5;
  const dS = rg["sst_pantai_selatan|dmi"].slope * dmi, dC = (Math.pow(10, rg["chl_pantai_selatan|oni"].slope * oni) - 1) * 100;
  document.getElementById("sken").innerHTML = `
  <p class="warn">Skenario resmi H8 belum diberikan dosen. Bagian ini memakai skenario contoh dengan kerangka yang sama dan akan diganti setelah H8.</p>
  <p><b>Skenario contoh: “Bagaimana jika El Niño kuat (ONI = +${fmt(oni)}) bersamaan dengan IOD positif (DMI = +${fmt(dmi)}) terjadi pada musim timur? Apakah musim ikan Spermonde lebih baik atau lebih buruk?”</b></p>
  <p>Regresi anomali bulanan 2013–2017 (tab 3): SST pantai selatan berubah ${sgn(rg["sst_pantai_selatan|dmi"].slope, 2)} °C per °C DMI (r = ${fmt(rg["sst_pantai_selatan|dmi"].r, 2)}) dan log10 Chl ${sgn(rg["chl_pantai_selatan|oni"].slope, 3)} per °C ONI (r = ${fmt(rg["chl_pantai_selatan|oni"].r, 2)}). Untuk skenario ini: SST pantai selatan ${sgn(dS, 2)} °C dan klorofil ${sgn(dC, 0)}%.</p>
  <p>Cek dengan tahun nyata: Jun–Sep 2015 (ONI ${fmt(y15.oni_JJAS, 2)}, DMI ${fmt(y15.dmi_JJAS, 2)}) vs Jun–Sep 2016 (ONI ${fmt(y16.oni_JJAS, 2)}, DMI ${fmt(y16.dmi_JJAS, 2)}): SST ${fmt(y15.sst_selatan_JJAS, 2)} vs ${fmt(y16.sst_selatan_JJAS, 2)} °C, klorofil ${fmt(y15.chl_selatan_JJAS, 2)} vs ${fmt(y16.chl_selatan_JJAS, 2)} mg/m³, transpor Ekman ${fmt(y15.M_off_selatan_JJAS, 2)} vs ${fmt(y16.M_off_selatan_JJAS, 2)} m²/s.</p>
  <p><b>Jawaban:</b> Lebih baik untuk ikan. Pada El Niño dan IOD positif angin musim timur di selatan Sulawesi lebih kencang, transpor Ekman ke laut lebih besar, dan termoklin regional lebih dangkal, sehingga upwelling lebih dingin dan lebih subur (2015: ${fmt(y15.sst_selatan_JJAS - y16.sst_selatan_JJAS, 2)} °C dan ${sgn(100 * (y15.chl_selatan_JJAS / y16.chl_selatan_JJAS - 1), 0)}% klorofil dibanding 2016). Arah ini konsisten dengan mekanisme angin lokal, bukan dengan klaim Arlindo: El Niño justru melemahkan Arlindo. Keterbatasan: hanya 5 musim timur, sehingga besaran regresi tidak pasti.</p>
  <table><tr><th>Tahun</th><th>ONI Mei</th><th>DMI Mei</th><th>ONI Jun–Sep</th><th>DMI Jun–Sep</th><th>M_off Jun–Sep (m²/s)</th><th>SST Jun–Sep (°C)</th><th>Chl Jun–Sep (mg/m³)</th></tr>
  ${Y.map(y => `<tr><td>${y.tahun}</td><td class="num">${fmt(y.oni_Mei, 2)}</td><td class="num">${fmt(y.dmi_Mei, 2)}</td><td class="num">${fmt(y.oni_JJAS, 2)}</td><td class="num">${fmt(y.dmi_JJAS, 2)}</td><td class="num">${fmt(y.M_off_selatan_JJAS, 2)}</td><td class="num">${fmt(y.sst_selatan_JJAS, 2)}</td><td class="num">${fmt(y.chl_selatan_JJAS, 2)}</td></tr>`).join("")}</table>`;
  Plotly.newPlot("sken-chart", [{x: S.time, y: S.sst_pantai_selatan.map((v, i) => v === null ? null : v - clim(S.sst_pantai_selatan, +S.time[i].slice(5, 7))), name: "anomali SST pantai selatan (°C)"},
    {x: S.time, y: S.oni, name: "ONI", yaxis: "y2", line: {dash: "dot", color: "#444"}}, {x: S.time, y: S.dmi, name: "DMI", yaxis: "y2", line: {color: "#8c564b"}}],
    LAY("Anomali SST pantai selatan vs ONI dan DMI", {yaxis: {title: "°C"}, yaxis2: {title: "indeks", overlaying: "y", side: "right"}}), PL);
}

// ---------- 8 metode ----------
function renderMetode() {
  const sd = R.status_data, P = R.pasut;
  const rows = [
    ["D2", P ? `${P.produk} · ${P.dataset} (utide, vtide: komponen pasut arus permukaan); elevasi: GLOBAL_ANALYSISFORECAST_PHY_001_024 merged-sl (ocean_tide)` : "arus pasut (belum diolah)", "–", "117,5–120° BT, 3,5–6,5° LS (0,125°)", P ? P.periode.join(" – ") + " jam-an" : "jam-an (belum diolah)", "2026-12-06/07"],
    ["D4", "SST_GLO_SST_L4_REP_OBSERVATIONS_010_011 · METOFFICE-GLO-SST-L4-REP-OBS-SST", "OSTIA", "117,5–120° BT, 3,5–6,5° LS (0,05°)", sd.D4.periode ? sd.D4.periode.join(" – ") + " harian" : "belum diolah", "2026-12-07"],
    ["D5", "NASA OceanColor MODIS-Aqua L3m MO CHL chlor_a 4 km", "R2022", "117,5–120° BT, 3,5–6,5° LS", `${sd.D5.periode.join(" – ")} bulanan (${sd.D5.berkas} berkas)`, "2026-12-07"],
    ["D6", "GLOBAL_MULTIYEAR_PHY_001_030 · cmems_mod_glo_phy_my_0.083deg_P1M-m (thetao, so, uo, vo, zos, mlotst)", "GLORYS12V1 202311", "117,5–119,9° BT, 3,5–6,5° LS, kedalaman 0,494 m", `${sd.D6.periode.join(" – ")} bulanan`, "2026-12-07"],
    ["D7", "ERA5 single levels (u10, v10, msl, ssr, str, slhf, sshf), NetCDF dari CDS", "ERA5", "117,5–120° BT, 3,5–6,5° LS (0,25°)", `${sd.D7.tahun.join(", ")} (${sd.D7.bulan_tersedia} bulan; 3-jam 2013–2015, 1-jam 2016+)`, "2026-12-07/09"],
    ["D8", "GEBCO_2026 Grid", "2026", "117,5–120° BT, 3,5–6,5° LS (15″)", "–", "2026-12-06"],
    ["D9", `Argo GDAC (AOML), float ${sd.D9.float.join(", ")}, berkas D*.nc (delayed mode)`, "Argo 3.2", "di dalam kotak kasus", sd.D9.periode.join(" – ") + ` (${sd.D9.profil} profil)`, "2026-12-06"],
    ["D10", "NOAA CPC ONI (ERSSTv5); NOAA PSL DMI HadISST1.1; BoM MJO RMM", "–", "indeks", "2013–2017 bulanan", "2026-12-06"]];
  const notused = [["Elevasi Pasut.nc", "hanya satu langkah waktu (2022-09-01)"], ["MJO_RMM.txt", "skala harian 30–60 hari; analisis kasus bulanan"],
    ["ERA5 msl", "tidak dibutuhkan hitungan wajib K4"], ["Argo raw lain di folder aoml", "duplikat isi tar.gz"]];
  const miss = [];
  if (!sd.D4.berkas) miss.push("OSTIA SST (D4) belum diolah: semua SST memakai suhu 0,5 m GLORYS sebagai pengganti.");
  if (!P) miss.push("Arus pasut model (D2 utide/vtide) belum diolah: h/U³ dan tab pasut kosong.");
  if (!sd.D7.tahun.includes(2017)) miss.push("ERA5 2017 belum diolah: Ekman, w_E, dan budget panas memakai 2013–2016.");
  if (sd.D7.bulan_kosong && sd.D7.bulan_kosong.length) miss.push(`ERA5 angin bulan kosong (tidak ada di Drive): ${sd.D7.bulan_kosong.join(", ")}.`);
  if (sd.D7.bulan_Qnet_kosong && sd.D7.bulan_Qnet_kosong.length) miss.push(`Fluks panas ERA5 tidak lengkap pada ${sd.D7.bulan_Qnet_kosong.length} bulan (${sd.D7.bulan_Qnet_kosong[0]} s.d. ${sd.D7.bulan_Qnet_kosong.at(-1)}; berkas 2017 berisi ssrd/strd tanpa slhf/sshf), sehingga budget panas memakai bulan yang lengkap.`);
  document.getElementById("met").innerHTML = `
  <h2>Dataset</h2><table><tr><th>Kode</th><th>Produk / ID</th><th>Versi</th><th>Domain</th><th>Periode</th><th>Diunduh</th></tr>
  ${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join("")}</tr>`).join("")}</table>
  ${miss.length ? `<p class="warn">${miss.join("<br>")}</p>` : ""}
  <h3>Data yang diunduh tetapi tidak dipakai</h3><ul>${notused.map(([a, b]) => `<li><b>${a}</b>: ${b}</li>`).join("")}</ul>
  <h2>Langkah pengolahan</h2><ol>
  <li>GEBCO: garis pantai barat (tepi darat per lintang, 4–5,5° LS) dan selatan (per bujur, 119,45–120° BT) dari regresi linier: azimut pantai barat ${fmt(R.pantai.barat.azimut_sejajar, 0)}° (laut ke ${fmt(R.pantai.barat.azimut_ke_laut, 0)}°), pantai selatan ${fmt(R.pantai.selatan.azimut_sejajar, 0)}° (laut ke ${fmt(R.pantai.selatan.azimut_ke_laut, 0)}°). Ambang Dewakang = titik pelana jalur terdalam: ${fmt(R.ambang_dewakang.kedalaman_m, 0)} m di ${fmt(Math.abs(R.ambang_dewakang.lat), 2)}° LS, ${fmt(R.ambang_dewakang.lon, 2)}° BT.</li>
  <li>ERA5: τ = ρₐC_d|U|U (ρₐ = 1,22 kg/m³, C_d = 1,3×10⁻³) tiap langkah waktu, rata-rata bulanan. M = (τ_y, −τ_x)/(ρ₀f) dengan f di 4,6° LS (pantai barat, sel 119,25° BT) dan 5,8° LS (pantai selatan, sel 5,75–6° LS × 119,5–120° BT); komponen tegak lurus pantai, + = ke laut. w_E = ∇×(τ/ρ₀f) dengan f(y), beda hingga pada grid 0,25°.</li>
  <li>SST ${sd.D4.berkas ? "OSTIA harian" : "GLORYS"} → bulanan; klorofil MODIS bulanan (rata-rata geometrik untuk klimatologi). Rata-rata per kotak analisis; klimatologi dan anomali 2013–2017.</li>
  <li>GLORYS (hanya 0,494 m): transpor lapisan atas melintasi ${fmt(Math.abs(R.arlindo_penampang.lat), 2)}° LS = Σ v·Δx·H dengan H = MLD atau 50 m (dibatasi kedalaman GEBCO).</li>
  <li>Argo: TEMP/PSAL_ADJUSTED dengan QC 1–2, diinterpolasi tiap 5 m; klimatologi bulanan; N² dari densitas (EOS linier); D20; g′ dua-lapis (H₁ = D20, lapisan bawah sampai 400 m), c = √(g′H₁H₂/(H₁+H₂)) dengan H₂ = 2000 m; c₁ dari masalah nilai eigen Sturm–Liouville 0–1000 m. R = c/|f(5° LS)|.</li>
  <li>Pasut: U setara = (3π/4·⟨|u|³⟩)^(1/3) dari arus jam-an model; log10(h/U³) dengan h GEBCO; ambang kritis 2,7 (Simpson &amp; Hunter, 1974). Harmonik 8 konstituen kuadrat terkecil, spektrum Welch.</li>
  <li>Budget panas lapisan campuran: lihat tab 4.</li>
  <li>Regresi dan lag-korelasi anomali bulanan terhadap ONI dan DMI (lag −3 s.d. +6 bulan).</li></ol>
  <h2>Keterbatasan</h2><ul>
  <li>GLORYS yang diunduh hanya lapisan 0,494 m: transpor Arlindo total dan struktur vertikal arus tidak bisa dihitung; struktur vertikal suhu memakai Argo (hanya di kanal selat, tidak di paparan Spermonde).</li>
  <li>Periode hanya 2013–2017 (5 musim timur): regresi ENSO/IOD lemah secara statistik.</li>
  <li>ERA5 0,25° tercampur darat di sel pantai; w_E dekat pantai bisa berlebih. Klorofil MODIS tanpa pengisian awan; perairan keruh Spermonde bisa menaikkan chlor_a.</li>
  <li>Budget panas bulanan dan klimatologis: suku vertikal dan pengadukan adalah orde besaran.</li>
  <li>Arus pasut dari produk arus permukaan CMEMS MULTIOBS (0,125°), bukan rata-rata kedalaman; h/U³ tidak memuat pasut internal.</li></ul>
  <h2>Repositori dan reprodusibilitas</h2>
  <p>Skrip: <code>scripts/s1_olah.py RAW OUT</code> (semua hitungan, menulis <code>data_turunan/</code> dan <code>hasil_lengkap.json</code>) → <code>scripts/s2_dashboard_data.py RAW OUT docs</code> (berkas dashboard). Data mentah tidak disimpan di repositori (ukuran); ID produk dan domain di atas cukup untuk mengunduh ulang. Data turunan ada di folder <code>data_turunan/</code>.</p>
  <h2>Anggota dan pembagian kerja</h2><table><tr><th>Anggota</th><th>NIM</th><th>Tugas</th></tr>
  <tr><td>Muhammad Ichsan</td><td>12924002</td><td>Unduh ERA5 2016 (D7); transpor Ekman pantai selatan dan barat, kalkulator</td></tr>
  <tr><td>Tiara Salsabila Putri</td><td>12924042</td><td>Unduh klorofil (D5) dan ERA5 2015; klorofil, ENSO/IOD (D10), skenario</td></tr>
  <tr><td>Shidqi Raka Annaufal</td><td>12924050</td><td>Unduh pasut (D2) dan ERA5 2014/2017; arus pasut, h/U³ ambang Dewakang, w_E</td></tr>
  <tr><td>Vania Belfalycia Damita</td><td>12924061</td><td>Unduh SST, GLORYS, Argo, GEBCO, indeks iklim; transpor Arlindo, Argo/R, budget panas</td></tr></table>
  <p class="small">Pengunduhan sesuai pemilik berkas di folder Drive kelompok; pembagian analisis adalah usulan dan dapat disesuaikan.</p>
  <h2>Referensi</h2><ul class="small">
  <li>Gordon, A. L., Susanto, R. D., &amp; Vranes, K. (2003). Cool Indonesian throughflow as a consequence of restricted surface layer flow. <i>Nature</i>, 425, 824–828.</li>
  <li>Gordon, A. L., Susanto, R. D., Ffield, A., Huber, B. A., Pranowo, W., &amp; Wirasantosa, S. (2008). Makassar Strait throughflow, 2004 to 2006. <i>Geophysical Research Letters</i>, 35, L24605.</li>
  <li>Simpson, J. H., &amp; Hunter, J. R. (1974). Fronts in the Irish Sea. <i>Nature</i>, 250, 404–406.</li>
  <li>Paulson, C. A., &amp; Simpson, J. J. (1977). Irradiance measurements in the upper ocean. <i>Journal of Physical Oceanography</i>, 7, 952–956.</li></ul>`;
}

const RENDER = {ringkasan: renderRingkasan, peta: renderPeta, stasiun: renderStasiun, prediksi: renderPrediksi,
                klaim: renderKlaim, kalkulator: renderKalkulator, skenario: renderSkenario, metode: renderMetode};

Promise.all([fetch("data/dashboard.json").then(r => r.json()), fetch("data/prediksi_b1.json").then(r => r.json())]).then(([d, p]) => {
  DB = d; PRED = p; R = d.results;
  document.getElementById("gen").textContent = "data/dashboard.json (" + d.generated + ")";
  if (!R.status_data.D4.berkas || !R.pasut)
    document.getElementById("datawarn").innerHTML = `<p class="warn">Versi sementara: ${!R.status_data.D4.berkas ? "SST memakai GLORYS (OSTIA belum diolah). " : ""}${!R.pasut ? "Arus pasut belum diolah." : ""}</p>`;
  const start = (location.hash || "#ringkasan").slice(1);
  showTab(RENDER[start] ? start : "ringkasan");
  window.addEventListener("hashchange", () => { const h = location.hash.slice(1); if (RENDER[h]) showTab(h); });
});
