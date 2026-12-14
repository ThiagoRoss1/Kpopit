import { resolveCdnUrl } from "../../utils/imageUrl";

/** A page image: idol photos live on the image bucket, the page's own files in public/. */
export const patchImage = (src: string) => (src.startsWith("/images/") ? resolveCdnUrl(src) ?? src : src);
