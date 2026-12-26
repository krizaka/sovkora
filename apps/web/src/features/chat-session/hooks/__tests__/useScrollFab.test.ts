import { act, renderHook } from "@testing-library/react";
import { mockMotionAllowed, mockReducedMotion } from "@/__tests__/helpers/reduced-motion";
import { useScrollFab } from "@/features/chat-session/hooks/useScrollFab";

/** A conversation still being read: it has no end yet. `behaviors` says how each scroll to the end was asked for. */
function conversation() {
  const behaviors: (ScrollBehavior | undefined)[] = [];
  const end = Object.assign(document.createElement("div"), {
    scrollIntoView: (options: ScrollIntoViewOptions) => behaviors.push(options.behavior),
  });
  const { result, rerender } = renderHook(({ id, messages }) => useScrollFab(id, [messages]), {
    initialProps: { id: "c1", messages: 0 },
  });
  /** The conversation on screen now holds this many messages, so its end exists. */
  const show = (id: string, messages: number) => {
    result.current.messagesEndRef.current = end;
    rerender({ id, messages });
  };
  return { behaviors, show, pressTheButton: () => act(() => result.current.scrollToBottom()) };
}

describe("useScrollFab: how the conversation goes to its end (krizaka-internal#8355)", () => {
  it("opens the history at its end without a glide, then glides to each new message", () => {
    mockMotionAllowed();
    const { behaviors, show } = conversation();
    expect(behaviors).toEqual([]);
    show("c1", 8);
    expect(behaviors).toEqual(["auto"]);
    show("c1", 9);
    expect(behaviors).toEqual(["auto", "smooth"]);
  });

  it("opens another conversation at its end without a glide, even when its messages are already read", () => {
    mockMotionAllowed();
    const { behaviors, show } = conversation();
    show("c1", 8);
    show("c2", 8);
    show("c1", 8);
    expect(behaviors).toEqual(["auto", "auto", "auto"]);
  });

  it("the button glides to the end", () => {
    mockMotionAllowed();
    const { behaviors, show, pressTheButton } = conversation();
    show("c1", 8);
    pressTheButton();
    expect(behaviors).toEqual(["auto", "smooth"]);
  });

  it("never glides under reduced motion: not to a new message, not from the button", () => {
    mockReducedMotion();
    const { behaviors, show, pressTheButton } = conversation();
    show("c1", 8);
    show("c1", 9);
    pressTheButton();
    expect(behaviors).toEqual(["auto", "auto", "auto"]);
  });
});
