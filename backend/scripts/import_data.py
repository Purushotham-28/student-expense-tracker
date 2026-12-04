"""
Run migrations and import portable JSON backup (backend/data_backup.json) into the active database.

Usage (from repo root or backend/):
    python backend/scripts/import_data.py
"""

import argparse
import os
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
DEFAULT_INPUT = BACKEND_DIR / "data_backup.json"


def main() -> None:
    parser = argparse.ArgumentParser(description="Migrate database and import JSON backup.")
    parser.add_argument(
        "-i",
        "--input",
        default=str(DEFAULT_INPUT),
        help=f"Input JSON file path (default: {DEFAULT_INPUT})",
    )
    args = parser.parse_args()

    input_path = Path(args.input).resolve()
    if not input_path.exists():
        print(f"Error: backup file not found at {input_path}", file=sys.stderr)
        sys.exit(1)

    sys.path.insert(0, str(BACKEND_DIR))
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

    import django
    from django.core.management import call_command

    django.setup()

    call_command("migrate", interactive=False)
    call_command("loaddata", str(input_path))
    print(f"Successfully imported data from: {input_path}")


if __name__ == "__main__":
    main()

