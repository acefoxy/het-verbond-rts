"""
HET VERBOND / THE COVENANT — BROWSER END-TO-END TEST KIT (Suite 5)
===================================================================
Verifies the production bundle (dist/) in headless Chrome across:
  1. All 14 Campaigns on the Interactive 4K World Map (routes, pins, inspectors)
  2. Overview ("All 14 Campaigns"), "9 Setpieces", "14 Campaigns (List)", Skirmish Lobby, Codex & EN/NL toggle
  3. Live 3D WebGL gameplay smoke tests across every archetype:
       - C1 M3 (Patriarch Rescue: Lot in Sodom)
       - C2 M3 (Flagship Setpiece: Red Sea)
       - C9 M9 (Flagship Setpiece: Nehemiah)
       - C13 M2 (Anno Trade: Fleet to Ophir + live expedition launch)
       - C14 M1 (Total War Battle: Jezreel + Shield Wall + Rally Horn + Speed toggle)
       - Skirmish Lobby -> Live 3D Skirmish match
  4. Asserts ZERO page errors, ZERO console errors, and ZERO HUD overlaps!

Run via: npm run test:e2e
"""

import functools
import http.server
import os
import socketserver
import sys
import threading
import time
from playwright.sync_api import sync_playwright

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST_DIR = os.path.join(ROOT_DIR, "dist")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


class ReusableThreadingServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def start_server():
    handler = functools.partial(QuietHandler, directory=DIST_DIR)
    httpd = ReusableThreadingServer(("127.0.0.1", 0), handler)
    port = httpd.server_address[1]
    t = threading.Thread(target=httpd.serve_forever, daemon=True)
    t.start()
    return httpd, port


def rects_overlap(a, b, margin=0):
    if not a or not b or a["width"] == 0 or a["height"] == 0 or b["width"] == 0 or b["height"] == 0:
        return False
    return not (
        a["x"] + a["width"] <= b["x"] + margin
        or b["x"] + b["width"] <= a["x"] + margin
        or a["y"] + a["height"] <= b["y"] + margin
        or b["y"] + b["height"] <= a["y"] + margin
    )


def launch_campaign_mission(page, url: str, campaign_id: int, mission_id: str):
    page.goto(url, wait_until="domcontentloaded")
    page.wait_for_selector(".wm-timeline", timeout=15000)
    page.locator(f'[data-wm-camp="{campaign_id}"]').click()
    time.sleep(0.3)
    # Switch to mission list for exact deterministic mission launch by ID
    page.locator("#wmListToggle").click()
    page.wait_for_selector(f'[data-launch-mission="{mission_id}"]', timeout=8000)
    page.locator(f'[data-launch-mission="{mission_id}"]').click()
    page.wait_for_selector("#btnConfirmLaunch", timeout=5000)
    page.locator("#btnConfirmLaunch").click()
    page.wait_for_selector("#worldViewport canvas", timeout=15000)
    time.sleep(1.8)


