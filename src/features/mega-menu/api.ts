import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { clientFetch, ApiError } from "@/lib/api-client";
import type {
  MegaMenuActivityItem,
  MegaMenuConfig,
  MegaMenuSolutionCta,
  MegaMenuSolutionItem,
  MegaMenuSolutionSection,
} from "@/types/mega-menu";

export const megaMenuKeys = {
  all: ["mega-menu"] as const,
  admin: () => [...megaMenuKeys.all, "admin"] as const,
};

export function useMegaMenuAdmin() {
  return useQuery<MegaMenuConfig>({
    queryKey: megaMenuKeys.admin(),
    queryFn: () => clientFetch<MegaMenuConfig>("/api/mega-menu/admin"),
  });
}

export function useUpdateMegaMenuActivities() {
  const queryClient = useQueryClient();

  return useMutation<
    MegaMenuConfig,
    ApiError,
    { activities: MegaMenuActivityItem[] }
  >({
    mutationFn: (payload) =>
      clientFetch<MegaMenuConfig>("/api/mega-menu/activities", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(megaMenuKeys.admin(), data);
    },
  });
}

export function useUpdateMegaMenuSolutions() {
  const queryClient = useQueryClient();

  return useMutation<
    MegaMenuConfig,
    ApiError,
    {
      solutions: Omit<MegaMenuSolutionItem, "sections">[];
      defaultSolutionId?: string | null;
    }
  >({
    mutationFn: (payload) =>
      clientFetch<MegaMenuConfig>("/api/mega-menu/solutions", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(megaMenuKeys.admin(), data);
    },
  });
}

export function useUpdateMegaMenuDetails() {
  const queryClient = useQueryClient();

  return useMutation<
    MegaMenuConfig,
    ApiError,
    {
      solutionId: string;
      sections: MegaMenuSolutionSection[];
      cta?: MegaMenuSolutionCta;
    }
  >({
    mutationFn: (payload) =>
      clientFetch<MegaMenuConfig>("/api/mega-menu/details", {
        method: "PATCH",
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(megaMenuKeys.admin(), data);
    },
  });
}

export function useUpdateFullMegaMenu() {
  const queryClient = useQueryClient();

  return useMutation<
    MegaMenuConfig,
    ApiError,
    {
      activities?: MegaMenuActivityItem[];
      solutions?: MegaMenuSolutionItem[];
      defaultSolutionId?: string | null;
    }
  >({
    mutationFn: (payload) =>
      clientFetch<MegaMenuConfig>("/api/mega-menu", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(megaMenuKeys.admin(), data);
    },
  });
}
