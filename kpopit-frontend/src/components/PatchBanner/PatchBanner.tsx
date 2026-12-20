import { cn } from "../../lib/utils";
import { resolveCdnUrl } from "../../utils/imageUrl";
import { MAJOR_PATCH } from "../NavBar/navigation";
import { BANNER_TILES, type BannerDeco, type BannerTile } from "./bannerTiles";
import "./patchBanner.css";

/** "hero" is the patch page's header; "cover" fills a blog cover's frame (decorative, no tagline). */
type BannerVariant = "hero" | "cover";

// Photos are layers from the start and the zoom never overshoots: an overshooting easing shrank the
// photo below its tile on the way out, and the dark ground showed as a thicker border. 1px larger than
// the tile on every side: ending on the tile's edge, a photo changed the line beside it as it zoomed.
const TILE_PHOTO = "absolute -inset-px block size-[calc(100%+2px)] max-w-none object-cover transition-[scale] ease-(--ease-settle) transform-gpu";
const TILE_ZOOM: Record<BannerVariant, string> = {
    hero: "duration-800 group-hover/tile:scale-105",
    cover: "duration-500 group-hover/card:scale-105",
};

// The page's dark lines, each half drawn over its own photo: a photo's edge can fall between two screen
// pixels, and the one they share changed as it zoomed. Only the inner sides; the frame has the others.
const TILE_LINE = "absolute inset-0 z-1 border-[#1A1418] pointer-events-none transform-gpu";
const TILE_LINE_SIDES: Record<BannerTile["area"], string> = {
    a: "border-r border-b @max-[601px]/banner:border-t",
    b: "border-l border-b @max-[601px]/banner:border-t",
    c: "border-x @max-[601px]/banner:border-x-0 @max-[601px]/banner:border-b",
    d: "border-r border-t",
    e: "border-l border-t",
};

// The entrance, on the page only: the banner slides up and fades in, then its texts rise. Each keeps
// its own layer, or its edges shift by a fraction of a pixel when the animation ends.
const ENTER_EASE = "[--enter-ease:cubic-bezier(.25,.7,.25,1)]";
const ENTER_FRAME = "transform-gpu animate-[patchSlideUp_.6s_var(--ease-arrive)_backwards]";
const ENTER_TEXT = {
    badge: "transform-gpu animate-[patchRise_.7s_var(--enter-ease)_.12s_backwards]",
    title: "transform-gpu animate-[patchRise_.7s_var(--enter-ease)_.2s_backwards]",
    tagline: "transform-gpu animate-[patchRise_.7s_var(--enter-ease)_.3s_backwards]",
};

const Deco = ({ deco }: { deco: BannerDeco }) => {
    return (
        <span aria-hidden style={deco.style} className="absolute box-border font-bold leading-none whitespace-nowrap pointer-events-none">
            {deco.text}
        </span>
    );
};

/** The tile's name sticker, sized in em: its font size follows the tile. */
const TileTag = ({ tile, variant }: { tile: BannerTile; variant: BannerVariant }) => {
    const isCenter = tile.area === "c";

    return (
        <span
            style={{ rotate: tile.tilt }}
            className={cn(
                "absolute left-1/2 top-[5%] z-2 -translate-x-1/2 flex items-center gap-[.37em] pt-[.37em] pb-[.43em] px-[.74em]",
                // Its own layer: without one the tilted sticker is redrawn, and jumps, when the photo starts or stops moving.
                "transform-gpu",
                "rounded-full border-[.12em] border-[#1A1418] bg-[#FFFDFA] shadow-[.13em_.18em_0_#1A1418]",
                "font-bold whitespace-nowrap text-[#1A1418]",
                // The page's stickers stop shrinking where they would be too small to read.
                variant === "hero" && (isCenter ? "text-[max(13px,4.1cqw)]" : "text-[max(11px,4.35cqw)]"),
                // A cover is far smaller than the page's banner: larger stickers on the post's header, none on
                // the cards (too small to read, and the card's own stickers sit on the same corner).
                variant === "cover" && (isCenter ? "text-[6cqw]" : "text-[7cqw]"),
                variant === "cover" && "@max-[560px]/banner:hidden",
                "leading-none",
            )}
        >
            {tile.label}
            <span
                className={cn(
                    "px-[.6em] py-[.32em] rounded-[.6em] border-[.14em] border-[#1A1418]",
                    "font-bold text-[.6em] leading-none tracking-widest",
                    tile.tag === "REVAMP" ? "bg-[#FFD64F]" : "bg-neon-pink",
                )}
            >
                {tile.tag}
            </span>
        </span>
    );
};

