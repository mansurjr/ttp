"use client";
// A quiet "i" icon that keeps an explanation available without a line of text. Screen readers read the text
// through aria-label; hover, focus or a tap shows it.
// The closed bubble is not in the page at all, so it can never cause sideways scrolling. On a laptop or tablet it
// opens under the icon and flips to the other side when it would cross the screen edge. On a phone it is a bar
// above the bottom edge (and above the app tab bar), placed in <body> so no parent can move or clip it (spec 3.2: 390 px wide).
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, icons } from "@/components/ui/icons";

type Align = "start" | "end";

const BUBBLE_WIDTH = 256; // w-64
const EDGE = 16; // keep this far from the screen edge
const PHONE_QUERY = "(width < 40rem)"; // Tailwind max-sm

const BUBBLE =
  "pointer-events-none z-[60] rounded-xl bg-navy-solid px-3 py-2 text-left font-sans text-sm font-normal normal-case leading-5 tracking-normal text-white shadow-lg ring-1 ring-white/10 motion-safe:animate-fade-in";

export function InfoTip({ text, align = "start" }: { text: string; align?: Align }) {
  const wrapper = useRef<HTMLSpanElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [side, setSide] = useState<Align>(align);
  const [phone, setPhone] = useState(false);

  // Measure once when the bubble opens: which side has room, and whether this is a phone.
  const place = () => {
    const box = wrapper.current?.getBoundingClientRect();
    if (!box) return;
    const width = document.documentElement.clientWidth;
    setPhone(window.matchMedia(PHONE_QUERY).matches);
    if (align === "start") setSide(box.left + BUBBLE_WIDTH > width - EDGE ? "end" : "start");
    else setSide(box.right - BUBBLE_WIDTH < EDGE ? "start" : "end");
  };

  const open = hovered || focused;
  const bubble = phone ? (
    <span aria-hidden="true" className={`fixed inset-x-4 bottom-[calc(var(--bottom-bar,0px)+1.5rem)] ${BUBBLE}`}>{text}</span>
  ) : (
    <span
      aria-hidden="true"
      className={`absolute top-full mt-2 w-64 max-w-[calc(100vw-2rem)] ${side === "end" ? "right-0" : "left-0"} ${BUBBLE}`}
    >
      {text}
    </span>
  );

  return (
    <span
      ref={wrapper}
      className="relative inline-flex align-middle"
      onMouseEnter={() => {
        place();
        setHovered(true);
      }}
      onMouseLeave={() => setHovered(false)}
    >
      <span
        role="img"
        aria-label={text}
        tabIndex={0}
        onFocus={() => {
          place();
          setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        // Escape hides the bubble without moving focus (WCAG 1.4.13).
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setFocused(false);
            setHovered(false);
          }
        }}
        // A 44 px tap area around the 16 px icon; the negative margin keeps the 16 px in the layout, and the focus
        // outline is drawn close around the icon.
        className="-m-3.5 inline-flex size-11 cursor-help items-center justify-center rounded-full text-muted [--focus-offset:-12px] hover:text-blue focus-visible:text-blue"
      >
        <Icon icon={icons.info} size={15} />
      </span>
      {open ? (phone ? createPortal(bubble, document.body) : bubble) : null}
    </span>
  );
}
