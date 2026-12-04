import { apiFetch } from "@/services/apiClient";
import type { SummaryPeriod, SummaryResponse } from "@/types/summary";

export const summaryService = {
  getSummary: (
    period: SummaryPeriod,
    date?: string,
    range?: { startDate?: string; endDate?: string },
  ): Promise<SummaryResponse> => {
    const params = new URLSearchParams({ period });
    if (date) params.set("date", date);
    if (range?.startDate) params.set("periodStart", range.startDate);
    if (range?.endDate) params.set("periodEnd", range.endDate);
    return apiFetch<SummaryResponse>(`/api/summary?${params.toString()}`);
  },
};
