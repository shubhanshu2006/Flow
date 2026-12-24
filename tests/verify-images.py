"""Decode the downloaded test files outside Chromium, using Pillow."""
from pathlib import Path
from PIL import Image

root = Path("test-results")
for name, fmt, size in [
    ("pixel-test-320x240.jpg", "JPEG", (320, 240)),
    ("pixel-test-320x180.png", "PNG", (320, 180)),
    ("pixel-test-320x180.webp", "WEBP", (320, 180)),
]:
    path = root / name
    with Image.open(path) as image:
        image.load()
        assert image.size == size and image.format == fmt
        if fmt == "JPEG":
            assert 0 < path.stat().st_size <= 30000
            assert min(image.convert("RGB").getpixel((5, 5))) >= 245
        else:
            assert image.convert("RGBA").getpixel((5, 5))[3] == 0
        print(fmt, image.size, path.stat().st_size, "bytes")
