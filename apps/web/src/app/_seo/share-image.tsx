import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/app/_seo/seo";

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

/** The picture of a shared link: the name on Sovkora's orange, one line, and the address it was drawn for. */
export function shareImage(description: string, host: string) {
  return new ImageResponse(
    <div tw="flex flex-col justify-center w-full h-full p-20 text-white bg-[#0c0a09]">
      <div tw="flex text-8xl font-black">
        {SITE_NAME.toUpperCase()}
        <span tw="text-[#fb923c]">.</span>
      </div>
      <div tw="mt-6 text-4xl font-semibold leading-tight">{description}</div>
      <div tw="mt-auto text-2xl text-[#a1a1aa]">{`${host} · A Krizaka product`}</div>
    </div>,
    SHARE_IMAGE_SIZE,
  );
}
