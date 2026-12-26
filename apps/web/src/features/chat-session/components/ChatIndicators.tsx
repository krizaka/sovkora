"use client";

import React from "react";
import { Icon } from "@krizaka/orazaka-design-system";
import type { TranslationDictionary } from "@/core/context/LocaleContext";

import { Button } from "@krizaka/ui/button";
import { cn } from "@krizaka/ui/cn";

interface ChatIndicatorProps {
  attachment: { assetId: string; name: string } | null;
  isUploadingAttachment: boolean;
  onClearAttachment: () => void;
  t: TranslationDictionary;
}

const CHIP_BASE = "inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-sm text-xs font-semibold border";

/**
 * Context chip above the composer for the staged attachment (the selected capability is shown by the mode selector in
 * the composer itself). It arrives once, with the library's motion (`data-kz-arrive`), which rests under reduced
 * motion. Icons come from the shared registry (no emoji).
 */
export const ChatIndicators: React.FC<ChatIndicatorProps> = ({
  attachment,
  isUploadingAttachment,
  onClearAttachment,
  t,
}) => {
  const hasContent = attachment || isUploadingAttachment;
  if (!hasContent) return null;

  return (
    <section
      data-kz-arrival="fade"
      className="flex flex-wrap items-center gap-2 px-1 border-b border-border-subtle pb-2 mb-1"
    >
      {attachment && (
        <article data-kz-arrive className={cn(CHIP_BASE, "bg-success/10 text-success border-success/20")}>
          <Icon name="attach" size={14} />
          <span className="max-w-[180px] truncate">{attachment.name}</span>
          <Button
            variant="ghost"
            shape="pill"
            onClick={onClearAttachment}
            aria-label={t.chat.clear}
            className="h-4 w-4 p-0 text-inherit hover:bg-success/20 hover:text-inherit"
          >
            <Icon name="close" size={12} />
          </Button>
        </article>
      )}
      {isUploadingAttachment && (
        <span data-kz-arrive className="text-xs text-fg-muted px-1">
          {t.chat.uploadingFile}
        </span>
      )}
    </section>
  );
};
