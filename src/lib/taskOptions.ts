import type { TaskType } from "@/types/task";

export const taskTypes: TaskType[] = ["Pengembangan", "Perbaikan bug", "Rapat", "Review", "Belajar", "Istirahat", "Lainnya"];

export const BREAK_TASK_NAME = "Istirahat";

/** Jenis task istirahat tidak memakai proyek, status, tiket, maupun ringkasan. */
export function isBreakTaskType(name: string | null | undefined): boolean {
  return typeof name === "string" && name.trim().toLowerCase() === BREAK_TASK_NAME.toLowerCase();
}
