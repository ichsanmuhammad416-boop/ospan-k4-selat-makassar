"""K4 Selat Makassar selatan · tahap 1: olah data mentah -> data turunan + hasil_lengkap.json

Pemakaian:  python scripts/s1_olah.py <folder_RAW> <folder_OUT>

<folder_RAW> berisi subfolder persis seperti di Google Drive kelompok (Ospan_DataUAS):
  D2_Pasut/            Elevasi Pasut.nc, Arus timur–barat (utide).nc, Arus utara–selatan (vtide).nc
  D4_SST/              METOFFICE-GLO-SST-L4-REP-OBS-SST_*.nc (OSTIA harian)
  D5_Chlorophyll/      AQUA_MODIS.*.L3m.MO.CHL.x_chlor_a.nc (NASA OceanColor bulanan, sudah dibuka dari .tar)
  D6_GLORYS12/         cmems_mod_glo_phy_my_0.083deg_P1M-m_*.nc
  D7_ERA5/             <subfolder per berkas zip>/data_stream-oper_stepType-{instant,accum}.nc
  D8_Batimetri/        gebco_2026_n-3.5_s-6.5_w117.5_e120.0.nc
  D9_Argo/aoml/<WMO>/profiles/*.nc
  D10_Indeks_Iklim/    ONI_NOAA.txt, DMI_HadISST.csv, MJO_RMM.txt
Berkas yang tidak ada dilewati dan dicatat di hasil_lengkap.json["status_data"].
"""
import sys, os, glob, json, warnings
import numpy as np, pandas as pd, xarray as xr
warnings.filterwarnings("ignore")

RAW, OUT = sys.argv[1], sys.argv[2]
DT = f"{OUT}/data_turunan"; os.makedirs(DT, exist_ok=True)
MON = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"]
OM, RHO0, RHOA, CD, CP, G = 7.2921e-5, 1025.0, 1.22, 1.3e-3, 3990.0, 9.81
SEC_MON = 30.44 * 86400
fcor = lambda lat: 2 * OM * np.sin(np.deg2rad(lat))
H = {"status_data": {}, "konstanta": dict(rho0=RHO0, rho_udara=RHOA, Cd=CD, cp=CP)}


def rnd(x, n=4):
    if x is None: return None
    try: x = float(x)
    except Exception: return None
    return None if not np.isfinite(x) else round(x, n)


def clim12(da, dim="time"):
    return da.groupby(f"{dim}.month").mean(dim)


def to_dict12(arr, n=3):
    return {MON[i]: rnd(v, n) for i, v in enumerate(np.asarray(arr, float))}


def first(pattern):
    f = sorted(glob.glob(os.path.join(RAW, pattern)))
    return f[0] if f else None


# ------------------------------------------------------------------ kotak analisis
BOX = {
    "pantai_selatan": dict(nama="Pantai selatan Sulawesi Selatan (Takalar–Jeneponto)", lon=(119.40, 120.00), lat=(-6.10, -5.62)),
    "spermonde": dict(nama="Paparan Spermonde (pantai barat Makassar)", lon=(118.85, 119.35), lat=(-5.40, -4.00)),
    "selat_utara": dict(nama="Selat Makassar tengah (jalur masuk Arlindo)", lon=(117.80, 118.90), lat=(-4.30, -3.50)),
    "dewakang": dict(nama="Ambang Dewakang", lon=(118.55, 119.25), lat=(-5.95, -5.45)),
    "flores": dict(nama="Laut Flores utara", lon=(118.00, 119.60), lat=(-6.50, -6.15)),
    "selat_selatan": dict(nama="Selat Makassar selatan (seluruh kotak selatan 5° LS)", lon=(117.50, 120.00), lat=(-6.50, -5.00)),
}
H["kotak"] = BOX


def boxmean(da, b, lon="longitude", lat="latitude"):
    B = BOX[b]
    la = da[lat].values
    sl = slice(B["lat"][0], B["lat"][1]) if la[0] < la[-1] else slice(B["lat"][1], B["lat"][0])
    return da.sel({lon: slice(*B["lon"]), lat: sl}).mean([lon, lat], skipna=True)


# ------------------------------------------------------------------ D8 GEBCO: garis pantai, ambang
gf = first("D8_Batimetri/*.nc")
gb = xr.open_dataset(gf).elevation
H["status_data"]["D8"] = os.path.basename(gf)
# garis pantai barat: bujur darat pertama dari barat per lintang (4,0–5,5 LS)
lat_w = gb.lat.sel(lat=slice(-5.5, -4.0)).values
lon_w = []
for la in lat_w:
    row = gb.sel(lat=la).values; lo = gb.lon.values
    land = np.where((row >= 0) & (lo > 119.2))[0]
    lon_w.append(lo[land[0]] if len(land) else np.nan)
lon_w = np.array(lon_w); ok = np.isfinite(lon_w)
pw = np.polyfit(lat_w[ok], lon_w[ok], 1)          # lon = a*lat + b
# azimut sejajar pantai (ke arah utara): d(lon)/d(lat)
az_w = np.degrees(np.arctan2(pw[0] * np.cos(np.deg2rad(-4.75)), 1.0)) % 360
off_w = (az_w - 90) % 360                         # laut di barat
# garis pantai selatan: lintang darat paling selatan per bujur (119,45–120,0 BT)
lon_s = gb.lon.sel(lon=slice(119.45, 120.0)).values
lat_s = []
for lo in lon_s:
    col = gb.sel(lon=lo).values; la = gb.lat.values
    land = np.where((col >= 0) & (la > -5.9) & (la < -5.0))[0]
    lat_s.append(la[land[0]] if len(land) else np.nan)
