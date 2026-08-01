#!/usr/bin/env python3
# ---------------------------------------------------------------------------
# RETIRED — kept as prior art, not repaired, not used.
#
# What it does: reads an Instagram data export (zip or unzipped folder) and
# prints the accounts you follow that don't follow you back.
#
# Why it is here and not at the repo root: it under-reports, silently. It
# extracts usernames only from `string_list_data[].value`, but `following.json`
# carries the username in `title` and its `string_list_data` entries have no
# `value` key at all — measured 0 of 415 on a real export. So it parses zero
# following entries and prints `0 of 0 don't follow you back (15 followers,
# 0 following)` on a complete, valid export, with no error. That is the
# "confidently wrong" failure the web app exists to prevent.
#
# See docs/spec-web-app.md §3.4 for the analysis, and issue #4 for the schema
# verification it rests on:
# https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/issues/4
#
# The code below is unchanged from the last working-as-written version. Don't
# fix it here — the browser app in web/ is the supported tool.
# ---------------------------------------------------------------------------
"""List the Instagram accounts you follow that don't follow you back.

Reads an official Instagram "Download Your Information" export. No login,
no scraping, no credentials, nothing that can get your account actioned.

Usage:
    python3 unfollowers.py instagram-export.zip
    python3 unfollowers.py path/to/unzipped-export/
"""

from __future__ import annotations

import argparse
import json
import sys
import zipfile
from pathlib import Path


def iter_json_files(source: Path):
    """Yield (name, bytes) for every JSON file in the export, zip or directory."""
    if source.is_dir():
        for path in sorted(source.rglob("*.json")):
            yield str(path.relative_to(source)), path.read_bytes()
    elif zipfile.is_zipfile(source):
        with zipfile.ZipFile(source) as archive:
            for info in sorted(archive.infolist(), key=lambda i: i.filename):
                if info.filename.endswith(".json") and not info.is_dir():
                    yield info.filename, archive.read(info)
    else:
        sys.exit(f"error: {source} is neither a ZIP archive nor a directory")


def extract_accounts(payload) -> dict[str, str]:
    """Map username -> profile URL for every account mentioned in a file.

    Instagram nests accounts under `string_list_data`, but wraps that list
    differently per file: followers files are a bare top-level array, while
    following.json wraps it in a `relationships_following` key. Walking the
    structure keeps this working regardless of which shape a given export uses.
    """
    accounts: dict[str, str] = {}

    def walk(node) -> None:
        if isinstance(node, dict):
            entries = node.get("string_list_data")
            if isinstance(entries, list):
                for entry in entries:
                    if isinstance(entry, dict) and entry.get("value"):
                        accounts[entry["value"]] = entry.get("href", "")
            for value in node.values():
                walk(value)
        elif isinstance(node, list):
            for item in node:
                walk(item)

    walk(payload)
    return accounts


def load_connections(source: Path) -> tuple[dict[str, str], dict[str, str]]:
    """Return (followers, following) from the export.

    Large accounts get their followers split across followers_1.json,
    followers_2.json, and so on, so every matching file is merged.
    """
    followers: dict[str, str] = {}
    following: dict[str, str] = {}

    for name, raw in iter_json_files(source):
        filename = Path(name).name.lower()
        if filename.startswith("followers"):
            target = followers
        elif filename == "following.json":
            target = following
        else:
            continue

        try:
            target.update(extract_accounts(json.loads(raw)))
        except json.JSONDecodeError as exc:
            print(f"warning: could not parse {name}: {exc}", file=sys.stderr)

    return followers, following


def main() -> None:
    parser = argparse.ArgumentParser(
        description="List accounts you follow that don't follow you back.",
    )
    parser.add_argument(
        "export",
        type=Path,
        help="Instagram data export: the .zip, or the unzipped folder",
    )
    parser.add_argument(
        "--links",
        action="store_true",
        help="print full profile URLs instead of bare usernames",
    )
    parser.add_argument(
        "--fans",
        action="store_true",
        help="instead list accounts that follow you which you don't follow back",
    )
    args = parser.parse_args()

    if not args.export.exists():
        sys.exit(f"error: {args.export} does not exist")

    followers, following = load_connections(args.export)

    if not followers and not following:
        sys.exit(
            "error: no follower/following data found in this export.\n"
            "Make sure you chose JSON (not HTML) as the format, and that the\n"
            "export includes the 'Followers and following' category."
        )

    if args.fans:
        source, missing = followers, following
    else:
        source, missing = following, followers

    result = sorted(set(source) - set(missing), key=str.lower)

    for username in result:
        if args.links:
            print(source[username] or f"https://www.instagram.com/{username}")
        else:
            print(username)

    # Keep the summary on stderr so stdout stays pipeable, but flush first so
    # the two streams don't interleave out of order when stdout is redirected.
    sys.stdout.flush()
    label = "follow you that you don't follow back" if args.fans else "don't follow you back"
    print(
        f"\n{len(result)} of {len(source)} {label} "
        f"({len(followers)} followers, {len(following)} following)",
        file=sys.stderr,
    )


if __name__ == "__main__":
    main()
