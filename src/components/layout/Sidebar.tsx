"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSidebarStore } from "@/stores/sidebar-store";
import type { AdminRole } from "@/types/auth";
import Image from "next/image";
import { useBlogPosts } from "@/features/blog/api";
import { blogStatus } from "@/features/blog/status";

// ─── Menu structure ─────────────────────────────────────────

export interface MenuSingleItem {
  label: string;
  href: string;
  /** Roles that can see this menu item. Empty = all roles. */
  roles?: AdminRole[];
  icon: React.ReactNode;
  type?: "item";
  /** Cho phép ẩn tạm thời khỏi navigation menu mà không cần xóa cấu hình */
  hidden?: boolean;
}

export interface MenuSubItem {
  label: string;
  href: string;
  roles?: AdminRole[];
  hidden?: boolean;
}

export interface MenuSectionChild {
  label: string;
  href: string;
  roles?: AdminRole[];
  icon: React.ReactNode;
  /** Cho phép ẩn tạm thời khỏi navigation menu mà không cần xóa cấu hình */
  hidden?: boolean;
  /** Route khác cũng làm mục này sáng lên (vd trang gộp dạng tab) */
  activePaths?: string[];
  /** Submenu con xổ xuống (accordion) */
  subItems?: MenuSubItem[];
}

export interface MenuSectionItem {
  label: string;
  type: "section";
  /** Roles that can see this section. Empty = all roles. */
  roles?: AdminRole[];
  children: MenuSectionChild[];
}

export type MenuItem = MenuSingleItem | MenuSectionItem;

const MENU_ITEMS: MenuItem[] = [
  // 1. Dashboard - luôn ở đầu
  {
    label: "Dashboard",
    href: "/",
    roles: [],
    icon: <DashboardIcon />,
  },

  // 2. THEO MENU WEBSITE
  {
    label: "Theo menu website",
    type: "section",
    children: [
      {
        label: "Về chúng tôi",
        href: "/organization",
        roles: ["superadmin", "editor"],
        icon: <BuildingIcon />,
      },
      {
        label: "Giải pháp",
        href: "/solutions",
        roles: ["superadmin", "editor"],
        icon: <LightbulbIcon />,
        subItems: [
          {
            label: "1. Hoạt động",
            href: "/programs",
            roles: ["superadmin", "editor"],
          },
          {
            label: "2. Giải pháp",
            href: "/solutions",
            roles: ["superadmin", "editor"],
          },
        ],
      },
      {
        label: "Dự án",
        href: "/projects",
        roles: ["superadmin", "editor"],
        icon: <BriefcaseIcon />,
      },
      {
        label: "Tin tức",
        href: "/articles",
        roles: ["superadmin", "editor"],
        icon: <FileTextIcon />,
      },
      {
        label: "Tuyển dụng",
        href: "/jobs",
        roles: ["superadmin", "editor"],
        icon: <UsersIcon />,
        activePaths: ["/leads"],
      },
      {
        // Viewer không quản lý tin tuyển dụng, chỉ xem ứng viên
        label: "Tuyển dụng",
        href: "/leads",
        roles: ["viewer"],
        icon: <UsersIcon />,
      },
      {
        label: "Liên hệ",
        href: "/contacts",
        roles: [],
        icon: <ContactIcon />,
      },
    ],
  },

  // 3. QUẢN LÝ GIAO DIỆN
  {
    label: "Quản lý giao diện",
    type: "section",
    children: [
      {
        label: "Slide",
        href: "/slides",
        roles: ["superadmin", "editor"],
        icon: <ImageIcon />,
      },
      {
        label: "Bài viết Slide",
        href: "/slide-detail-blogs",
        roles: ["superadmin", "editor"],
        icon: <SlideBlogIcon />,
        hidden: true,
      },
      {
        label: "Page Banner",
        href: "/page-banners",
        roles: ["superadmin", "editor"],
        icon: <BannerIcon />,
      },
      {
        label: "Đối tác",
        href: "/partners",
        roles: ["superadmin", "editor"],
        icon: <HandshakeIcon />,
      },
      {
        label: "Quản lý hình ảnh",
        href: "/media",
        roles: ["superadmin", "editor"],
        icon: <MediaLibraryIcon />,
      },
      {
        label: "Lĩnh vực hoạt động",
        href: "/operation-fields",
        roles: ["superadmin", "editor"],
        icon: <LayersIcon />,
        hidden: true, // Ẩn theo yêu cầu người dùng (không xóa)
      },
      {
        label: "Tỉnh thành",
        href: "/provinces",
        roles: ["superadmin", "editor"],
        icon: <MapIcon />,
        hidden: true, // Ẩn tab theo yêu cầu người dùng (không xóa)
      },
    ],
  },

  {
    label: "Chăm sóc khách",
    type: "section",
    roles: ["superadmin"],
    children: [
      {
        label: "Chat khách hàng",
        href: "/chat",
        roles: ["superadmin"],
        icon: <ContactIcon />,
      },
    ],
  },

  // 4. BLOG & SEO
  {
    label: "Blog & SEO",
    type: "section",
    roles: ["superadmin", "editor"],
    children: [
      {
        label: "Blog",
        href: "/blog",
        roles: ["superadmin", "editor"],
        icon: <FileTextIcon />,
      },
      {
        label: "Link SEO",
        href: "/seo-links",
        roles: ["superadmin", "editor"],
        icon: <FileTextIcon />,
      },
    ],
  },

  // 5. QUẢN LÝ HỆ THỐNG
  {
    label: "Quản lý hệ thống",
    type: "section",
    roles: ["superadmin", "editor"],
    children: [
      {
        label: "Quản lý Admin",
        href: "/admin-users",
        roles: ["superadmin"],
        icon: <ShieldIcon />,
      },
      {
        label: "Cấu hình hệ thống",
        href: "/settings",
        roles: ["superadmin"],
        icon: <SettingsGearIcon />,
      },
      {
        label: "Lịch sử thao tác",
        href: "/audit-logs",
        roles: ["superadmin"],
        icon: <FileTextIcon />,
      },
    ],
  },
];

