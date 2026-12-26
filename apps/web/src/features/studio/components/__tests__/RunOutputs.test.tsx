import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { arrivals, restsUnderReducedMotion } from "@/__tests__/helpers/reduced-motion";
import { RunOutputs } from "@/features/studio/components/RunOutputs";

jest.mock("@/core/context/LocaleContext", () => ({
  useTranslation: () => ({ t: jest.requireActual("@/core/context/translations").translations.en, locale: "en" }),
}));

const outputs = [
  { key: "image", label: "Your image", type: "IMAGE", value: "/api/v1/assets/job-1/image.png" },
  { key: "seed", label: "Seed", type: "TEXT", value: "20261103" },
] as const;

const renderOutputs = () => render(<RunOutputs outputs={outputs} />);

describe("RunOutputs — a result whose file is gone", () => {
  it("shows the image while it loads", () => {
    renderOutputs();
    expect(screen.getByAltText("Your image")).toBeInTheDocument();
    expect(screen.queryByText("This result is no longer available")).not.toBeInTheDocument();
  });

  it("says the result is no longer available, instead of a broken image, when the asset 404s", () => {
    renderOutputs();
    fireEvent.error(screen.getByAltText("Your image"));
    expect(screen.getByRole("status")).toHaveTextContent("This result is no longer available");
    expect(screen.queryByAltText("Your image")).not.toBeInTheDocument();
    // The run's facts are still there, and there is nothing left to download.
    expect(screen.getByText("20261103")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /download/i })).not.toBeInTheDocument();
  });
});

describe("RunOutputs — a result arrives once, when it really arrives (krizaka-internal#8355)", () => {
  it("a finished run opens with its results in place: nothing arrives, nothing waits for a scroll", () => {
    const { container } = renderOutputs();
    expect(screen.getByAltText("Your image")).toBeInTheDocument();
    expect(container.querySelectorAll("[data-kz-arrive], [data-reveal]")).toHaveLength(0);
  });

  it("a result that comes while the run is watched arrives, once", () => {
    const { container, rerender } = render(<RunOutputs outputs={[]} />);
    rerender(<RunOutputs outputs={outputs.slice(0, 1)} />);
    expect(arrivals(container)).toHaveLength(1);
    const image = arrivals(container)[0];

    rerender(<RunOutputs outputs={outputs} />);
    expect(arrivals(container)).toHaveLength(2);
    // The first one stays the same element: a new read of the run does not play it again.
    expect(arrivals(container)[0]).toBe(image);
  });

  it("the first result stays visible when a second one comes and changes the grid", () => {
    // Before: the class `kz-in` that MotionObserver had put on the lone card was lost when the card gave up the whole width, and
    // the result was invisible until a reload. Nothing here may depend on a class added from outside React.
    const { container, rerender } = render(<RunOutputs outputs={outputs.slice(0, 1)} />);
    rerender(<RunOutputs outputs={outputs} />);
    expect(container.querySelector("[data-reveal]")).toBeNull();
  });

  it("a result already there when the page opened stays still while the next one arrives", () => {
    const { container, rerender } = render(<RunOutputs outputs={outputs.slice(0, 1)} />);
    rerender(<RunOutputs outputs={outputs} />);
    expect(arrivals(container)).toHaveLength(1);
    expect(arrivals(container)[0]).toHaveTextContent("20261103");
  });

  it("under reduced motion a result that comes is in its final state at once", () => {
    const { container, rerender } = render(<RunOutputs outputs={[]} />);
    rerender(<RunOutputs outputs={outputs} />);
    expect(arrivals(container)).toHaveLength(2);
    expect(arrivals(container).every(restsUnderReducedMotion)).toBe(true);
  });
});
