"""End-to-end smoke test: drives the real UI against seeded data and saves README screenshots.

Run from the repo root with the API (seeded) and client dev server running:
    pip install playwright && playwright install chromium
    python e2e/smoke_test.py
"""
import os
import sys
from playwright.sync_api import sync_playwright, expect

BASE = "http://localhost:5173"
OUT = sys.argv[1] if len(sys.argv) > 1 else "docs/screenshots"
errors = []

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROME_PATH") or None, args=["--no-sandbox"])
    page = browser.new_page(viewport={"width": 1366, "height": 860}, device_scale_factor=1)
    page.on("console", lambda m: m.type == "error" and errors.append(m.text))
    page.on("pageerror", lambda e: errors.append(str(e)))

    # 1. Login: wrong password shows a server error, then a real login
    page.goto(BASE + "/login")
    page.get_by_role("button", name="Log in").click()
    expect(page.get_by_text("Enter a valid email")).to_be_visible()
    page.get_by_label("Email").fill("admin@campqueue.dev")
    page.get_by_label("Password").fill("wrongpass1")
    page.get_by_role("button", name="Log in").click()
    expect(page.get_by_role("alert")).to_have_text("Invalid email or password×")
    page.screenshot(path=f"{OUT}/01-login.png")
    page.get_by_label("Password").fill("Admin@1234")
    page.get_by_role("button", name="Log in").click()
    expect(page.get_by_role("heading", name="Medical camps")).to_be_visible()

    # 2. Camps list + create form validation
    page.get_by_role("button", name="+ New camp").click()
    page.get_by_label("Camp name").fill("")
    page.get_by_role("button", name="Create camp").click()
    expect(page.get_by_text("Camp name is required")).to_be_visible()
    page.get_by_role("button", name="Cancel").click()
    page.screenshot(path=f"{OUT}/02-camps.png")

    # 3. Register a patient
    page.get_by_role("link", name="Free Health Check-up Camp").click()
    page.get_by_label("Patient name").fill("Meena Kumari")
    page.get_by_label("Age").fill("58")
    page.get_by_label("Gender").select_option("female")
    page.get_by_label("Mobile (optional)").fill("12345")
    page.get_by_role("button", name="Register & issue token").click()
    expect(page.get_by_text("Enter a valid 10-digit mobile number")).to_be_visible()
    page.get_by_label("Mobile (optional)").fill("9848012345")
    page.get_by_label("Department").select_option("General Medicine")
    page.get_by_label("Symptoms / reason for visit").fill("Joint pain, follow-up")
    page.get_by_role("button", name="Register & issue token").click()
    expect(page.locator(".token-number")).to_have_text("GM-4")
    page.screenshot(path=f"{OUT}/03-register.png")

    # 4. Queue: call next in General Medicine, mark done
    page.get_by_role("tab", name="Queue board").click()
    gm = page.get_by_role("region", name="General Medicine queue")
    gm.get_by_role("button", name="Call next").click()
    expect(page.get_by_text("Now calling GM-2 · Venkat Rao")).to_be_visible()
    page.get_by_role("region", name="Dental queue").get_by_role("button", name="Call next").click()
    expect(page.get_by_text("Now calling D-1 · Sita Rani")).to_be_visible()
    page.screenshot(path=f"{OUT}/04-queue.png")
    gm.get_by_role("button", name="Done").click()
    expect(gm.get_by_text("Nobody in consultation")).to_be_visible()

    # 5. Patients: search by phone, then all
    page.get_by_role("tab", name="Patients").click()
    page.get_by_label("Search patients").fill("98480")
    expect(page.locator("tbody tr")).to_have_count(1)
    page.get_by_label("Search patients").fill("")
    expect(page.locator("tbody tr")).to_have_count(7)
    page.screenshot(path=f"{OUT}/05-patients.png")

    # 6. Dashboard
    page.get_by_role("tab", name="Dashboard").click()
    expect(page.locator(".stat-all .stat-value")).to_have_text("7")
    expect(page.locator(".stat-completed .stat-value")).to_have_text("2")
    page.screenshot(path=f"{OUT}/06-dashboard.png")

    # 7. Session survives reload; unknown route shows 404 page
    page.reload()
    expect(page.locator(".stat-all .stat-value")).to_have_text("7")
    page.goto(BASE + "/nope")
    expect(page.get_by_text("Page not found")).to_be_visible()

    # 8. Mobile layout
    page.set_viewport_size({"width": 390, "height": 844})
    page.goto(BASE + "/")
    page.get_by_role("link", name="Free Health Check-up Camp").click()
    page.get_by_role("tab", name="Queue board").click()
    page.wait_for_timeout(500)
    page.screenshot(path=f"{OUT}/07-mobile.png", full_page=False)

    browser.close()

print("console errors:", errors or "none")
print("E2E OK")
