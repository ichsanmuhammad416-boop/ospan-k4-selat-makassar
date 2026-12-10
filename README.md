# OSPAN Kelompok 4 · Selat Makassar selatan: air dingin dari mana?

Dashboard kajian oseanografi pantai terpadu (Ujian Tugas Besar OSPAN, FITB ITB) untuk kasus 4:
Selat Makassar bagian selatan, Kepulauan Spermonde, dan ambang Dewakang (117,5–120° BT; 3,5–6,5° LS), periode 2013–2017.

**Klaim yang diuji:** “Air dingin di selatan Selat Makassar saat musim timur dibawa Arlindo dari Pasifik.”

## Anggota

| Nama | NIM |
|---|---|
| Muhammad Ichsan | 12924002 |
| Tiara Salsabila Putri | 12924042 |
| Shidqi Raka Annaufal | 12924050 |
| Vania Belfalycia Damita | 12924061 |

## Dashboard

Folder `docs/` adalah situs statis (Leaflet + Plotly, pustaka disimpan lokal di `docs/lib/`).
Aktifkan GitHub Pages: **Settings → Pages → Source: Deploy from a branch → Branch `main`, folder `/docs`**.
URL akan menjadi `https://<username>.github.io/<nama-repo>/`.

Delapan tab: 1 Ringkasan · 2 Peta · 3 Stasiun & deret waktu · 4 Prediksi vs hasil · 5 Uji klaim · 6 Bagaimana jika · 7 Skenario H8 · 8 Metode & data.
Semua angka di dashboard dibaca dari `docs/data/dashboard.json` (dibuat skrip) dan `docs/data/prediksi_b1.json` (prediksi B1 terkunci).

Cek lokal: `python -m http.server --directory docs` lalu buka `http://localhost:8000`.

## Struktur

```
docs/                    dashboard (index.html, app.js, style.css, lib/, data/)
scripts/s1_olah.py       semua hitungan B3/B4 → OUT/data_turunan/ + hasil_lengkap.json
scripts/s2_dashboard_data.py   peta PNG, vektor, deret → docs/data/
scripts/s9_uji_dashboard.py    uji tampilan tiap tab (Playwright, opsional)
data_turunan/            hasil olahan (CSV + hasil_lengkap.json)
```

## Alur reproduksi

1. Unduh data mentah ke folder `RAW/` dengan subfolder seperti di Drive kelompok:
   `D2_Pasut/`, `D4_SST/`, `D5_Chlorophyll/` (isi .tar dibuka), `D6_GLORYS12/`, `D7_ERA5/` (tiap zip dibuka ke subfolder sendiri),
   `D8_Batimetri/`, `D9_Argo/` (isi tar.gz dibuka), `D10_Indeks_Iklim/`. ID produk, domain, dan periode ada di tab 8.
2. `pip install -r requirements.txt`
3. `python scripts/s1_olah.py RAW OUT`
4. `python scripts/s2_dashboard_data.py RAW OUT docs`
5. (opsional) `python scripts/s9_uji_dashboard.py docs <folder_tangkapan_layar>`

Data mentah tidak disimpan di repositori karena ukurannya.

## Hitungan wajib (B3)

- Transpor Ekman pantai selatan dan barat Sulawesi Selatan (ERA5)
- Ekman pumping w_E dari curl angin (ERA5)
- h/U³ di ambang Dewakang (arus pasut model CMEMS/FES2014 + GEBCO)
- Transpor Arlindo lapisan atas pada penampang selat (GLORYS12)
- Perbandingan suku adveksi horizontal dan vertikal dalam budget panas lapisan campuran (ERA5, GLORYS, SST, Argo)

## Keterbatasan utama

- Berkas GLORYS kelompok hanya memuat kedalaman 0,494 m, sehingga transpor Arlindo total tidak bisa dihitung.
- Fluks panas ERA5 2017 di Drive berisi ssr/str/ssrd/strd tanpa slhf dan sshf, sehingga budget panas memakai 2013–2016.
- Skenario H8 masih contoh sampai dosen memberikan skenario resmi.
