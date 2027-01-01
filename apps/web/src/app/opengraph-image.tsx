import { SITE_DESCRIPTION, SITE_URL } from "@/app/_seo/seo";
import { SHARE_IMAGE_SIZE, shareImage } from "@/app/_seo/share-image";

export { SITE_TITLE as alt } from "@/app/_seo/seo";
export const size = SHARE_IMAGE_SIZE;
export const contentType = "image/png";

/** The social preview of every page of the dev app. */
export default function OpengraphImage() {
  return shareImage(SITE_DESCRIPTION, new URL(SITE_URL).host);
}
