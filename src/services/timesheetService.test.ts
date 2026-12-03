import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetchBlob } from "@/services/apiClient";
import { timesheetService } from "@/services/timesheetService";

vi.mock("@/services/apiClient", () => ({
  apiFetchBlob: vi.fn(),
}));

const mockedFetch = vi.mocked(apiFetchBlob);
const blob = new Blob(["xlsx"]);

describe("timesheetService.exportExcel", () => {
  beforeEach(() => {
    mockedFetch.mockReset();
    mockedFetch.mockResolvedValue(blob);
  });

  it("meminta export dengan rentang yang diberikan dan mengunduh berkasnya", async () => {
    const createObjectURL = vi.fn(() => "blob:timesheet");
    const revokeObjectURL = vi.fn();
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;

    try {
      await timesheetService.exportExcel("2026-11-01", "2026-11-30");
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
    }

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/timesheets/export?periodStart=2026-11-01&periodEnd=2026-11-30",
    );
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:timesheet");
  });

  it("meneruskan galat API kepada pemanggil", async () => {
    mockedFetch.mockRejectedValue(new Error("export gagal"));

    await expect(
      timesheetService.exportExcel("2026-11-01", "2026-11-30"),
    ).rejects.toThrow("export gagal");
  });
});
