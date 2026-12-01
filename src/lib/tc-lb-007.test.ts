import { describe, expect, it } from "vitest";
import { buildDaySchedule } from "@/lib/timeline";
import type { TaskDraft } from "@/types/task";

function task(overrides: Partial<TaskDraft> = {}): TaskDraft {
  return {
    project: "Alpha",
    projectColor: "blue",
    ticket: "",
    startTime: "08:00",
    durationMinutes: 60,
    type: "Development",
    summary: "Mengerjakan fitur",
    workStatus: "BERJALAN",
    ...overrides,
  };
}

describe("TC-LB-007: Validasi Rendering Timeline dan Durasi Task 23 Jam 59 Menit (Mulai 00:01)", () => {
  it("merender task secara penuh 24 jam tanpa terpotong di jam 07:00", () => {
    // Start Time: 00:01 (1 minute from 00:00)
    // Duration: 23 hours 59 minutes (1439 minutes)
    // Selesai: 1440 (24:00)
    const schedule = buildDaySchedule([task({ startMinute: 1, durationMinutes: 1439 })]);

    // Verifikasi Segmen Dini Hari (Early)
    expect(schedule.early).not.toBeNull();
    // Early segment should go until 08:00 (WORKDAY_START_MINUTE = 480)
    // because the task continues past 08:00.
    expect(schedule.early?.endMinute).toBe(480);
    expect(schedule.early?.tasks).toHaveLength(1);
    expect(schedule.early?.tasks[0]).toMatchObject({
      start: 1,
      end: 480,
      continuesNextDay: true, // Berlanjut ke segmen utama
    });

    // Verifikasi Segmen Utama (Main)
    expect(schedule.main.startMinute).toBe(480);
    expect(schedule.main.endMinute).toBe(1440);
    expect(schedule.main.tasks).toHaveLength(1);
    expect(schedule.main.tasks[0]).toMatchObject({
      start: 480,
      end: 1440,
      continuesNextDay: false, // Berakhir di 24:00
    });
  });
});
