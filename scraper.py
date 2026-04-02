"""
Word Tracking Scraper
Scrapes multiple websites and tracks word occurrence counts over time.
"""

import json
import re
import time
import datetime
import argparse
from pathlib import Path

import requests
from bs4 import BeautifulSoup
import schedule


DEFAULT_CONFIG = "config.json"
DEFAULT_RESULTS = "results.json"

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (compatible; WordTrackerBot/1.0; "
        "+https://github.com/ssywxqrmn7-create/claude-test1)"
    )
}


# ---------------------------------------------------------------------------
# Core helpers
# ---------------------------------------------------------------------------

def load_config(path: str = DEFAULT_CONFIG) -> dict:
    with open(path) as f:
        return json.load(f)


def load_results(path: str) -> list:
    p = Path(path)
    if p.exists():
        with open(p) as f:
            return json.load(f)
    return []


def save_results(results: list, path: str) -> None:
    with open(path, "w") as f:
        json.dump(results, f, indent=2)


def fetch_page(url: str, timeout: int = 15) -> str | None:
    try:
        resp = requests.get(url, headers=HEADERS, timeout=timeout)
        resp.raise_for_status()
        return resp.text
    except requests.RequestException as e:
        print(f"  [ERROR] {url}: {e}")
        return None


def extract_text(html: str) -> str:
    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    return soup.get_text(separator=" ")


def count_word(text: str, word: str, case_sensitive: bool = False) -> int:
    if not case_sensitive:
        text = text.lower()
        word = word.lower()
    pattern = r"\b" + re.escape(word) + r"\b"
    return len(re.findall(pattern, text))


# ---------------------------------------------------------------------------
# Scan logic
# ---------------------------------------------------------------------------

def run_scan(config: dict) -> dict:
    words = config["words"]
    urls = config["urls"]
    case_sensitive = config.get("case_sensitive", False)
    timestamp = datetime.datetime.utcnow().isoformat() + "Z"

    scan = {"timestamp": timestamp, "sites": []}

    for url in urls:
        print(f"Scanning: {url}")
        html = fetch_page(url)
        if html is None:
            scan["sites"].append({"url": url, "error": "fetch failed", "counts": {}})
            continue

        text = extract_text(html)
        counts = {word: count_word(text, word, case_sensitive) for word in words}

        for word, count in counts.items():
            print(f"  '{word}': {count} occurrence(s)")

        scan["sites"].append({"url": url, "counts": counts})

    return scan


def scan_and_save(config_path: str = DEFAULT_CONFIG) -> None:
    config = load_config(config_path)
    results_path = config.get("results_file", DEFAULT_RESULTS)

    print(f"\n[{datetime.datetime.utcnow().strftime('%Y-%m-%d %H:%M:%S')} UTC] Starting scan...")
    scan = run_scan(config)

    results = load_results(results_path)
    results.append(scan)
    save_results(results, results_path)
    print(f"Results saved to {results_path}\n")


# ---------------------------------------------------------------------------
# Reporting
# ---------------------------------------------------------------------------

def print_history(results_path: str, word: str | None = None, url: str | None = None) -> None:
    results = load_results(results_path)
    if not results:
        print("No results found.")
        return

    print(f"\n{'='*60}")
    print(f"History from {results_path}")
    print(f"{'='*60}")

    for scan in results:
        print(f"\nTimestamp: {scan['timestamp']}")
        for site in scan["sites"]:
            site_url = site["url"]
            if url and url not in site_url:
                continue
            if "error" in site:
                print(f"  {site_url}: ERROR - {site['error']}")
                continue
            counts = site["counts"]
            if word:
                filtered = {w: c for w, c in counts.items() if w.lower() == word.lower()}
                if filtered:
                    print(f"  {site_url}: {filtered}")
            else:
                print(f"  {site_url}: {counts}")


def print_summary(results_path: str) -> None:
    results = load_results(results_path)
    if not results:
        print("No results found.")
        return

    # Collect all word+url combos
    totals: dict[str, dict[str, list[int]]] = {}
    for scan in results:
        for site in scan["sites"]:
            u = site["url"]
            if "error" in site:
                continue
            for word, count in site["counts"].items():
                totals.setdefault(word, {}).setdefault(u, []).append(count)

    print(f"\n{'='*60}")
    print(f"Summary across {len(results)} scan(s)")
    print(f"{'='*60}")
    for word, sites in sorted(totals.items()):
        print(f"\nWord: '{word}'")
        for u, counts in sites.items():
            avg = sum(counts) / len(counts)
            print(f"  {u}")
            print(f"    scans: {len(counts)}  |  min: {min(counts)}  |  max: {max(counts)}  |  avg: {avg:.1f}")


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Word Tracking Scraper – track word occurrences across websites over time."
    )
    parser.add_argument("--config", default=DEFAULT_CONFIG, help="Path to config file (default: config.json)")

    sub = parser.add_subparsers(dest="command")

    # scan
    sub.add_parser("scan", help="Run a one-off scan now")

    # watch
    watch = sub.add_parser("watch", help="Run scans on a schedule (uses interval_minutes from config)")
    watch.add_argument("--interval", type=int, help="Override interval in minutes")

    # history
    hist = sub.add_parser("history", help="Show scan history")
    hist.add_argument("--word", help="Filter by word")
    hist.add_argument("--url", help="Filter by URL substring")

    # summary
    sub.add_parser("summary", help="Show aggregate statistics")

    return parser


def main() -> None:
    parser = build_parser()
    args = parser.parse_args()

    config = load_config(args.config)
    results_path = config.get("results_file", DEFAULT_RESULTS)

    if args.command == "scan" or args.command is None:
        scan_and_save(args.config)

    elif args.command == "watch":
        interval = args.interval or config.get("interval_minutes", 60)
        print(f"Watching every {interval} minute(s). Press Ctrl+C to stop.")
        scan_and_save(args.config)
        schedule.every(interval).minutes.do(scan_and_save, config_path=args.config)
        while True:
            schedule.run_pending()
            time.sleep(30)

    elif args.command == "history":
        print_history(results_path, word=args.word, url=args.url)

    elif args.command == "summary":
        print_summary(results_path)


if __name__ == "__main__":
    main()