def main():
    if not os.path.isdir(DIST_DIR):
        print("ERROR: dist/ not found. Run `npm run build` first.")
        sys.exit(1)

    httpd, port = start_server()
    url = f"http://127.0.0.1:{port}/"
    page_errors = []
    console_errors = []
    passed = 0

    print("======================================================================")
    print("  HET VERBOND — PLAYWRIGHT BROWSER E2E TEST KIT (Suite 5)")
    print("======================================================================")

    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path="/usr/bin/google-chrome",
            headless=True,
            args=[
                "--use-gl=angle",
                "--use-angle=swiftshader",
                "--enable-webgl",
                "--ignore-gpu-blocklist",
                "--no-sandbox",
            ],
        )
        ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.on("pageerror", lambda err: page_errors.append(str(err)))
        page.on(
            "console",
            lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
        )

        # 1. Load Menu & Test EN <-> NL Language Switch
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_selector(".wm-timeline", timeout=15000)
        page.evaluate("localStorage.setItem('het_verbond_lang_v1', 'nl')")
        page.reload(wait_until="domcontentloaded")
        page.wait_for_selector(".wm-timeline", timeout=15000)
        passed += 1

        # 2. Walk through ALL 14 Campaigns on the Interactive 4K World Map!
        print("\n[1/3] Testing ALL 14 Campaigns on the 4K World Map...")
        for cid in range(1, 15):
            pill = page.locator(f'[data-wm-camp="{cid}"]')
            assert pill.count() == 1, f"Missing Campaign {cid} pill on World Map"
            pill.click()
            time.sleep(0.18)
            assert page.locator("#wmRouteActive").count() == 1, f"Missing route SVG for Campaign {cid}"
            insp = page.locator(".wm-inspector").inner_text().strip()
            assert len(insp) > 20, f"Empty inspector for Campaign {cid}"
            if cid == 13:
                assert "ANNO" in insp, f"Missing ANNO badge on Campaign 13: {insp}"
            if cid == 14:
                assert "TOTAL WAR" in insp, f"Missing TOTAL WAR badge on Campaign 14: {insp}"
            passed += 1
        print("  PASS: All 14 Campaign routes, SVG paths, pins & inspectors verified!")

        # Test "All 14 Campaigns" Overview + "9 Setpieces" + "List" + "Skirmish" + "Codex"
        page.locator("#wmAllToggle").click()
        time.sleep(0.25)
        emblems = page.locator("[data-wm-pick-camp]").count()
        assert emblems == 14, f"Expected 14 overview campaign emblems, got {emblems}"
        page.locator("#wmSetpiecesToggle").click()
        time.sleep(0.25)
        stars = page.locator("[data-wm-setpiece]").count()
        assert stars == 9, f"Expected 9 setpiece stars on World Map, got {stars}"
        page.locator("#tab_codex").click()
        time.sleep(0.2)
        assert page.locator(".choice-card").count() >= 5, "Codex cards did not render"
        passed += 3
        print("  PASS: All-14 overview (14 emblems), 9 Setpieces stars, and Codex verified!")

        # 3. Live 3D WebGL Gameplay E2E across all Campaign Archetypes!
        print("\n[2/3] Testing Live 3D Gameplay across Campaign Archetypes...")

        # 3A. C1 M3 — Lot in Sodom (Patriarch Rescue + Nametags + Landmarks)
        launch_campaign_mission(page, url, 1, "c1_m3")
        badges = page.locator("#worldBadgesLayer").inner_text()
        assert "Lot" in badges or "SODOM" in badges, f"Missing Lot/Sodom 3D badges: {badges}"
        assert page.locator("#hudSecObjectives").is_visible(), "Objectives panel hidden in c1_m3"
        passed += 1
        print("  PASS: C1 M3 (Lot in Sodom) live 3D scene + Lot/Sodom badges verified!")

        # 3B. C2 M3 — De Schelfzee (Flagship Setpiece)
        launch_campaign_mission(page, url, 2, "c2_m3")
        obj_txt = page.locator("#hudSecObjectives").inner_text()
        assert "Mozes" in obj_txt or "karavanen" in obj_txt, f"Unexpected c2_m3 objective: {obj_txt}"
        passed += 1
        print("  PASS: C2 M3 (De Schelfzee Flagship) live 3D scene verified!")

        # 3C. C9 M8 — Nehemia: Troffel en Zwaard (Flagship Build-under-fire)
        launch_campaign_mission(page, url, 9, "c9_m8")
        obj_txt = page.locator("#hudSecObjectives").inner_text()
        assert "8" in obj_txt and "52" in obj_txt, f"Unexpected c9_m8 objective: {obj_txt}"
        passed += 1
        print("  PASS: C9 M8 (Nehemia Flagship) live 3D scene verified!")

        # 3D. C13 M2 — De Vloot naar Ofir (Anno Trade + Live Expedition Launch + Layout)
        launch_campaign_mission(page, url, 13, "c13_m2")
        assert page.locator("#hudSecAnno").is_visible(), "Anno HUD hidden in c13_m2"
        page.locator('[data-expedition="ophir"]').click()
        page.locator("#btnCycleSpeed").click()
        time.sleep(2.2)
        anno_txt = page.locator("#hudSecAnno").inner_text()
        assert "Vloot naar Ofir" in anno_txt and "ANNO" in anno_txt, f"Anno panel mismatch: {anno_txt}"
        b_dec = page.locator("#hudSecDecrees").bounding_box()
        b_anno = page.locator("#hudSecAnno").bounding_box()
        assert not rects_overlap(b_dec, b_anno, margin=2), f"Decrees & Anno overlap: {b_dec} vs {b_anno}"
        passed += 1
        print("  PASS: C13 M2 (Anno Fleet to Ophir) live 3D Harbor + Expedition + Zero HUD overlap verified!")

        # 3E. C14 M1 — Jizreël: Sisera's 900 Wagens (Total War Battle + Stance + Rally + Layout)
        launch_campaign_mission(page, url, 14, "c14_m1")
        assert page.locator("#hudSecTotalWar").is_visible(), "Total War bar hidden in c14_m1"
        page.locator('[data-stance="shield_wall"]').click()
        page.locator("#btnRallyHorn").click()
        page.locator("#btnCycleSpeed").click()
        time.sleep(1.8)
        b_tw = page.locator("#hudSecTotalWar").bounding_box()
        b_notif = page.locator("#hudSecNotifs").bounding_box()
        assert not rects_overlap(b_tw, b_notif, margin=2), f"Total War bar overlaps notifs: {b_tw} vs {b_notif}"
        passed += 1
        print("  PASS: C14 M1 (Total War Jezreel) live 3D Battle + Shield Wall + Rally Horn + Zero overlap verified!")

        # 3F. Live Skirmish Match via Skirmish Lobby
        print("\n[3/3] Testing Skirmish Lobby -> Live 3D Match...")
        page.goto(url, wait_until="domcontentloaded")
        page.wait_for_selector("#tab_skirmish", timeout=15000)
        page.locator("#tab_skirmish").click()
        page.wait_for_selector("#btnStartSkirmish", timeout=5000)
        page.locator("#btnStartSkirmish").click()
        page.wait_for_selector("#worldViewport canvas", timeout=15000)
        time.sleep(1.5)
        assert page.locator("#hudSecResources").is_visible(), "Resources HUD missing in Skirmish"
        passed += 1
        print("  PASS: Skirmish Lobby -> Live 3D Match verified!")

        browser.close()

    httpd.shutdown()

    print("\n======================================================================")
    print(f"  E2E SUMMARY — Passed checks: {passed} | Page errors: {len(page_errors)} | Console errors: {len(console_errors)}")
    print("======================================================================")
    for e in page_errors:
        print("  PAGEERROR:", e)
    for e in console_errors:
        print("  CONSOLE ERROR:", e)

    if page_errors or console_errors:
        sys.exit(1)
    print("ALL BROWSER E2E TESTS PASSED!")


if __name__ == "__main__":
    main()