const Tile = ({ tile, variant, eager }: { tile: BannerTile; variant: BannerVariant; eager: boolean }) => {
    const isCenter = tile.area === "c";
    const photo = cn(
        TILE_PHOTO,
        TILE_ZOOM[variant],
        isCenter ? "object-[50%_18%] grayscale contrast-125 brightness-108" : "object-[50%_22%] saturate-[.88] contrast-[1.04]",
    );
    const loading = eager ? "eager" : "lazy";

    return (
        <div
            style={{ gridArea: tile.area }}
            className={cn(
                "group/tile @container relative overflow-hidden bg-[#1A1418]",
                // Stacked, a tile keeps the desktop tile's own shape, so it is a scaled copy of it.
                // The rounding is too small to see: it keeps the cut-off smooth whether or not the photo is moving.
                "rounded-[1px]",
                variant === "hero" && (isCenter ? "@max-[601px]/banner:aspect-533/554" : "@max-[601px]/banner:aspect-368/276"),
            )}
        >
            <img
                src={resolveCdnUrl(tile.src) ?? tile.src}
                alt=""
                width={500}
                height={500}
                loading={loading}
                decoding="async"
                draggable={false}
                fetchPriority={eager && isCenter ? "high" : undefined}
                className={photo}
            />

            <span
                aria-hidden
                className={cn(
                    "absolute inset-0 pointer-events-none",
                    isCenter
                        ? "mix-blend-multiply bg-[linear-gradient(115deg,transparent_52%,rgba(255,138,196,.6)_52%_100%)]"
                        : "mix-blend-soft-light bg-[linear-gradient(200deg,rgba(255,138,196,.35),rgba(255,214,79,.12))]",
                )}
            />

            {tile.over && <span aria-hidden style={{ background: tile.over }} className="absolute inset-0 pointer-events-none" />}
            {tile.back.map((deco, index) => <Deco key={index} deco={deco} />)}

            {tile.cut && (
                <img
                    src={tile.cut}
                    alt=""
                    width={500}
                    height={500}
                    loading={loading}
                    decoding="async"
                    draggable={false}
                    className={cn(photo, "pointer-events-none")}
                />
            )}

            {tile.front.map((deco, index) => <Deco key={index} deco={deco} />)}
            {variant === "hero" && <span aria-hidden className={cn(TILE_LINE, TILE_LINE_SIDES[tile.area])} />}
            <TileTag tile={tile} variant={variant} />
        </div>
    );
};

// The title and its shade share a grid place: the whole banner, or the centre tile once stacked.
const TITLE_PLACE = "col-span-full row-span-full col-start-1 row-start-1";
const TITLE_PLACE_STACKED = "@max-[601px]/banner:[grid-area:c]";

interface PatchBannerProps {
    variant: BannerVariant;
    /** Load the photos right away (above the fold) instead of lazily. */
    eager?: boolean;
}

/** The patch's banner, drawn from BANNER_TILES: the patch page's header and its post's cover. Every
 *  size inside is a share of the tile or of the banner, so each use is the same picture, scaled. */
