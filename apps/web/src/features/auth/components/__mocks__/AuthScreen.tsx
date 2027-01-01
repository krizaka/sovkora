import type { ReactNode } from "react";

/** A bare screen for the tests of the pages that sit inside it: its title, its content and its footer, no chrome. */
export function AuthScreen({
  title,
  footer,
  children,
}: Readonly<{ title?: string; footer?: ReactNode; children: ReactNode }>) {
  return (
    <main>
      {title ? <h1>{title}</h1> : null}
      {children}
      {footer}
    </main>
  );
}
