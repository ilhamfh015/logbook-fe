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

describe("TC-LB-007: Task 23 Jam 59 Menit dari 00:01 Tampil Penuh", () => {
  it("merender satu blok dari 00:01 sampai 24:00 tanpa terpotong", () => {
    const schedule = buildDaySchedule([
      task({ startTime: "00:01", startMinute: 1, durationMinutes: 1439 }),
    ]);

    expect(schedule).not.toHaveProperty("early");
    expect(schedule.main.startMinute).toBe(0);
    expect(schedule.main.endMinute).toBe(1440);
    expect(schedule.main.tasks).toHaveLength(1);
    expect(schedule.main.tasks[0]).toMatchObject({
      start: 1,
      end: 1440,
      crossesMidnight: false,
      task: { durationMinutes: 1439 },
    });
  });
});