lat_s = np.array(lat_s); ok = np.isfinite(lat_s)
ps = np.polyfit(lon_s[ok], lat_s[ok], 1)
az_s = (90 - np.degrees(np.arctan2(ps[0], np.cos(np.deg2rad(-5.6))))) % 360   # arah timur sepanjang pantai
off_s = (az_s + 90) % 360                          # laut di selatan
H["pantai"] = dict(barat=dict(azimut_sejajar=rnd(az_w, 1), azimut_ke_laut=rnd(off_w, 1), lon_rata=rnd(np.nanmean(lon_w), 3)),
                   selatan=dict(azimut_sejajar=rnd(az_s, 1), azimut_ke_laut=rnd(off_s, 1), lat_rata=rnd(np.nanmean(lat_s), 3)))
# ambang Dewakang: titik pelana jalur terdalam Selat Makassar -> Laut Flores.
# Untuk tiap lintang 5,2–6,1 LS, ambil kedalaman maksimum di 118,5–119,4 BT; ambang = minimum dari maksimum tsb.
sub = gb.sel(lat=slice(-6.1, -5.2), lon=slice(118.5, 119.4))
deep = (-sub).max("lon")
i_s = int(deep.argmin()); la_s = float(deep.lat[i_s]); h_s = float(deep[i_s])
lo_s = float(sub.sel(lat=la_s).lon[int((-sub.sel(lat=la_s)).argmax())])
H["ambang_dewakang"] = dict(lat=rnd(la_s, 3), lon=rnd(lo_s, 3), kedalaman_m=rnd(h_s, 0),
                            metode="maks-min kedalaman GEBCO pada 118,5–119,4° BT, 5,2–6,1° LS")
# paparan Spermonde: luas < 100 m
dA = (111e3 * 1 / 240) ** 2 * np.cos(np.deg2rad(-5))
sp = gb.sel(lat=slice(-5.6, -4.0), lon=slice(118.8, 119.6))
H["paparan_spermonde_km2"] = rnd(float(((sp < 0) & (sp > -100)).sum()) * dA / 1e6, 0)
print("GEBCO ok", H["pantai"], H["ambang_dewakang"])

# ------------------------------------------------------------------ D7 ERA5
def era_load(kind):
    # tiap berkas bisa berisi variabel berbeda (mis. 2013: angin dan msl di zip terpisah) -> gabung per variabel
    per_var = {}
    for f in sorted(glob.glob(os.path.join(RAW, f"D7_ERA5/*/data_stream-oper_stepType-{kind}.nc"))):
        d = xr.open_dataset(f).drop_vars(["expver", "number"], errors="ignore")
        for v in d.data_vars: per_var.setdefault(v, []).append(d[v])
    if not per_var: return None
    ds = {}
    for v, lst in per_var.items():
        a = xr.concat(lst, "valid_time").sortby("valid_time")
        _, idx = np.unique(a.valid_time.values, return_index=True)
        ds[v] = a.isel(valid_time=idx)
    return xr.Dataset(ds).rename(valid_time="time")


EI, EA = era_load("instant"), era_load("accum")
u10, v10 = EI.u10, EI.v10
wsp = np.hypot(u10, v10)
tx, ty = RHOA * CD * wsp * u10, RHOA * CD * wsp * v10
E = xr.Dataset(dict(u10=u10, v10=v10, tx=tx, ty=ty, wsp=wsp)).resample(time="MS").mean()
cnt = u10.isel(latitude=0, longitude=0).resample(time="MS").count()
E = E.where(cnt > 100)                               # bulan tanpa data -> NaN
yrs = sorted(set(pd.DatetimeIndex(u10.time.values).year))
bulan_ada = int((cnt > 100).sum())
H["status_data"]["D7"] = dict(tahun=yrs, bulan_tersedia=bulan_ada,
                             bulan_kosong=[pd.Timestamp(t).strftime("%Y-%m") for t, c in zip(cnt.time.values, cnt.values) if c <= 100])
lat2 = E.latitude
f2 = fcor(lat2)
# Ekman pumping w_E = curl(tau/(rho0 f)) [m/s]
dx = np.deg2rad(0.25) * 6.371e6 * np.cos(np.deg2rad(lat2))
dy = np.deg2rad(0.25) * 6.371e6
A = E.ty / (RHO0 * f2); Bq = E.tx / (RHO0 * f2)
dAdx = A.differentiate("longitude") / (dx / 0.25)
dBdy = Bq.differentiate("latitude") / (dy / 0.25)
wE = (dAdx - dBdy)                                   # m/s, + = naik
E["wE"] = wE
# Ekman pantai
def ekman_band(lats, lons, lat0, off_az):
    b = E.sel(latitude=lats, longitude=lons).mean(["latitude", "longitude"])
    f0 = fcor(lat0)
    Mx, My = b.ty / (RHO0 * f0), -b.tx / (RHO0 * f0)
    n = np.array([np.sin(np.deg2rad(off_az)), np.cos(np.deg2rad(off_az))])
    Moff = Mx * n[0] + My * n[1]
    al = np.array([np.sin(np.deg2rad(off_az + 90)), np.cos(np.deg2rad(off_az + 90))])
    tal = b.tx * al[0] + b.ty * al[1]
    return Moff, b, tal


Mw, bw, talw = ekman_band([-4.0, -4.25, -4.5, -4.75, -5.0, -5.25], [119.25], -4.6, off_w)
Ms, bs, tals = ekman_band([-5.75, -6.0], [119.5, 119.75, 120.0], -5.8, off_s)
ekm = pd.DataFrame(dict(time=pd.DatetimeIndex(E.time.values).strftime("%Y-%m"),
                        M_off_barat_m2s=Mw.values, M_off_selatan_m2s=Ms.values,
                        u10_selatan=bs.u10.values, v10_selatan=bs.v10.values, u10_barat=bw.u10.values, v10_barat=bw.v10.values,
                        wE_selat_mday=(boxmean(wE, "selat_utara") * 86400).values,
                        wE_pantai_selatan_mday=(boxmean(wE, "pantai_selatan") * 86400).values,
                        wE_flores_mday=(boxmean(wE, "flores") * 86400).values))
