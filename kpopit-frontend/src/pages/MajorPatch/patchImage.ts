import pencilLayerUrl from "../../assets/imgs/how-to-play/inkit-demo-pencil.webp";
import penLayerUrl from "../../assets/imgs/how-to-play/inkit-demo-pen.webp";
import photoUrl from "../../assets/imgs/how-to-play/inkit-demo-photo.webp";
import { resolveCdnUrl } from "../../utils/imageUrl";

const INKIT_DEMO: Record<string, string> = {
    "inkit-demo:photo": photoUrl,
    "inkit-demo:pen": penLayerUrl,
    "inkit-demo:pencil": pencilLayerUrl,
};

/** A page image: idol photos live on the image bucket, the InkIt demo in src/assets, the rest in public/. */
export const patchImage = (src: string) => {
    if (src.startsWith("/images/")) return resolveCdnUrl(src) ?? src;
    return INKIT_DEMO[src] ?? src;
};
