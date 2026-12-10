"""K4 tahap 2: ekspor berkas dashboard (docs/data) dari data turunan tahap 1.
Pemakaian: python scripts/s2_dashboard_data.py <folder_RAW> <folder_OUT> <folder_docs>
Dashboard hanya membaca berkas yang dibuat skrip ini (tidak ada angka diketik tangan).
"""
import sys, json, os, glob
import numpy as np, pandas as pd, xarray as xr
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
from matplotlib import cm, colors

RAW, OUT, DOCS = sys.argv[1:4]
DT = f"{OUT}/data_turunan"; DD = f"{DOCS}/data"
os.makedirs(f"{DD}/img", exist_ok=True)
for f in glob.glob(f"{DD}/img/*.png"): os.remove(f)
R = json.load(open(f"{DT}/hasil_lengkap.json"))
MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
clim_lbl = [f"Klimatologi {m}" for m in MON]


def rnd(x, n=3):
    if x is None: return None
    x = float(x)
    return None if not np.isfinite(x) else round(x, n)


def edges(c):
    c = np.asarray(c, float); d = np.diff(c).mean()
    return float(min(c) - abs(d) / 2), float(max(c) + abs(d) / 2)


def save_png(a, lat, path, cmap, norm):
    a = np.asarray(a, float)
    if lat[0] < lat[-1]: a = a[::-1]
    rgba = cmap(norm(np.ma.masked_invalid(a)))
    rgba[~np.isfinite(a), 3] = 0
    plt.imsave(path, rgba)


def colorbar_png(path, cmap, norm, label):
    fig, ax = plt.subplots(figsize=(3.2, .75)); fig.subplots_adjust(bottom=.6, top=.92, left=.05, right=.95)
    cb = fig.colorbar(cm.ScalarMappable(norm=norm, cmap=cmap), cax=ax, orientation="horizontal")
    cb.set_label(label, fontsize=7); cb.ax.tick_params(labelsize=7)
    fig.savefig(path, dpi=130, transparent=True); plt.close()


layers = {}
def add_layer(key, title, da_t, cmap, norm, unit, labels, note):
    """da_t: (frame, lat, lon)"""
    la, lo = da_t.dims[1], da_t.dims[2]
    s, n = edges(da_t[la].values); w, e = edges(da_t[lo].values)
    files = []
    for i in range(da_t.shape[0]):
        fn = f"img/{key}_{i:03d}.png"; save_png(da_t.isel({da_t.dims[0]: i}).values, da_t[la].values, f"{DD}/{fn}", cmap, norm); files.append(fn)
    colorbar_png(f"{DD}/img/{key}_cb.png", cmap, norm, unit)
    step = max(1, int(np.ceil(da_t.shape[1] / 36)))
    sub = da_t.isel({la: slice(None, None, step), lo: slice(None, None, step)})
    layers[key] = dict(title=title, bounds=[[s, w], [n, e]], frames=files, labels=labels, unit=unit, legend=f"img/{key}_cb.png", note=note,
                       grid=dict(lat=[rnd(v, 3) for v in sub[la].values], lon=[rnd(v, 3) for v in sub[lo].values],
                                 val=[[[rnd(v, 3) for v in row] for row in fr] for fr in sub.values]))


# ---- SST
sst = xr.open_dataarray(f"{DT}/D4_sst_bulanan.nc")
sc = sst.groupby("time.month").mean()
src = "OSTIA L4" if R["status_data"]["D4"].get("berkas") else "GLORYS12 0,5 m (pengganti OSTIA)"
lo_, hi_ = float(np.nanpercentile(sc, 1)), float(np.nanpercentile(sc, 99))
add_layer("sst_clim", f"SST klimatologi bulanan ({src})", sc, cm.turbo, colors.Normalize(round(lo_, 1), round(hi_, 1)), "SST (°C)", clim_lbl,
          f"{src}, rata-rata bulanan 2013–2017.")
add_layer("sst_anom", "Anomali SST musiman (bulan − rata-rata tahunan)", sc - sc.mean("month"), cm.RdBu_r, colors.Normalize(-1.8, 1.8),
          "ΔSST (°C)", clim_lbl, "Biru = lebih dingin dari rata-rata tahunan. Perhatikan pantai selatan dan Laut Flores pada Jul–Sep.")
tl = [pd.Timestamp(t).strftime("%b %Y") for t in sst.time.values]
add_layer("sst_month", f"SST bulanan 2013–2017 ({src})", sst, cm.turbo, colors.Normalize(round(lo_ - .3, 1), round(hi_ + .3, 1)), "SST (°C)", tl,
          "Bandingkan Agu 2015 (El Niño + IOD positif) dengan Agu 2016 (IOD negatif).")
# ---- Chl
chl = xr.open_dataarray(f"{DT}/D5_chl_bulanan.nc")
cc = 10 ** np.log10(chl).groupby("time.month").mean()
ln = colors.LogNorm(0.08, 5)
add_layer("chl_clim", "Klorofil-a klimatologi bulanan (MODIS-Aqua)", cc, cm.viridis, ln, "Chl-a (mg/m³, log)", clim_lbl,
          "NASA OceanColor L3m 4 km, rata-rata geometrik 2013–2017. Piksel kosong = darat/awan.")
