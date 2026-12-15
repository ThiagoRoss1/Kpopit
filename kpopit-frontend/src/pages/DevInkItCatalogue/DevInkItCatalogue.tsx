// Development only: every InkIt idol's files straight from the current bucket, past every cache,
// so a missing upload or CORS rule shows up before the push. Remove before production.
import { useCallback, useEffect, useRef, useState } from "react";
import { RENDER_SIDE } from "../../features/inkit/config";
import { loadPhotoPixels } from "../../features/inkit/layerFiles";
import { cn } from "../../lib/utils";

interface CatalogueRow {
    idol_id: number;
    artist_name: string;
    group_name: string | null;
    is_published: boolean;
    is_active: boolean;
    image_file: string | null;
    image_path: string | null;
    pencil_path: string | null;
    pen_path: string | null;
    image_version: string;
}

type FileKind = "photo" | "pencil" | "pen" | "paint";
// "nocors": the file exists but the bucket sent no CORS header, so the game could not read it.
type LoadState = "loading" | "ok" | "nocors" | "error" | "missing";

const FILE_KINDS: FileKind[] = ["photo", "pencil", "pen", "paint"];
const STORED_KINDS: FileKind[] = ["photo", "pencil", "pen"];

const pathOf = (row: CatalogueRow, kind: FileKind): string | null =>
    kind === "pencil" ? row.pencil_path : kind === "pen" ? row.pen_path : row.image_path;

// Same URL as the InkIt page's production branch, plus a per-load buster so no cache answers.
const bucketUrl = (path: string, version: string, cacheBuster: number): string =>
    `${import.meta.env.VITE_IMAGE_BUCKET_URL}${path}?v=${version}&nocache=${cacheBuster}`;

const stateKey = (idolId: number, kind: FileKind) => `${idolId}:${kind}`;

type Report = (idolId: number, kind: FileKind, state: LoadState) => void;

interface FileViewProps {
    url: string;
    idolId: number;
    kind: FileKind;
    report: Report;
}

const hasEmptyPath = (row: CatalogueRow) => STORED_KINDS.some((kind) => !pathOf(row, kind));

/** Loads like the game (CORS); on failure retries without CORS, since the browser reports a missing
 *  header and a missing file as the same error. */
const FileImage = ({ url, idolId, kind, report }: FileViewProps) => {
    const [withCors, setWithCors] = useState(true);

    return (
        <img
            draggable={false}
            key={withCors ? "cors" : "plain"}
            src={url}
            alt=""
            crossOrigin={withCors ? "anonymous" : undefined}
            loading="lazy"
            decoding="async"
            className="size-full object-contain"
            onLoad={() => report(idolId, kind, withCors ? "ok" : "nocors")}
            onError={() => (withCors ? setWithCors(false) : report(idolId, kind, "error"))}
        />
    );
};

/** The photo through the game's own decoder (centred square, canvas readback), drawn once in view. */
const PaintCanvas = ({ url, idolId, kind, report }: FileViewProps) => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        let cancelled = false;
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();

            loadPhotoPixels(url)
                .then((pixels) => {
                    if (cancelled) return;
                    canvas.getContext("2d")?.putImageData(new ImageData(new Uint8ClampedArray(pixels), RENDER_SIDE, RENDER_SIDE), 0, 0);
                    report(idolId, kind, "ok");
                })
                .catch(() => !cancelled && report(idolId, kind, "error"));
        }, { rootMargin: "200px" });

        observer.observe(canvas);
        return () => {
            cancelled = true;
            observer.disconnect();
        };
    }, [url, idolId, kind, report]);

    return <canvas ref={canvasRef} width={RENDER_SIDE} height={RENDER_SIDE} className="size-full" />;
};

