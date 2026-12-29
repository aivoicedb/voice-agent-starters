"""Offline ELEVENLABS_VOICE_ID preflight for this starter. Never imports the SDK."""

import json
import os
from pathlib import Path

CATALOG = json.loads(Path(__file__).with_name("voice_ids.json").read_text("utf-8"))
DEFAULT = "apOzcbHULxCnvWfHPd41"
KNOWN = {row["id"]: row["replacement"] for row in CATALOG["retiring"].values()}
KNOWN[DEFAULT] = "Tim Hook"
KNOWN["egdQA558M1sKeWXK6DIf"] = "Marcus"
KNOWN["XXxEgZQUteXm4aqJs5PQ"] = "Colby"
KNOWN["8fcyCHOzlKDlxh1InJSf"] = "Joseph"
ACCESS = "Verify workspace access. Voice Library API use requires a paid plan."


def check(value: str | None) -> tuple[int, str]:
    if value is None:
        return (
            0,
            f"Unset. This starter defaults to Tim Hook, who uses 2x credits (can vary by plan). We earn more when you use him. Other bots may differ. {ACCESS}",
        )
    value = value.strip()
    if not value:
        return 2, "Blank override. Set ELEVENLABS_VOICE_ID or unset it in this starter."
    if row := CATALOG["retiring"].get(value):
        return 1, (
            f"{row['name']} retires {CATALOG['cutoff']}. "
            f"Audition {row['replacement']} ({row['id']}) before changing the ID. {ACCESS}"
        )
    if row := CATALOG["broken"].get(value):
        return 2, (
            f"ElevenLabs lists this ID for {row['name']}, but it returns voice_not_found. "
            f"Audition the Voice Library voice with the same name ({row['id']}). {ACCESS}"
        )
    if name := CATALOG["unlisted"].get(value):
        return 2, (
            f"{name} is a Default voice, and all Default voices expire {CATALOG['cutoff']}. "
            "ElevenLabs lists no replacement for it. Choose one manually."
        )
    if name := CATALOG["legacy"].get(value):
        return 2, f"Legacy {name}. This ID already returns a different voice. See https://aivoicedb.com/legacy-voices"
    if name := KNOWN.get(value):
        return 0, f"{name} is outside this snapshot's retirement list. {ACCESS}"
    return 2, "Unrecognized ID. Review spelling, provider and access manually."


if __name__ == "__main__":
    status, message = check(os.getenv("ELEVENLABS_VOICE_ID"))
    print(f"Offline list verified {CATALOG['verified']}. {message}")
    raise SystemExit(status)
