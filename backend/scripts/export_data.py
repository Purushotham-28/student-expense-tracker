"""
Export all database records into a portable JSON fixture (backend/data_backup.json).

Usage (from repo root or backend/):
    python backend/scripts/export_data.py
"""

import argparse
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
DEFAULT_OUTPUT = BACKEND_DIR / "data_backup.json"


def main() -> None:
    parser = argparse.ArgumentParser(description="Export Django database data to JSON.")
    parser.add_argument(
        "-o",
        "--output",
        default=str(DEFAULT_OUTPUT),
        help=f"Output JSON file path (default: {DEFAULT_OUTPUT})",
    )
    args = parser.parse_args()

    sys.path.insert(0, str(BACKEND_DIR))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

    import django
    from django.core.management import call_command

    django.setup()

    output_path = Path(args.output).resolve()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    call_command(
        "dumpdata",
        natural_foreign=True,
        natural_primary=True,
        exclude=["contenttypes", "auth.permission"],
        indent=2,
        output=str(output_path),
    )
    print(f"Exported database backup to: {output_path} ({output_path.stat().st_size} bytes)")


if __name__ == "__main__":
    main()

