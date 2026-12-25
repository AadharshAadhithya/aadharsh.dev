"""Validate a reviewed static snapshot without reading any source vault."""
import hashlib
import json
import os
import re
from pathlib import Path

site = Path("site")
manifest = Path("release.json")


def inventory(root):
    files = {}
    for file in sorted(root.rglob("*")):
        name = file.relative_to(root).as_posix()
        if file.is_symlink() or any(p.startswith(".") for p in Path(name).parts):
            raise ValueError(f"Unexpected path: {name}")
        if file.is_dir():
            continue
        if not file.is_file() or file.stat().st_nlink != 1:
            raise ValueError(f"Expected a standalone file: {name}")
        if not re.fullmatch(
            r"(index|404|garden|blog|publications)\.html|(?:garden|blog)/[^/]+\.html|"
            r"assets/profile-sketch\.png|garden\.json|(?:index|sitemap)\.xml|"
            r"(?:index|component|prescript|postscript)-[a-f0-9]+\.(?:js|css)|"
            r"static/.+\.(?:js|css|woff2|svg|png|txt|json)", name
        ):
            raise ValueError(f"Unexpected output: {name}")
        data = file.read_bytes()
        if file.suffix in {".html", ".json", ".xml"} and any(
            marker in data for marker in (b"%%preview", b"Sample reading path", b"/Users/", b"127.0.0.1:4173")
        ):
            raise ValueError(f"Local preview data: {name}")
        files[name] = hashlib.sha256(data).hexdigest()
    if not {"index.html", "assets/profile-sketch.png", "garden.json", "static/contentIndex.json"} <= files.keys():
        raise ValueError("Incomplete website")
    return files


if __name__ == "__main__":
    ready = False
    if site.is_symlink() or manifest.is_symlink():
        raise ValueError("Invalid release path")
    if site.exists() or manifest.exists():
        files = inventory(site)
        if files != json.loads(manifest.read_text()):
            raise ValueError("Snapshot differs from reviewed manifest")
        ready = True
        print(f"Verified {len(files)} files")
    else:
        print("Workflow only. No site to deploy.")
    if "GITHUB_OUTPUT" in os.environ:
        with open(os.environ["GITHUB_OUTPUT"], "a") as out:
            print("ready=" + str(ready).lower(), file=out)