ekm.to_csv(f"{DT}/D7_ekman_bulanan.csv", index=False, float_format="%.4f")
H["status_data"]["D7"]["bulan_kosong"] = [pd.Timestamp(t).strftime("%Y-%m") for t, v in zip(Mw.time.values, Mw.values) if not np.isfinite(v)]
cw, cs_, = clim12(Mw), clim12(Ms)
H["ekman_klim"] = dict(barat_M_off=to_dict12(cw.values), selatan_M_off=to_dict12(cs_.values),
                       barat_u10=to_dict12(clim12(bw.u10).values, 2), barat_v10=to_dict12(clim12(bw.v10).values, 2),
                       selatan_u10=to_dict12(clim12(bs.u10).values, 2), selatan_v10=to_dict12(clim12(bs.v10).values, 2),
                       tau_sejajar_selatan=to_dict12(clim12(tals).values, 4), tau_sejajar_barat=to_dict12(clim12(talw).values, 4))
for k in ["selat_utara", "pantai_selatan", "flores", "spermonde"]:
    H["ekman_klim"][f"wE_{k}_mday"] = to_dict12(clim12(boxmean(wE, k)).values * 86400, 3)
seas = {"DJF (musim barat)": [12, 1, 2], "JJA (musim timur)": [6, 7, 8], "SON (peralihan II)": [9, 10, 11]}
def smean(da, ms): return float(da.sel(time=da.time.dt.month.isin(ms)).mean())
H["ekman_musim"] = {s: dict(M_off_barat=rnd(smean(Mw, m), 3), M_off_selatan=rnd(smean(Ms, m), 3),
                           U_selatan=rnd(smean(np.hypot(bs.u10, bs.v10), m), 2),
                           arah_datang_selatan=rnd((np.degrees(np.arctan2(-smean(bs.u10, m), -smean(bs.v10, m)))) % 360, 0),
                           tau_sejajar_selatan=rnd(smean(tals, m), 4),
                           wE_selat_mday=rnd(smean(boxmean(wE, "selat_utara"), m) * 86400, 3),
                           wE_pantai_selatan_mday=rnd(smean(boxmean(wE, "pantai_selatan"), m) * 86400, 3),
                           wE_flores_mday=rnd(smean(boxmean(wE, "flores"), m) * 86400, 3)) for s, m in seas.items()}
# klimatologi peta w_E dan angin -> untuk dashboard
xr.Dataset(dict(wE_mday=clim12(wE) * 86400, u10=clim12(E.u10), v10=clim12(E.v10), tx=clim12(E.tx), ty=clim12(E.ty))).to_netcdf(f"{DT}/D7_klim_peta.nc")
# fluks panas bersih (akumulasi per jam -> W/m2)
if EA is not None:
    Q = (EA.ssr + EA.str + EA.slhf + EA.sshf) / 3600.0
    SW = EA.ssr / 3600.0
    QE = xr.Dataset(dict(Qnet=Q, SW=SW, LH=EA.slhf / 3600, SH=EA.sshf / 3600, LW=EA.str / 3600)).resample(time="MS").mean()
    cq = EA.ssr.isel(latitude=0, longitude=0).resample(time="MS").count()
    QE = QE.where(cq > 100)
    qok = QE.Qnet.isel(latitude=6, longitude=2).notnull()
    H["status_data"]["D7"]["bulan_Qnet_kosong"] = [pd.Timestamp(t).strftime("%Y-%m") for t, o in zip(QE.time.values, qok.values) if not o]
print("ERA5 ok", H["status_data"]["D7"])

# ------------------------------------------------------------------ D6 GLORYS (hanya lapisan 0,5 m tersedia)
gl = xr.open_dataset(first("D6_GLORYS12/*.nc")).isel(depth=0)
H["status_data"]["D6"] = dict(berkas=os.path.basename(first("D6_GLORYS12/*.nc")), kedalaman_m=[0.494],
                             periode=[str(gl.time.values[0])[:7], str(gl.time.values[-1])[:7]],
                             variabel=list(gl.data_vars))

# ------------------------------------------------------------------ D4 SST
sf = first("D4_SST/*.nc")
if sf:
    s = xr.open_dataset(sf)
    vn = "analysed_sst" if "analysed_sst" in s else list(s.data_vars)[0]
    sst_d = s[vn]
    if float(sst_d.max()) > 200: sst_d = sst_d - 273.15
    if "lat" in sst_d.dims: sst_d = sst_d.rename(lat="latitude", lon="longitude")
    sst_d = sst_d.sel(time=slice("2013-01-01", "2017-12-31"))
    SST = sst_d.resample(time="MS").mean()
    H["status_data"]["D4"] = dict(berkas=os.path.basename(sf), sumber="OSTIA L4 harian",
                                 periode=[str(sst_d.time.values[0])[:10], str(sst_d.time.values[-1])[:10]],
                                 resolusi=rnd(abs(float(np.diff(sst_d.latitude.values[:2])[0])), 3))
else:
    SST = gl.thetao.copy()
    H["status_data"]["D4"] = dict(berkas=None, sumber="PENGGANTI: suhu 0,5 m GLORYS12 (berkas OSTIA belum diunduh)")
SST.name = "sst"
SST.to_netcdf(f"{DT}/D4_sst_bulanan.nc")
print("SST", H["status_data"]["D4"])

# ------------------------------------------------------------------ D5 klorofil MODIS
cf = sorted(glob.glob(os.path.join(RAW, "D5_Chlorophyll/*.nc")))
tt, arrs = [], []
for f in cf:
    t0 = os.path.basename(f).split(".")[1].split("_")[0]
    d = xr.open_dataset(f).chlor_a
    tt.append(pd.Timestamp(t0)); arrs.append(d)
