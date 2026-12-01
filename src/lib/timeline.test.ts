import { describe, expect, it } from "vitest";
import { buildDaySchedule } from "@/lib/timeline";
import { formatClock, nextStartMinute, resolveStartMinute } from "@/lib/taskTime";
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

describe("taskTime", () => {
  it("memakai startMinute absolut bila tersedia", () => {
    expect(resolveStartMinute(task({ startMinute: 1470, startTime: "00:30" }))).toBe(1470);
    expect(resolveStartMinute(task({ startTime: "23:15" }))).toBe(23 * 60 + 15);
  });

  it("membungkus jam 24+ menjadi jam 00-23 untuk input form", () => {
    expect(formatClock(1470)).toBe("00:30");
    expect(formatClock(1500)).toBe("01:00");
  });

  it("menggunakan jam mulai kerja saat belum ada task", () => {
    expect(nextStartMinute([])).toBe(480);
    expect(nextStartMinute([], 20 * 60)).toBe(1200);
  });

  it("menyarankan jam selesai task terakhir, atau null bila lewat tengah malam", () => {
    expect(nextStartMinute([task({ startMinute: 1080, durationMinutes: 90 })])).toBe(1170);
    expect(nextStartMinute([task({ startMinute: 23 * 60, durationMinutes: 120 })])).toBeNull();
  });
});

describe("buildDaySchedule", () => {
  it("menyatukan task yang mulai sebelum jam kerja tanpa terpotong", () => {
    const schedule = buildDaySchedule([
      task({ startTime: "06:00", startMinute: 6 * 60, durationMinutes: 240 }),
    ]);

    expect(schedule.main.startMinute).toBe(6 * 60);
    expect(schedule.main.tasks).toHaveLength(1);
    expect(schedule.main.tasks[0]).toMatchObject({
      start: 6 * 60,
      end: 10 * 60,
      crossesMidnight: false,
    });
  });

  it("menyimpan task 22.30 selama 3 jam sebagai satu blok di tanggal yang sama", () => {
    const schedule = buildDaySchedule([
      task({ startTime: "22:30", startMinute: 22 * 60 + 30, durationMinutes: 180 }),
    ]);

    expect(schedule.main.tasks).toHaveLength(1);
    expect(schedule.main.tasks[0]).toMatchObject({
      start: 22 * 60 + 30,
      end: 25 * 60 + 30,
      crossesMidnight: true,
    });
    expect(schedule.main.endMinute).toBe(25 * 60 + 30);
  });

  it("mempertahankan task yang memang dimulai setelah tengah malam pada Daily Log yang sama", () => {
    const schedule = buildDaySchedule([
      task({ startTime: "00:30", startMinute: 1470, durationMinutes: 60 }),
    ]);

    expect(schedule.main.tasks).toHaveLength(1);
    expect(schedule.main.tasks[0]).toMatchObject({
      start: 1470,
      end: 1530,
      crossesMidnight: true,
    });
  });

  it("merentang linimasa sampai jam selesai shift malam", () => {
    const schedule = buildDaySchedule([], 20 * 60, 3 * 60);

    expect(schedule.main.startMinute).toBe(20 * 60);
    expect(schedule.main.endMinute).toBe(27 * 60);
    expect(schedule.main.tasks).toHaveLength(0);
  });

  it("memakai jam kerja normal bila tidak ada task dan bukan shift malam", () => {
    const schedule = buildDaySchedule([task({ startMinute: 9 * 60, durationMinutes: 60 })]);

    expect(schedule.main.startMinute).toBe(8 * 60);
    expect(schedule.main.endMinute).toBe(17 * 60);
  });
});
