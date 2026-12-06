"""CLI: python make_layers.py <input_dir> <output_dir> [--force] [--calibrate]

Writes <stem>.png (photo copy), <stem>.pencil.png and <stem>.pen.png per photo (8-bit grayscale,
white = paper), skipping existing outputs unless --force. --calibrate only prints the hatching
density; an optional overrides.json in <input_dir> scales darkness for review.
"""

import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image

import config
from hatching import form_hatching, multiply, require_secret
from layers import build_layers, line_curve
from light import light_normalized

PHOTO_EXTS = {".png", ".jpg", ".jpeg"}


def load_square(path: Path, side: int = config.OUTPUT_SIDE) -> np.ndarray:
    """Centred square crop, Lanczos-resized to `side`: RGB float32 in [0, 1]."""
    image = Image.open(path).convert("RGB")
    width, height = image.size
    crop = min(width, height)
    left, top = (width - crop) // 2, (height - crop) // 2
    image = image.crop((left, top, left + crop, top + crop)).resize((side, side), Image.Resampling.LANCZOS)
    return np.asarray(image, dtype=np.float32) / 255.0


def _layer_png(darkness: np.ndarray) -> Image.Image:
    value = (255.0 * (1.0 - np.clip(darkness, 0, 1))).round().astype(np.uint8)
    return Image.fromarray(value, mode="L")


def _photo_png(rgb: np.ndarray) -> Image.Image:
    return Image.fromarray((np.clip(rgb, 0, 1) * 255).round().astype(np.uint8))


def _photos(input_dir: Path) -> list[Path]:
    return sorted(p for p in input_dir.iterdir() if p.suffix.lower() in PHOTO_EXTS)


def _calibrate(items: list[tuple[Path, np.ndarray]], extractor) -> float:
    """The hatching density that brings mean pencil ink to the config target on this folder."""
    target = config.PENCIL_MEAN_TARGET
    cache = [(photo.stem, light_normalized(rgb), line_curve(extractor.maps(rgb).coarse1024)) for photo, rgb in items]
    lines_mean = float(np.mean([lines.mean() for _, _, lines in cache]))

    def mean_at(density: float) -> float:
        return float(np.mean([multiply(lines, form_hatching(light, stem, density)).mean() for stem, light, lines in cache]))

    density, measured = 0.674, mean_at(0.674)
    for _ in range(2):
        density *= (target - lines_mean) / max(measured - lines_mean, 1e-6)
        measured = mean_at(density)
    print(f"hatch density {density:.3f}: pencil mean {measured:.3f} (lines alone {lines_mean:.3f})", flush=True)
    return density


def _load_extractor():
    from models import Extractor

    return Extractor()


def main(argv: list[str], extractor=None) -> int:
    """Returns 1 when any photo failed, so a script or CI step can tell."""
    parser = argparse.ArgumentParser(description="Build InkIt pencil/pen layers from square photos.")
    parser.add_argument("input_dir")
    parser.add_argument("output_dir")
    parser.add_argument("--force", action="store_true", help="rewrite outputs that already exist")
    parser.add_argument("--calibrate", action="store_true", help="print the hatching density and write nothing")
    args = parser.parse_args(argv)

    # The same loader as prepare_upload.py; checked before any photo so a run never half-builds.
    from utils import env

    env.load_local_env()
    require_secret()

    input_dir = Path(args.input_dir)
    photos = _photos(input_dir)

    if args.calibrate:
        _calibrate([(photo, load_square(photo)) for photo in photos], extractor or _load_extractor())
        return 0

    output_dir = Path(args.output_dir)
    # The photo copy is <stem>.png: writing next to the sources would overwrite them.
    if output_dir.resolve() == input_dir.resolve():
        raise SystemExit("output_dir must differ from input_dir")
    output_dir.mkdir(parents=True, exist_ok=True)
    overrides_path = input_dir / "overrides.json"
    overrides = json.loads(overrides_path.read_text(encoding="utf-8")) if overrides_path.exists() else {}

    print("-- Starting --")
    print(f"Source folder: {input_dir}")
    print(f"Destination folder: {output_dir}")

    built = skipped = errors = 0
    for photo in photos:
        stem = photo.stem
        targets = (output_dir / f"{stem}.png", output_dir / f"{stem}.pencil.png", output_dir / f"{stem}.pen.png")
        if not args.force and all(target.exists() for target in targets):
            print(f"Already exists, skipping: {stem}", flush=True)
            skipped += 1
            continue

        try:
            rgb = load_square(photo)
            # Loaded on the first photo that needs it: a run with nothing left never waits for the GPU.
            extractor = extractor or _load_extractor()
            pencil, pen = build_layers(rgb, extractor.maps(rgb), stem, overrides.get(stem))
            _photo_png(rgb).save(targets[0])
            _layer_png(pencil).save(targets[1])
            _layer_png(pen).save(targets[2])
        except Exception as error:
            print(f"Error building {stem}: {error}", flush=True)
            errors += 1
            continue

        print(f"Built: {stem} -> {', '.join(target.name for target in targets)}", flush=True)
        built += 1

    print()
    print("-- Summary --")
    print(f"Total photos: {len(photos)}")
    print(f"Layers built: {built}")
    print(f"Skipped (already exists): {skipped}")
    print(f"Errors encountered: {errors}")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.path.append(str(Path(__file__).resolve().parents[2]))
    raise SystemExit(main(sys.argv[1:]))
