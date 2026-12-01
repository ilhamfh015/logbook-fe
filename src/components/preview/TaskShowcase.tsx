"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { TimelinePreview, dailyLogStatusLabel } from "@/components/preview/TimelinePreview";
import { Dialog } from "@/components/shared/Dialog";
import { ErrorNotice } from "@/components/shared/ErrorNotice";
import { SidePanel } from "@/components/shared/SidePanel";
import { SubmitHintDialog, type SubmitHintItem } from "@/components/shared/SubmitHintDialog";
import { TaskForm, type TaskFormField } from "@/components/task/TaskForm";
import { itemsFromApiError, type ErrorItem } from "@/lib/errorItems";
import { isBreakTaskType } from "@/lib/taskOptions";
import { formatClock, toMinutes } from "@/lib/taskTime";
import { ApiError } from "@/services/apiClient";
import { logger } from "@/lib/logger";
import { settingsService } from "@/services/settingsService";
import {
  taskService,
  type ContinueTask,
  type DailyLog,
  type DayInfo,
  type ProjectOption,
  type SubmitHint,
  type TaskMasterData,
} from "@/services/taskService";
import type { TaskDraft as TaskFormDraft, WorkStatus } from "@/types/task";

const initialMasterData: TaskMasterData = { types: [], statuses: [], durations: [] };

type ConfirmDialogState = {
  title: string;
  description: string;
  confirmLabel: string;
  tone?: "default" | "danger";
  onConfirm: () => void;
};

