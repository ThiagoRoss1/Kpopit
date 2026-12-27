import React, { useState, useEffect, useRef } from "react";
import type { IdolListItem } from "../../interfaces/gameInterfaces";
import { AnimatePresence, motion} from "motion/react";
import SearchIcon from "../../assets/icons/magnifying-glass-fill.svg";
import { useIsMobile } from "../../hooks/useIsDevice";
import Img from "../Img";
import { cn } from "../../lib/utils";


interface SearchBarProps {
  allIdols: IdolListItem[];
  value: string;
  onSubmit?: () => void;
  onClose?: () => void;
  excludedIdols?: number[];
  disabled?: boolean;

  onIdolSelect: (idolName: string) => void;
  onIdolSelectId?: (idolId: IdolListItem) => void;

  gameMode: 'classic' | 'blurry' | null;
}

const LIST_SPRING = { type: "spring", stiffness: 500, damping: 50 } as const;

const SearchBar = (props: SearchBarProps) => {
  const { allIdols, value, onIdolSelect, onIdolSelectId, gameMode, onSubmit, disabled, excludedIdols, onClose } =
    props;

  const [suggestions, setSuggestions] = useState<IdolListItem[]>([]);
  const [showList, setShowList] = useState(false);
  const [hoveredId, setHoveredId] = useState<number | null>(null);
  const [selectedIdol, setSelectedIdol] = useState<IdolListItem | null>(null);
  const [isTouched, setIsTouched] = useState<number | null>(null);
  const [isClicked, setIsClicked] = useState<boolean>(false);
  const [inCooldown, setInCooldown] = useState<boolean>(false);

  const isMobile = useIsMobile();

  const pressTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowList(false);
        onClose?.();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [onClose])

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    onIdolSelect(value);

    if (value.length > 0) {
      setShowList(true);
      const filteredSuggestions = allIdols
        .filter((idol: IdolListItem) => {
          const matchesName = idol.artist_name.toLowerCase().includes(value.toLowerCase());

          const matchesGroup = idol.all_groups?.some(group =>
            group.toLowerCase().includes(value.toLowerCase())) ||
            idol.all_groups?.some(group =>
              group.toLowerCase().includes(value.toLowerCase())
            ); // all_groups only widens the filter; the list still shows active group(s)

          const isSoloist = (idol.groups?.length === 0) &&
          ("solo".includes(value.toLowerCase()) || value.toLowerCase().includes("solo") && (!idol.groups || idol.groups.length === 0));

          const isNotExcluded = !excludedIdols?.includes(idol.id);
          const matches = matchesName || matchesGroup || isSoloist; 

          return matches && isNotExcluded;
        })
        .sort((a, b) => {
          const search = value.toLowerCase();
          const aName = a.artist_name.toLowerCase();
          const bName = b.artist_name.toLowerCase();

          const getPriority = (itemName: string, itemGroups: string[], isSoloist: boolean) => {
            if (itemName.startsWith(search)) return 1;
            if (itemName.includes(search)) return 2;
            if (itemGroups.some(g => g.toLowerCase().includes(search))) return 3;
            if (isSoloist && ("solo".includes(search) || search.includes("solo"))) return 4;
            return 5;
          };

          const aPriority = getPriority(aName, a.groups ?? [], a.groups?.length === 0);
          const bPriority = getPriority(bName, b.groups ?? [], b.groups?.length === 0);

          if (aPriority !== bPriority) return aPriority - bPriority;
          return aName.localeCompare(bName);
        })
        .slice(0, 20);
      setSuggestions(filteredSuggestions);
      // A row removed under the pointer never fires pointerleave.
      setHoveredId((id) => (filteredSuggestions.some((idol) => idol.id === id) ? id : null));

      setSelectedIdol(filteredSuggestions[0] || null);

      if (filteredSuggestions[0]) {
        onIdolSelectId?.(filteredSuggestions[0]);
      }
    } else {
      setSuggestions([]);
      setSelectedIdol(null);
      setHoveredId(null);
    }
  };

  const [isButtonHovered, setIsButtonHovered] = useState(false);

  const formatDisplayName = (idol: IdolListItem) => {
    const groups = idol.active_group || "Soloist";
    return `${idol.artist_name} (${groups})`;
  };
  
  const handleSuggestionClick = (suggestion: IdolListItem) => {
    onIdolSelect(formatDisplayName(suggestion));
    onIdolSelectId?.(suggestion);
    setSelectedIdol(suggestion);
    setSuggestions([]);
    setHoveredId(null);
  };

  return (
    <div ref={containerRef} className="relative size-fit rounded-3xl">
      <div className={`relative max-xxs:w-80 max-xxs:h-13 xxs:w-90 xxs:h-13 xs:w-100 xs:h-13 max-w-full 
      ${gameMode === "classic" ? "sm:w-140" : gameMode === "blurry" ? "sm:w-100" : ""} sm:h-13 mx-auto flex items-center 
      border border-white/50 rounded-3xl bg-linear-to-r from-[#000000]/10 to-[#b43777]/10`}>
        <form className="w-full p-2" 
        onSubmit={(e) => {
          e.preventDefault();

                if (!disabled && selectedIdol) {
                onSubmit?.();
                setShowList(false);
                setHoveredId(null);
                setSelectedIdol(null);
                onIdolSelect("");
              }
          }}
        >
          <div className="flex items-center gap-2 w-full">
            <input
              className="grow h-9 px-3 text-white placeholder-white/60 border border-solid border-white/10
              rounded-3xl bg-white/5 shadow-lg focus:outline-none focus:ring-1 focus:ring-white/40"
              value={value}
              onChange={handleInputChange}
              placeholder="Search for an idol or group..."
              onFocus={() => value.length > 0 && setShowList(true)}
            />
            <motion.button
            onTapStart={() => setIsClicked(true)}
            whileTap={{ scale: 0.88 }}
            animate={{ scale: 1}}
            transition={{ 
              type: "spring", 
              duration: 0.01,
              ease: "easeInOut",
            }}
            onAnimationComplete={() => setIsClicked(false)}
            onMouseEnter={() => setIsButtonHovered(true)}
            onMouseLeave={() => setIsButtonHovered(false)}
              className={`shrink-0 w-10 h-10 text-white font-semibold rounded-full 
                  bg-linear-to-br from-[#b43777]/80 to-[#ce757a]/80 shadow-lg
                  border border-white/80 transform-gpu transition-all ${!isClicked ? "duration-300" : ""} hover:brightness-125 hover:scale-108
                  hover:border-white hover:cursor-pointer hover:bg-linear-to-br hover:from-[#b43777] hover:to-[#ce757a] hover:rotate-15`}
              onClick={() => {
                
                if (!disabled && selectedIdol && !inCooldown) {
                  setInCooldown(true);
                  onSubmit?.();
                  setShowList(false);
                  setHoveredId(null);
                  setSelectedIdol(null);
                  onIdolSelect("");

                  setTimeout(() => setInCooldown(false), 0);
                }
              }
            }
              disabled={disabled || inCooldown}
              type="button"
              aria-label="Guess"
            >
              {!isMobile ? (
              <motion.img 
                src={SearchIcon} 
                alt="" 
                className="size-5.5 sm:size-5.5 mx-auto" 
                draggable={false} 
                animate={{ scale: isButtonHovered ? 1.2 : 1 }}
                transition={{
                  type:"spring",
                  stiffness: 400,
                  damping: 20
                }}
              />
              ) : (
                <Img
                src={SearchIcon} 
                alt="" 
                className="size-5.5 sm:size-5.5 mx-auto" 
                draggable={false} 
                />
              )}
            </motion.button>
          <AnimatePresence>
          {showList && suggestions.length > 0 && (
            <motion.div
              key="suggestions"
              initial="closed"
              animate="open"
              exit="closed"
              variants={{ closed: { y: -10 }, open: { y: 0 } }}
              transition={LIST_SPRING}
              className="absolute left-0 top-full w-full mt-2 z-50"
            >
            {/* Blur on a sibling, not the fading list: opacity < 1 makes the list its own backdrop
                root, so the blur popped in/out at the ends of the fade (the open/close flicker). */}
            <motion.div
              aria-hidden
              variants={{
                closed: { "--suggestions-blur": "0px" },
                open: { "--suggestions-blur": "12px" },
              }}
              style={{
                backdropFilter: "blur(var(--suggestions-blur))",
                WebkitBackdropFilter: "blur(var(--suggestions-blur))",
              }}
              transition={LIST_SPRING}
              className="absolute inset-0 rounded-3xl pointer-events-none"
            />
            <motion.ul
              variants={{ closed: { opacity: 0 }, open: { opacity: 1 } }}
              transition={LIST_SPRING}
              className={`relative w-full rounded-3xl
              ${suggestions.length === 1 ? "overflow-hidden" : "overflow-y-auto overflow-x-hidden"} searchbar-scroll border border-white bg-linear-to-r from-black/5 via-[#b43777]/0 to-black/5
              shadow-lg drop-shadow-md max-h-50 sm:max-h-60 transform-gpu will-change-transform`}
              // liquid glass if possible but using gradient for now (bg-linear-to-r from-[#000]/65 via-[#b43777]/80 to-[#000]/65)
            >
              {suggestions.map((suggestion) => {
                const isLast = suggestions.indexOf(suggestion) === suggestions.length - 1;
                const isUnique = suggestions.length === 1;

                const isHovered = hoveredId === suggestion.id;
                const isHighlighted = isHovered || isTouched === suggestion.id;

                return (
                // The li is a fixed hit area; only the inner row moves. Moving the li itself slid it out
                // from under a pointer resting near its edge, and WebKit re-hit-tests: an endless hover loop.
                <li
                  onPointerEnter={(e) => e.pointerType !== "touch" && setHoveredId(suggestion.id)}
                  onPointerLeave={() => setHoveredId(null)}
                  onTouchStart={() => {
                    pressTimeout.current = setTimeout(() => setIsTouched(suggestion.id), 100);
                  }}
                  onTouchEnd={() => {
                    if (pressTimeout.current) {
                      clearTimeout(pressTimeout.current)
                    };
                    setIsTouched(null);
                  }}
                  onContextMenu={(e) => e.preventDefault()}
                  className={`relative select-none cursor-pointer ${isHovered ? "z-10" : ""}`}
                  key={suggestion.id}
                  onClick={() => handleSuggestionClick(suggestion)}
                >
                {/* CSS transitions, not springs: a spring kept its speed when the pointer came back, so
                    crossing the list quickly threw rows past both ends of the slide. */}
                <div
                  className={cn(
                    "relative flex grow items-center gap-4 px-4 py-3",
                    "border border-white/20 text-white drop-shadow-md",
                    "transform-gpu will-change-transform transition-[translate,scale] duration-300 ease-out",
                    isHovered && "translate-x-5 scale-105",
                    isHovered && !isUnique && (isLast ? "-translate-y-1.5" : "translate-y-1.5"),
                  )}
                >
                  {/* The highlight fades with the row's slide back. As a :hover background it vanished at
                      once, and the bare row was seen sliding home. */}
                  <span
                    aria-hidden
                    className={cn(
                      "pointer-events-none absolute inset-0 -z-1 overflow-hidden",
                      "shadow-[2px_2px_12px_8px_rgba(0,0,0,0.35)]",
                      "transform-gpu transition-opacity duration-200",
                      isHighlighted ? "opacity-100" : "opacity-0",
                    )}
                  >
                    <span
                      className={cn(
                        "absolute inset-y-0 left-0 w-[200%]",
                        "bg-linear-to-r from-[#8a0449] via-[#0d0314] to-[#000000]/0",
                        "transform-gpu transition-[translate] duration-300 ease-linear",
                        isHighlighted ? "translate-x-0" : "-translate-x-1/2",
                      )}
                    />
                  </span>

                  {suggestion.image_path && (
                    <Img
                      src={`${import.meta.env.VITE_IMAGE_BUCKET_URL}${suggestion.image_path}?v=${suggestion.image_version}`}
                      alt="Idol image"
                      className={cn(
                        "size-11 rounded-full border border-white object-cover",
                        "transition-[scale] duration-300 ease-out",
                        isHovered && "scale-116",
                      )}
                      loading="eager"
                      decoding="auto"
                      fetchPriority="high"
                    />
                  )}
                  <p className="relative">
                  <span className="font-normal text-base">
                    {`${suggestion.artist_name}`}
                  </span> <span className="text-base text-white">
                    {`(${suggestion.active_group ? suggestion.active_group : "Soloist"})`}
                  </span>
                  </p>
                </div>
                </li>
              );
              })}
            </motion.ul>
            </motion.div>
          )}
          </AnimatePresence>
        </div>
        </form>
      </div>
    </div>
  );
};

export default React.memo(SearchBar);
