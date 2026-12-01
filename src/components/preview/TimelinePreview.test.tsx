import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TimelinePreview } from "@/components/preview/TimelinePreview";
import type { TaskDraft } from "@/types/task";

function overnightTask(overrides: Partial<TaskDraft> = {}): TaskDraft {
  return {
    project: "Alpha",
    projectColor: "blue",
    ticket: "",
    startTime: "23:00",
    startMinute: 23 * 60,
    durationMinutes: 120,
    type: "Development",
    summary: "Menyelesaikan fitur",
    workStatus: "BERJALAN",
    ...overrides,
  };
}

function breakTask(overrides: Partial<TaskDraft> = {}): TaskDraft {
  return {
    project: "",
    projectColor: "blue",
    ticket: "",
    startTime: "10:30",
    startMinute: 10 * 60 + 30,
    durationMinutes: 30,
    type: "Istirahat",
    summary: "",
    workStatus: "SELESAI",
    ...overrides,
  };
}

function renderTimeline({
  date = new Date("2026-11-17T00:00:00"),
  savedTasks = [],
  onAddTask = vi.fn(),
  workStartMinute,
  workEndMinute,
  status = "DRAF",
  variant = "talent",
  canRequestRevision = false,
}: {
  date?: Date;
  savedTasks?: TaskDraft[];
  onAddTask?: (startMinute?: number) => void;
  workStartMinute?: number;
  workEndMinute?: number;
  status?: string;
  variant?: "talent" | "review";
  canRequestRevision?: boolean;
} = {}) {
  render(
    <TimelinePreview
      date={date}
      onChangeDate={vi.fn()}
      onAddTask={onAddTask}
      savedTasks={savedTasks}
      onEditTask={vi.fn()}
      onDeleteTask={vi.fn()}
      loading={false}
      emptyMessage=""
      status={status}
      day={null}
      submittedAt={null}
      readOnly={false}
      lockMessage={null}
      deadlineLabel={null}
      rejectionReason={null}
      canWithdraw={false}
      canSubmit={false}
      submitting={false}
      onSubmit={vi.fn()}
      canRequestRevision={canRequestRevision}
      onRequestRevision={vi.fn()}
      withdrawing={false}
      onWithdraw={vi.fn()}
      variant={variant}
      workStartMinute={workStartMinute}
      workEndMinute={workEndMinute}
    />,
  );
}

