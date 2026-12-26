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
    // The second brand colour, for bands, buttons and small labels. Without it they use the accent.
    highlight: color.optional(),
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
    buttonColor: z.enum(["accent", "text", "highlight"]),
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

// --- Newsletter website ---------------------------------------------------------------------------

export const SITE_BACKGROUND_PRESETS = ["paper", "white", "cream", "gray"] as const;
export const SITE_LAYOUTS = ["cards", "list", "posts"] as const;
export const SITE_COLOR_MODES = ["auto", "light", "dark"] as const;
export const SITE_HEADING_SIZES = ["large", "medium", "small"] as const;
export const SITE_HEADING_WEIGHTS = ["regular", "semibold", "bold"] as const;
export const SITE_HEADING_COLORS = ["text", "muted", "accent"] as const;
export const SITE_WIDTHS = ["narrow", "wide"] as const;
export const SITE_HEADER_STYLES = ["logo-and-title", "logo-only"] as const;
export const SITE_SIGNUP_NOTE_MAX = 140;
export const SITE_FOOTER_TEXT_MAX = 200;
export const SITE_LINK_PLATFORMS = [
  "website",
  "x",
  "linkedin",
  "instagram",
  "youtube",
  "bluesky",
  "threads",
  "tiktok",
  "github",
  "mastodon",
  "substack",
  "medium",
] as const;
export const SITE_LANGUAGES = [
  "en",
  "fr",
  "es",
  "de",
  "it",
  "pt",
  "nl",
  "sv",
  "da",
  "nb",
  "fi",
  "pl",
  "cs",
  "ro",
  "hu",
  "tr",
  "el",
  "ru",
  "uk",
  "ar",
  "he",
  "hi",
  "ja",
  "ko",
  "zh",
] as const;
export const SITE_ANALYTICS_PROVIDERS = [
  "google_analytics",
  "plausible",
  "fathom",
  "umami",
  "simple_analytics",
  "meta_pixel",
] as const;

const siteHexSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^#[0-9a-f]{6}$/);
const siteAccentSchema = z.union([z.literal("ink"), siteHexSchema]);
const siteImageUrlSchema = z.string().trim().max(2048).refine(isSafeNewsletterImageSrc);

export const newsletterWebsiteDesignSchema = z.object({
  accent: siteAccentSchema.describe("'ink' follows the text colour, or a #rrggbb colour."),
  background: z.union([z.enum(SITE_BACKGROUND_PRESETS), siteHexSchema]),
  heading_font: z.enum(SITE_FONT_IDS),
  body_font: z.enum(SITE_FONT_IDS),
  heading_size: z.enum(SITE_HEADING_SIZES),
  heading_weight: z.enum(SITE_HEADING_WEIGHTS),
  heading_color: z.enum(SITE_HEADING_COLORS),
  corners: z.enum(CORNER_STYLES),
  width: z.enum(SITE_WIDTHS),
  layout: z
    .enum(SITE_LAYOUTS)
    .describe("Home page: cover cards, a plain list, or whole issues one after another."),
  color_mode: z.enum(SITE_COLOR_MODES),
  dark_background: siteHexSchema.nullable(),
  dark_accent: siteAccentSchema.nullable(),
  reader_mode_switch: z.boolean(),
  header_style: z.enum(SITE_HEADER_STYLES),
  nav_archive: z.boolean(),
  nav_about: z.boolean(),
  nav_rss: z.boolean(),
  logo_url: siteImageUrlSchema.nullable(),
  show_author_card: z.boolean().describe("Needs an author name, a bio and a photo."),
  show_signup: z.boolean(),
  signup_note: z.string().max(SITE_SIGNUP_NOTE_MAX).describe("Empty: the automatic line."),
  show_signup_note: z.boolean(),
  about_url: z.string().trim().max(2048).nullable(),
  footer_text: z.string().max(SITE_FOOTER_TEXT_MAX).describe("Empty: the copyright line."),
  footer_rss: z.boolean(),
  show_shipmail_badge: z
    .boolean()
    .describe("False hides the badge only while can_hide_shipmail_badge is true."),
});

