"""
Bank account validator using info.cap.co.il/bank-verification/
"""
import time
from dataclasses import dataclass
from typing import Optional
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeout

URL = "https://info.cap.co.il/bank-verification/"
DEFAULT_TIMEOUT = 15000  # ms


@dataclass
class AccountResult:
    bank_number: str
    branch_number: str
    account_number: str
    is_valid: Optional[bool] = None
    message: str = ""
    error: str = ""


def validate_accounts(accounts: list[dict], headless: bool = True) -> list[AccountResult]:
    """
    Validate a list of bank accounts against info.cap.co.il.

    Each account dict must have: bank_number, branch_number, account_number
    Returns a list of AccountResult objects.
    """
    results = []

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=headless)
        context = browser.new_context(
            user_agent=(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
                "AppleWebKit/537.36 (KHTML, like Gecko) "
                "Chrome/120.0.0.0 Safari/537.36"
            )
        )
        page = context.new_page()

        for account in accounts:
            bank = str(account.get("bank_number", "")).strip()
            branch = str(account.get("branch_number", "")).strip()
            acc_num = str(account.get("account_number", "")).strip()

            result = AccountResult(
                bank_number=bank,
                branch_number=branch,
                account_number=acc_num,
            )

            try:
                # Navigate to the verification page
                page.goto(URL, timeout=DEFAULT_TIMEOUT, wait_until="networkidle")

                # --- Fill bank number ---
                # Try common selectors for the bank field
                _fill_field(page, bank, [
                    'select[name*="bank"]',
                    'input[name*="bank"]',
                    'select[id*="bank"]',
                    'input[id*="bank"]',
                    'select[name*="Bank"]',
                    'input[name*="Bank"]',
                    '#bank',
                    '#bankCode',
                    'select:first-of-type',
                ])

                # --- Fill branch number ---
                _fill_field(page, branch, [
                    'input[name*="branch"]',
                    'input[id*="branch"]',
                    'input[name*="Branch"]',
                    'input[id*="Branch"]',
                    '#branch',
                    '#branchCode',
                    'input[type="text"]:nth-of-type(1)',
                ])

                # --- Fill account number ---
                _fill_field(page, acc_num, [
                    'input[name*="account"]',
                    'input[id*="account"]',
                    'input[name*="Account"]',
                    'input[id*="Account"]',
                    '#account',
                    '#accountNumber',
                    'input[type="text"]:nth-of-type(2)',
                ])

                # --- Click submit ---
                _click_submit(page)

                # Wait for result
                page.wait_for_load_state("networkidle", timeout=DEFAULT_TIMEOUT)
                time.sleep(1)  # allow JS to render result

                # --- Extract result ---
                result = _extract_result(page, result)

            except PlaywrightTimeout:
                result.error = "Timeout - site took too long to respond"
            except Exception as e:
                result.error = f"Error: {str(e)}"

            results.append(result)

        browser.close()

    return results


def _fill_field(page, value: str, selectors: list[str]) -> bool:
    """Try each selector until one works. Returns True if successful."""
    for selector in selectors:
        try:
            element = page.query_selector(selector)
            if element and element.is_visible():
                tag = element.evaluate("el => el.tagName.toLowerCase()")
                if tag == "select":
                    element.select_option(value=value)
                else:
                    element.triple_click()
                    element.fill(value)
                return True
        except Exception:
            continue
    return False


def _click_submit(page) -> bool:
    """Try various submit button selectors."""
    selectors = [
        'button[type="submit"]',
        'input[type="submit"]',
        'button:has-text("בדוק")',
        'button:has-text("אמת")',
        'button:has-text("שלח")',
        'button:has-text("חפש")',
        'button:has-text("Verify")',
        'button:has-text("Check")',
        'button:has-text("Submit")',
        'form button',
        '.submit-btn',
        '#submit',
    ]
    for selector in selectors:
        try:
            element = page.query_selector(selector)
            if element and element.is_visible():
                element.click()
                return True
        except Exception:
            continue
    return False


def _extract_result(page, result: AccountResult) -> AccountResult:
    """
    Parse the result from the page.
    Looks for success/failure indicators in Hebrew and English.
    """
    content = page.content().lower()
    text = page.evaluate("document.body.innerText").lower()

    valid_keywords = [
        "תקין", "חוקי", "valid", "verified", "approved",
        "אושר", "חשבון קיים", "נמצא"
    ]
    invalid_keywords = [
        "לא תקין", "שגוי", "invalid", "not valid", "not found",
        "לא נמצא", "שגיאה", "error", "אינו קיים", "לא קיים",
        "לא חוקי", "מספר שגוי"
    ]

    # Try to find dedicated result element
    result_selectors = [
        '.result', '#result', '.validation-result', '#validation-result',
        '.status', '#status', '.message', '#message',
        '[class*="result"]', '[id*="result"]',
        '[class*="status"]', '[id*="status"]',
    ]

    result_text = ""
    for selector in result_selectors:
        try:
            element = page.query_selector(selector)
            if element:
                result_text = (element.inner_text() or "").lower().strip()
                if result_text:
                    break
        except Exception:
            continue

    # Fall back to full page text if no result element found
    search_text = result_text or text

    for kw in valid_keywords:
        if kw in search_text:
            result.is_valid = True
            result.message = result_text or f"Contains: '{kw}'"
            return result

    for kw in invalid_keywords:
        if kw in search_text:
            result.is_valid = False
            result.message = result_text or f"Contains: '{kw}'"
            return result

    result.is_valid = None
    result.message = "Could not determine result - please check selectors"
    return result
