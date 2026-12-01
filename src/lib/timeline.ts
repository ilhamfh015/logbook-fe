import {
  MINUTES_PER_DAY,
  WORKDAY_END_MINUTE,
  WORKDAY_START_MINUTE,
  resolveStartMinute,
} from "@/lib/taskTime";
import type { TaskDraft } from "@/types/task";

export const SLOT_MINUTES = 30;

export type ScheduledTask = {
  task: TaskDraft;
  /** Menit mulai absolut di dalam tanggal Daily Log (boleh melebihi 1440 untuk shift malam). */
  start: number;
  /** Menit selesai absolut di dalam tanggal Daily Log. */
  end: number;
  /** Task berakhir setelah tengah malam tetapi tetap disimpan pada tanggal ini. */
  crossesMidnight: boolean;
};

export type TimelineSegment = {
  startMinute: number;
  endMinute: number;
  tasks: ScheduledTask[];
};

export type DaySchedule = {
  main: TimelineSegment;
};

function ceilToSlot(minutes: number) {
  return Math.ceil(minutes / SLOT_MINUTES) * SLOT_MINUTES;
}

/**
 * Menyusun satu linimasa penuh untuk tanggal Daily Log. Task yang melewati
 * tengah malam tidak dipecah dan tidak pernah dilempar ke tanggal berikutnya;
 * ia tetap menjadi satu blok pada tanggal inputnya dan diberi penanda +1.
 */
export function buildDaySchedule(
  tasks: TaskDraft[] = [],
  workStartMinute = WORKDAY_START_MINUTE,
  workEndMinute = WORKDAY_END_MINUTE,
): DaySchedule {
  const scheduled: ScheduledTask[] = [];

  for (const task of tasks.filter((entry) => !entry.deletedAt)) {
    const start = resolveStartMinute(task);
    const duration = task.durationMinutes;
    if (!Number.isFinite(start) || !Number.isFinite(duration) || duration <= 0) continue;

    const end = start + duration;
    scheduled.push({
      task,
      start,
      end,
      crossesMidnight: end > MINUTES_PER_DAY,
    });
  }

  scheduled.sort((a, b) => a.start - b.start);

  const earliestStart = scheduled.length
    ? Math.min(...scheduled.map((entry) => entry.start))
    : workStartMinute;
  // Linimasa mengikuti jam mulai task bila task dimulai lebih awal dari jam kerja.
  const startMinute = Math.min(workStartMinute, Math.floor(earliestStart / 60) * 60);

  // Untuk shift malam (mis. 20.00 - 03.00), jam selesai ada di hari berikutnya.
  const effectiveWorkEnd = workEndMinute <= workStartMinute
    ? workEndMinute + MINUTES_PER_DAY
    : workEndMinute;
  const latestEnd = scheduled.reduce((latest, entry) => Math.max(latest, entry.end), 0);

  return {
    main: {
      startMinute,
      endMinute: ceilToSlot(Math.max(effectiveWorkEnd, latestEnd)),
      tasks: scheduled,
    },
  };
}
