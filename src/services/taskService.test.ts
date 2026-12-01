import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/services/apiClient";
import { taskService, type DayInfo } from "@/services/taskService";
import type { TaskDraft } from "@/types/task";

vi.mock("@/services/apiClient", () => ({
  apiFetch: vi.fn(),
}));

const mockedFetch = vi.mocked(apiFetch);

const dayInfo: DayInfo = {
  date: "2026-11-17",
  holidayName: null,
  onLeave: false,
  weekend: false,
  workingDay: true,
};

describe("taskService.getCalendar", () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it("meminta kalender untuk rentang tanggal yang diberikan", async () => {
    mockedFetch.mockResolvedValue([dayInfo]);

    await taskService.getCalendar("2026-11-01", "2026-11-30");

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/calendar?from=2026-11-01&to=2026-11-30",
    );
  });

  it("menyertakan userId saat kalender anggota tim diminta", async () => {
    mockedFetch.mockResolvedValue([dayInfo]);

    await taskService.getCalendar("2026-11-01", "2026-11-30", 12);

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/calendar?from=2026-11-01&to=2026-11-30&userId=12",
    );
  });

  it("mengembalikan data hari dari API", async () => {
    mockedFetch.mockResolvedValue([dayInfo]);

    await expect(
      taskService.getCalendar("2026-11-17", "2026-11-17"),
    ).resolves.toEqual([dayInfo]);
  });

  it("meneruskan galat API kepada pemanggil", async () => {
    mockedFetch.mockRejectedValue(new Error("kalender gagal"));

    await expect(
      taskService.getCalendar("2026-11-17", "2026-11-17"),
    ).rejects.toThrow("kalender gagal");
  });
});

describe("taskService.requestRevision", () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  it("mengirim POST dengan alasan ke endpoint pengajuan perbaikan", async () => {
    mockedFetch.mockResolvedValue({ status: "PERBAIKAN_DIAJUKAN" });

    await taskService.requestRevision(55, "Mohon koreksi catatan task.");

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/daily-logs/55/revision-request",
      {
        method: "POST",
        body: JSON.stringify({ reason: "Mohon koreksi catatan task." }),
      },
    );
  });

  it("meneruskan galat HTTP kepada pemanggil", async () => {
    const error = new Error("Status Daily Log sudah berubah.");
    mockedFetch.mockRejectedValue(error);

    await expect(taskService.requestRevision(55, "Mohon koreksi.")).rejects.toBe(error);
  });
});

describe("taskService.create", () => {
  beforeEach(() => {
    mockedFetch.mockReset();
  });

  const baseTask: TaskDraft = {
    project: "Alpha",
    projectColor: "blue",
    ticket: "ABC-154",
    startTime: "08:00",
    startMinute: 480,
    durationMinutes: 60,
    type: "Development",
    summary: "Menyelesaikan fitur",
    workStatus: "BERJALAN",
    projectId: 1,
    taskTypeId: 2,
    workStatusId: 3,
  };

  it("mengirim proyek dan status untuk task biasa", async () => {
    mockedFetch.mockResolvedValue({});

    await taskService.create(3, baseTask);

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/daily-logs/3/tasks",
      expect.objectContaining({ method: "POST" }),
    );
    const options = mockedFetch.mock.calls[0][1] as { body: string };
    expect(JSON.parse(options.body)).toEqual(expect.objectContaining({
      projectId: 1,
      workStatusId: 3,
      summary: "Menyelesaikan fitur",
    }));
  });

  it("mengirim null untuk field task yang tidak dipakai pada Istirahat", async () => {
    mockedFetch.mockResolvedValue({});

    await taskService.create(3, {
      ...baseTask,
      projectId: undefined,
      workStatusId: undefined,
      project: "",
      ticket: "",
      startTime: "10:30",
      startMinute: 630,
      durationMinutes: 30,
      type: "Istirahat",
      summary: "",
      obstacle: "",
      taskTypeId: 7,
    });

    expect(mockedFetch).toHaveBeenCalledWith(
      "/api/daily-logs/3/tasks",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          projectId: null,
          taskTypeId: 7,
          workStatusId: null,
          ticket: null,
          startTime: "10:30",
          startMinute: 630,
          durationMinutes: 30,
          summary: null,
          obstacle: null,
        }),
      }),
    );
  });
});
