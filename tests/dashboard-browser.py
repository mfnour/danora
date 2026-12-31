"""Smoke-test the built application with isolated accounts and mocked upstreams."""
import os
import secrets
import socket
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ROUTES = ["dashboard", "chat", "library", "journals", "skills", "evaluation",
          "usage", "subscriptions", "research-engines", "models"]


def login(context, identifier, password):
    response = context.request.post("/api/auth/login", data={
        "identifier": identifier, "password": password,
    })
    assert response.ok, f"Login failed with HTTP {response.status}"
    return {"Authorization": "Bearer " + response.json()["token"]}


def check_dashboards(browser, base, password):
    admin = browser.new_context(base_url=base, viewport={"width": 1440, "height": 900})
    student = browser.new_context(base_url=base)
    admin_headers = login(admin, "webadmin", password)
    response = admin.request.post("/api/admin/users", headers=admin_headers, data={
        "name": "Test Student", "identifier": "webstudent",
        "accountType": "student", "password": password,
    })
    assert response.status == 201
    student_headers = login(student, "webstudent", password)
    errors = []
    page = student.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    for route in ROUTES:
        page.goto("/" + route, wait_until="domcontentloaded")
        expect(page.locator("main").first).to_be_visible()
        assert len(page.locator("main").first.inner_text().strip()) > 30, route
        assert page.url == f"{base}/{route}"
        print(f"Student view passed: {route}", flush=True)
    workspace = student.request.get("/api/workspace", headers=student_headers)
    assert workspace.ok and workspace.json()["state"] is None

    page = admin.new_page()
    page.on("pageerror", lambda error: errors.append(str(error)))
    with page.expect_response(lambda r: r.url.endswith("/api/admin/overview") and r.ok):
        page.goto("/admin", wait_until="domcontentloaded")
    buttons = page.locator('nav[aria-label="ماژول‌های مدیریت"]:visible button')
    expect(buttons).to_have_count(8)
    for button in buttons.all():
        label = button.inner_text()
        button.click()
        expect(page.get_by_role("heading", name=label, level=1, exact=True)).to_be_visible()
        assert len(page.locator("main").inner_text().strip()) > 30, label
        print(f"Admin module passed: {label}", flush=True)
    assert not errors, errors


def main():
    with socket.socket() as socket_:
        socket_.bind(("127.0.0.1", 0))
        port = socket_.getsockname()[1]
    base = f"http://127.0.0.1:{port}"
    password = secrets.token_urlsafe(24)
    with tempfile.TemporaryDirectory() as workdir:
        (Path(workdir) / "dist").symlink_to(ROOT / "dist", target_is_directory=True)
        server = subprocess.Popen(
            ["node", "--import", str(ROOT / "tests/mock-ai-upstream.mjs"), str(ROOT / "server.js")],
            cwd=workdir, env={**os.environ, "NODE_ENV": "production", "HOST": "127.0.0.1",
                              "PORT": str(port), "ADMIN_USERNAME": "webadmin", "ADMIN_PASSWORD": password},
        )
        try:
            for _ in range(100):
                if server.poll() is not None:
                    raise RuntimeError("Test server exited during startup")
                try:
                    with urlopen(base + "/api/health", timeout=1) as response:
                        if response.status == 200:
                            break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("Test server did not become ready")
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch()
                try:
                    check_dashboards(browser, base, password)
                finally:
                    browser.close()
        finally:
            server.terminate()
            server.wait(timeout=10)


if __name__ == "__main__":
    main()
