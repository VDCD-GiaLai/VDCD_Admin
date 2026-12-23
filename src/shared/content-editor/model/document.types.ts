import type {
  BlockSpacing,
  HeadingBlock,
  ParagraphBlock,
  ImageBlock,
  ListItem,
  ListType,
  ListStyle,
  ListFontWeight,
  ListLevelStyle,
  ListStyleConfig,
  ListBlock,
  SectionChildBlock,
  SectionBlock,
  CtaBlock,
  CtaButtonItem,
  CtaAlign,
  CtaShape,
  CtaVariant,
  CtaLayout,
  SlideDetailBlogBlock,
  HeroPlacement,
  HeroMeta,
  SlideDetailBlogContent,
  WidgetBlock,
  WidgetItem,
  WidgetColor,
} from "@/types/slide-detail-blog";

export { getCtaButtons, WIDGET_VARIANTS, WIDGET_COLORS } from "@/types/slide-detail-blog";

export type {
  BlockSpacing,
  HeadingBlock,
  ParagraphBlock,
  ImageBlock,
  ListItem,
  ListType,
  ListStyle,
  ListFontWeight,
  ListLevelStyle,
  ListStyleConfig,
  ListBlock,
  SectionChildBlock,
  SectionBlock,
  CtaBlock,
  CtaButtonItem,
  CtaAlign,
  CtaShape,
  CtaVariant,
  CtaLayout,
  HeroPlacement,
  HeroMeta,
  WidgetBlock,
  WidgetItem,
  WidgetColor,
};

export interface QuoteBlock {
  id: string;
  type: "quote";
  text: string;
  author?: string | null;
  citation?: string | null;
  fontSize?: number;
  spacing?: BlockSpacing;
}

export interface HighlightBlock {
  id: string;
  type: "highlight";
  text: string;
  style?: string;
  fontSize?: number;
  spacing?: BlockSpacing;
}

/** Unified ContentBlock union type for all rich document models */
export type ContentBlock = SlideDetailBlogBlock | QuoteBlock | HighlightBlock;

/** Generic unified alias for ContentBlock */
export type Block = ContentBlock;
export type DocumentBlock = ContentBlock;

/** Base block interface */
export interface BaseBlock {
  id: string;
  type: string;
  spacing?: BlockSpacing;
}

/** Unified DocumentContent root structure */
export type DocumentContent = SlideDetailBlogContent;

/** Generic unified aliases for DocumentContent */
export type Document = DocumentContent;
export type ContentDocument = DocumentContent;
export type BlogDocument = DocumentContent;

/** Responsive preview viewport mode for Read-only and Visual editors */
export type ViewportMode = "desktop" | "tablet" | "mobile";
