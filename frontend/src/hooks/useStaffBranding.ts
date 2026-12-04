import { useQuery } from "@tanstack/react-query";

import { apiGet } from "../services/api";

import { useAuthStore } from "../stores/authStore";

import type { Branding } from "../types/branding";

export function useStaffBranding() {
  const user = useAuthStore((state) => state.user);

  const token = useAuthStore((state) => state.token);

  const organizationId = user?.organizationId;

  return useQuery({

    queryKey: ["staff-branding", organizationId, user?.id],


    queryFn: async () => {
      const branding = await apiGet<Branding>("/organizations/current");


      if (branding.id !== organizationId) {
        throw new Error("Unexpected organization identity");
      }

      return branding;
    },


    enabled:
      Boolean(token) &&
      typeof organizationId === "number" &&
      organizationId > 0,


    staleTime: 15000,

    refetchInterval: 30000,

    refetchIntervalInBackground: false,

    retry: false,
  });
}
