"use client";
// A labelled slider built on Radix Slider: a thick blue track and round thumbs. One value or a range (two
// thumbs). The current value is written next to the label, so it never depends on color (spec 3.2).
import { Slider as RadixSlider } from "radix-ui";
import { useId } from "react";

export function Slider({ label, valueText, value, min, max, step, thumbLabels, thumbValueText, onChange, hint }: {
  label: string;
  /** What the current value means in words, for example "All" or "10% to 40%". */
  valueText: string;
  value: number[];
  min: number;
  max: number;
  step: number;
  /**
   * One accessible name per thumb that still makes sense on its own, for example
   * ["Lowest acceptance rate", "Highest acceptance rate"]. Never only "Minimum".
   */
  thumbLabels: string[];
  /** What one thumb's value means, for example 20 -> "20%". Read out by screen readers. */
  thumbValueText: (value: number) => string;
  onChange: (value: number[]) => void;
  /** Shown under the slider, for example why some universities are hidden. */
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-3" role="group" aria-labelledby={id}>
      <div className="flex items-baseline justify-between gap-3">
        <span id={id} className="text-sm font-medium text-muted">{label}</span>
        <span className="text-sm font-medium text-navy tabular-nums">{valueText}</span>
      </div>
      <RadixSlider.Root
        value={value}
        min={min}
        max={max}
        step={step}
        minStepsBetweenThumbs={0}
        onValueChange={onChange}
        // 44 px tall to touch; the negative margin keeps the old 20 px in the layout.
        className="relative -my-3 flex h-11 w-full touch-none items-center select-none"
      >
        <RadixSlider.Track className="relative h-2 grow overflow-hidden rounded-full bg-field-line">
          <RadixSlider.Range className="absolute h-full rounded-full bg-blue" />
        </RadixSlider.Track>
        {value.map((thumb, i) => (
          <RadixSlider.Thumb
            key={i}
            aria-label={thumbLabels[i] ?? label}
            aria-valuetext={thumbValueText(thumb)}
            // The thumb looks 20 px wide; an invisible ring around it makes a 44 px tap area.
            className="relative block size-5 cursor-grab rounded-full before:absolute before:-inset-3 before:rounded-full border-2 border-blue bg-card shadow-md shadow-navy/15 transition-shadow duration-150 hover:shadow-lg active:cursor-grabbing"
          />
        ))}
      </RadixSlider.Root>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
}