export function TaskShowcase() {
  const [panelOpen, setPanelOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [startTime, setStartTime] = useState("08:00");
  const [startMinute, setStartMinute] = useState<number | undefined>();
  const [savedTasks, setSavedTasks] = useState<TaskFormDraft[]>([]);
  const [editingTask, setEditingTask] = useState<TaskFormDraft | null>(null);
  const [dailyLogId, setDailyLogId] = useState<number | null>(null);
  const [dailyLogStatus, setDailyLogStatus] = useState<string | null>(null);
  const [dailyLogSubmittedAt, setDailyLogSubmittedAt] = useState<string | null>(null);
  const [dailyLogEditable, setDailyLogEditable] = useState(true);
  const [dailyLogDeadline, setDailyLogDeadline] = useState<string | null>(null);
  const [dailyLogRejectionReason, setDailyLogRejectionReason] = useState<string | null>(null);
  const [dailyLogRevisionReason, setDailyLogRevisionReason] = useState<string | null>(null);
  const [dailyLogMissing, setDailyLogMissing] = useState(false);
  const [dailyLogLoading, setDailyLogLoading] = useState(true);
  const [dayInfo, setDayInfo] = useState<DayInfo | null>(null);
  const [submittingDailyLog, setSubmittingDailyLog] = useState(false);
  const [checkingHints, setCheckingHints] = useState(false);
  const [hintDialog, setHintDialog] = useState<{
    id: number;
    isResubmit: boolean;
    hints: SubmitHintItem[];
  } | null>(null);
  const [withdrawingDailyLog, setWithdrawingDailyLog] = useState(false);
  const [revisionDialogOpen, setRevisionDialogOpen] = useState(false);
  const [revisionReasonInput, setRevisionReasonInput] = useState("");
  const [revisionError, setRevisionError] = useState("");
  const [revisionFieldError, setRevisionFieldError] = useState("");
  const [requestingRevision, setRequestingRevision] = useState(false);
  const revisionRequestInProgress = useRef(false);
  const [projects, setProjects] = useState<ProjectOption[]>([]);
  const [masterData, setMasterData] = useState(initialMasterData);
  const [workStart, setWorkStart] = useState("08:00");
  const [workEnd, setWorkEnd] = useState("17:00");
  const [lookupLoading, setLookupLoading] = useState(true);
  const [lookupError, setLookupError] = useState("");
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<TaskFormField, string>>>({});
  const [serverErrorItems, setServerErrorItems] = useState<ErrorItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [deleteInProgress, setDeleteInProgress] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeIsError, setNoticeIsError] = useState(false);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const deleteInProgressRef = useRef(false);
  const deleteDialogActive = useRef(false);
  const requestId = useRef(0);
  const [serverToday, setServerToday] = useState<string | null>(null);
  // Hari aktif mengikuti server agar shift malam yang melewati tengah malam
  // tetap dapat mengisi Daily Log tanggal mulai shift.
  const todayKey = serverToday ?? formatDate(new Date());
  const selectedDateKey = formatDate(selectedDate);
  const isPastDate = selectedDateKey < todayKey;
  const isFutureDate = selectedDateKey > todayKey;
  // Hanya tanggal hari ini yang boleh diisi; hari yang sudah lewat maupun yang
  // belum tiba terkunci. Server juga mengirim `editable` sebagai sumber
  // kebenaran, termasuk saat aturan batas hari dimatikan sehingga hari TERLEWAT
  // boleh dibuka kembali menjadi DRAF.
  const workStartMinute = toMinutes(workStart);
  const workEndMinute = toMinutes(workEnd);

  const readOnly = dailyLogMissing
    ? isPastDate || isFutureDate || !dailyLogEditable
    : dailyLogStatus === "DISETUJUI"
      || dailyLogStatus === "PERBAIKAN_DIAJUKAN"
      || !dailyLogEditable;
  const canRequestRevision = dailyLogStatus === "DISETUJUI" && dailyLogId !== null;
  const canWithdraw = !isPastDate && !isFutureDate && dailyLogStatus === "MENUNGGU";
  const lockMessage = dailyLogStatus === "PERBAIKAN_DIAJUKAN"
    ? "Perbaikan diajukan, menunggu keputusan atasan."
    : isPastDate
    ? "Tanggal ini sudah lewat sehingga Daily Log terkunci dan tidak dapat diubah."
    : isFutureDate
      ? "Task hanya dapat diisi pada tanggal hari ini. Tanggal ini belum dapat diisi."
      : readOnly
        ? dailyLogStatus === "MENUNGGU"
          ? "Daily Log menunggu keputusan atasan. Tarik kembali jika perlu diperbarui."
          : `Daily Log berstatus ${dailyLogStatusLabel(dailyLogStatus)} tidak dapat diubah.`
        : null;
  const deadlineLabel = dailyLogDeadline
    ? new Intl.DateTimeFormat("id-ID", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(dailyLogDeadline))
    : null;
  const closeConfirmDialog = useCallback(() => {
    setConfirmDialog(null);
    setDeleteError("");
    deleteDialogActive.current = false;
  }, []);

  const loadDailyLog = useCallback(async () => {
    const currentRequestId = ++requestId.current;
    setDailyLogLoading(true);
    setDailyLogMissing(false);
    setDailyLogId(null);
    setDailyLogStatus(null);
    setDailyLogSubmittedAt(null);
    setDailyLogEditable(true);
    setDailyLogDeadline(null);
    setDailyLogRejectionReason(null);
    setDailyLogRevisionReason(null);
    setSavedTasks([]);

    const dateKey = formatDate(selectedDate);
    // Data kalender (libur nasional, cuti, akhir pekan) dimuat bersama Daily Log
    // agar label hari tetap tampil walau Daily Log tanggal itu belum ada.
    const [logResult, calendarResult] = await Promise.allSettled([
      taskService.getDailyLog(dateKey),
      taskService.getCalendar(dateKey, dateKey),
    ]);

    if (currentRequestId !== requestId.current) return false;

    const dayFromLog = logResult.status === "fulfilled" ? logResult.value.day ?? null : null;
    if (calendarResult.status === "fulfilled") {
      setDayInfo(calendarResult.value[0] ?? dayFromLog);
    } else {
      setDayInfo(dayFromLog);
      logger.warn("Gagal memuat kalender hari", { date: dateKey });
    }

    try {
      if (logResult.status === "rejected") throw logResult.reason;
      const dailyLog = logResult.value;
      setDailyLogId(dailyLog.id);
      setDailyLogStatus(dailyLog.status);
      setDailyLogSubmittedAt(dailyLog.submittedAt);
      setDailyLogEditable(dailyLog.editable);
      setDailyLogDeadline(dailyLog.deadline);
      setDailyLogRejectionReason(dailyLog.rejectionReason);
      setDailyLogRevisionReason(dailyLog.revisionReason ?? null);
      setSavedTasks(dailyLog.tasks.map((task) => toTaskDraft(task, projects, masterData)));
      return true;
    } catch (error) {
      setDailyLogId(null);
      setDailyLogStatus(null);
      setDailyLogSubmittedAt(null);
      setDailyLogEditable(true);
      setDailyLogDeadline(null);
      setDailyLogRejectionReason(null);
      setSavedTasks([]);
      if (error instanceof ApiError && error.status === 404) {
        logger.info("Daily Log belum tersedia", { date: dateKey });
        setDailyLogMissing(true);
        return false;
      }
      logger.error("Gagal memuat Daily Log", error, { date: dateKey });
      setNotice(getErrorMessage(error));
      setNoticeIsError(true);
      return false;
    } finally {
      if (currentRequestId === requestId.current) setDailyLogLoading(false);
    }
  }, [masterData, projects, selectedDate]);

  useEffect(() => {
    let active = true;
    // Pengaturan dimuat bersama data awal agar hari aktif server sudah diketahui
    // sebelum Daily Log pertama dimuat. Kegagalan pengaturan tidak menghalangi
    // halaman: tanggal browser dipakai sebagai cadangan.
    const settingsPromise = settingsService.getSettings().catch((error: unknown) => {
      logger.warn("Gagal memuat pengaturan jam kerja", { message: getErrorMessage(error) });
      return null;
    });
    Promise.all([taskService.getProjects(), taskService.getMasterData(), settingsPromise])
      .then(([availableProjects, availableMasterData, settings]) => {
        if (!active) return;
        setProjects(availableProjects);
        setMasterData(availableMasterData);
        setLookupError("");

        if (settings) {
          setWorkStart(settings.workStart);
          setWorkEnd(settings.workEnd);
        }

        const activeDate = settings?.activeDate ?? null;
        if (activeDate) {
          setServerToday(activeDate);
          // Bila pengguna belum berpindah tanggal, buka langsung pada hari aktif
          // server (mis. shift malam setelah tengah malam).
          setSelectedDate((current) =>
            formatDate(current) === formatDate(new Date())
              ? parseDateKey(activeDate)
              : current
          );
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLookupError(getErrorMessage(error));
          setDailyLogLoading(false);
        }
      })
      .finally(() => {
        if (active) setLookupLoading(false);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (lookupLoading || lookupError) return;
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) void loadDailyLog();
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [loadDailyLog, lookupError, lookupLoading]);

  const continueTasks = useMemo<ContinueTask[]>(() => {
    const activeTasks = savedTasks.filter((task) => !task.deletedAt && task.project?.trim());
    if (activeTasks.length === 0) return [];

    const toMinute = (task: TaskFormDraft) => {
      if (typeof task.startMinute === "number" && Number.isFinite(task.startMinute)) {
        return task.startMinute;
      }
      const [hours, minutes] = (task.startTime ?? "").slice(0, 5).split(":").map(Number);
      return Number.isFinite(hours) && Number.isFinite(minutes) ? hours * 60 + minutes : 0;
    };

    const lastTask = [...activeTasks].sort(
      (a, b) => toMinute(a) + a.durationMinutes - (toMinute(b) + b.durationMinutes),
    ).at(-1);
    if (!lastTask?.project?.trim()) return [];

    return [{
      id: lastTask.projectId ?? 0,
      project: lastTask.project.trim(),
      color: lastTask.projectColor ?? null,
      ticket: null,
      startMinute: null,
      durationMinutes: lastTask.durationMinutes,
      type: lastTask.type || null,
      summary: "",
      workStatus: null,
      obstacle: null,
    }];
  }, [savedTasks]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 5000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const openNewTask = async (time?: string | number) => {
    setNotice("");
    setFormError("");
    setFieldErrors({});
    setServerErrorItems([]);
    setEditingTask(null);
    let minute: number | undefined;
    if (typeof time === "number") {
      minute = time;
    } else if (time) {
      const parsed = Number(time);
      if (Number.isFinite(parsed)) minute = parsed;
    }
    const suggestedStartTime = minute != null ? formatClock(minute) : workStart;
    setStartTime(suggestedStartTime);
    setStartMinute(minute);
    logger.info("Membuka form task baru", {
      date: formatDate(selectedDate),
      startTime: suggestedStartTime,
      taskCount: savedTasks.length,
    });

    if (readOnly) {
      setNotice(lockMessage ?? "Daily Log terkunci sehingga task tidak dapat diubah.");
      setNoticeIsError(false);
      return;
    }

    if (dailyLogId === null && dailyLogLoading) {
      setNotice("Daily Log sedang dimuat. Coba lagi sebentar.");
      return;
    }

    if (dailyLogId === null && !dailyLogMissing) {
      setNotice("Daily Log belum dapat dimuat. Periksa koneksi lalu coba lagi.");
      setNoticeIsError(true);
      return;
    }

    if (dailyLogId === null && dailyLogMissing) {
      setDailyLogLoading(true);
      try {
        const dailyLog = await taskService.createDailyLog(formatDate(selectedDate));
        setDailyLogId(dailyLog.id);
        setDailyLogStatus(dailyLog.status);
        setDailyLogSubmittedAt(dailyLog.submittedAt);
        setDailyLogEditable(dailyLog.editable);
        setDailyLogDeadline(dailyLog.deadline);
        setDailyLogRejectionReason(dailyLog.rejectionReason);
        setSavedTasks(dailyLog.tasks.map((task) => toTaskDraft(task, projects, masterData)));
        setDailyLogMissing(false);
        logger.info("Daily Log dibuat", { date: formatDate(selectedDate), dailyLogId: dailyLog.id });
      } catch (error) {
        setNotice(getErrorMessage(error));
        setNoticeIsError(true);
        return;
      } finally {
        setDailyLogLoading(false);
      }
    }

    setPanelOpen(true);
  };

  const saveTask = async (task: TaskFormDraft) => {
    const mode = task.id ? "update" : "create";
    if (readOnly) {
      setFormError(lockMessage ?? "Daily Log terkunci sehingga task tidak dapat disimpan.");
      return;
    }

    if (dailyLogId === null) {
      setFormError("Daily Log untuk tanggal ini belum tersedia. Task belum dapat disimpan.");
      return;
    }

    setSaving(true);
    setFormError("");
    setFieldErrors({});
    setServerErrorItems([]);
    try {
      const taskId = task.id ? Number(task.id) : null;
      if (taskId !== null) {
        if (!Number.isSafeInteger(taskId)) throw new Error("ID task tidak valid; perubahan tidak dapat disimpan.");
        await taskService.update(taskId, task);
      } else {
        await taskService.create(dailyLogId, task);
      }
      setPanelOpen(false);
      setEditingTask(null);
      const refreshed = await loadDailyLog();
      setNotice(refreshed ? (task.id ? "Task diperbarui." : "Task ditambahkan.") : "Task tersimpan, tetapi kalender belum dapat dimuat ulang.");
      setNoticeIsError(!refreshed);
      logger.info(mode === "update" ? "Task diperbarui" : "Task ditambahkan", {
        mode,
        taskId: task.id ?? "-",
        dailyLogId,
        startTime: task.startTime,
        durationMinutes: task.durationMinutes,
        projectId: task.projectId ?? "-",
      });
    } catch (error) {
      if (!(error instanceof ApiError)) {
        logger.error("Gagal menyimpan task", error, {
          mode,
          taskId: task.id ?? "-",
          dailyLogId,
        });
      }
      setFormError("");
      setFieldErrors({});
      setServerErrorItems(toTaskErrorItems(error));
    } finally {
      setSaving(false);
    }
  };

  const performDeleteTask = async (taskId: number) => {
    if (deleteInProgressRef.current) return;
    deleteInProgressRef.current = true;
    setDeleteInProgress(true);
    setDeleteError("");
    try {
      await taskService.delete(taskId);
      const refreshed = await loadDailyLog();
      setNotice(refreshed ? "Task dihapus." : "Task dihapus, tetapi kalender belum dapat dimuat ulang.");
      setNoticeIsError(!refreshed);
      logger.info("Task dihapus", { taskId });
      setConfirmDialog(null);
      deleteDialogActive.current = false;
    } catch (error) {
      if (!(error instanceof ApiError)) logger.error("Gagal menghapus task", error, { taskId });
      if (deleteDialogActive.current) setDeleteError(getErrorMessage(error));
    } finally {
      deleteInProgressRef.current = false;
      setDeleteInProgress(false);
    }
  };

  const deleteTask = (id: string) => {
    if (readOnly) {
      setNotice(lockMessage ?? "Daily Log terkunci sehingga task tidak dapat dihapus.");
      setNoticeIsError(false);
      return;
    }

    const taskId = Number(id);
    if (!Number.isSafeInteger(taskId)) {
      logger.warn("ID task tidak valid untuk dihapus", { taskId: id });
      setNotice("ID task tidak valid; task tidak dapat dihapus.");
      setNoticeIsError(true);
      return;
    }

    setDeleteError("");
    deleteDialogActive.current = true;
    setConfirmDialog({
      title: "Hapus task?",
      description: "Task ini akan dihapus permanen dan tidak dapat dikembalikan.",
      confirmLabel: "Hapus task",
      tone: "danger",
      onConfirm: () => {
        void performDeleteTask(taskId);
      },
    });
  };

  const performSubmitDailyLog = async (id: number, isResubmit: boolean) => {
    setSubmittingDailyLog(true);
    setNotice("");
    try {
      const updated = await taskService.submitDailyLog(id);
      setDailyLogStatus(updated.status);
      setDailyLogSubmittedAt(updated.submittedAt);
      setDailyLogEditable(updated.editable);
      setDailyLogDeadline(updated.deadline);
      setDailyLogRejectionReason(updated.rejectionReason);
      setSavedTasks(updated.tasks.map((task) => toTaskDraft(task, projects, masterData)));
      setNotice(isResubmit ? "Daily Log berhasil dikirim ulang." : "Daily Log berhasil dikirim.");
      setNoticeIsError(false);
      logger.info(isResubmit ? "Daily Log dikirim ulang" : "Daily Log dikirim", {
        dailyLogId: id,
        status: updated.status,
        taskCount: updated.tasks.length,
      });
    } catch (error) {
      logger.error(isResubmit ? "Gagal mengirim ulang Daily Log" : "Gagal mengirim Daily Log", error, { dailyLogId: id });
      setNotice(getErrorMessage(error));
      setNoticeIsError(true);
    } finally {
      setSubmittingDailyLog(false);
    }
  };

  const confirmSubmitDailyLog = (id: number, isResubmit: boolean) => {
    setConfirmDialog({
      title: isResubmit ? "Kirim ulang Daily Log?" : "Kirim Daily Log?",
      description: isResubmit
        ? "Pastikan perbaikan sudah sesuai dengan catatan atasan. Setelah dikirim ulang, Daily Log kembali menunggu keputusan."
        : "Setelah dikirim, task tidak dapat diubah lagi sampai Daily Log ditarik kembali.",
      confirmLabel: isResubmit ? "Kirim Ulang" : "Kirim Daily Log",
      onConfirm: () => {
        setConfirmDialog(null);
        void performSubmitDailyLog(id, isResubmit);
      },
    });
  };

  const submitDailyLog = async () => {
    if (
      readOnly
      || dailyLogId === null
      || savedTasks.length === 0
      || submittingDailyLog
      || checkingHints
    ) {
      return;
    }

    if (dailyLogStatus !== "DRAF" && dailyLogStatus !== "DITOLAK") {
      setNotice("Daily Log tidak dapat dikirim pada status saat ini.");
      setNoticeIsError(true);
      return;
    }

    const isResubmit = dailyLogStatus === "DITOLAK";
    const id = dailyLogId;

    // LBK-KUA-02: tampilkan saran sebelum pengiriman. Kegagalan pemeriksaan
    // tidak boleh menghalangi talent mengirim Daily Log.
    setCheckingHints(true);
    try {
      const check = await taskService.checkSubmit(id);
      if (check.hints.length > 0) {
        setHintDialog({ id, isResubmit, hints: withTaskIdentity(check.hints, savedTasks) });
        return;
      }
    } catch (error) {
      logger.warn("Gagal memeriksa saran sebelum kirim", {
        dailyLogId: id,
        message: getErrorMessage(error),
      });
    } finally {
      setCheckingHints(false);
    }

    confirmSubmitDailyLog(id, isResubmit);
  };

  const sendDespiteHints = () => {
    if (!hintDialog) return;
    const { id, isResubmit } = hintDialog;
    setHintDialog(null);
    void performSubmitDailyLog(id, isResubmit);
  };

  const performWithdrawDailyLog = async (id: number) => {
    setWithdrawingDailyLog(true);
    setNotice("");
    try {
      const updated = await taskService.withdrawDailyLog(id);
      setDailyLogStatus(updated.status);
      setDailyLogSubmittedAt(updated.submittedAt);
      setDailyLogEditable(updated.editable);
      setDailyLogDeadline(updated.deadline);
      setDailyLogRejectionReason(updated.rejectionReason);
      setSavedTasks(updated.tasks.map((task) => toTaskDraft(task, projects, masterData)));
      setNotice("Daily Log ditarik kembali menjadi Draf.");
      setNoticeIsError(false);
      logger.info("Daily Log ditarik kembali", { dailyLogId: id, status: updated.status });
    } catch (error) {
      logger.error("Gagal menarik kembali Daily Log", error, { dailyLogId: id });
      setNotice(getErrorMessage(error));
      setNoticeIsError(true);
    } finally {
      setWithdrawingDailyLog(false);
    }
  };

  const requestRevision = async () => {
    if (
      revisionRequestInProgress.current
      || dailyLogId === null
      || !revisionReasonInput.trim()
      || revisionReasonInput.length > 1000
    ) return;

    revisionRequestInProgress.current = true;
    setRequestingRevision(true);
    setRevisionError("");
    setRevisionFieldError("");
    try {
      const updated = await taskService.requestRevision(dailyLogId, revisionReasonInput.trim());
      setDailyLogStatus(updated.status);
      setDailyLogSubmittedAt(updated.submittedAt);
      setDailyLogEditable(updated.editable);
      setDailyLogDeadline(updated.deadline);
      setDailyLogRejectionReason(updated.rejectionReason);
      setDailyLogRevisionReason(updated.revisionReason ?? null);
      setSavedTasks(updated.tasks.map((task) => toTaskDraft(task, projects, masterData)));
      setRevisionDialogOpen(false);
      setRevisionReasonInput("");
      setNotice("Pengajuan perbaikan berhasil dikirim.");
      setNoticeIsError(false);
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        setRevisionError(error.message || "Alasan wajib diisi.");
        setRevisionFieldError(error.fieldErrors.reason ?? "");
      } else if (error instanceof ApiError && error.status === 403) {
        setRevisionError("Hanya pemilik Daily Log yang dapat mengajukan perbaikan.");
      } else if (error instanceof ApiError && error.status === 404) {
        setRevisionError("Daily Log tidak ditemukan.");
      } else if (error instanceof ApiError && error.status === 409) {
        setRevisionError("Status Daily Log sudah berubah. Muat ulang halaman.");
      } else {
        setRevisionError(getErrorMessage(error));
      }
    } finally {
      revisionRequestInProgress.current = false;
      setRequestingRevision(false);
    }
  };

  const openRevisionRequest = () => {
    setRevisionReasonInput("");
    setRevisionError("");
    setRevisionFieldError("");
    setRevisionDialogOpen(true);
  };

  const withdrawDailyLog = () => {
    if (!canWithdraw || dailyLogId === null || withdrawingDailyLog) {
      return;
    }

    const id = dailyLogId;
    setConfirmDialog({
      title: "Tarik kembali Daily Log?",
      description: "Status Daily Log akan kembali menjadi Draf dan task dapat diubah lagi.",
      confirmLabel: "Tarik Kembali",
      onConfirm: () => {
        setConfirmDialog(null);
        void performWithdrawDailyLog(id);
      },
    });
  };

  return (
    <div className="flex min-h-[calc(100vh-64px)] min-w-0 pb-24 md:pb-0">
      <TimelinePreview
        date={selectedDate}
        onChangeDate={setSelectedDate}
        onAddTask={(time) => openNewTask(time)}
        savedTasks={savedTasks}
        workStartMinute={workStartMinute}
        workEndMinute={workEndMinute}
        onEditTask={(task) => {
          if (readOnly) return;
          setNotice("");
          setFormError("");
          setFieldErrors({});
          setServerErrorItems([]);
          setEditingTask(task);
          setPanelOpen(true);
          logger.info("Membuka form edit task", { taskId: task.id ?? "-", startTime: task.startTime });
        }}
        onDeleteTask={deleteTask}
        loading={dailyLogLoading}
        emptyMessage={dailyLogMissing ? "Daily Log untuk tanggal ini belum tersedia." : ""}
        status={dailyLogStatus}
        day={dayInfo}
        submittedAt={dailyLogSubmittedAt}
        readOnly={readOnly}
        lockMessage={lockMessage}
        deadlineLabel={deadlineLabel}
        rejectionReason={dailyLogRejectionReason}
        revisionReason={dailyLogRevisionReason}
        canRequestRevision={canRequestRevision}
        onRequestRevision={openRevisionRequest}
        canWithdraw={canWithdraw}
        canSubmit={savedTasks.length > 0}
        submitting={submittingDailyLog || checkingHints}
        onSubmit={submitDailyLog}
        withdrawing={withdrawingDailyLog}
        onWithdraw={withdrawDailyLog}
      />
      <SidePanel
        title={editingTask ? "Edit Task" : "Tambah Task"}
        open={panelOpen}
        onClose={() => { setPanelOpen(false); setEditingTask(null); }}
      >
        {dailyLogMissing ? <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800" role="status">Daily Log untuk tanggal ini belum tersedia. Setelah Daily Log dibuat, task dapat ditambahkan.</p> : null}
        {lookupError ? <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">{lookupError}</p> : null}
        <TaskForm
          key={editingTask?.id ?? `new-task-${startMinute ?? startTime}`}
          initialTask={editingTask}
          initialStartTime={startTime}
          initialStartMinute={editingTask ? undefined : startMinute}
          workStart={workStart}
          workEnd={workEnd}
          continueTasks={editingTask ? [] : continueTasks}
          onCancel={() => { setPanelOpen(false); setEditingTask(null); }}
          onSave={saveTask}
          onFieldChange={(field) => {
            setFieldErrors((current) => {
              const next = { ...current };
              delete next[field];
              return next;
            });
            setServerErrorItems((current) => current.filter((item) => item.field && item.field !== field));
            setFormError("");
          }}
          onSubmitAttempt={() => {
            setServerErrorItems((current) => current.filter((item) => item.field));
            setFormError("");
          }}
          projects={projects}
          taskTypes={masterData.types}
          workStatuses={masterData.statuses}
          durations={masterData.durations}
          loading={lookupLoading || dailyLogLoading}
          blocked={dailyLogMissing}
          saving={saving}
          formError={formError}
          fieldErrors={fieldErrors}
          serverErrorItems={serverErrorItems}
        />
      </SidePanel>
      {!panelOpen && !readOnly ? <button type="button" onClick={() => openNewTask()} className="fixed bottom-24 right-4 z-10 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white shadow-lg hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 md:bottom-6 md:right-6">+ Tambah task</button> : null}
      {notice ? <div role={noticeIsError ? "alert" : "status"} className={`fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl px-4 py-3 text-sm font-medium text-white shadow-lg md:bottom-6 ${noticeIsError ? "bg-red-700" : "bg-slate-900"}`}>{notice}</div> : null}
      <Dialog
        open={confirmDialog !== null}
        title={confirmDialog?.title ?? ""}
        confirmLabel={confirmDialog?.confirmLabel ?? ""}
        cancelLabel="Batal"
        tone={confirmDialog?.tone}
        onConfirm={() => confirmDialog?.onConfirm()}
        onCancel={closeConfirmDialog}
      >
        {confirmDialog?.description}
        {confirmDialog?.title === "Hapus task?" && deleteError ? (
          <ErrorNotice
            variant="banner"
            className="mt-3"
            items={[{ id: "delete-error", message: deleteError, source: "server" }]}
          />
        ) : null}
        {deleteInProgress ? <span className="sr-only" role="status">Menghapus task...</span> : null}
      </Dialog>
      <SubmitHintDialog
        open={hintDialog !== null}
        hints={hintDialog?.hints ?? []}
        onFix={() => setHintDialog(null)}
        onSendAnyway={sendDespiteHints}
      />
      <Dialog
        open={revisionDialogOpen}
        title="Ajukan perbaikan"
        confirmLabel={requestingRevision ? "Mengirim..." : "Kirim pengajuan"}
        cancelLabel="Batal"
        onConfirm={() => void requestRevision()}
        onCancel={() => setRevisionDialogOpen(false)}
        disabled={requestingRevision}
        confirmDisabled={!revisionReasonInput.trim() || revisionReasonInput.length > 1000}
      >
        <label htmlFor="revision-reason" className="text-sm font-semibold text-slate-800">
          Alasan (wajib)
        </label>
        <textarea
          id="revision-reason"
          value={revisionReasonInput}
          onChange={(event) => {
            setRevisionReasonInput(event.target.value);
            setRevisionError("");
            setRevisionFieldError("");
          }}
          maxLength={1000}
          rows={4}
          required
          aria-invalid={Boolean(revisionError || revisionFieldError)}
          className="mt-2 w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm leading-5 text-slate-800 focus:border-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-200"
        />
        <p className="mt-1 text-right text-xs text-slate-500">
          {revisionReasonInput.length}/1000
        </p>
        {revisionError ? <p role="alert" className="mt-2 text-sm text-red-700">{revisionError}</p> : null}
        {revisionFieldError ? <p role="alert" className="mt-1 text-sm text-red-700">{revisionFieldError}</p> : null}
      </Dialog>
    </div>
  );
}

/**
 * Melengkapi saran dengan identitas task yang sedang tampil supaya talent
 * langsung mengenali task yang dimaksud, meskipun tiketnya kosong.
 */
function withTaskIdentity(hints: SubmitHint[], tasks: TaskFormDraft[]): SubmitHintItem[] {
  return hints.map((hint) => {
    const task = tasks.find((task) => Number(task.id) === hint.taskId);
    return {
      ...hint,
      ticket: task?.ticket?.trim() || null,
      summary: task?.summary?.trim() || null,
    };
  });
}

function toTaskDraft(task: DailyLog["tasks"][number], projects: ProjectOption[], masterData: TaskMasterData): TaskFormDraft {
  const project = projects.find((item) => item.project_id === task.projectId);
  const workStatus = masterData.statuses.find((item) => item.id === task.workStatusId);
  const taskType = masterData.types.find((item) => item.id === task.taskTypeId);
  const typeName = taskType?.name ?? `Jenis task #${task.taskTypeId}`;
  const isBreakTask = isBreakTaskType(typeName);
  const projectName = project?.project_name ?? task.projectName ?? (task.projectId ? `Proyek #${task.projectId}` : "");
  const projectColor = project?.color ?? task.color ?? "blue";
  return {
    id: String(task.id),
    projectId: task.projectId ?? undefined,
    taskTypeId: task.taskTypeId,
    workStatusId: task.workStatusId ?? undefined,
    project: isBreakTask ? "" : projectName,
    projectColor: projectColor,
    ticket: task.ticket ?? "",
    startTime: task.startTime.slice(0, 5),
    startMinute: task.startMinute,
    durationMinutes: task.durationMinutes,
    type: typeName,
    summary: task.summary ?? "",
    obstacle: task.obstacle ?? "",
    workStatus: workStatus ? toWorkStatus(workStatus.name) : isBreakTask ? "SELESAI" : "BERJALAN",
  };
}

function toWorkStatus(name: string): WorkStatus {
  const normalized = name.toLowerCase();
  if (normalized.includes("selesai") || normalized.includes("complete")) return "SELESAI";
  if (normalized.includes("tertahan") || normalized.includes("blocked") || normalized.includes("hold")) return "TERTAHAN";
  return "BERJALAN";
}

function formatDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "Terjadi kesalahan saat menghubungi server.";
}

const apiFieldMap: Record<string, TaskFormField> = {
  projectId: "project",
  ticket: "ticket",
  startTime: "startTime",
  durationMinutes: "duration",
  taskTypeId: "type",
  summary: "summary",
  workStatusId: "status",
};
const taskFieldLabels: Record<TaskFormField, string> = {
  project: "Proyek",
  ticket: "Tiket",
  startTime: "Mulai",
  duration: "Durasi",
  type: "Jenis task",
  summary: "Ringkasan",
  status: "Status",
};

function toTaskErrorItems(error: unknown): ErrorItem[] {
  return itemsFromApiError(error, (field) => {
    const formField = apiFieldMap[field];
    return formField ? taskFieldLabels[formField] : undefined;
  }).map((item) => ({
    ...item,
    field: item.field ? apiFieldMap[item.field] : undefined,
  }));
}