add_layer("chl_month", "Klorofil-a bulanan 2013–2017", chl, cm.viridis, ln, "Chl-a (mg/m³, log)",
          [pd.Timestamp(t).strftime("%b %Y") for t in chl.time.values], "Data bulanan tanpa pengisian celah awan.")
# ---- ERA5 w_E
ek = xr.open_dataset(f"{DT}/D7_klim_peta.nc")
add_layer("wE", "Ekman pumping w_E dari curl angin (ERA5)", ek.wE_mday, cm.RdBu_r, colors.Normalize(-8, 8), "w_E (m/hari), + = naik", clim_lbl,
          "w_E = ∇×(τ/ρ₀f). Merah = air naik. Sel ERA5 0,25° dekat pantai tercampur darat.")
# ---- GLORYS
gl = xr.open_dataset(glob.glob(f"{RAW}/D6_GLORYS12/*.nc")[0]).isel(depth=0)
uc = gl.uo.groupby("time.month").mean(); vc = gl.vo.groupby("time.month").mean()
add_layer("cur_spd", "Kecepatan arus permukaan (GLORYS12, 0,5 m)", np.hypot(uc, vc), cm.magma, colors.Normalize(0, .6), "|u| (m/s)", clim_lbl,
          "Panah putih = arah arus. Selat: ke selatan Mar–Nov (Arlindo permukaan), lemah/berbalik Des–Jan.")
add_layer("mld", "Kedalaman lapisan campuran (GLORYS12 mlotst)", gl.mlotst.groupby("time.month").mean(), cm.cividis_r, colors.Normalize(5, 40),
          "MLD (m)", clim_lbl, "Lapisan campuran tipis (10–25 m) memperbesar efek upwelling pada SST.")
add_layer("sss", "Salinitas permukaan (GLORYS12)", gl.so.groupby("time.month").mean(), cm.YlGnBu, colors.Normalize(32.0, 34.4), "SSS (psu)", clim_lbl,
          "Air tawar Laut Jawa masuk ke selatan selat pada musim barat (Des–Mar).")
adv = xr.open_dataset(f"{DT}/D6_adveksi_horizontal_klim.nc")
add_layer("hadv_v", "Adveksi panas meridional skala 0,5° (−v ∂T/∂y)", adv.hadv_v, cm.RdBu_r, colors.Normalize(-3, 3), "°C/bulan, + = memanaskan",
          clim_lbl, "Komponen searah Arlindo. Merah = arus ke selatan membawa air yang LEBIH HANGAT.")
add_layer("hadv_u", "Adveksi panas zonal skala 0,5° (−u ∂T/∂x)", adv.hadv_u, cm.RdBu_r, colors.Normalize(-3, 3), "°C/bulan, + = memanaskan",
          clim_lbl, "Komponen timur–barat (arus monsun Laut Flores → Laut Jawa).")
# ---- batimetri dan h/U3
gb = xr.open_dataset(glob.glob(f"{RAW}/D8_Batimetri/*.nc")[0]).elevation
gbc = gb.coarsen(lat=4, lon=4, boundary="trim").mean()
add_layer("bathy", "Batimetri GEBCO 2026", gbc.where(gbc < 0).expand_dims(f=[0]), cm.Blues_r, colors.Normalize(-2500, 0), "elevasi (m)",
          ["statis"], f"Ambang Dewakang (pelana terdalam): {R['ambang_dewakang']['kedalaman_m']:.0f} m. Paparan Spermonde < 100 m.")
if R.get("pasut"):
    hu = xr.open_dataset(f"{DT}/D2_hU3.nc")
    add_layer("hU3", "Parameter Simpson–Hunter log10(h/U³)", hu.log_hU3.expand_dims(f=[0]), cm.Spectral, colors.Normalize(1, 6),
              "log10(h/U³) [m⁻²s³]", ["statis"], "< 2,7 = teraduk pasut, > 2,7 = berlapis. Garis kritis ≈ letak front pasut.")
    add_layer("Utide", "Amplitudo arus pasut setara U", hu.Ueff.expand_dims(f=[0]), cm.plasma, colors.Normalize(0, .6), "U (m/s)", ["statis"],
              "U = (3π/4 ⟨|u|³⟩)^(1/3) dari arus pasut jam-an model.")

# ---- vektor
vec = {}
def vectors(key, u, v, step, scale):
    la = [d for d in u.dims if "lat" in d][0]; lo = [d for d in u.dims if "lon" in d][0]
    out = []
    for m in range(12):
        uu = u.isel(month=m).isel({la: slice(None, None, step), lo: slice(None, None, step)})
        vv = v.isel(month=m).isel({la: slice(None, None, step), lo: slice(None, None, step)})
        fr = []
        for i, y in enumerate(uu[la].values):
            for j, x in enumerate(uu[lo].values):
                a, b = float(uu.values[i, j]), float(vv.values[i, j])
                if np.isnan(a): continue
                fr.append([rnd(y, 3), rnd(x, 3), rnd(a, 3), rnd(b, 3)])
        out.append(fr)
    vec[key] = dict(scale=scale, frames=out)