CHL = xr.concat(arrs, pd.DatetimeIndex(tt, name="time")).sortby("time").rename(lat="latitude", lon="longitude")
CHL.name = "chl"
CHL.to_netcdf(f"{DT}/D5_chl_bulanan.nc")
H["status_data"]["D5"] = dict(berkas=len(cf), sumber="NASA OceanColor MODIS-Aqua L3m bulanan 4 km (chlor_a)",
                             periode=[tt and min(tt).strftime("%Y-%m"), tt and max(tt).strftime("%Y-%m")])

# ------------------------------------------------------------------ deret waktu kotak
T = pd.date_range("2013-01-01", "2017-12-01", freq="MS")
def ser(da, b, t=T):
    s = boxmean(da, b).to_series()
    s.index = pd.DatetimeIndex(s.index).to_period("M").to_timestamp()
    return s.reindex(t)
rows = {"time": T.strftime("%Y-%m")}
for b in BOX:
    rows[f"sst_{b}"] = ser(SST, b).values
    rows[f"chl_{b}"] = ser(CHL, b).values
    rows[f"mld_{b}"] = ser(gl.mlotst, b).values
    rows[f"sss_{b}"] = ser(gl.so, b).values
    rows[f"v_{b}"] = ser(gl.vo, b).values
    rows[f"u_{b}"] = ser(gl.uo, b).values
    rows[f"zos_{b}"] = ser(gl.zos, b).values
    rows[f"wE_{b}"] = ser(wE * 86400, b).values
    if EA is not None: rows[f"Qnet_{b}"] = ser(QE.Qnet, b).values
SER = pd.DataFrame(rows)

# ------------------------------------------------------------------ D10 indeks
oni = pd.read_csv(first("D10_Indeks_Iklim/ONI*.txt"), sep=r"\s+")
sm = {"DJF": 1, "JFM": 2, "FMA": 3, "MAM": 4, "AMJ": 5, "MJJ": 6, "JJA": 7, "JAS": 8, "ASO": 9, "SON": 10, "OND": 11, "NDJ": 12}
oni["time"] = pd.to_datetime(dict(year=oni.YR, month=oni.SEAS.map(sm), day=1))
oni = oni.set_index("time").ANOM
dmi = pd.read_csv(first("D10_Indeks_Iklim/DMI*.csv"), skiprows=1, header=None, names=["time", "dmi"])
dmi["time"] = pd.to_datetime(dmi.time.str.strip(), errors="coerce"); dmi = dmi.dropna().set_index("time").dmi.astype(float)
dmi = dmi.where(dmi > -99)
SER["oni"] = oni.reindex(T).values; SER["dmi"] = dmi.reindex(T).values
SER.to_csv(f"{DT}/deret_bulanan_kotak.csv", index=False, float_format="%.4f")
H["status_data"]["D10"] = dict(ONI="NOAA CPC ONI (ERSSTv5), musim 3-bulan ditaruh di bulan tengah", DMI="NOAA PSL DMI HadISST1.1",
                              MJO="MJO_RMM.txt (BoM) diunduh, tidak dipakai di hitungan bulanan")

# klimatologi dan beda musim
def cl(col):
    s = SER.set_index(pd.DatetimeIndex(T))[col]
    return s.groupby(s.index.month).mean().reindex(range(1, 13)).values
H["klim"] = {}
for b in BOX:
    H["klim"][b] = dict(sst=to_dict12(cl(f"sst_{b}"), 3), chl=to_dict12(cl(f"chl_{b}"), 3), mld=to_dict12(cl(f"mld_{b}"), 2),
                        sss=to_dict12(cl(f"sss_{b}"), 3), v=to_dict12(cl(f"v_{b}"), 4), u=to_dict12(cl(f"u_{b}"), 4),
                        zos=to_dict12(cl(f"zos_{b}"), 4), wE=to_dict12(cl(f"wE_{b}"), 3))
    if EA is not None: H["klim"][b]["Qnet"] = to_dict12(cl(f"Qnet_{b}"), 1)
sst_sel = np.array(list(H["klim"]["pantai_selatan"]["sst"].values()), float)
sst_utr = np.array(list(H["klim"]["selat_utara"]["sst"].values()), float)
H["beda_sst_selatan_minus_utara"] = to_dict12(sst_sel - sst_utr, 3)
H["sst_amplitudo_musiman"] = {b: rnd(np.nanmax(cl(f"sst_{b}")) - np.nanmin(cl(f"sst_{b}")), 2) for b in BOX}
H["bulan_sst_minimum"] = {b: MON[int(np.nanargmin(cl(f"sst_{b}")))] for b in BOX}
H["chl_rasio_musim"] = {b: rnd(np.nanmax(cl(f"chl_{b}")) / np.nanmin(cl(f"chl_{b}")), 2) for b in BOX}
H["bulan_chl_maksimum"] = {b: MON[int(np.nanargmax(cl(f"chl_{b}")))] for b in BOX}

