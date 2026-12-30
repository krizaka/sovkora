/**
 * krizaka-internal#8040 — the product turns private in January: no public word names a service, a port, Docker, brew,
 * localhost, a self-hosting page or a link to the code. The privacy page's processors are the one exception (not read here).
 */
import { translations } from "@/core/context/translations";
import { listDocs, readDoc } from "@/features/docs/utils/docs";
import { llmsFullText, llmsText } from "@/app/_seo/seo";

const INTERNALS = new RegExp(
  [
    String.raw`\b(PostgreSQL|Postgres|Redis|RabbitMQ|Ollama|Docker|OrbStack|Colima|brew)\b`,
    String.raw`localhost`,
    String.raw`127\.0\.0\.1`,
    String.raw`\b[a-z]+:\/\/[^\s"']+:\d{4}\b`,
    String.raw`:(8080|8088|5432|6379|5672|11434)\b`,
    String.raw`self-host`,
    String.raw`/docs/(self-hosting|architecture|cli|worker-protocol|measured-runs|packs|api|auth)\b`,
    String.raw`/open-source`,
    String.raw`github\.com/krizaka`,
    String.raw`krizaka/sovkora`,
    String.raw`ghcr\.io`,
    String.raw`orazaka`,
    String.raw`/internal/`,
    String.raw`LocalAI|worker-media|stable-diffusion\.cpp|whisper\.cpp|Spring|Java backend|interceptor|Flyway|Hibernate`,
    String.raw`\b(sovkora|orazaka)-[a-z]+(-[a-z]+)*\b`,
    String.raw`apps/web|workers/media|infra/initdb|docs/_generated`,
    String.raw`source is public`,
    String.raw`code source est public`,
  ].join("|"),
  "i",
);

/**
 * Not read here, on purpose: the terms and the privacy page are legal text (they name the processors and the
 * operator by law), so their words are the legal owner's, not this guard's.
 */
/** The catalogues a visitor of the public site reads (the signed-in app's words are not public). */
const PUBLIC_SECTIONS = ["landing", "publicHome", "pricing", "desktop", "mobile", "catalogue", "docs"] as const;

describe("public words", () => {
  it("no public word names an internal or the code", () => {
    const offenders: string[] = [];
    for (const locale of ["en", "fr"] as const) {
      for (const section of PUBLIC_SECTIONS) {
        const text = JSON.stringify(translations[locale][section]);
        const hit = INTERNALS.exec(text);
        if (hit) offenders.push(`${locale}.${section}: ${hit[0]}`);
      }
    }
    for (const doc of listDocs()) {
      const hit = INTERNALS.exec(readDoc(doc.slug)?.body ?? "");
      if (hit) offenders.push(`docs/${doc.slug}: ${hit[0]}`);
    }
    for (const [name, text] of [
      ["llms.txt", llmsText()],
      ["llms-full.txt", llmsFullText()],
    ] as const) {
      const hit = INTERNALS.exec(text);
      if (hit) offenders.push(`${name}: ${hit[0]}`);
    }
    expect(offenders).toEqual([]);
  });
});
