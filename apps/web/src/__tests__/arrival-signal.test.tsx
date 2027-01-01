/** @jest-environment jsdom */
import { render } from "@testing-library/react";

import { ArrivalSignal } from "../../public-build/ArrivalSignal";

const mockSignal = jest.fn();
// virtual: the package exposes its entries under the `import` condition only, which Jest's resolver does not read
jest.mock("@krizaka/visits/arrival", () => ({ signalArrival: (...args: unknown[]) => mockSignal(...args) }), {
  virtual: true,
});

describe("the arrival on www.sovkora.com", () => {
  it("is signalled through the family's module, once, for this site's public address", () => {
    const { rerender, container } = render(<ArrivalSignal />);
    rerender(<ArrivalSignal />);
    expect(mockSignal.mock.calls).toEqual([["www.sovkora.com", expect.any(Date)]]);
    expect(container.innerHTML).toBe("");
  });
});