# ------------------------------------------------------------------ D9 Argo
af = sorted(glob.glob(os.path.join(RAW, "D9_Argo/**/*.nc"), recursive=True))
zg = np.arange(5, 1001, 5.0)
prof = []
for f in af:
    d = xr.open_dataset(f)
    try:
        p = d.PRES_ADJUSTED.values[0]; t = d.TEMP_ADJUSTED.values[0]; s_ = d.PSAL_ADJUSTED.values[0]
        if np.all(~np.isfinite(t)): p, t, s_ = d.PRES.values[0], d.TEMP.values[0], d.PSAL.values[0]
        q = np.array([str(x) for x in d.TEMP_ADJUSTED_QC.values[0]])
    except Exception:
        continue
    ok = np.isfinite(p) & np.isfinite(t) & np.isin(q, ["1", "2", "b'1'", "b'2'"]) if q.size else np.isfinite(p)
    if ok.sum() < 10: ok = np.isfinite(p) & np.isfinite(t)
    if ok.sum() < 10: continue
    p, t, s_ = p[ok], t[ok], s_[ok]
    o = np.argsort(p); p, t, s_ = p[o], t[o], s_[o]
    lat0, lon0 = float(d.LATITUDE[0]), float(d.LONGITUDE[0])
    zz = p * (1 - 0.0026)  # dbar -> m (pendekatan)
    Ti = np.interp(zg, zz, t, left=np.nan, right=np.nan); Si = np.interp(zg, zz, s_, left=np.nan, right=np.nan)
    Ti[zg < zz.min()] = t[0]; Si[zg < zz.min()] = s_[0]
    prof.append(dict(id=os.path.basename(f)[:-3], time=pd.Timestamp(d.JULD.values[0]), lat=lat0, lon=lon0, T=Ti, S=Si))
H["status_data"]["D9"] = dict(profil=len(prof), float=sorted({p["id"].split("_")[0][1:] for p in prof}),
                             periode=[min(p["time"] for p in prof).strftime("%Y-%m-%d"), max(p["time"] for p in prof).strftime("%Y-%m-%d")])
AT = np.array([p["T"] for p in prof]); AS = np.array([p["S"] for p in prof])
am = np.array([p["time"].month for p in prof])
def dens(T_, S_):  # EOS linear sederhana cukup untuk N2 & g'
    return 1025 * (1 - 2.0e-4 * (T_ - 28) + 7.6e-4 * (S_ - 34))
Tc = np.array([np.nanmean(AT[am == m], 0) if (am == m).sum() else np.full(zg.size, np.nan) for m in range(1, 13)])
Sc = np.array([np.nanmean(AS[am == m], 0) if (am == m).sum() else np.full(zg.size, np.nan) for m in range(1, 13)])
nprof_m = [int((am == m).sum()) for m in range(1, 13)]
Tm, Sm = np.nanmean(AT, 0), np.nanmean(AS, 0)
rho = dens(Tm, Sm)
N2 = G / RHO0 * np.gradient(rho, zg)
def d_iso(Tp, iso):
    i = np.where(Tp < iso)[0]
    return float(np.interp(iso, Tp[i[0]:i[0] - 2:-1] if i[0] > 1 else Tp[:2][::-1], zg[i[0]:i[0] - 2:-1] if i[0] > 1 else zg[:2][::-1])) if len(i) else np.nan
D20 = d_iso(Tm, 20.0)
# dua lapis: H1 = D20, g' dari rata-rata densitas di atas dan bawah (D20..400 m)
r1 = np.nanmean(rho[zg <= D20]); r2 = np.nanmean(rho[(zg > D20) & (zg <= 400)])
gp = G * (r2 - r1) / RHO0
Hdeep = 2000.0
c2 = np.sqrt(gp * D20 * Hdeep / (D20 + Hdeep))
# mode-1 Sturm-Liouville (dasar 1000 m, w=0 di permukaan & dasar)
from scipy.linalg import eigh
N2s = np.clip(np.nan_to_num(N2, nan=1e-7), 1e-7, None)
nz = zg.size; dz = 5.0
Dm = (np.diag(-2 * np.ones(nz)) + np.diag(np.ones(nz - 1), 1) + np.diag(np.ones(nz - 1), -1)) / dz ** 2
ev, _ = eigh(-Dm, np.diag(N2s))
c1 = 1 / np.sqrt(ev[0])
f5 = abs(fcor(-5.0)); beta5 = 2 * OM * np.cos(np.deg2rad(5)) / 6.371e6
H["argo"] = dict(n_profil_per_bulan=dict(zip(MON, nprof_m)), D20_m=rnd(D20, 1), gprime=rnd(gp, 5), H1_m=rnd(D20, 1),
                 c_2lapis_ms=rnd(c2, 3), c1_SL_ms=rnd(c1, 3), R_2lapis_km=rnd(c2 / f5 / 1e3, 1), R_SL_km=rnd(c1 / f5 / 1e3, 1),
                 N2_maks=rnd(np.nanmax(N2), 6), z_N2_maks=rnd(zg[int(np.nanargmax(N2))], 0),
                 D20_bulanan=to_dict12([d_iso(Tc[m], 20.0) if np.isfinite(Tc[m][0]) else np.nan for m in range(12)], 1),
                 T_50m_bulanan=to_dict12(Tc[:, zg == 50].ravel(), 3), T_100m_bulanan=to_dict12(Tc[:, zg == 100].ravel(), 3))
pd.DataFrame(dict(z_m=zg, T_rata=Tm, S_rata=Sm, rho=rho, N2=N2, **{f"T_{MON[m]}": Tc[m] for m in range(12)},
                  **{f"S_{MON[m]}": Sc[m] for m in range(12)})).to_csv(f"{DT}/D9_argo_profil_klim.csv", index=False, float_format="%.5f")
pd.DataFrame([dict(id=p["id"], time=p["time"].strftime("%Y-%m-%d"), lat=p["lat"], lon=p["lon"], T10=p["T"][1], T50=p["T"][9],
                   T100=p["T"][19], D20=d_iso(p["T"], 20.0)) for p in prof]).to_csv(f"{DT}/D9_argo_daftar_profil.csv", index=False, float_format="%.3f")
