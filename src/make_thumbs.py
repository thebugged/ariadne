"""Make the web demo's product thumbnails.

Reads the article ids in web/thumb_ids.txt (written by the export section of
analysis.ipynb) and saves each photo to web/img/ as WebP at its original size
(1166 px wide). Shop tiles can be 500 px wide, which needs over 1,200 px on a
high-density screen, so smaller copies look soft.

    python src/make_thumbs.py
"""
import json

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
IMAGES = ROOT / "data" / "images"
OUT = ROOT / "web" / "img"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    ids = (ROOT / "web" / "thumb_ids.txt").read_text().split()
    missing = 0
    for aid in ids:
        aid = f"{int(aid):010d}"
        src = IMAGES / aid[:3] / f"{aid}.jpg"
        if not src.exists():
            missing += 1
            continue
        im = Image.open(src).convert("RGB")
        im.save(OUT / f"{int(aid)}.webp", "WEBP", quality=75, method=5)
    # Drop articles without a photo so the feed never shows an empty tile
    items_path = ROOT / "web" / "data" / "items.json"
    data = json.loads(items_path.read_text())
    data["items"] = [it for it in data["items"] if (OUT / f"{it['id']}.webp").exists()]
    items_path.write_text(json.dumps(data, separators=(",", ":")))

    print(f"Thumbnails written:  {len(ids) - missing:,}")
    print(f"Missing photos:      {missing:,}")
    print(f"Items in the demo:   {len(data['items']):,}")


if __name__ == "__main__":
    main()
