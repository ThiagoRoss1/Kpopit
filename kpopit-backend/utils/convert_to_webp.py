from PIL import Image
from pathlib import Path
import io

SOURCE_FOLDER = '../../../Kpopit-images/kpopit-idols-inkit-layers'
DESTINATION_FOLDER = '../../../Kpopit-images/kpopit-idols-inkit-webp'
WEBP_QUALITY = 90
WEBP_QUALITY_AVATARS = 80
SUPPORTED_EXTENSIONS = ('.png', '.jpg', '.jpeg', '.webp', '.bmp', '.tiff', '.gif')

def convert_images_to_webp(source_folder, destination_folder, webp_quality):
    source_folder_path = Path(source_folder)
    destination_folder_path = Path(destination_folder)

    destination_folder_path.mkdir(parents=True, exist_ok=True)

    print("-- Starting -- ")
    print(f"Source folder: {source_folder}")
    print(f"Destination folder: {destination_folder}")

    if not source_folder_path.exists():
        print(f"Source folder does not exist: {source_folder}")
        return
    
    count = 0
    errors = 0
    skipped = 0

    files = sorted(
        f for f in source_folder_path.iterdir()
        if f.is_file() and f.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    total_files = len(files)

    if total_files == 0:
        print(f"No supported image files found in the source folder. "
              f"Supported: {', '.join(SUPPORTED_EXTENSIONS)}")
        return

    for image_file in files:
        webp_image_path = destination_folder_path / f"{image_file.stem}.webp"

        if webp_image_path.exists():
            print(f"File already exists, skipping: {webp_image_path.name}")
            skipped += 1
            continue

        try:
            with Image.open(image_file) as img:
                if img.mode in ('P', 'L', 'LA'):
                    img = img.convert("RGBA")
                elif img.mode == 'CMYK':
                    img = img.convert("RGB")

                img.save(webp_image_path, "WEBP", quality=webp_quality, optimize=True)

                print(f"Converted: {image_file.name} -> {webp_image_path.name}")
                count += 1

        except Exception as e:
            print(f"Error converting {image_file.name}: {e}")
            errors += 1

    print("\n-- Summary --")
    print(f"Total files processed: {total_files}")
    print(f"Successfully converted: {count}")
    print(f"Skipped (already exists): {skipped}")
    print(f"Errors encountered: {errors}")

if __name__ == "__main__":
    convert_images_to_webp(SOURCE_FOLDER, DESTINATION_FOLDER, WEBP_QUALITY)

# Avatar uploads: only these decoders run, and the size is read from the header before any
# pixel is decoded, so a small compressed file can't make the worker allocate gigabytes.
AVATAR_FORMATS = ("PNG", "JPEG", "WEBP", "GIF")
AVATAR_MAX_SIDE = 4096
AVATAR_MAX_BYTES = 5 * 1024 * 1024

# Modes whose resize-then-convert gives the same pixels as convert-then-resize; the others
# (palette, CMYK) convert first, which the side cap keeps under 64 MB.
SHRINK_FIRST_MODES = ("RGB", "RGBA", "L", "LA")


class AvatarImageError(ValueError):
    """The upload isn't an allowed image format or is larger than AVATAR_MAX_SIDE."""


def _to_output_mode(img):
    if img.mode in ('P', 'L', 'LA'):
        return img.convert("RGBA")
    if img.mode == 'CMYK':
        return img.convert("RGB")
    return img


def convert_to_webp_bytes(file_bytes: bytes, quality: int = WEBP_QUALITY_AVATARS, max_size: int = 500) -> bytes:
    """Convert avatar image bytes to WebP (at most max_size per side) and return the new bytes."""
    try:
        img = Image.open(io.BytesIO(file_bytes), formats=AVATAR_FORMATS)
    except (Image.UnidentifiedImageError, Image.DecompressionBombError) as error:
        raise AvatarImageError("unsupported image") from error

    with img:
        if img.width > AVATAR_MAX_SIDE or img.height > AVATAR_MAX_SIDE:
            raise AvatarImageError("image too large")

        too_big = img.width > max_size or img.height > max_size
        if img.mode in SHRINK_FIRST_MODES:
            if too_big:
                img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)
            img = _to_output_mode(img)
        else:
            img = _to_output_mode(img)
            if too_big:
                img.thumbnail((max_size, max_size), Image.Resampling.LANCZOS)

        output = io.BytesIO()
        img.save(output, format="WEBP", quality=quality, optimize=True)
    return output.getvalue()
