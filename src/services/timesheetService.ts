import { apiFetchBlob } from "@/services/apiClient";

export const timesheetService = {
  exportExcel: async (periodStart: string, periodEnd: string): Promise<void> => {
    const params = new URLSearchParams({ periodStart, periodEnd });
    const blob = await apiFetchBlob(`/api/timesheets/export?${params.toString()}`);

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Timesheet_${periodStart}_${periodEnd}.xlsx`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },
};
