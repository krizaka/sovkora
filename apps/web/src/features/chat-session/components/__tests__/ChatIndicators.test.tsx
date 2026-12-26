import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { translations } from "@/core/context/translations";
import { ChatIndicators } from "@/features/chat-session/components/ChatIndicators";

const t = translations.en;
const FILE = { assetId: "a1", name: "plan.png" };

describe("ChatIndicators — the staged attachment above the composer", () => {
  it("shows nothing when nothing is staged", () => {
    const { container } = render(
      <ChatIndicators attachment={null} isUploadingAttachment={false} onClearAttachment={jest.fn()} t={t} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("the chip arrives when the upload ends, and its button clears it", () => {
    const onClear = jest.fn();
    const chips = (attachment: typeof FILE | null) => (
      <ChatIndicators attachment={attachment} isUploadingAttachment={!attachment} onClearAttachment={onClear} t={t} />
    );
    const { rerender } = render(chips(null));
    expect(screen.getByText(t.chat.uploadingFile)).toBeInTheDocument();

    rerender(chips(FILE));
    expect(screen.queryByText(t.chat.uploadingFile)).not.toBeInTheDocument();
    expect(screen.getByRole("article")).toHaveAttribute("data-kz-arrive");
    fireEvent.click(screen.getByRole("button", { name: t.chat.clear }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
