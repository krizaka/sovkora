import { cn } from "@krizaka/ui/cn";

/** Whole sentences, each on its hairline. `large` for a section that is only its sentences. */
export function RuledLines({ lines, large = false }: Readonly<{ lines: readonly string[]; large?: boolean }>) {
  return (
    <ul className="m-0 list-none border-b border-border-default p-0">
      {lines.map((line) => (
        <li
          key={line}
          className={cn(
            "text-pretty border-t border-border-default text-fg",
            large ? "public-home-lines py-6" : "py-3.5 text-body-lg",
          )}
        >
          {line}
        </li>
      ))}
    </ul>
  );
}
