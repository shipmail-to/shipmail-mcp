import { z } from "zod/v4";

export const CORNER_STYLES = ["round", "soft", "square"] as const;
export type CornerStyle = (typeof CORNER_STYLES)[number];

export const SITE_FONT_IDS = [
  "system",
  "host-grotesk",
  "inter",
  "geist",
  "instrument-sans",
  "source-serif",
  "newsreader",
  "lora",
  "fraunces",
  "jetbrains-mono",
] as const;
export type SiteFontId = (typeof SITE_FONT_IDS)[number];

export function isSafeNewsletterImageSrc(value: string): boolean {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:";
  } catch {
    return false;
  }
}

const ALIGNMENTS = ["left", "center", "right"] as const;
export const newsletterDesignHexSchema = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const color = z.object({
  light: newsletterDesignHexSchema,
  dark: newsletterDesignHexSchema.nullable().default(null),
});

export const newsletterDesignSchema = z.object({
  brand: z.object({
    logoUrl: z.string().trim().max(2048).refine(isSafeNewsletterImageSrc).nullable(),
    logoWidth: z.number().int().min(16).max(320),
    name: z.string().trim().max(200),
  }),
  colors: z.object({
    accent: color,
    text: color,
    muted: color,
    background: color,
    surface: color,
    border: color,
  }),
  type: z.object({
    headingFont: z.enum(SITE_FONT_IDS),
    bodyFont: z.enum(SITE_FONT_IDS),
    baseSize: z.literal([15, 16, 17]),
    headingScale: z.enum(["small", "medium", "large"]),
    headingWeight: z.literal([400, 600, 700]),
    headingCase: z.enum(["as-written", "uppercase"]),
    headingColor: z.enum(["text", "muted", "accent"]),
  }),
  shape: z.object({
    corners: z.enum(CORNER_STYLES),
    borderWeight: z.enum(["hairline", "heavy"]),
    contentWidth: z.literal([600, 640]),
    contentCard: z.boolean(),
    spacingDensity: z.enum(["compact", "comfortable", "spacious"]),
  }),
  components: z.object({
    buttonStyle: z.enum(["filled", "outline", "pill"]),
    buttonColor: z.enum(["accent", "text"]),
    dividerStyle: z.enum(["solid", "dashed", "dotted"]),
    imageCorners: z.enum(CORNER_STYLES),
    linkUnderline: z.boolean(),
  }),
  header: z.object({
    style: z.enum(["none", "logo", "logo-and-name", "name-only"]),
    align: z.enum(ALIGNMENTS),
    background: z.enum(["none", "accent"]),
    showIssueDate: z.boolean(),
  }),
  footer: z.object({
    align: z.enum(ALIGNMENTS),
    socialLinks: z.boolean(),
    textColor: z.enum(["text", "muted", "accent"]),
  }),
  darkMode: z.boolean(),
});

export type NewsletterDesign = z.infer<typeof newsletterDesignSchema>;
export const newsletterDesignPublishSchema = z.object({
  expected_draft: newsletterDesignSchema,
});

export const newsletterDesignStateSchema = z.object({
  object: z.literal("newsletter_design"),
  audience_id: z.string(),
  draft: newsletterDesignSchema,
  published_version_id: z.string().nullable(),
  published: newsletterDesignSchema.nullable(),
});

export type NewsletterDesignStateResponse = z.infer<typeof newsletterDesignStateSchema>;
