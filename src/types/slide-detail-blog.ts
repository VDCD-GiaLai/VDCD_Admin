import type { Slide } from "./slide";
import type { SidebarConfig } from "./sidebar-config";

// ─── Block Spacing ───────────────────────────────────────────

/** Optional spacing metadata for visual editor. Backward-compatible: omitted = default CSS spacing. */
export interface BlockSpacing {
  marginTop?: number;
  marginBottom?: number;
}

/** Standard Base Block interface */
export interface BaseBlock {
  id: string;
  type: string;
  spacing?: BlockSpacing;
}

// ─── Block Types ─────────────────────────────────────────────

export interface HeadingBlock {
  id: string;
  type: "heading";
  level: 1 | 2 | 3 | 4 | 5 | 6;
  text: string;
  fontSize?: number;
  lineHeight?: number;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  padding?: number;
  textAlign?: "left" | "center" | "right" | "justify";
  spacing?: BlockSpacing;
}

export interface ParagraphBlock {
  id: string;
  type: "paragraph";
  text: string;
  fontSize?: number;
  lineHeight?: number;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  padding?: number;
  indent?: number;
  textAlign?: "left" | "center" | "right" | "justify";
  spacing?: BlockSpacing;
}

export interface ImageBlock {
  id: string;
  type: "image";
  url: string;
  fileId?: string | null;
  alt?: string;
  caption?: string | null;
  /** Layout: 1 ảnh đơn (mặc định) hoặc 2 ảnh song song */
  layout?: "single" | "dual";
  secondaryUrl?: string | null;
  secondaryFileId?: string | null;
  secondaryAlt?: string;
  secondaryCaption?: string | null;
  aspectRatio?: string | null;
  spacing?: BlockSpacing;
}

export interface ListItem {
  id: string;
  content: string;
  text?: string;
  children: ListItem[];
  checked?: boolean;
}

export type ListType = "bullet" | "ordered" | "checklist";

export type ListStyle =
  | "disc"
  | "circle"
  | "square"
  | "decimal"
  | "lower-alpha"
  | "upper-alpha"
  | "lower-roman"
  | "upper-roman"
  | "checklist";

export type ListFontWeight = "normal" | "medium" | "semibold" | "bold";

export interface ListLevelStyle {
  marker?: ListStyle;
  fontSize?: number;
  fontWeight?: ListFontWeight;
  color?: string;
  itemSpacing?: number;
}

export interface ListStyleConfig {
  marker?: ListStyle;
  fontFamily?: string;
  fontSize?: number;
  fontWeight?: ListFontWeight;
  color?: string;
  lineHeight?: number;
  itemSpacing?: number;
  indentation?: number;
  backgroundColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  padding?: number;
  levelStyles?: Record<number, ListLevelStyle>;
}

export interface ListBlock {
  id: string;
  type: "list";
  items: ListItem[];
  listType?: ListType;
  listStyle?: ListStyle;
  fontSize?: number;
  lineHeight?: number;
  itemSpacing?: number;
  style?: ListStyleConfig;
  spacing?: BlockSpacing;
}

export type SectionChildBlock =
  | HeadingBlock
  | ParagraphBlock
  | ImageBlock
  | ListBlock;

export interface SectionBlock {
  id: string;
  type: "section";
  number: string;
  title: string;
  children: SectionChildBlock[];
  spacing?: BlockSpacing;
}

export type CtaAlign = "center" | "between" | "start" | "end";
export type CtaShape = "square" | "pill";
export type CtaVariant = "solid" | "outline";
export type CtaLayout = "flex" | "between";

export interface CtaButtonItem {
  id: string;
  label: string;
  url: string;
  variant?: CtaVariant;
}

export interface CtaBlock {
  id: string;
  type: "cta";
  label?: string;
  url?: string;
  secondaryLabel?: string;
  secondaryUrl?: string;
  items?: CtaButtonItem[];
  layout?: CtaLayout;
  align?: CtaAlign;
  gap?: number;
  shape?: CtaShape;
  variant?: CtaVariant;
  fontSize?: number;
  spacing?: BlockSpacing;
}

