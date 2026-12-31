import { cn } from "@krizaka/ui/cn";

/** The triangle that says « play ». */
export function PlayMark({ className }: Readonly<{ className: string }>) {
  return (
    <svg aria-hidden viewBox="0 0 12 14" className={cn("fill-current", className)}>
      <path d="M0 0v14l12-7z" />
    </svg>
  );
}
