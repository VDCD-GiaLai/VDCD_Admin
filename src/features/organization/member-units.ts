import type { OrganizationEcosystemMember } from "@/types/organization";

/** Slug bài viết mà thẻ đơn vị thành viên đang trỏ tới (link dạng /solution/<slug>). */
export function getUnitSlug(
  websiteUrl: string | null | undefined,
): string | undefined {
  return websiteUrl?.match(/^\/solution\/([^/?#]+)/)?.[1];
}

/** Các bài thuộc đơn vị thành viên: quản lý ở "Về chúng tôi", không liệt kê ở "Giải pháp". */
export function getUnitSlugs(
  members: OrganizationEcosystemMember[] | null | undefined,
): Set<string> {
  return new Set(
    (members ?? [])
      .map((m) => getUnitSlug(m.websiteUrl))
      .filter((s): s is string => Boolean(s)),
  );
}