export const newsletterWebsiteLinkSchema = z.object({
  platform: z.enum(SITE_LINK_PLATFORMS),
  url: z.string().trim().min(1).max(2048).describe("A profile URL, or the handle on the platform."),
  label: z.string().trim().min(1).max(60).optional().describe("For platform website only."),
});

const websiteText = (max: number) => z.string().trim().max(max).nullable();

// Every field is optional: a missing one keeps its value, and null clears it.
export const newsletterWebsiteUpdateSchema = z.strictObject({
  slug: z.string().trim().min(1).max(40).optional(),
  title: websiteText(120).optional(),
  description: websiteText(500).optional(),
  author: z
    .strictObject({
      name: websiteText(120).optional(),
      photo_url: siteImageUrlSchema.nullable().optional(),
      bio: websiteText(1000).optional(),
      links: z
        .array(newsletterWebsiteLinkSchema)
        .max(SITE_LINK_PLATFORMS.length)
        .optional()
        .describe("Replaces every link. One per platform, except website."),
    })
    .optional(),
  language: z.enum(SITE_LANGUAGES).nullable().optional(),
  analytics: z
    .strictObject({
      provider: z.enum(SITE_ANALYTICS_PROVIDERS),
      id: z.string().trim().max(253).nullable().optional(),
    })
    .nullable()
    .optional(),
  pinned_newsletter_id: z.string().trim().min(1).max(80).nullable().optional(),
  design: newsletterWebsiteDesignSchema.partial().strict().optional(),
});
export type NewsletterWebsiteUpdate = z.infer<typeof newsletterWebsiteUpdateSchema>;

export const NEWSLETTER_IMAGE_VIEWS = ["desktop", "phone", "dark"] as const;
export type NewsletterImageView = (typeof NEWSLETTER_IMAGE_VIEWS)[number];

const imageViewsSchema = z.array(z.enum(NEWSLETTER_IMAGE_VIEWS)).min(1).max(3);

export const newsletterWebsitePreviewSchema = z.strictObject({
  changes: newsletterWebsiteUpdateSchema.default({}),
  views: imageViewsSchema.optional().describe("Also return the home page as pictures."),
});

export const newsletterWebsiteDomainSchema = z.strictObject({
  hostname: z.string().trim().min(1).max(253),
});

export const newsletterPreviewImageSchema = z.object({
  view: z.enum(NEWSLETTER_IMAGE_VIEWS),
  // Tall emails come in several parts, numbered from 1, top to bottom.
  part: z.number().int(),
  parts: z.number().int(),
  width: z.number().int(),
  height: z.number().int(),
  mime_type: z.string(),
  data: z.string(),
});
export type NewsletterPreviewImage = z.infer<typeof newsletterPreviewImageSchema>;

export const newsletterPreviewImagesSchema = z.object({
  object: z.literal("newsletter_preview_images"),
  images: z.array(newsletterPreviewImageSchema),
  // True when the page is taller than the pictures show.
  truncated: z.boolean(),
});
export type NewsletterPreviewImages = z.infer<typeof newsletterPreviewImagesSchema>;

