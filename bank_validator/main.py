#!/usr/bin/env python3
"""
Bank Account Validator
Reads bank account details from a CSV/Excel file,
validates each account at info.cap.co.il/bank-verification/,
and outputs a results table.

Usage:
    python main.py input.csv
    python main.py input.xlsx
    python main.py input.csv --output results.csv
    python main.py input.csv --output results.xlsx
    python main.py input.csv --no-headless   # show browser window
"""
import argparse
import sys
from pathlib import Path

import pandas as pd
from tabulate import tabulate

from validator import validate_accounts


def load_input(path: str) -> pd.DataFrame:
    """Load CSV or Excel input file."""
    p = Path(path)
    if not p.exists():
        print(f"Error: File not found: {path}")
        sys.exit(1)

    if p.suffix.lower() in (".xlsx", ".xls"):
        df = pd.read_excel(path)
    elif p.suffix.lower() == ".csv":
        df = pd.read_csv(path)
    else:
        print(f"Error: Unsupported file format '{p.suffix}'. Use .csv, .xlsx, or .xls")
        sys.exit(1)

    # Normalize column names
    df.columns = [c.strip().lower() for c in df.columns]

    # Map common Hebrew/English column name variants
    col_map = {
        "מספר_בנק": "bank_number", "מספר בנק": "bank_number", "בנק": "bank_number",
        "bank": "bank_number", "bank_code": "bank_number", "bank code": "bank_number",
        "מספר_סניף": "branch_number", "מספר סניף": "branch_number", "סניף": "branch_number",
        "branch": "branch_number", "branch_code": "branch_number", "branch code": "branch_number",
        "מספר_חשבון": "account_number", "מספר חשבון": "account_number", "חשבון": "account_number",
        "account": "account_number", "account_num": "account_number", "account num": "account_number",
    }
    df = df.rename(columns=col_map)

    required = {"bank_number", "branch_number", "account_number"}
    missing = required - set(df.columns)
    if missing:
        print(f"Error: Missing columns: {missing}")
        print(f"Found columns: {list(df.columns)}")
        print("Expected columns (Hebrew or English):")
        print("  Bank:    מספר_בנק / bank_number / bank_code")
        print("  Branch:  מספר_סניף / branch_number / branch_code")
        print("  Account: מספר_חשבון / account_number / account_num")
        sys.exit(1)

    return df


def save_output(results_df: pd.DataFrame, path: str) -> None:
    """Save results to CSV or Excel."""
    p = Path(path)
    if p.suffix.lower() in (".xlsx", ".xls"):
        results_df.to_excel(path, index=False)
    else:
        results_df.to_csv(path, index=False, encoding="utf-8-sig")
    print(f"\nResults saved to: {path}")


def main():
    parser = argparse.ArgumentParser(
        description="Validate bank accounts using info.cap.co.il/bank-verification/"
    )
    parser.add_argument("input", help="Input CSV or Excel file")
    parser.add_argument("--output", "-o", help="Output file path (CSV or Excel)")
    parser.add_argument(
        "--no-headless",
        action="store_true",
        help="Show browser window (useful for debugging)"
    )
    args = parser.parse_args()

    # Load input
    print(f"Loading accounts from: {args.input}")
    df = load_input(args.input)
    accounts = df[["bank_number", "branch_number", "account_number"]].to_dict("records")
    print(f"Found {len(accounts)} accounts to validate\n")

    # Validate
    headless = not args.no_headless
    if not headless:
        print("Running in visible browser mode...")
    print("Validating accounts (this may take a while)...\n")

    results = validate_accounts(accounts, headless=headless)

    # Build results DataFrame
    rows = []
    for r in results:
        status = "?" if r.is_valid is None else ("תקין ✓" if r.is_valid else "לא תקין ✗")
        rows.append({
            "מספר בנק": r.bank_number,
            "מספר סניף": r.branch_number,
            "מספר חשבון": r.account_number,
            "תקינות": status,
            "הודעה": r.message or r.error,
        })

    results_df = pd.DataFrame(rows)

    # Print table
    print(tabulate(results_df, headers="keys", tablefmt="rounded_outline", showindex=False))

    # Summary
    valid = sum(1 for r in results if r.is_valid is True)
    invalid = sum(1 for r in results if r.is_valid is False)
    unknown = sum(1 for r in results if r.is_valid is None)
    print(f"\nסיכום: {valid} תקינים | {invalid} לא תקינים | {unknown} לא ידוע")

    # Save output
    if args.output:
        save_output(results_df, args.output)
    else:
        # Auto-save next to input file
        input_path = Path(args.input)
        output_path = input_path.parent / f"{input_path.stem}_results.csv"
        save_output(results_df, str(output_path))


if __name__ == "__main__":
    main()
