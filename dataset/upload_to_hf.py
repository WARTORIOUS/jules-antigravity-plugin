#!/usr/bin/env python3
"""Upload The Book of Jules dataset and Dataset Card to Hugging Face Hub.

Prerequisites:
    pip install huggingface_hub
    hf auth login

Usage:
    python dataset/upload_to_hf.py --repo-id WARTORIOUS/book-of-jules
    python dataset/upload_to_hf.py --repo-id your-username/book-of-jules --private
    python dataset/upload_to_hf.py --dry-run
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

DEFAULT_REPO_ID = "WARTORIOUS/book-of-jules"
DATASET_FILES = ("book_of_jules.jsonl", "README.md")


def validate_dataset(jsonl_path: Path) -> int:
    """Validate that the JSONL file is UTF-8 encoded and contains valid JSON lines."""
    lines = jsonl_path.read_text(encoding="utf-8").splitlines()
    records = [line for line in lines if line.strip()]
    for index, line in enumerate(records, start=1):
        try:
            obj = json.loads(line)
        except json.JSONDecodeError as exc:
            raise ValueError(f"Invalid JSON on line {index} of {jsonl_path.name}: {exc}") from exc
        if not isinstance(obj, dict) or "id" not in obj or "text" not in obj:
            raise ValueError(f"Record {index} in {jsonl_path.name} is missing required fields.")
    return len(records)


def build_parser() -> argparse.ArgumentParser:
    """Construct the CLI argument parser."""
    parser = argparse.ArgumentParser(
        description="Create or update the Book of Jules dataset repository on Hugging Face Hub.",
        epilog="Authenticate first with `hf auth login` (or set the HF_TOKEN environment variable).",
    )
    parser.add_argument(
        "--repo-id",
        default=DEFAULT_REPO_ID,
        help=f"Target Hugging Face dataset repository ID (default: {DEFAULT_REPO_ID}).",
    )
    parser.add_argument(
        "--private",
        action="store_true",
        help="Create the dataset repository as private if it does not exist yet.",
    )
    parser.add_argument(
        "--commit-message",
        default="Upload The Book of Jules JSONL dataset and README",
        help="Commit message recorded on Hugging Face Hub.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Validate local dataset files and print the upload plan without contacting Hugging Face.",
    )
    return parser


def main(argv: list[str] | None = None) -> int:
    """Validate dataset artefacts and upload them via huggingface_hub.HfApi."""
    parser = build_parser()
    args = parser.parse_args(argv)

    dataset_dir = Path(__file__).resolve().parent
    missing = [name for name in DATASET_FILES if not (dataset_dir / name).is_file()]
    if missing:
        print(f"Error: missing required dataset files in {dataset_dir}: {', '.join(missing)}", file=sys.stderr)
        return 1

    record_count = validate_dataset(dataset_dir / "book_of_jules.jsonl")
    print(f"Validated book_of_jules.jsonl ({record_count} records).")

    if args.dry_run:
        print(f"[dry-run] Would ensure dataset repo: {args.repo_id} (private={args.private})")
        for filename in DATASET_FILES:
            print(f"[dry-run] Would upload {dataset_dir / filename} -> {filename}")
        return 0

    try:
        from huggingface_hub import HfApi
    except ImportError:
        print(
            "Error: huggingface_hub is not installed. Run `pip install huggingface_hub` and `hf auth login` first.",
            file=sys.stderr,
        )
        return 1

    api = HfApi()
    repo_url = api.create_repo(
        repo_id=args.repo_id,
        repo_type="dataset",
        exist_ok=True,
        private=args.private,
    )
    print(f"Dataset repository ready: {repo_url}")

    for filename in DATASET_FILES:
        file_path = dataset_dir / filename
        api.upload_file(
            path_or_fileobj=str(file_path),
            path_in_repo=filename,
            repo_id=args.repo_id,
            repo_type="dataset",
            commit_message=args.commit_message,
        )
        print(f"Uploaded {filename} to {args.repo_id}")

    print(f"Done. View dataset at https://huggingface.co/datasets/{args.repo_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
