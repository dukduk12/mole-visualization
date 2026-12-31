"""Collect license files from the installed service image at build time."""
from importlib.metadata import distributions
from pathlib import Path

from fastapi import HTTPException
from fastapi.responses import FileResponse

NOTICE_FILE = Path(__file__).resolve().parents[2] / 'third-party-notices.txt'


def license_file():
    if not NOTICE_FILE.is_file():
        raise HTTPException(404, 'Notices are generated during the container build.')
    return FileResponse(NOTICE_FILE, media_type='text/plain')


def notices():
    for package in sorted(distributions(), key=lambda item: item.name.lower()):
        yield f"## {package.name} {package.version}"
        yield f"https://pypi.org/project/{package.name}/{package.version}/"
        found = False
        for entry in package.files or ():
            if not any(part.endswith(".dist-info") for part in entry.parts):
                continue
            if "licenses" in entry.parts or entry.name.lower().startswith(
                ("license", "licence", "notice", "copying", "copyright")
            ):
                yield entry.locate().read_text(encoding="utf-8", errors="replace")
                found = True
        if not found:
            yield package.metadata.get("License-Expression") or package.metadata.get("License", "")

    for copyright_file in sorted(Path("/usr/share/doc").glob("*/copyright")):
        if copyright_file.is_file():
            yield f"## Debian — {copyright_file.parent.name}"
            yield copyright_file.read_text(encoding="utf-8", errors="replace")


if __name__ == "__main__":
    NOTICE_FILE.write_text("\n\n".join(notices()), encoding="utf-8")