export const newsletterWebsiteSchema = z.object({
  object: z.literal("newsletter_website"),
  audience_id: z.string(),
  // False: nothing is saved yet, and the values are what a first save starts from.
  saved: z.boolean(),
  published: z.boolean(),
  url: z.string().nullable(),
  slug: z.string(),
  title: z.string().nullable(),
  description: z.string().nullable(),
  author: z.object({
    name: z.string().nullable(),
    photo_url: z.string().nullable(),
    bio: z.string().nullable(),
    links: z.array(
      z.object({ platform: z.enum(SITE_LINK_PLATFORMS), url: z.string(), label: z.string() }),
    ),
  }),
  language: z.string().nullable(),
  analytics: z.object({ provider: z.string(), id: z.string().nullable() }).nullable(),
  pinned_newsletter_id: z.string().nullable(),
  design: newsletterWebsiteDesignSchema,
  // The design fields the published newsletter design sets. Change them through that design.
  design_locked_fields: z.array(z.string()),
  domain: z.object({
    hostname: z.string().nullable(),
    status: z.string().nullable(),
    error: z.string().nullable(),
    cname_target: z.string().nullable(),
    pending: z
      .object({ hostname: z.string(), txt_name: z.string(), txt_value: z.string() })
      .nullable(),
  }),
  public_issue_count: z.number().int(),
  can_hide_shipmail_badge: z.boolean(),
});
export type NewsletterWebsiteResponse = z.infer<typeof newsletterWebsiteSchema>;

export const newsletterWebsitePreviewResultSchema = z.object({
  object: z.literal("newsletter_website_preview"),
  audience_id: z.string(),
  preview_url: z.string(),
  expires_at: z.string(),
  images: z.array(newsletterPreviewImageSchema),
  truncated: z.boolean(),
});

// --- Previews and starting points -----------------------------------------------------------------

export const NEWSLETTER_PRESET_IDS = [
  "classic",
  "modern",
  "editorial",
  "brutalist",
  "minimal",
  "bold",
] as const;

export const newsletterDesignPreviewSchema = z.strictObject({
  design: newsletterDesignSchema.optional().describe("Missing: the saved draft design."),
  layout: z
    .enum(NEWSLETTER_PRESET_IDS)
    .default("modern")
    .describe("Which sample content to show. It does not change the design."),
  views: imageViewsSchema.optional().describe("Also return the sample email as pictures."),
});

export const newsletterDesignPreviewResultSchema = z.object({
  object: z.literal("newsletter_design_preview"),
  audience_id: z.string(),
  html: z.string(),
  images: z.array(newsletterPreviewImageSchema),
  truncated: z.boolean(),
});

export const newsletterPreviewImagesRequestSchema = z.strictObject({
  views: imageViewsSchema.default(["desktop"]),
  design: newsletterDesignSchema.optional(),
});

export const NEWSLETTER_STARTING_POINT_KINDS = [
  "designs",
  "layouts",
  "templates",
  "sections",
] as const;

export const newsletterStartingPointSchema = z.object({
  object: z.literal("newsletter_starting_point"),
  kind: z.enum(NEWSLETTER_STARTING_POINT_KINDS),
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  // The type of each block, in order. Null for a design.
  block_types: z.array(z.string()).nullable(),
  // Filled only when one starting point is asked for by its id.
  blocks: z.array(z.record(z.string(), z.unknown())).nullable(),
  design: newsletterDesignSchema.nullable(),
});
export type NewsletterStartingPoint = z.infer<typeof newsletterStartingPointSchema>;

// --- Named authors --------------------------------------------------------------------------------

export const newsletterAuthorCreateSchema = z.strictObject({
  name: z.string().trim().min(1).max(120),
  photo_url: siteImageUrlSchema.nullable().optional(),
  show_in_email: z.boolean().optional(),
  show_on_web: z.boolean().optional(),
  reply_to_mailbox_id: z.string().trim().min(1).max(80).nullable().optional(),
});
export const newsletterAuthorUpdateSchema = newsletterAuthorCreateSchema.partial();

export const newsletterAuthorSchema = z.object({
  object: z.literal("newsletter_author"),
  id: z.string(),
  audience_id: z.string(),
  name: z.string(),
  photo_url: z.string().nullable(),
  show_in_email: z.boolean(),
  show_on_web: z.boolean(),
  reply_to_mailbox_id: z.string().nullable(),
});
export type NewsletterAuthorResponse = z.infer<typeof newsletterAuthorSchema>;
