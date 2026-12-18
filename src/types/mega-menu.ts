export interface MegaMenuActivityItem {
  id: string;
  label: string;
  href: string;
  order: number;
  isActive: boolean;
  programId?: string | null;
}

export interface MegaMenuSectionItem {
  label: string;
  href?: string;
  isActive?: boolean;
  solutionId?: string | null;
}

export interface MegaMenuSolutionSection {
  title: string;
  items: MegaMenuSectionItem[];
}

export interface MegaMenuSolutionCta {
  label: string;
  href: string;
}

export interface MegaMenuSolutionItem {
  id: string;
  name: string;
  slug: string;
  order: number;
  isActive: boolean;
  solutionId?: string | null;
  sections: MegaMenuSolutionSection[];
  cta: MegaMenuSolutionCta;
}

export interface MegaMenuConfig {
  id: string;
  activities: MegaMenuActivityItem[];
  solutions: MegaMenuSolutionItem[];
  defaultSolutionId: string | null;
  updatedAt: string;
}
