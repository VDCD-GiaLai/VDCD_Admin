"use client";

import Link from "next/link";
import { useCurrentUser } from "@/features/auth/api";

const TABS = [
  { key: "jobs", label: "Tin tuyển dụng", href: "/jobs" },
  { key: "leads", label: "Ứng viên", href: "/leads" },
] as const;

/** Tab chung của mục Tuyển dụng. Viewer chỉ xem được Ứng viên. */
export function RecruitmentTabs({ active }: { active: (typeof TABS)[number]["key"] }) {
  const { data: user } = useCurrentUser();
  const tabs = user?.role === "viewer" ? TABS.filter((t) => t.key === "leads") : TABS;

  return (
    <nav aria-label="Tuyển dụng" className="flex gap-1 border-b border-border">
      {tabs.map((tab) => (
        <Link
          key={tab.key}
          href={tab.href}
          aria-current={tab.key === active ? "page" : undefined}
          className={`-mb-px border-b-2 px-4 py-2 text-sm transition-colors ${
            tab.key === active
              ? "border-primary font-semibold text-primary"
              : "border-transparent text-text-muted hover:text-text"
          }`}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