const DevInkItCatalogue = () => {
    const [rows, setRows] = useState<CatalogueRow[] | null>(null);
    const [fetchError, setFetchError] = useState<string | null>(null);
    const [cacheBuster, setCacheBuster] = useState(() => Date.now());
    const [states, setStates] = useState<Record<string, LoadState>>({});
    const [problemsOnly, setProblemsOnly] = useState(false);

    useEffect(() => {
        fetch("/api/game/inkit/dev/catalogue", { cache: "no-store" })
            .then((response) => {
                if (!response.ok) throw new Error(`HTTP ${response.status}`);
                return response.json() as Promise<CatalogueRow[]>;
            })
            .then(setRows)
            .catch((error: unknown) => setFetchError(String(error)));
    }, []);

    // Stable, so the paint effect doesn't restart on every state change.
    const report = useCallback<Report>((idolId, kind, state) => {
        setStates((current) => ({ ...current, [stateKey(idolId, kind)]: state }));
    }, []);

    const stateOf = (row: CatalogueRow, kind: FileKind): LoadState => {
        if (!pathOf(row, kind)) return "missing";
        const state = states[stateKey(row.idol_id, kind)] ?? "loading";
        // The paint reads the photo's pixels: without a CORS header it fails even though the file exists.
        return kind === "paint" && state === "error" && stateOf(row, "photo") === "nocors" ? "nocors" : state;
    };

    const reloadAll = () => {
        setStates({});
        setCacheBuster(Date.now());
    };

    if (fetchError) return <p className="p-6 text-red-600">Could not load the catalogue: {fetchError}</p>;
    if (!rows) return <p className="p-6">Loading the catalogue…</p>;

    const isFlagged = (row: CatalogueRow) => (row.is_active && !row.is_published) || hasEmptyPath(row);
    const hasError = (row: CatalogueRow) => FILE_KINDS.some((kind) => ["error", "missing"].includes(stateOf(row, kind)));
    const lacksCors = (row: CatalogueRow) => FILE_KINDS.some((kind) => stateOf(row, kind) === "nocors");
    const isPending = (row: CatalogueRow) => FILE_KINDS.some((kind) => stateOf(row, kind) === "loading");

    const allLoaded = rows.filter((row) => STORED_KINDS.every((kind) => stateOf(row, kind) === "ok")).length;
    const withErrors = rows.filter(hasError).length;
    const withoutCors = rows.filter(lacksCors).length;
    const pending = rows.filter((row) => isPending(row) && !hasError(row)).length;

    // Rows still loading stay visible, or the toggle would hide problems not found yet.
    const shown = problemsOnly ? rows.filter((row) => hasError(row) || lacksCors(row) || isFlagged(row) || isPending(row)) : rows;

    return (
        <div className="min-h-screen bg-white p-6 text-neutral-900">
            <h1 className="text-2xl font-bold">InkIt catalogue (dev only)</h1>
            <p className="mt-1 text-sm text-neutral-600">
                Bucket: {import.meta.env.VITE_IMAGE_BUCKET_URL || "(VITE_IMAGE_BUCKET_URL is empty)"} · origin {window.location.origin} · cache buster {cacheBuster}
            </p>

            <div className="sticky top-0 z-10 mt-4 flex flex-wrap items-center gap-4 border-b border-neutral-300 bg-white py-3">
                <span>{rows.length} idols</span>
                <span className="text-green-700">{allLoaded} with all three files loading</span>
                <span className="text-red-600">{withErrors} with missing files</span>
                <span className="text-amber-700">{withoutCors} with files but no CORS header for this origin</span>
                <span className="text-neutral-500">{pending} still loading (scroll to load)</span>
                <label className="flex items-center gap-2">
                    <input type="checkbox" checked={problemsOnly} onChange={(event) => setProblemsOnly(event.target.checked)} />
                    Problems only
                </label>
                <button type="button" onClick={reloadAll} className="rounded-sm border border-neutral-400 px-3 py-1 hover:bg-neutral-100">
                    Reload all
                </button>
            </div>

            <ul className="mt-4 space-y-4">
                {shown.map((row) => (
                    <li
                        key={row.idol_id}
                        className={cn(
                            "rounded-sm border p-4",
                            isFlagged(row) ? "border-amber-400 bg-amber-50" : "border-neutral-300",
                        )}
                    >
                        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <strong>#{row.idol_id} {row.artist_name}</strong>
                            <span className="text-neutral-600">{row.group_name ?? "no group"}</span>
                            <span className={row.is_published ? "text-green-700" : "text-red-600"}>
                                {row.is_published ? "published" : "not published"}
                            </span>
                            <span className={row.is_active ? "text-green-700" : "text-neutral-500"}>
                                {row.is_active ? "active" : "inactive"}
                            </span>
                            <span className="text-xs text-neutral-500">{row.image_file ?? "no image_file"} · v{row.image_version}</span>
                        </div>

                        {row.is_active && !row.is_published && <p className="mt-1 text-sm text-amber-700">Active but not published</p>}
                        {hasEmptyPath(row) && <p className="mt-1 text-sm text-amber-700">Empty path</p>}

                        <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
                            {FILE_KINDS.map((kind) => {
                                const path = pathOf(row, kind);
                                const url = path ? bucketUrl(path, row.image_version, cacheBuster) : null;
                                const state = stateOf(row, kind);
                                const broken = state === "error" || state === "missing";
                                const noCors = state === "nocors";

                                return (
                                    <figure key={`${kind}-${cacheBuster}`} className="min-w-0">
                                        <div
                                            className={cn(
                                                "aspect-square bg-neutral-100",
                                                broken && "border-4 border-red-600",
                                                noCors && "border-4 border-amber-500",
                                                !broken && !noCors && "border border-neutral-300",
                                            )}
                                        >
                                            {url && kind === "paint" && <PaintCanvas url={url} idolId={row.idol_id} kind={kind} report={report} />}
                                            {url && kind !== "paint" && <FileImage url={url} idolId={row.idol_id} kind={kind} report={report} />}
                                        </div>
                                        <figcaption className="mt-1 text-xs">
                                            {kind} · {state}
                                            {broken && <span className="block break-all text-red-600">{url ?? "(empty path)"}</span>}
                                            {noCors && <span className="block break-all text-amber-700">no CORS header: {url}</span>}
                                        </figcaption>
                                    </figure>
                                );
                            })}
                        </div>
                    </li>
                ))}
            </ul>
        </div>
    );
};

export default DevInkItCatalogue;