export function getCtaButtons(block: CtaBlock): CtaButtonItem[] {
  if (block.items && Array.isArray(block.items) && block.items.length > 0) {
    return block.items;
  }
  const buttons: CtaButtonItem[] = [];
  if (block.label || block.url) {
    buttons.push({
      id: "btn_1",
      label: block.label || "Nút Call to Action",
      url: block.url || "#",
      variant: "solid",
    });
  }
  if (block.secondaryLabel) {
    buttons.push({
      id: "btn_2",
      label: block.secondaryLabel,
      url: block.secondaryUrl || "#",
      variant: block.variant || "outline",
    });
  }
  return buttons.length > 0
    ? buttons
    : [{ id: "btn_1", label: "Nút Call to Action", url: "#", variant: "solid" }];
}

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

export const WIDGET_VARIANTS = [
  "list", "grid", "spot", "steps", "cover", "slide", "compact", "zigzag",
] as const;
export const WIDGET_COLORS = [
  "red", "orange", "yellow", "green", "teal", "blue",
  "navy", "purple", "pink", "gray", "black",
] as const;
export type WidgetColor = (typeof WIDGET_COLORS)[number];

export interface WidgetItem {
  id: string;
  title: string;
  description?: string;
  url: string;
  imageUrl?: string;
}

export interface WidgetBlock {
  id: string;
  type: "widget";
  kicker?: string;
  title?: string;
  variant: (typeof WIDGET_VARIANTS)[number];
  /** "white" | "none" | WidgetColor | mã #rrggbb */
  background: string;
  tone: "light" | "solid";
  accent: WidgetColor;
  radius: "soft" | "square";
  showImage: boolean;
  columns: number;
  /** Không có = canh trái */
  align?: "left" | "center";
  items: WidgetItem[];
  spacing?: BlockSpacing;
}

export interface OrderedListBlock extends Omit<ListBlock, "type"> {
  type: "ordered_list";
}

export interface TableBlock {
  id: string;
  type: "table";
  /** text là HTML nội dòng */
  rows: { text: string; header?: boolean }[][];
  spacing?: BlockSpacing;
}

export type SlideDetailBlogBlock =
  | HeadingBlock
  | ParagraphBlock
  | ImageBlock
  | ListBlock
  | OrderedListBlock
  | SectionBlock
  | CtaBlock
  | QuoteBlock
  | HighlightBlock
  | WidgetBlock
  | TableBlock;


export type HeroPlacement = "above_title" | "between_title_desc" | "below_desc";

/** Hero image display metadata — stored inside content JSON, no DB migration needed. */
export interface HeroMeta {
  /** Placement of the hero image relative to title & description */
  placement?: HeroPlacement;
  /** CSS object-position value (e.g., 'top', 'center', 'bottom') */
  position?: "top" | "center" | "bottom";
  /** Caption displayed below the hero image */
  caption?: string;
  /** Chỉ dùng làm ảnh đại diện Thumbnail (ẩn khỏi thân bài viết) */
  hideInContent?: boolean;
  /** Thu gọn/ẩn xem trước ảnh bìa trong trình soạn thảo */
  collapsedInEditor?: boolean;
}

export interface SlideDetailBlogContent {
  version: number;
  blocks: SlideDetailBlogBlock[];
  heroMeta?: HeroMeta;
  sidebarConfig?: SidebarConfig | Record<string, unknown> | null | unknown;
}

/** Generic unified aliases for SlideDetailBlogBlock & SlideDetailBlogContent */
export type Block = SlideDetailBlogBlock;
export type ContentBlock = SlideDetailBlogBlock;
export type Document = SlideDetailBlogContent;
export type DocumentContent = SlideDetailBlogContent;
export type ContentDocument = SlideDetailBlogContent;
export type BlogDocument = SlideDetailBlogContent;

// ─── Entity Definitions ──────────────────────────────────────

export interface SlideDetailBlog {
  id: string;
  slideId: string;
  title: string;
  subtitle: string | null;
  slug: string;
  excerpt: string | null;
  heroImageUrl: string | null;
  heroImageFileId: string | null;
  seoTitle: string | null;
  metaDescription: string | null;
  content: SlideDetailBlogContent;
  sidebarConfig?: SidebarConfig | null;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  slide?: Slide;
}

/**
 * Item in the paginated list returned by GET /slide-detail-blogs/all.
 * Notice: excludes `content` for performance optimization.
 */
export interface SlideDetailBlogListItem {
  id: string;
  slideId: string;
  title: string;
  subtitle: string | null;
  slug: string;
  excerpt: string | null;
  heroImageUrl: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  slide?: {
    id: string;
    title: string;
    imageUrl?: string;
  };
}

export interface SlideDetailBlogFilters {
  page?: number;
  limit?: number;
  search?: string;
  isPublished?: boolean | "";
}