describe("TimelinePreview", () => {
  it("tidak menampilkan ajukan perbaikan pada mode baca-saja review", () => {
    renderTimeline({ status: "DISETUJUI", variant: "review", canRequestRevision: true });

    expect(screen.queryByRole("button", { name: "Ajukan perbaikan" })).not.toBeInTheDocument();
  });

  it("adds timeline rows for tasks after the regular workday", () => {
    renderTimeline({
      savedTasks: [
        {
          project: "Alpha",
          projectColor: "blue",
          ticket: "",
          startTime: "18:00",
          durationMinutes: 60,
          type: "Development",
          summary: "Menyelesaikan fitur",
          workStatus: "BERJALAN",
        },
      ],
    });

    expect(screen.getByText("19.00")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tambah task pukul 18:30" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Development/ })).toHaveStyle({
      gridRow: "21 / span 2",
    });
  });

  it("menampilkan task 22.30 selama 3 jam sebagai satu blok bertanda +1 pada tanggal yang sama", () => {
    renderTimeline({
      savedTasks: [
        overnightTask({
          startTime: "22:30",
          startMinute: 22 * 60 + 30,
          durationMinutes: 180,
        }),
      ],
    });

    expect(screen.getByText("24.00")).toBeInTheDocument();
    expect(screen.getByText("01.00 (+1)")).toBeInTheDocument();
    expect(screen.getByText("01.30 (+1)")).toBeInTheDocument();
    expect(screen.getByText("Lewat hari (+1)")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Development/ })).toHaveLength(1);
    expect(screen.getByText(/22:30/)).toBeInTheDocument();
  });

  it("tidak menampilkan blok task hari berikutnya pada linimasa hari ini", () => {
    renderTimeline();

    expect(screen.queryByText(/Lanjutan/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Development/ })).not.toBeInTheDocument();
  });

  it("memakai jam kerja shift malam sebagai awal linimasa saat belum ada task", () => {
    renderTimeline({ workStartMinute: 20 * 60, workEndMinute: 3 * 60 });

    expect(screen.getByText("20.00")).toBeInTheDocument();
    expect(screen.getByText("03.00 (+1)")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Tambah task mulai 20.00" }),
    ).toHaveStyle({ gridRow: "1 / span 1" });
  });

  it("mengizinkan tambah task pada slot setelah tengah malam untuk shift malam", async () => {
    const user = userEvent.setup();
    const onAddTask = vi.fn();
    renderTimeline({
      onAddTask,
      workStartMinute: 20 * 60,
      workEndMinute: 3 * 60,
    });

    const slot = screen.getByRole("button", { name: "Tambah task pukul 00:00 (+1)" });
    expect(slot).toBeEnabled();

    await user.click(slot);
    expect(onAddTask).toHaveBeenCalledWith(24 * 60);
  });

  it("menyatukan task yang mulai sebelum jam kerja dalam satu blok", () => {
    renderTimeline({
      savedTasks: [
        overnightTask({
          startTime: "06:00",
          startMinute: 6 * 60,
          durationMinutes: 240,
        }),
      ],
    });

    expect(screen.getByText("06.00")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Development/ })).toHaveStyle({
      gridRow: "1 / span 8",
    });
  });

  it("mengirim menit slot yang diklik ke form", async () => {
    const user = userEvent.setup();
    const onAddTask = vi.fn();
    renderTimeline({ onAddTask });

    await user.click(screen.getByRole("button", { name: "Tambah task pukul 09:30" }));

    expect(onAddTask).toHaveBeenCalledWith(570);
  });

  it("menaruh tombol Tambah task pada baris jam mulai berikutnya", async () => {
    const user = userEvent.setup();
    const onAddTask = vi.fn();
    renderTimeline({
      onAddTask,
      savedTasks: [
        {
          project: "Alpha",
          projectColor: "blue",
          ticket: "",
          startTime: "08:00",
          durationMinutes: 60,
          type: "Development",
          summary: "Menyelesaikan fitur",
          workStatus: "BERJALAN",
        },
      ],
    });

    const addButton = screen.getByRole("button", { name: "Tambah task mulai 09.00" });
    expect(addButton).toHaveStyle({ gridRow: "3 / span 1" });

    await user.click(addButton);
    expect(onAddTask).toHaveBeenCalledWith(540);
  });

  it("tetap menaruh tombol Tambah task pada baris jam ketika jam itu adalah batas linimasa", () => {
    renderTimeline({
      savedTasks: [
        {
          project: "Alpha",
          projectColor: "blue",
          ticket: "",
          startTime: "08:00",
          durationMinutes: 540,
          type: "Development",
          summary: "Menyelesaikan fitur",
          workStatus: "BERJALAN",
        },
      ],
    });

    expect(screen.getByRole("button", { name: "Tambah task mulai 17.00" })).toHaveStyle({
      gridRow: "19 / span 1",
    });
  });

  it("menampilkan task dini hari milik tanggal itu sebagai task yang dapat diedit", () => {
    renderTimeline({
      date: new Date("2026-11-18T00:00:00"),
      savedTasks: [
        overnightTask({
          id: "7",
          startTime: "01:00",
          startMinute: 60,
          durationMinutes: 30,
        }),
      ],
    });

    expect(screen.getByRole("button", { name: /Development/ })).toBeInTheDocument();
    expect(screen.getByText("1 task")).toBeInTheDocument();
  });

  it("memanggil onChangeDate dengan tanggal sebelumnya saat tombol hari sebelumnya diklik", async () => {
    const user = userEvent.setup();
    const onChangeDate = vi.fn();
    render(
      <TimelinePreview
        date={new Date("2026-11-17T00:00:00")}
        onChangeDate={onChangeDate}
        onAddTask={vi.fn()}
        savedTasks={[]}
          onEditTask={vi.fn()}
        onDeleteTask={vi.fn()}
        loading={false}
        emptyMessage=""
        status="DRAF"
        day={null}
        submittedAt={null}
        readOnly={false}
        lockMessage={null}
        deadlineLabel={null}
        rejectionReason={null}
        canWithdraw={false}
        canSubmit={false}
        submitting={false}
        onSubmit={vi.fn()}
        withdrawing={false}
        onWithdraw={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hari sebelumnya" }));

    expect(onChangeDate).toHaveBeenCalledOnce();
    const nextDate = onChangeDate.mock.calls[0][0] as Date;
    expect(nextDate.getDate()).toBe(16);
  });

  it("memanggil onChangeDate dengan tanggal berikutnya saat tombol hari berikutnya diklik", async () => {
    const user = userEvent.setup();
    const onChangeDate = vi.fn();
    render(
      <TimelinePreview
        date={new Date("2026-11-17T00:00:00")}
        onChangeDate={onChangeDate}
        onAddTask={vi.fn()}
        savedTasks={[]}
          onEditTask={vi.fn()}
        onDeleteTask={vi.fn()}
        loading={false}
        emptyMessage=""
        status="DRAF"
        day={null}
        submittedAt={null}
        readOnly={false}
        lockMessage={null}
        deadlineLabel={null}
        rejectionReason={null}
        canWithdraw={false}
        canSubmit={false}
        submitting={false}
        onSubmit={vi.fn()}
        withdrawing={false}
        onWithdraw={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: "Hari berikutnya" }));

    expect(onChangeDate).toHaveBeenCalledOnce();
    const nextDate = onChangeDate.mock.calls[0][0] as Date;
    expect(nextDate.getDate()).toBe(18);
  });

  it("menampilkan label Libur nasional ketika day.holidayName ada", () => {
    render(
      <TimelinePreview
        date={new Date("2026-11-17T00:00:00")}
        onChangeDate={vi.fn()}
        onAddTask={vi.fn()}
        savedTasks={[]}
          onEditTask={vi.fn()}
        onDeleteTask={vi.fn()}
        loading={false}
        emptyMessage=""
        status="DRAF"
        day={{ date: "2026-11-17", workingDay: false, holidayName: "Hari Kemerdekaan", onLeave: false, weekend: false }}
        submittedAt={null}
        readOnly={false}
        lockMessage={null}
        deadlineLabel={null}
        rejectionReason={null}
        canWithdraw={false}
        canSubmit={false}
        submitting={false}
        onSubmit={vi.fn()}
        withdrawing={false}
        onWithdraw={vi.fn()}
      />,
    );

    expect(screen.getByText("Libur: Hari Kemerdekaan")).toBeInTheDocument();
  });

  it("menampilkan label Cuti ketika day.onLeave true", () => {
    render(
      <TimelinePreview
        date={new Date("2026-11-17T00:00:00")}
        onChangeDate={vi.fn()}
        onAddTask={vi.fn()}
        savedTasks={[]}
          onEditTask={vi.fn()}
        onDeleteTask={vi.fn()}
        loading={false}
        emptyMessage=""
        status="DRAF"
        day={{ date: "2026-11-17", workingDay: false, holidayName: null, onLeave: true, weekend: false }}
        submittedAt={null}
        readOnly={false}
        lockMessage={null}
        deadlineLabel={null}
        rejectionReason={null}
        canWithdraw={false}
        canSubmit={false}
        submitting={false}
        onSubmit={vi.fn()}
        withdrawing={false}
        onWithdraw={vi.fn()}
      />,
    );

    expect(screen.getByText("Cuti")).toBeInTheDocument();
  });

  it("menampilkan label Akhir pekan ketika day.weekend true", () => {
    render(
      <TimelinePreview
        date={new Date("2026-11-17T00:00:00")}
        onChangeDate={vi.fn()}
        onAddTask={vi.fn()}
        savedTasks={[]}
          onEditTask={vi.fn()}
        onDeleteTask={vi.fn()}
        loading={false}
        emptyMessage=""
        status="DRAF"
        day={{ date: "2026-11-17", workingDay: false, holidayName: null, onLeave: false, weekend: true }}
        submittedAt={null}
        readOnly={false}
        lockMessage={null}
        deadlineLabel={null}
        rejectionReason={null}
        canWithdraw={false}
        canSubmit={false}
        submitting={false}
        onSubmit={vi.fn()}
        withdrawing={false}
        onWithdraw={vi.fn()}
      />,
    );

    expect(screen.getByText("Akhir pekan")).toBeInTheDocument();
  });

  it("menampilkan lockMessage ketika readOnly", () => {
    render(
      <TimelinePreview
        date={new Date("2026-11-17T00:00:00")}
        onChangeDate={vi.fn()}
        onAddTask={vi.fn()}
        savedTasks={[]}
          onEditTask={vi.fn()}
        onDeleteTask={vi.fn()}
        loading={false}
        emptyMessage=""
        status="DRAF"
        day={null}
        submittedAt={null}
        readOnly={true}
        lockMessage="Tanggal ini sudah lewat sehingga Daily Log terkunci."
        deadlineLabel={null}
        rejectionReason={null}
        canWithdraw={false}
        canSubmit={false}
        submitting={false}
        onSubmit={vi.fn()}
        withdrawing={false}
        onWithdraw={vi.fn()}
      />,
    );

    expect(screen.getByText("Tanggal ini sudah lewat sehingga Daily Log terkunci.")).toBeInTheDocument();
  });

  it("tidak menampilkan baris istirahat statis pada jam 12.00", () => {
    renderTimeline();

    expect(screen.queryByText("Istirahat")).not.toBeInTheDocument();
  });

  it("menampilkan istirahat sesuai jam inputan dan tidak menghitungnya sebagai jam kerja", () => {
    renderTimeline({
      savedTasks: [
        {
          project: "Alpha",
          projectColor: "blue",
          ticket: "",
          startTime: "08:00",
          durationMinutes: 60,
          type: "Development",
          summary: "Menyelesaikan fitur",
          workStatus: "BERJALAN",
        },
        breakTask(),
      ],
    });

    expect(screen.getByRole("button", { name: /Istirahat/ })).toHaveStyle({
      gridRow: "6 / span 1",
    });
    expect(screen.queryByText("1 j 30 m")).not.toBeInTheDocument();
    expect(screen.getByText("1 j")).toBeInTheDocument();
  });

  it("membagi 2 task yang overlap menjadi 2 kolom proporsional", () => {
    renderTimeline({
      savedTasks: [
        {
          id: "1",
          project: "Alpha",
          projectColor: "blue",
          ticket: "",
          startTime: "08:00",
          durationMinutes: 60,
          type: "Development",
          summary: "Task pertama",
          workStatus: "BERJALAN",
        },
        {
          id: "2",
          project: "Beta",
          projectColor: "blue",
          ticket: "",
          startTime: "08:00",
          durationMinutes: 60,
          type: "Development",
          summary: "Task kedua",
          workStatus: "BERJALAN",
        },
      ],
    });

    const tasks = screen.getAllByRole("button", { name: /Development/ });
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toHaveStyle({ gridColumn: "1" });
    expect(tasks[1]).toHaveStyle({ gridColumn: "2" });
  });
});
