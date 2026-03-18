#!/usr/bin/env python3
"""
Debug tool - opens the bank verification website and prints all form elements.
Run this first if validation doesn't work, to identify the correct selectors.

Usage:
    python debug_selectors.py
"""
from playwright.sync_api import sync_playwright

URL = "https://info.cap.co.il/bank-verification/"


def main():
    print(f"Opening: {URL}")
    print("="*60)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=False)  # visible window
        page = browser.new_page(
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/120.0.0.0 Safari/537.36"
            )
        )
        page.goto(URL, wait_until="networkidle", timeout=20000)

        print("\n=== PAGE TITLE ===")
        print(page.title())

        print("\n=== ALL FORM INPUTS ===")
        inputs = page.query_selector_all("input, select, textarea")
        for i, el in enumerate(inputs):
            props = page.evaluate("""el => ({
                tag: el.tagName,
                type: el.type,
                name: el.name,
                id: el.id,
                className: el.className,
                placeholder: el.placeholder,
                value: el.value,
                visible: el.offsetParent !== null,
            })""", el)
            print(f"  [{i}] {props}")

        print("\n=== ALL BUTTONS ===")
        buttons = page.query_selector_all("button, input[type='submit']")
        for i, btn in enumerate(buttons):
            props = page.evaluate("""el => ({
                tag: el.tagName,
                type: el.type,
                id: el.id,
                className: el.className,
                text: el.innerText?.trim(),
                value: el.value,
            })""", btn)
            print(f"  [{i}] {props}")

        print("\n=== FULL PAGE TEXT (first 1000 chars) ===")
        print(page.evaluate("document.body.innerText")[:1000])

        print("\n" + "="*60)
        print("Keeping browser open for 30 seconds for manual inspection...")
        print("Check DevTools (F12) > Network tab while submitting a form")
        input("Press Enter to close...")

        browser.close()


if __name__ == "__main__":
    main()
