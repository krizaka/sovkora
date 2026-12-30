import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { translations, type Locale } from "@/core/context/translations";
import { DocsHub } from "@/features/docs/components/DocsHub";

const mockLocale: Locale = "en";
jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: translations[mockLocale], locale: mockLocale, setLocale: jest.fn() }),
}));

jest.mock("@/features/docs/components/DocsSearch", () => ({ DocsSearch: () => null }));

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({ matches: query.includes("reduce"), media: query, addEventListener: () => {} }),
  });
});

describe("the docs hub", () => {
  it("announces no pack, no install and no code block", () => {
    const { container } = render(<DocsHub index={[]} journeys={[]} popular={[]} />);
    expect(screen.queryByRole("link", { name: /pack/i })).toBeNull();
    expect(container.querySelector("pre")).toBeNull();
    expect(container).not.toHaveTextContent(/install/i);
  });

  it("shows no hub recording while the registry gives it none: the studio run shows credits (krizaka-internal#7446)", () => {
    render(<DocsHub index={[]} journeys={[]} popular={[]} />);
    expect(screen.queryByTestId("docs-media")).toBeNull();
    expect(screen.queryByTestId("clip-phone-studio")).toBeNull();
  });
});