const PatchBanner = ({ variant, eager = false }: PatchBannerProps) => {
    const isHero = variant === "hero";
    const Title = isHero ? "h1" : "span";

    const stage = (
        <div
            className={cn(
                // isolate: the photos and the shade over them are clipped once, together; clipped one by one,
                // the photo showed past the shade as a light line along the rounded corner.
                "@container isolate grid size-full grid-cols-[1fr_1.45fr_1fr] grid-rows-2 bg-[#1A1418] [grid-template-areas:'a_c_b'_'d_c_e']",
                isHero ? "pb-px" : "gap-[max(1px,.2cqw)]",
                isHero && "@max-[601px]/banner:grid-cols-2 @max-[601px]/banner:grid-rows-none @max-[601px]/banner:[grid-template-areas:'c_c'_'a_b'_'d_e']",
            )}
        >
            {BANNER_TILES.map((tile) => <Tile key={tile.area} tile={tile} variant={variant} eager={eager} />)}

            <span
                aria-hidden
                className={cn(
                    "relative col-span-full row-start-1 -row-end-1 pointer-events-none mix-blend-overlay",
                    "bg-[radial-gradient(circle,rgba(255,255,255,.16)_15%,transparent_20%)] bg-size-[max(5px,.7cqw)_max(5px,.7cqw)]",
                )}
            />

            <span
                aria-hidden
                className={cn(
                    TITLE_PLACE,
                    isHero && TITLE_PLACE_STACKED,
                    // Ends 1px below the photos: sharing their edge left a light line there while the banner slid in.
                    "relative -mb-px pointer-events-none bg-[linear-gradient(180deg,rgba(26,20,24,0)_48%,rgba(26,20,24,.88)_92%)]",
                )}
            />

            <div
                className={cn(
                    TITLE_PLACE,
                    isHero && TITLE_PLACE_STACKED,
                    "relative z-1 self-end flex flex-col items-center text-center pointer-events-none",
                    isHero ? "gap-2.5 pb-[2.4cqw] @max-[601px]/banner:gap-1.5 @max-[601px]/banner:pb-[4cqw]" : "gap-[1cqw] pb-[3cqw]",
                )}
            >
                <span
                    className={cn(
                        "rounded-full border-2 border-[#1A1418] bg-[#FF8AC4] font-bold tracking-[.12em] text-[#1A1418]",
                        "shadow-[inset_0_2px_0_rgba(255,255,255,.55),2px_3px_0_#1A1418]",
                        isHero && ENTER_TEXT.badge,
                        isHero
                            ? "px-3.25 py-1.5 text-[clamp(11px,1.05cqw,13px)]"
                            : "px-[1em] py-[.45em] text-[2.1cqw] @max-[420px]/banner:hidden",
                        "leading-none",
                    )}
                >
                    {`MAJOR PATCH ${MAJOR_PATCH.version}`}
                </span>

                <Title
                    className={cn(
                        "patch-title puff-ink m-0 pr-[.09em] pb-[.11em] pl-[.02em] -rotate-2",
                        "font-bold whitespace-nowrap text-white",
                        isHero && ENTER_TEXT.title,
                        isHero
                            ? "text-[8.75cqw] [--line:.0286em] @max-[601px]/banner:text-[13cqw] @max-[601px]/banner:[--line:.045em]"
                            : "text-[11cqw] [--line:.04em]",
                        "leading-[.95]",
                    )}
                >
                    {MAJOR_PATCH.name}
                </Title>

                {isHero && (
                    <span
                        className={cn(
                            "px-3 font-caveat font-bold text-[clamp(20px,2.35cqw,30px)] text-balance text-[#FFFDFA]",
                            "@max-[601px]/banner:text-[clamp(18px,5.6cqw,24px)]",
                            "leading-[1.1]",
                            ENTER_TEXT.tagline,
                        )}
                    >
                        A new mode, a new look and your own idol to level up
                    </span>
                )}
            </div>
        </div>
    );

    if (!isHero) return <div aria-hidden className="@container/banner size-full">{stage}</div>;

    return (
        <div className="@container/banner w-full max-w-7xl">
            <div
                className={cn(
                    ENTER_EASE,
                    ENTER_FRAME,
                    "relative aspect-1280/560 overflow-hidden rounded-[28px] border-3 border-b-2 border-[#1A1418] bg-[#1A1418] text-left",
                    "shadow-[8px_9px_0_0_#FF8AC4,8px_9px_0_3px_#1A1418]",
                    "@max-[601px]/banner:aspect-auto @max-[601px]/banner:max-w-110 @max-[601px]/banner:mx-auto",
                )}
            >
                {stage}
            </div>
        </div>
    );
};

export default PatchBanner;
