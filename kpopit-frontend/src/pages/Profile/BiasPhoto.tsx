import { cn } from "../../lib/utils";

/** An idol or group photo filling its frame; without one, the first letter of the name. Frames are
 *  filled with ink: a light fill showed as a line along the photo's rounded corners. */
const BiasPhoto = ({ src, name, className, letterClass = "text-lg" }: { src: string | null; name: string; className?: string; letterClass?: string }) => {
    if (!src) {
        return (
            <span aria-hidden className={cn("grid place-items-center size-full bg-[#FFE3F1] font-bold leading-none text-[#1A1418]", letterClass)}>
                {name.charAt(0).toUpperCase()}
            </span>
        );
    }

    return <img draggable={false} src={src} alt="" loading="lazy" className={cn("block size-full object-cover", className)} />;
};

export default BiasPhoto;
