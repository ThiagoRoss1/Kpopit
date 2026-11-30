/* InkIt drawing of a game: one row per user and challenge day, overwritten on every guess (never
   per stroke). masks = format version byte + deflate of the three tool masks; kept after the win
   for "Share my drawing" and deleted by the daily draw once updated_at is 2 days old. */

BEGIN;

CREATE TABLE IF NOT EXISTS inkit_drafts (
    user_id INTEGER NOT NULL,
    game_date DATE NOT NULL,
    masks BYTEA,
    hint_ink_guess SMALLINT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT pk_inkit_drafts PRIMARY KEY (user_id, game_date),
    CONSTRAINT fk_inkit_drafts_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    -- The largest blob a valid drawing deflates to: zlib's bound n + (n >> 12) + (n >> 14) + (n >> 25) + 13
    -- for n = 93,751 inflated bytes. Stops a bug or garbage, never a real drawing (DRAFT_MAX_BYTES).
    CONSTRAINT chk_inkit_drafts_masks_size CHECK (masks IS NULL OR octet_length(masks) <= 93791)
);

-- Already deflated: skip TOAST compression and keep the bytes out of line.
ALTER TABLE inkit_drafts ALTER COLUMN masks SET STORAGE EXTERNAL;

CREATE INDEX IF NOT EXISTS idx_inkit_drafts_updated_at ON inkit_drafts (updated_at);

COMMIT;