function isPathActive(child: MenuSectionChild, pathname: string) {
  if (child.href === "/") return pathname === "/";
  return [child.href, ...(child.activePaths ?? [])].some((p) => pathname.startsWith(p));
}

// ─── Component ──────────────────────────────────────────────

interface SidebarProps {
  userRole: AdminRole;
}

export function Sidebar({ userRole }: SidebarProps) {
  const pathname = usePathname();
  const pendingCount =
    useBlogPosts(userRole !== "viewer").data?.items.filter(
      (article) => blogStatus(article) === "waiting",
    ).length ?? 0;
  const isCollapsed = useSidebarStore((s) => s.isCollapsed);
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});

  const toggleSection = (label: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [label]: !prev[label],
    }));
  };

  const toggleGroup = (label: string) => {
    setExpandedGroups((prev) => ({
      ...prev,
      [label]: !prev[label],
    }));
  };

  // Filter items by user role
  const visibleMenuItems = useMemo(() => {
    return MENU_ITEMS.map((item) => {
      if (item.type === "section") {
        // Check if section itself is allowed
        if (item.roles && item.roles.length > 0 && !item.roles.includes(userRole)) {
          return null;
        }
        // Filter children
        const visibleChildren = item.children
          .filter(
            (child) =>
              !child.hidden &&
              (!child.roles || child.roles.length === 0 || child.roles.includes(userRole)),
          )
          .map((child) => {
            if (!child.subItems) return child;
            const visibleSubItems = child.subItems.filter(
              (sub) =>
                !sub.hidden &&
                (!sub.roles || sub.roles.length === 0 || sub.roles.includes(userRole)),
            );
            return { ...child, subItems: visibleSubItems };
          });
        if (visibleChildren.length === 0) return null;
        return {
          ...item,
          children: visibleChildren,
        };
      }

      // Single item
      if (item.hidden || (item.roles && item.roles.length > 0 && !item.roles.includes(userRole))) {
        return null;
      }
      return item;
    }).filter((item): item is MenuItem => item !== null);
  }, [userRole]);

  return (
    <aside
      className={`fixed top-0 left-0 z-40 flex h-full flex-col border-r border-border bg-menu-bg transition-[width] duration-200 ${
        isCollapsed ? "w-16" : "w-64"
      }`}
    >
      {/* Logo */}
      <div className="flex h-16 items-center border-b border-border px-4">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-transparent">
            <Image
              src="https://ik.imagekit.io/huy01040104/vdcd/images/logo%20V%20only.svg"
              width={24}
              height={24}
              alt="VDCD Logo"
            />
          </div>
          {!isCollapsed && (
            <span className="text-base font-bold tracking-tight text-text">VDCD</span>
          )}
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-3 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-border hover:[&::-webkit-scrollbar-thumb]:bg-text-muted/40 [&::-webkit-scrollbar-track]:bg-transparent">
        {visibleMenuItems.map((item) => {
          if (item.type === "section") {
            const hasActiveChild = item.children.some((c) => {
              if (c.subItems && c.subItems.length > 0) {
                return c.subItems.some((sub) => pathname.startsWith(sub.href));
              }
              return isPathActive(c, pathname);
            });
            // Section is open by default, user can collapse it unless it has the active route
            const isSectionCollapsed = Boolean(collapsedSections[item.label]) && !hasActiveChild;

            if (isCollapsed) {
              // Collapsed mini sidebar mode
              return (
                <div key={item.label} className="py-1">
                  <div className="my-1.5 mx-2 border-t border-border/70" title={item.label} />
                  <ul className="flex flex-col gap-1">
                    {item.children.map((child) => {
                      const isActive = isPathActive(child, pathname);
                      return (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            className={`relative flex h-9 w-9 mx-auto items-center justify-center rounded-md text-[13px] transition-colors ${
                              isActive
                                ? "bg-primary font-medium text-primary-fg shadow-2xs"
                                : "text-menu-text hover:bg-surface-muted hover:text-text"
                            }`}
                            title={child.label}
                          >
                            <span className="h-4.5 w-4.5 shrink-0">{child.icon}</span>
                            {child.href === "/blog" && pendingCount > 0 && (
                              <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-danger" />
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            }

            // Normal expanded sidebar mode
            return (
              <div key={item.label} className="space-y-1">
                {/* Section Header */}
                <button
                  type="button"
                  onClick={() => toggleSection(item.label)}
                  className="flex w-full items-center justify-between px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-wider text-text-muted/75 hover:text-text transition-colors select-none group cursor-pointer"
                  title={`Bấm để thu gọn/mở rộng ${item.label}`}
                >
                  <span className="truncate">{item.label}</span>
                  <ChevronDownIcon
                    className={`h-3.5 w-3.5 text-text-muted/60 transition-transform duration-200 group-hover:text-text ${
                      isSectionCollapsed ? "-rotate-90" : "rotate-0"
                    }`}
                  />
                </button>

                {/* Section Children */}
                {!isSectionCollapsed && (
                  <ul className="flex flex-col gap-0.5">
                    {item.children.map((child) => {
                      const hasSubItems = Boolean(child.subItems && child.subItems.length > 0);
                      const hasActiveSub = hasSubItems
                        ? child.subItems!.some((sub) => pathname.startsWith(sub.href))
                        : false;
                      const isActive = hasSubItems
                        ? hasActiveSub
                        : isPathActive(child, pathname);
                      const isGroupOpen =
                        expandedGroups[child.label] !== undefined
                          ? expandedGroups[child.label]
                          : hasActiveSub;

                      if (hasSubItems) {
                        return (
                          <li key={child.label} className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => toggleGroup(child.label)}
                              className={`flex w-full items-center justify-between gap-2 rounded-md px-3 py-2 text-[13px] transition-colors cursor-pointer ${
                                isActive || isGroupOpen
                                  ? "bg-primary font-medium text-primary-fg shadow-2xs"
                                  : "text-menu-text hover:bg-surface-muted hover:text-text"
                              }`}
                            >
                              <span className="flex items-center gap-3 min-w-0">
                                <span className="h-4.5 w-4.5 shrink-0">{child.icon}</span>
                                <span className="truncate">{child.label}</span>
                              </span>
                              <ChevronDownIcon
                                className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${
                                  isGroupOpen ? "rotate-0" : "-rotate-90"
                                }`}
                              />
                            </button>

                            {isGroupOpen && (
                              <ul className="ml-5 flex flex-col gap-0.5 border-l border-border/70 pl-2.5 py-0.5">
                                {child.subItems!.map((sub) => {
                                  const isSubActive = pathname.startsWith(sub.href);
                                  return (
                                    <li key={sub.href}>
                                      <Link
                                        href={sub.href}
                                        className={`block rounded-md px-2.5 py-1.5 text-[12.5px] transition-colors ${
                                          isSubActive
                                            ? "font-semibold text-primary bg-primary/10"
                                            : "text-menu-text hover:bg-surface-muted hover:text-text"
                                        }`}
                                      >
                                        {sub.label}
                                      </Link>
                                    </li>
                                  );
                                })}
                              </ul>
                            )}
                          </li>
                        );
                      }

                      return (
                        <li key={child.href}>
                          <Link
                            href={child.href}
                            className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors ${
                              isActive
                                ? "bg-primary font-medium text-primary-fg shadow-2xs"
                                : "text-menu-text hover:bg-surface-muted hover:text-text"
                            }`}
                          >
                            <span className="h-4.5 w-4.5 shrink-0">{child.icon}</span>
                            <span>{child.label}</span>
                            {child.href === "/blog" && pendingCount > 0 && (
                              <span
                                className="ml-auto min-w-5 rounded-full bg-danger px-1.5 text-center text-[11px] font-bold text-white"
                                aria-label={`${pendingCount} bài chờ duyệt`}
                              >
                                {pendingCount}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          }

          // Single Item (e.g. Dashboard)
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

          return (
            <div key={item.href} className="space-y-1">
              <Link
                href={item.href}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-[13px] transition-colors ${
                  isActive
                    ? "bg-primary font-medium text-primary-fg shadow-2xs"
                    : "text-menu-text hover:bg-surface-muted hover:text-text"
                } ${isCollapsed ? "justify-center" : ""}`}
                title={isCollapsed ? item.label : undefined}
              >
                <span className="h-4.5 w-4.5 shrink-0">{item.icon}</span>
                {!isCollapsed && <span>{item.label}</span>}
              </Link>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}

function ChevronDownIcon({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

// ─── Inline SVG icons ───────────────────────────────────────
// Simple Lucide-style icons. Avoids adding lucide-react dependency.

function DashboardIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <rect width={7} height={9} x={3} y={3} rx={1} />
      <rect width={7} height={5} x={14} y={3} rx={1} />
      <rect width={7} height={9} x={14} y={12} rx={1} />
      <rect width={7} height={5} x={3} y={16} rx={1} />
    </svg>
  );
}

function BuildingIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <rect width={16} height={20} x={4} y={2} rx={2} ry={2} />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01M16 6h.01M12 6h.01M12 10h.01M12 14h.01M16 10h.01M16 14h.01M8 10h.01M8 14h.01" />
    </svg>
  );
}

function LayersIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z" />
      <path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65" />
      <path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65" />
    </svg>
  );
}

function LightbulbIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5" />
      <path d="M9 18h6" />
      <path d="M10 22h4" />
    </svg>
  );
}

function BriefcaseIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      <rect width={20} height={14} x={2} y={6} rx={2} />
    </svg>
  );
}

function FileTextIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 13H8M16 17H8M16 13h-2" />
    </svg>
  );
}

function UsersIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx={9} cy={7} r={4} />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

function ImageIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <rect width={18} height={18} x={3} y={3} rx={2} ry={2} />
      <circle cx={9} cy={9} r={2} />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </svg>
  );
}

function MapIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M14.106 5.553a2 2 0 0 0 1.788 0l3.659-1.83A1 1 0 0 1 21 4.619v12.764a1 1 0 0 1-.553.894l-4.553 2.277a2 2 0 0 1-1.788 0l-4.212-2.106a2 2 0 0 0-1.788 0l-3.659 1.83A1 1 0 0 1 3 19.381V6.618a1 1 0 0 1 .553-.894l4.553-2.277a2 2 0 0 1 1.788 0Z" />
      <path d="M15 5.764v15M9 3.236v15" />
    </svg>
  );
}

function HandshakeIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="m11 17 2 2a1 1 0 1 0 3-3" />
      <path d="m14 14 2.5 2.5a1 1 0 1 0 3-3l-3.88-3.88a3 3 0 0 0-4.24 0l-.88.88a1 1 0 1 1-3-3l2.81-2.81a5.79 5.79 0 0 1 7.06-.87l.47.28a2 2 0 0 0 1.42.25L21 4" />
      <path d="m21 3 1 11h-2" />
      <path d="M3 3 2 14l6.5 6.5a1 1 0 1 0 3-3" />
      <path d="M3 4h8" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
    </svg>
  );
}

function ContactIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <rect width={20} height={16} x={2} y={4} rx={2} />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </svg>
  );
}

function BannerIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <rect width={20} height={12} x={2} y={6} rx={2} ry={2} />
      <path d="M12 12h.01" />
      <path d="M17 12h.01" />
      <path d="M7 12h.01" />
    </svg>
  );
}

function SlideBlogIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
      <path d="M6 6h10" />
      <path d="M6 10h10" />
      <path d="M6 14h6" />
    </svg>
  );
}

function MediaLibraryIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="8.5" cy="8.5" r="1.5" />
      <path d="m21 15-5-5L5 21" />
      <path d="m14 14 3-3 4 4" />
    </svg>
  );
}

function SettingsGearIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className="h-4.5 w-4.5">
      <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