# kedalaman asal air dingin pantai: kedalaman Argo (bulan yg sama) yang suhunya = SST minimum pantai selatan
mmin = int(np.nanargmin(sst_sel))
Tmon = Tc[mmin] if np.isfinite(Tc[mmin][0]) else Tm
z_src = float(np.interp(np.nanmin(sst_sel), Tmon[::-1][np.isfinite(Tmon[::-1])], zg[::-1][np.isfinite(Tmon[::-1])]))
H["kedalaman_asal_air_dingin_m"] = dict(bulan=MON[mmin], sst_min=rnd(np.nanmin(sst_sel), 2), z_m=rnd(z_src, 0),
                                        T_permukaan_argo=rnd(Tmon[0], 2))
print("Argo ok", H["argo"]["D20_m"], H["argo"]["c_2lapis_ms"], H["argo"]["R_2lapis_km"])

# ------------------------------------------------------------------ Arlindo: transpor pada penampang selat (GLORYS)
lat_sec = -3.75
sec = gl.sel(latitude=lat_sec, method="nearest")
lat_sec = float(sec.latitude)
dxs = np.deg2rad(1 / 12) * 6.371e6 * np.cos(np.deg2rad(lat_sec))
vsec, msec = sec.vo, sec.mlotst
wet = np.isfinite(vsec.isel(time=0))
lon_wet = sec.longitude.values[wet.values]
Hsec = gb.sel(lat=lat_sec, method="nearest").interp(lon=sec.longitude.values)
Tr_ml = (vsec * msec * dxs).sum("longitude") / 1e6           # Sv, lapisan campuran
Tr_50 = (vsec * np.minimum(50.0, -Hsec.values) * dxs).sum("longitude") / 1e6   # Sv, asumsi v seragam 0-50 m
q_per_m = (vsec * dxs).sum("longitude")                       # m2/s
sec_df = pd.DataFrame(dict(time=pd.DatetimeIndex(gl.time.values).strftime("%Y-%m"), Tr_ML_Sv=Tr_ml.values,
                           Tr_0_50m_Sv=Tr_50.values, q_m2s=q_per_m.values, v_rata_ms=vsec.mean("longitude").values))
sec_df.to_csv(f"{DT}/D6_transpor_penampang.csv", index=False, float_format="%.4f")
H["arlindo_penampang"] = dict(lat=rnd(lat_sec, 3), lon_barat=rnd(lon_wet.min(), 3), lon_timur=rnd(lon_wet.max(), 3),
                              lebar_km=rnd((lon_wet.max() - lon_wet.min()) * dxs * 12 / 1e3, 0),
                              Tr_ML_klim_Sv=to_dict12(clim12(Tr_ml).values, 3), Tr_0_50_klim_Sv=to_dict12(clim12(Tr_50).values, 3),
                              v_klim_ms=to_dict12(clim12(vsec.mean("longitude")).values, 3),
                              Tr_ML_rata_Sv=rnd(float(Tr_ml.mean()), 3), Tr_0_50_rata_Sv=rnd(float(Tr_50.mean()), 3),
                              bulan_ke_selatan=int((clim12(Tr_50) < 0).sum()),
                              Tr_0_50_musim={s: rnd(smean(Tr_50, m), 3) for s, m in seas.items()},
                              catatan="Berkas GLORYS kelompok hanya berisi kedalaman 0,494 m; transpor dihitung untuk lapisan campuran (v·MLD) dan 0–50 m dengan asumsi v seragam. Transpor total Arlindo (permukaan–dasar) tidak bisa dihitung dari berkas ini.")
xr.Dataset(dict(v=clim12(vsec), mld=clim12(msec))).to_netcdf(f"{DT}/D6_penampang_klim.nc")

