"""Uji dashboard: buka tiap tab di Chrome headless, simpan tangkapan layar, laporkan galat konsol.
Pemakaian: python scripts/s9_uji_dashboard.py docs <folder_tangkapan>"""
import sys, subprocess, time
from playwright.sync_api import sync_playwright
root, out = sys.argv[1], sys.argv[2]
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "--directory", root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(1.5)
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = b.new_page(viewport={"width": 1400, "height": 1000})
        errs = []
        pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
        pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
        for tab in ["ringkasan", "peta", "stasiun", "prediksi", "klaim", "kalkulator", "skenario", "metode"]:
            pg.goto("http://localhost:8765/") if tab == "ringkasan" else pg.click(f"nav button[data-tab={tab}]"); pg.wait_for_timeout(3000)
            pg.screenshot(path=f"{out}/shot_{tab}.png", full_page=(tab not in ("peta",)))
        print("\n".join(e for e in errs if "arcgisonline" not in e and "ERR_" not in e) or "no errors")
        b.close()
finally:
    srv.terminate()
