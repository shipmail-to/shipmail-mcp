import type { NewsletterPreviewImage } from "shipmail";

import { MAX_MCP_ATTACHMENT_BYTES } from "./attachment-content.js";
import { ToolOutput } from "./define-tool.js";

type Pictures = {
  readonly images: readonly NewsletterPreviewImage[];
  readonly truncated: boolean;
};

/**
 * A preview with its pictures as image content, which a model sees, and only their sizes as JSON.
 * Pictures past the response limit are left out, and `truncated` says so.
 */
export function withPictures(preview: Pictures): ToolOutput {
  let room = Math.ceil((MAX_MCP_ATTACHMENT_BYTES * 4) / 3);
  const shown: NewsletterPreviewImage[] = [];
  for (const image of preview.images) {
    room -= image.data.length;
    if (room < 0) break;
    shown.push(image);
  }
  return new ToolOutput(
    {
      preview: {
        ...preview,
        images: shown,
        truncated: preview.truncated || shown.length < preview.images.length,
      },
    },
    (result) => ({
      ...result,
      content: [
        ...result.content,
        ...shown.map(({ data, mime_type }) => ({
          type: "image" as const,
          data,
          mimeType: mime_type,
        })),
      ],
    }),
  );
}
