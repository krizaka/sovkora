/** @jest-environment node */
import { LANGS } from "@/core/clips/clips";
import { desktop } from "@/core/context/translations.desktop";

/** Every message item with words gets a video in the manifest, so the guard covers captions no recording lists yet. */
const captionedIds = Object.entries(desktop.en.videos.items)
  .filter(([, item]) => item?.cues)
  .map(([id]) => id);

jest.mock("@/../content/app-videos.json", () => {
  const { desktop: messages } = jest.requireActual("@/core/context/translations.desktop");
  const ids = Object.entries(messages.en.videos.items)
    .filter(([, item]) => (item as { cues?: unknown })?.cues)
    .map(([id]) => id);
  return {
    cdn: "https://cdn.example",
    videos: ids.map((id: string) => {
      const [platform, ...flow] = id.split("-");
      return {
        platform,
        flow: flow.join("-"),
        seconds: 30,
        capturedAt: "2026-12-01T00:00:00Z",
        files: { webm: `${id}.webm`, mp4: `${id}.mp4`, poster: `${id}.jpg` },
      };
    }),
  };
});

import { GET } from "@/app/desktop/videos/captions/[id]/[lang]/route";

/** krizaka-internal#6329 (sovkora#862): the Mac film's captions said « {brand} for Mac opens… »: the cues never met withBrand. */
describe("the captions of every app video", () => {
  it("covers at least one captioned video", () => {
    expect(captionedIds.length).toBeGreaterThan(0);
  });

  for (const id of captionedIds) {
    for (const lang of LANGS) {
      it(`${id}/${lang} carry no {brand} placeholder`, async () => {
        const response = await GET(new Request("http://x"), { params: Promise.resolve({ id, lang }) });
        expect(response.status).toBe(200);
        expect(await response.text()).not.toContain("{brand}");
      });
    }
  }
});