vectors("cur", uc, vc, 3, 0.45)
vectors("wind", ek.u10, ek.v10, 1, 0.025)

# ---- garis pantai sebagai GeoJSON
fig, ax = plt.subplots(); cs = ax.contour(gb.lon[::2], gb.lat[::2], gb[::2, ::2], [-200, 0]); plt.close()
feats = []
for lev, segs in zip(cs.levels, cs.allsegs):
    for sg in segs:
        if len(sg) < 5: continue
        feats.append(dict(type="Feature", properties=dict(level=int(lev)),
                          geometry=dict(type="LineString", coordinates=[[round(float(x), 4), round(float(y), 4)] for x, y in sg[::2]])))
json.dump(dict(type="FeatureCollection", features=feats), open(f"{DD}/coast.geojson", "w"))

# ---- deret waktu
S = pd.read_csv(f"{DT}/deret_bulanan_kotak.csv")
E = pd.read_csv(f"{DT}/D7_ekman_bulanan.csv").set_index("time")
Tr = pd.read_csv(f"{DT}/D6_transpor_penampang.csv").set_index("time")
S = S.set_index("time")
S["M_off_selatan"] = E.M_off_selatan_m2s.reindex(S.index); S["M_off_barat"] = E.M_off_barat_m2s.reindex(S.index)
S["Tr_0_50"] = Tr.Tr_0_50m_Sv.reindex(S.index)
series = {"time": list(S.index)}
for c in S.columns: series[c] = [rnd(v, 4) for v in S[c].values]
# titik analisis = pusat kotak
B = R["kotak"]
points = [dict(id=k, name=v["nama"], lat=rnd(np.mean(v["lat"]), 3), lon=rnd(np.mean(v["lon"]), 3), box=[[v["lat"][0], v["lon"][0]], [v["lat"][1], v["lon"][1]]])
          for k, v in B.items()]
# ---- Argo
A = pd.read_csv(f"{DT}/D9_argo_profil_klim.csv")
Al = pd.read_csv(f"{DT}/D9_argo_daftar_profil.csv")
argo = dict(z=A.z_m.tolist(), T={m: [rnd(v, 3) for v in A[f"T_{m}"]] for m in MON}, S={m: [rnd(v, 3) for v in A[f"S_{m}"]] for m in MON},
            T_rata=[rnd(v, 3) for v in A.T_rata], S_rata=[rnd(v, 3) for v in A.S_rata], N2=[rnd(v, 7) for v in A.N2],
            profil=Al.round(3).to_dict(orient="list"))
# ---- penampang
P = xr.open_dataset(f"{DT}/D6_penampang_klim.nc")
section = dict(lon=[rnd(v, 3) for v in P.longitude.values], v={MON[m]: [rnd(x, 3) for x in P.v.isel(month=m).values] for m in range(12)},
               mld={MON[m]: [rnd(x, 1) for x in P.mld.isel(month=m).values] for m in range(12)},
               depth=[rnd(-float(gb.sel(lat=R["arlindo_penampang"]["lat"], method="nearest").sel(lon=x, method="nearest")), 0) for x in P.longitude.values])
# ---- pasut ambang
tide = None
if R.get("pasut"):
    T_ = pd.read_csv(f"{DT}/D2_arus_pasut_ambang.csv")
    n = min(len(T_), 24 * 30)
    tide = dict(time=T_.time[:n].tolist(), u=[rnd(v, 3) for v in T_.u[:n]], v=[rnd(v, 3) for v in T_.v[:n]],
                v_pred=[rnd(v, 3) for v in T_.v_pred[:n]], resid=[rnd(a - b, 4) for a, b in zip(T_.v[:n], T_.v_pred[:n])])
    sp = pd.read_csv(f"{DT}/D2_spektrum_ambang.csv")
    tide["spec"] = dict(cpd=[rnd(v, 4) for v in sp.cpd[1:]], psd=[float(f"{v:.4g}") for v in sp.psd[1:]])
    # residu lolos-rendah 25 jam (harian) seluruh periode
    Tt = T_.set_index(pd.to_datetime(T_.time))
    dly = (Tt.v - Tt.v_pred).resample("D").mean()
    tide["daily"] = dict(time=dly.index.strftime("%Y-%m-%d").tolist(), resid=[rnd(v * 100, 3) for v in dly.values])

DB = dict(generated=pd.Timestamp.now().strftime("%Y-%m-%d %H:%M"), results=R, layers=layers, vectors=vec, points=points, series=series,
          argo=argo, section=section, tide=tide, ambang=R["ambang_dewakang"])
json.dump(DB, open(f"{DD}/dashboard.json", "w"), ensure_ascii=False, separators=(",", ":"))
print("dashboard.json", round(os.path.getsize(f"{DD}/dashboard.json") / 1e6, 2), "MB;", len(glob.glob(f"{DD}/img/*.png")), "gambar")