# ------------------------------------------------------------------ budget panas lapisan campuran (klimatologi)
# Adveksi horizontal skala besar (yang dimaksud klaim: air dibawa Arlindo): SST dan arus GLORYS
# dihaluskan ke 0,5° (6x6 sel) supaya gradien tepi pantai skala-grid tidak mendominasi.
SSTg = SST.interp(latitude=gl.latitude, longitude=gl.longitude) if sf else SST
SSTg = SSTg.reindex(time=gl.time, method="nearest") if sf else SSTg
co = dict(latitude=6, longitude=6)
Tco = SSTg.coarsen(co, boundary="trim").mean(); uco = gl.uo.coarsen(co, boundary="trim").mean(); vco = gl.vo.coarsen(co, boundary="trim").mean()
mdeg = np.deg2rad(1) * 6.371e6
dTdx = Tco.differentiate("longitude") / (mdeg * np.cos(np.deg2rad(Tco.latitude))); dTdy = Tco.differentiate("latitude") / mdeg
hadv_u = -(uco * dTdx) * SEC_MON                           # °C/bulan, komponen zonal (arus monsun Laut Flores–Jawa)
hadv_v = -(vco * dTdy) * SEC_MON                           # komponen meridional (arah Arlindo)
hadv = hadv_u + hadv_v
hadv_c, hadvu_c, hadvv_c = clim12(hadv), clim12(hadv_u), clim12(hadv_v)
# adveksi resolusi penuh 1/12° (termasuk sirkulasi pantai dan eddy); selisihnya = adveksi lokal
dxf = np.deg2rad(1) * 6.371e6 * np.cos(np.deg2rad(gl.latitude))
hfull = -(gl.uo * SSTg.differentiate("longitude") / dxf + gl.vo * SSTg.differentiate("latitude") / mdeg) * SEC_MON
hfull_c = clim12(hfull)
budget = {}
L_up = c2 / f5                                                 # lebar pita upwelling pantai = R
def Targo_prof(m): return Tc[m] if np.isfinite(Tc[m][0]) else Tm
for b in ["pantai_selatan", "selat_selatan", "selat_utara"]:
    hc = np.array(cl(f"mld_{b}"), float)
    Tc_b = np.array(cl(f"sst_{b}"), float)
    dTdt = (np.roll(Tc_b, -1) - np.roll(Tc_b, 1)) / 2.0        # °C/bulan
    q = np.array(cl(f"Qnet_{b}"), float)
    sw = clim12(boxmean(QE.SW, b)).values
    pen = sw * (0.58 * np.exp(-hc / 0.35) + 0.42 * np.exp(-hc / 23.0))   # Paulson & Simpson (1977) tipe I
    tQ = (q - pen) / (RHO0 * CP * hc) * SEC_MON
    hb = hadv_c.sel(longitude=slice(BOX[b]["lon"][0] - .25, BOX[b]["lon"][1] + .25),
                    latitude=slice(BOX[b]["lat"][0] - .25, BOX[b]["lat"][1] + .25))
    tH = hb.mean(["latitude", "longitude"]).values
    sel_ = lambda da: da.sel(longitude=slice(BOX[b]["lon"][0] - .25, BOX[b]["lon"][1] + .25),
                             latitude=slice(BOX[b]["lat"][0] - .25, BOX[b]["lat"][1] + .25)).mean(["latitude", "longitude"]).values
    tHu, tHv = sel_(hadvu_c), sel_(hadvv_c)
    tL = boxmean(hfull_c, b).values - tH
    wEb = np.array(cl(f"wE_{b}"), float) / 86400
    wc = np.array(list(H["ekman_klim"]["selatan_M_off"].values()), float) / L_up if b == "pantai_selatan" else np.zeros(12)
    wt = np.clip(wEb + wc, 0, None)
    # lompatan suhu di dasar lapisan campuran dari profil Argo bulan yang sama
    dTb = np.array([np.mean(Targo_prof(m)[zg <= hc[m]]) - np.interp(hc[m] + 10, zg, Targo_prof(m)) for m in range(12)])
    tV = -wt * dTb / hc * SEC_MON
    res = dTdt - tQ - tH - tL - tV
    budget[b] = dict(dTdt=to_dict12(dTdt, 3), Q=to_dict12(tQ, 3), adv_horizontal=to_dict12(tH, 3), adv_vertikal=to_dict12(tV, 3),
                     adv_h_zonal=to_dict12(tHu, 3), adv_h_meridional=to_dict12(tHv, 3), adv_lokal=to_dict12(tL, 3),
                     residu=to_dict12(res, 3), w_total_mday=to_dict12(wt * 86400, 3), dT_dasar_ML=to_dict12(dTb, 2), MLD=to_dict12(hc, 1),
                     musim={s: {k: rnd(np.mean(np.array(v)[[x - 1 for x in mm]]), 3) for k, v in
                                dict(dTdt=dTdt, Q=tQ, adv_horizontal=tH, adv_h_zonal=tHu, adv_h_meridional=tHv, adv_lokal=tL,
                                     adv_vertikal=tV, residu=res).items()} for s, mm in seas.items()})
H["budget_panas_C_per_bulan"] = budget
H["lebar_pita_upwelling_km"] = rnd(L_up / 1e3, 1)
xr.Dataset(dict(hadv=hadv_c, hadv_u=hadvu_c, hadv_v=hadvv_c)).to_netcdf(f"{DT}/D6_adveksi_horizontal_klim.nc")
print("budget ok")

# ------------------------------------------------------------------ D2 pasut: h/U^3
uf = first("D2_Pasut/*utide*.nc"); vf = first("D2_Pasut/*vtide*.nc")
if uf and vf:
    U_ = xr.open_dataset(uf); V_ = xr.open_dataset(vf)
    un = [k for k in U_.data_vars][0]; vn_ = [k for k in V_.data_vars][0]
    ut, vt = U_[un], V_[vn_]
    if "depth" in ut.dims: ut, vt = ut.isel(depth=0), vt.isel(depth=0)
    spd3 = (np.hypot(ut, vt) ** 3).mean("time")
    Ueff = (spd3 * 3 * np.pi / 4) ** (1 / 3)                    # amplitudo setara arus sinusoidal
    hh = -gb.interp(lat=ut.latitude, lon=ut.longitude)
    hU3 = np.log10(hh.where(hh > 1) / Ueff ** 3)
    xr.Dataset(dict(Ueff=Ueff, h=hh, log_hU3=hU3)).to_netcdf(f"{DT}/D2_hU3.nc")
    # titik ambang
    pt = dict(latitude=la_s, longitude=lo_s)
    ue = float(Ueff.sel(pt, method="nearest")); hs = float(hh.sel(pt, method="nearest"))
    # harmonik sederhana (kuadrat terkecil) di titik ambang
    t_ = pd.DatetimeIndex(ut.time.values); th = (t_ - t_[0]).total_seconds().values / 3600
    per = {"M2": 12.4206012, "S2": 12.0, "N2": 12.65834751, "K2": 11.96723606, "K1": 23.93447213, "O1": 25.81933871, "P1": 24.06588766, "Q1": 26.868350}
    X = np.column_stack([np.ones_like(th)] + [f(2 * np.pi * th / p) for p in per.values() for f in (np.cos, np.sin)])
    us = ut.sel(pt, method="nearest").values; vs = vt.sel(pt, method="nearest").values
    cu, *_ = np.linalg.lstsq(X, us, rcond=None); cv, *_ = np.linalg.lstsq(X, vs, rcond=None)
    cons = []
    for i, k in enumerate(per):
        au, av = np.hypot(cu[1 + 2 * i], cu[2 + 2 * i]), np.hypot(cv[1 + 2 * i], cv[2 + 2 * i])
        cons.append(dict(nama=k, amp_u_cms=rnd(au * 100, 2), amp_v_cms=rnd(av * 100, 2),
                         fase_u=rnd(np.degrees(np.arctan2(cu[2 + 2 * i], cu[1 + 2 * i])) % 360, 1),
                         fase_v=rnd(np.degrees(np.arctan2(cv[2 + 2 * i], cv[1 + 2 * i])) % 360, 1)))
    amp = {c["nama"]: np.hypot(c["amp_u_cms"], c["amp_v_cms"]) for c in cons}
    F = (amp["K1"] + amp["O1"]) / (amp["M2"] + amp["S2"])
    pred_v = X @ cv; pred_u = X @ cu
    n = min(len(th), 24 * 31)
    pd.DataFrame(dict(time=t_.strftime("%Y-%m-%d %H:%M"), u=us, v=vs, u_pred=pred_u, v_pred=pred_v)).to_csv(f"{DT}/D2_arus_pasut_ambang.csv", index=False, float_format="%.4f")
    from scipy import signal
    fq, P = signal.welch(vs - vs.mean(), fs=24.0, nperseg=min(len(vs), 24 * 30))
    pd.DataFrame(dict(cpd=fq, psd=P)).to_csv(f"{DT}/D2_spektrum_ambang.csv", index=False, float_format="%.6g")
    # sebaran log h/U3 di kotak
    pctl = {b: rnd(float(boxmean(hU3, b)), 2) for b in BOX}
    H["pasut"] = dict(sumber=f"{os.path.basename(uf)}, {os.path.basename(vf)} ({U_.attrs.get('subset:productId', '?')} · {U_.attrs.get('subset:datasetId', '?')}, komponen pasut arus permukaan jam-an)",
                      produk=U_.attrs.get("subset:productId"), dataset=U_.attrs.get("subset:datasetId"),
                      periode=[str(t_[0])[:16], str(t_[-1])[:16]], n_jam=int(len(t_)),
                      ambang=dict(U_eff_ms=rnd(ue, 3), h_m=rnd(hs, 0), log10_hU3=rnd(np.log10(hs / ue ** 3), 2), formzahl=rnd(F, 2),
                                  konstituen=cons, U_maks_ms=rnd(float(np.nanmax(np.hypot(us, vs))), 3)),
                      log10_hU3_kotak=pctl, ambang_SH=2.7,
                      luas_teraduk_km2=rnd(float((hU3 < 2.7).sum()) * (111e3 / 12) ** 2 * np.cos(np.deg2rad(5)) / 1e6, 0))
    H["status_data"]["D2"] = dict(arus="ada", elevasi="Elevasi Pasut.nc hanya 1 langkah waktu (2022-09-01), tidak dipakai")
