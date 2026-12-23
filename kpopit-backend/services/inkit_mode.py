"""InkIt (gamemode 4) constants shared by the services; nothing here imports another service."""
import os
from utils.env import load_local_env

load_local_env()

# Off by default: without the flag the /api/game/inkit routes aren't registered and no other
# endpoint (calendar, restore, profile stats, features) knows the mode.
INKIT_ENABLED = os.getenv("INKIT_ENABLED", "false").lower() == "true"

INKIT_GAMEMODE_ID = 4
INKIT_MODE = {"inkit": INKIT_GAMEMODE_ID} if INKIT_ENABLED else {}

# Rounds: round N is the Nth guess being made (wrong guesses + 1). Same numbers as INKIT_CONFIG in
# kpopit-frontend/src/features/inkit/config.ts (test_inkit checks both sides agree).
INK_HINT_ROUND = 5
GROUP_HINT_ROUND = 8
# Files by round: the pen layer from the round the pen unlocks, the photo from the paint round
# (unlockRound in config.ts); the pencil always, and all three once the game is won.
PEN_ROUND = 3
PHOTO_ROUND = 5

# Drawing: zlib deflate of [version byte, three 250x250 masks at 4 bits per value], as base64.
DRAFT_VERSION = 1
DRAFT_MASK_SIDE = 250
DRAFT_RAW_LENGTH = 1 + 3 * DRAFT_MASK_SIDE * DRAFT_MASK_SIDE // 2


def deflate_bound(length: int) -> int:
    """zlib's worst case for deflating `length` incompressible bytes (deflateBound)."""
    return length + (length >> 12) + (length >> 14) + (length >> 25) + 13


# The largest blob a valid drawing can deflate to (93,791 bytes): it stops garbage, never a real
# drawing. chk_inkit_drafts_masks_size in migration 036 holds the same number (test_inkit checks).
DRAFT_MAX_BYTES = deflate_bound(DRAFT_RAW_LENGTH)
DRAFT_KEEP_DAYS = 2
