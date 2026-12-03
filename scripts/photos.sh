#!/bin/sh
# Photos kept in Dropbox, not in the repo (docs/photos-from-dropbox.md).
# Downloads the shared photos folder (PHOTOS_URL, a share link ending dl=1) and copies the photos each page uses
# next to that page, just before Hugo builds. Does nothing when PHOTOS_URL isn't set, so it's safe everywhere.
[ -n "$PHOTOS_URL" ] || { echo "photos: PHOTOS_URL not set, skipping"; exit 0; }
T="${RUNNER_TEMP:-${TMPDIR:-/tmp}}/kit-photos"
rm -rf "$T" && mkdir -p "$T/x"
curl -sSL -o "$T/photos.zip" "$PHOTOS_URL" || { echo "photos: download failed"; exit 1; }
unzip -q -o "$T/photos.zip" -d "$T/x" || true   # Dropbox zips raise harmless warnings
python3 "$(dirname "$0")/fetch_photos.py" "$T/x" "$(dirname "$0")/.."