else:
    H["pasut"] = None
    H["status_data"]["D2"] = dict(arus="BELUM DIUNDUH (utide/vtide 84 MB)", elevasi="Elevasi Pasut.nc hanya 1 langkah waktu")
print("pasut", H["status_data"]["D2"])

# ------------------------------------------------------------------ regresi & lag-korelasi ENSO / IOD
S2 = SER.set_index(pd.DatetimeIndex(T))
def anom(s): return s - s.groupby(s.index.month).transform("mean")
LAGS = list(range(-3, 7))
lagc = {}
reg = {}
for var, lab in [("sst_pantai_selatan", "SST pantai selatan"), ("chl_pantai_selatan", "log10 Chl pantai selatan"),
                 ("sst_selat_utara", "SST selat tengah"), ("v_selat_utara", "arus v selat tengah")]:
    y = S2[var]; y = np.log10(y) if var.startswith("chl") else y
    ya = anom(y)
    for idx in ["oni", "dmi"]:
        x = S2[idx]
        r = []
        for L in LAGS:
            xs = x.shift(L); ok = ya.notna() & xs.notna()
            r.append(rnd(np.corrcoef(xs[ok], ya[ok])[0, 1], 3) if ok.sum() > 10 else None)
        lagc[f"{lab} vs {idx.upper()}"] = r
        ok = ya.notna() & x.notna()
        sl, ic = np.polyfit(x[ok], ya[ok], 1)
        reg[f"{var}|{idx}"] = dict(slope=rnd(sl, 4), r=rnd(np.corrcoef(x[ok], ya[ok])[0, 1], 3), n=int(ok.sum()))
H["lagkorelasi"] = dict(lags=LAGS, r=lagc, catatan="lag positif = indeks mendahului; anomali = bulan dikurangi klimatologi 2013–2017")
H["regresi_indeks"] = reg
# perbandingan musim timur antar tahun
yrsum = []
for y in range(2013, 2018):
    m = S2.loc[f"{y}-06":f"{y}-09"]
    yrsum.append(dict(tahun=y, sst_selatan_JJAS=rnd(m.sst_pantai_selatan.mean(), 3), chl_selatan_JJAS=rnd(m.chl_pantai_selatan.mean(), 3),
                      M_off_selatan_JJAS=rnd(ekm.set_index(pd.DatetimeIndex(pd.to_datetime(ekm.time))).loc[f"{y}-06":f"{y}-09"].M_off_selatan_m2s.mean(), 3),
                      oni_JJAS=rnd(m.oni.mean(), 2), dmi_JJAS=rnd(m.dmi.mean(), 2), oni_Mei=rnd(S2.oni.get(pd.Timestamp(f"{y}-05-01")), 2),
                      dmi_Mei=rnd(S2.dmi.get(pd.Timestamp(f"{y}-05-01")), 2)))
H["musim_timur_per_tahun"] = yrsum

# ------------------------------------------------------------------ konstanta turunan & kedalaman Ekman
H["konstanta"].update(f_5S=fcor(-5.0), f_4p6S=fcor(-4.6), f_5p8S=fcor(-5.8), beta_5S=beta5)
H["kedalaman_ekman_m"] = {"Az=0,01": rnd(np.pi * np.sqrt(2 * 0.01 / f5), 0)}
H["generated"] = pd.Timestamp.now().strftime("%Y-%m-%d %H:%M")
json.dump(H, open(f"{DT}/hasil_lengkap.json", "w"), indent=1, ensure_ascii=False)
print("selesai ->", f"{DT}/hasil_lengkap.json")
