"use client";

import { useEffect, useRef, useState } from "react";
import { useOnScreen } from "@/core/clips/usePlayback";

/** The pace of a quick typist, and the longest a sentence takes, in milliseconds: a long one is typed faster. */
const PER_CHARACTER = 25;
const LONGEST = 1500;

/** Still to come, or the last one typed, that carries the cursor. */
function look(at: number, count: number, total: number) {
  if (at >= count) {
    return "opacity-0";
  }
  return at === count - 1 && count < total ? "public-home-cursor" : undefined;
}

/**
 * A sentence typed once, when it is reached, under a thin cursor that leaves with the last character. The whole sentence keeps its place
 * from the start, so nothing moves around it, and a screen reader has it whole. Not for reduced motion: the caller writes it plainly.
 */
export function TypedSentence({ text, onTyped }: Readonly<{ text: string; onTyped: () => void }>) {
  const characters = [...text].map((character, place) => ({ character, place }));
  const sentence = useRef<HTMLSpanElement>(null);
  const isOnScreen = useOnScreen(sentence);
  const [hasStarted, setHasStarted] = useState(false);
  const [count, setCount] = useState(0);
  if (isOnScreen && !hasStarted) {
    setHasStarted(true);
  }
  useEffect(() => {
    if (!hasStarted) {
      return;
    }
    const length = Math.min(LONGEST, text.length * PER_CHARACTER);
    const start = performance.now();
    let frame = requestAnimationFrame(function type(now) {
      const typed = Math.min(text.length, Math.ceil(((now - start) / length) * text.length));
      setCount(typed);
      if (typed < text.length) {
        frame = requestAnimationFrame(type);
      } else {
        onTyped();
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [hasStarted, text, onTyped]);
  return (
    <span ref={sentence}>
      <span className="sr-only">{text}</span>
      <span aria-hidden data-typed={count}>
        {/* Each character has its own place from the start: a word cut in two while it is typed could change lines. */}
        {characters.map(({ character, place }) => (
          <span key={place} className={look(place, count, characters.length)}>
            {character}
          </span>
        ))}
      </span>
    </span>
  );
}
