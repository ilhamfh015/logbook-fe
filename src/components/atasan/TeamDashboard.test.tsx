import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TeamDashboard } from "@/components/atasan/TeamDashboard";
import { ApiError } from "@/services/apiClient";
import { getPendingDays, getTeam } from "@/services/teamService";

vi.mock("@/services/teamService", () => ({
  getTeam: vi.fn(),
  getPendingDays: vi.fn(),
}));

const mockedGetTeam = vi.mocked(getTeam);
const mockedGetPendingDays = vi.mocked(getPendingDays);
type PendingDay = Awaited<ReturnType<typeof getPendingDays>>[number];

const todayJakarta = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());

function mockPendingDays(waiting: PendingDay[] = [], repairs: PendingDay[] = []) {
  mockedGetPendingDays.mockImplementation(async (status) => (
    status === "PERBAIKAN_DIAJUKAN" ? repairs : waiting
  ));
}

const teamResponse = [
  {
    userId: 27,
    fullName: "Rina Aulia",
    email: "rina@example.test",
    jenis: "PKL",
    date: "2026-11-17",
    dailyLogId: 73,
    status: "MENUNGGU",
    totalDurationMinutes: 420,
    pendingDays: 3,
  },
];

describe("TeamDashboard", () => {
  beforeEach(() => {
    mockedGetTeam.mockReset();
    mockedGetPendingDays.mockReset();
    mockPendingDays();
  });

  it("menampilkan loading lalu anggota dengan tautan aktif", async () => {
    let resolveTeam!: (result: typeof teamResponse) => void;
    mockedGetTeam.mockReturnValue(new Promise((resolve) => {
      resolveTeam = resolve;
    }));
    mockPendingDays([{
      userId: 27,
      dailyLogId: 73,
      date: "2026-11-17",
      totalDurationMinutes: 420,
      submittedAt: "2026-11-18T01:00:00Z",
      autoSubmitted: false,
    }]);

    render(<TeamDashboard />);

    expect(screen.getByRole("status")).toHaveTextContent("Memuat daftar tim...");
    resolveTeam(teamResponse);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    expect(screen.getByText("PKL")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buka Daily Log Rina Aulia" })).toHaveAttribute("href", "/tim/27/2026-11-17");
    fireEvent.click(screen.getByRole("button", { name: "Lihat rincian hari menunggu Rina Aulia" }));
    expect(screen.getByRole("link", { name: "Buka Daily Log Rina Aulia Sel 17 Nov · 7 j" })).toHaveAttribute(
      "href",
      "/tim/27/2026-11-17",
    );
  });

  it("menampilkan galat lalu mencoba ulang permintaan", async () => {
    const user = userEvent.setup();
    mockedGetTeam
      .mockRejectedValueOnce(new ApiError(403, "Anda tidak memiliki akses."))
      .mockResolvedValueOnce(teamResponse);

    render(<TeamDashboard />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Anda tidak memiliki akses.");
    await user.click(screen.getByRole("button", { name: "Coba lagi" }));

    await waitFor(() => expect(mockedGetTeam).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
  });

  it("menampilkan keadaan kosong dengan kontrol tanggal yang dapat dipakai", async () => {
    mockedGetTeam.mockResolvedValue([]);

    render(<TeamDashboard />);

    expect(await screen.findByText("Belum ada anggota tim.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Hari sebelumnya" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Hari berikutnya" })).toBeDisabled();
    expect(screen.getByLabelText("Tanggal")).toHaveValue(todayJakarta);
    expect(screen.getByLabelText("Tanggal")).toHaveAttribute("max", todayJakarta);
    expect(screen.queryByText(/Data demonstrasi/)).not.toBeInTheDocument();
  });

  it("membuka pemilih tanggal saat kontrol tanggal diklik", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);
    const showPicker = vi.fn();
    Object.defineProperty(HTMLInputElement.prototype, "showPicker", {
      configurable: true,
      value: showPicker,
    });

    render(<TeamDashboard />);

    await screen.findByText("Rina Aulia");
    fireEvent.click(screen.getByLabelText("Tanggal"));

    expect(showPicker).toHaveBeenCalledTimes(1);
  });

  it("memuat ulang daftar tim saat tanggal dipilih", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);

    render(<TeamDashboard />);

    await screen.findByText("Rina Aulia");
    fireEvent.change(screen.getByLabelText("Tanggal"), {
      target: { value: "2026-11-10" },
    });

    await waitFor(() =>
      expect(mockedGetTeam).toHaveBeenLastCalledWith("ATASAN", "2026-11-10"),
    );
    expect(screen.getByLabelText("Tanggal")).toHaveValue("2026-11-10");
    expect(screen.getByText("Selasa, 10 Nov 2026")).toBeInTheDocument();
    expect(
      screen.getByText("Status aktivitas anggota pada Selasa, 10 Nov 2026"),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hari ini" }));

    await waitFor(() =>
      expect(mockedGetTeam).toHaveBeenLastCalledWith("ATASAN", todayJakarta),
    );
    expect(screen.getByLabelText("Tanggal")).toHaveValue(todayJakarta);
  });

  it("berpindah ke hari sebelumnya lewat tombol navigasi", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);

    render(<TeamDashboard />);

    await screen.findByText("Rina Aulia");
    fireEvent.click(screen.getByRole("button", { name: "Hari sebelumnya" }));

    await waitFor(() =>
      expect(mockedGetTeam).toHaveBeenLastCalledWith("ATASAN", "2026-11-16"),
    );
  });

  it("menampilkan '-' jika API tidak memberi status cuti atau libur", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);

    render(<TeamDashboard />);

    await screen.findByText("Rina Aulia");
    const leaveCard = screen.getByText("Cuti atau libur").closest("article");
    expect(leaveCard).not.toBeNull();
    expect(within(leaveCard!).getByText("-")).toBeInTheDocument();
  });

  it("memakai label seluruh talent untuk tampilan admin", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);

    render(<TeamDashboard audience="admin" />);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    expect(
      screen.getByText("Seluruh talent yang tercatat dalam Log Book"),
    ).toBeInTheDocument();
    expect(screen.getByText("Total talent")).toBeInTheDocument();
    expect(screen.getByText("Ringkasan seluruh talent")).toBeInTheDocument();
    expect(mockedGetTeam).toHaveBeenCalledWith("ADMIN", undefined);
    expect(
      screen.getByRole("link", { name: "Buka Daily Log Rina Aulia" }),
    ).toHaveAttribute("href", "/admin/tim/27/2026-11-17");
  });

  it("meminta cakupan atasan secara default", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);

    render(<TeamDashboard />);

    await screen.findByText("Rina Aulia");
    expect(mockedGetTeam).toHaveBeenCalledWith("ATASAN", undefined);
  });

  it("menampilkan chip tertaut berurutan dengan tag otomatis dan jumlah dari daftar", async () => {
    mockedGetTeam.mockResolvedValue([
      ...teamResponse,
      { ...teamResponse[0], userId: 28, fullName: "Sari Aulia", status: "DRAF", pendingDays: 0 },
    ]);
    mockPendingDays([
      {
        userId: 27,
        dailyLogId: 74,
        date: "2026-11-09",
        totalDurationMinutes: 450,
        submittedAt: "2026-11-10T01:00:00Z",
        autoSubmitted: false,
      },
      {
        userId: 27,
        dailyLogId: 73,
        date: "2026-11-06",
        totalDurationMinutes: 480,
        submittedAt: "2026-11-07T01:00:00Z",
        autoSubmitted: true,
      },
      {
        userId: 28,
        dailyLogId: 75,
        date: "2026-11-24",
        totalDurationMinutes: null,
        submittedAt: "2026-11-25T01:00:00Z",
        autoSubmitted: false,
      },
    ]);

    render(<TeamDashboard />);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    expect(screen.queryByText("Jum 6 Nov · 8 j")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lihat rincian hari menunggu Rina Aulia" }));

    const rinaDialog = screen.getByRole("dialog", { name: "Rincian hari menunggu Rina Aulia" });
    expect(within(rinaDialog).getByText("Jum 6 Nov · 8 j")).toBeInTheDocument();
    expect(within(rinaDialog).getByText("Sen 9 Nov · 7 j 30 m")).toBeInTheDocument();
    expect(within(rinaDialog).getByRole("link", { name: "Buka Daily Log Rina Aulia Jum 6 Nov · 8 j" })).toHaveAttribute(
      "href",
      "/tim/27/2026-11-06",
    );
    expect(within(rinaDialog).getByText("terkirim otomatis")).toBeInTheDocument();

    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Rincian hari menunggu Rina Aulia" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Lihat rincian hari menunggu Sari Aulia" }));
    const sariDialog = screen.getByRole("dialog", { name: "Rincian hari menunggu Sari Aulia" });
    expect(within(sariDialog).getByText("Sel 24 Nov")).toBeInTheDocument();
    expect(within(sariDialog).queryByText("terkirim otomatis")).not.toBeInTheDocument();
    expect(screen.getByText("Menunggu keputusan", { selector: "p" }).closest("article")).toHaveTextContent("3 hari");
    expect(mockedGetPendingDays).toHaveBeenCalledWith();
    expect(mockedGetPendingDays).toHaveBeenCalledWith("PERBAIKAN_DIAJUKAN");
  });

  it("menampilkan Tidak ada untuk anggota tanpa hari menunggu", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);
    mockPendingDays();

    render(<TeamDashboard />);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    expect(screen.getByText("Tidak ada")).toBeInTheDocument();
  });

  it("memakai fallback pendingDays dan pesan netral bila daftar gagal dimuat", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);
    mockedGetPendingDays.mockImplementation(async (status) => {
      if (status === "PERBAIKAN_DIAJUKAN") return [];
      throw new ApiError(403, "Tidak memiliki akses.");
    });

    render(<TeamDashboard />);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    expect(screen.getByText("Daftar hari menunggu belum dapat dimuat.")).toBeInTheDocument();
    expect(screen.getByText("Menunggu keputusan", { selector: "p" }).closest("article")).toHaveTextContent("3 hari");
    expect(screen.getByText("3 hari menunggu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lihat rincian hari menunggu Rina Aulia" }));
    const dialog = screen.getByRole("dialog", { name: "Rincian hari menunggu Rina Aulia" });
    expect(within(dialog).getByRole("link", {
      name: "Buka Daily Log Rina Aulia Sel 17 Nov · 7 j",
    })).toHaveAttribute("href", "/tim/27/2026-11-17");
    expect(within(dialog).getByText("+2 hari lainnya")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("menampilkan chip perbaikan dan menunggu berurutan dengan hitungan terpisah", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);
    mockPendingDays([{
      userId: 27,
      dailyLogId: 73,
      date: "2026-11-09",
      totalDurationMinutes: 450,
      submittedAt: "2026-11-10T01:00:00Z",
      autoSubmitted: true,
    }], [{
      userId: 27,
      dailyLogId: 74,
      date: "2026-11-06",
      totalDurationMinutes: 450,
      submittedAt: "2026-11-07T01:00:00Z",
      autoSubmitted: true,
    }]);

    render(<TeamDashboard />);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    const row = screen.getByText("Rina Aulia").closest("tr");
    expect(row).not.toBeNull();
    const pendingCell = within(row!).getAllByRole("cell")[3];
    expect(within(pendingCell).getByText("1 perbaikan")).toBeInTheDocument();
    expect(within(pendingCell).getByText("1 hari menunggu")).toBeInTheDocument();
    expect(within(pendingCell).queryByRole("link")).not.toBeInTheDocument();

    fireEvent.click(within(pendingCell).getByRole("button", { name: "Lihat rincian hari menunggu Rina Aulia" }));
    const dialog = screen.getByRole("dialog", { name: "Rincian hari menunggu Rina Aulia" });
    const dayLinks = within(dialog).getAllByRole("link");

    expect(dayLinks.map((link) => link.getAttribute("href"))).toEqual([
      "/tim/27/2026-11-06",
      "/tim/27/2026-11-09",
    ]);
    expect(within(dialog).getByRole("link", {
      name: "Buka perbaikan Daily Log Rina Aulia Jum 6 Nov · 7 j 30 m",
    })).toHaveClass("bg-cyan-50");
    expect(within(dialog).getByText("Perbaikan diajukan", { selector: "span" })).toBeInTheDocument();
    expect(within(dialog).getByRole("link", {
      name: "Buka Daily Log Rina Aulia Sen 9 Nov · 7 j 30 m",
    })).toHaveClass("bg-slate-50");
    expect(within(dialog).getAllByText("terkirim otomatis")).toHaveLength(2);
    expect(screen.getByText("Menunggu keputusan", { selector: "p" }).closest("article"))
      .toHaveTextContent("1 hari");
    expect(screen.getByText("Perbaikan diajukan", { selector: "p" }).closest("article"))
      .toHaveTextContent("1");
  });

  it("mempertahankan daftar menunggu dan memakai fallback perbaikan jika daftar perbaikan gagal", async () => {
    mockedGetTeam.mockResolvedValue([{
      ...teamResponse[0],
      status: "PERBAIKAN_DIAJUKAN",
    }]);
    mockedGetPendingDays.mockImplementation(async (status) => {
      if (status === "PERBAIKAN_DIAJUKAN") {
        throw new ApiError(404, "Tidak ditemukan.");
      }
      return [{
        userId: 27,
        dailyLogId: 75,
        date: "2026-11-09",
        totalDurationMinutes: 450,
        submittedAt: "2026-11-10T01:00:00Z",
        autoSubmitted: false,
      }];
    });

    render(<TeamDashboard />);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    expect(screen.getByText("Daftar perbaikan belum dapat dimuat.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lihat rincian hari menunggu Rina Aulia" }));
    const dialog = screen.getByRole("dialog", { name: "Rincian hari menunggu Rina Aulia" });
    expect(within(dialog).getByRole("link", {
      name: "Buka perbaikan Daily Log Rina Aulia Sel 17 Nov · 7 j",
    })).toHaveAttribute("href", "/tim/27/2026-11-17");
    expect(within(dialog).getByRole("link", {
      name: "Buka Daily Log Rina Aulia Sen 9 Nov · 7 j 30 m",
    })).toBeInTheDocument();
    expect(screen.getByText("Perbaikan diajukan", { selector: "p" }).closest("article"))
      .toHaveTextContent("1");
  });

  it("mempertahankan daftar perbaikan dan memakai fallback menunggu jika daftar menunggu gagal", async () => {
    mockedGetTeam.mockResolvedValue([{
      ...teamResponse[0],
      status: "PERBAIKAN_DIAJUKAN",
      pendingDays: 3,
    }]);
    mockedGetPendingDays.mockImplementation(async (status) => {
      if (status === "PERBAIKAN_DIAJUKAN") {
        return [{
          userId: 27,
          dailyLogId: 76,
          date: "2026-11-06",
          totalDurationMinutes: null,
          submittedAt: "2026-11-07T01:00:00Z",
          autoSubmitted: false,
        }];
      }
      throw new ApiError(400, "Gagal memuat.");
    });

    render(<TeamDashboard />);

    expect(await screen.findByText("Rina Aulia")).toBeInTheDocument();
    expect(screen.getByText("Daftar hari menunggu belum dapat dimuat.")).toBeInTheDocument();
    expect(screen.getByText("3 hari menunggu")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Lihat rincian hari menunggu Rina Aulia" }));
    const dialog = screen.getByRole("dialog", { name: "Rincian hari menunggu Rina Aulia" });
    expect(within(dialog).getByRole("link", {
      name: "Buka perbaikan Daily Log Rina Aulia Jum 6 Nov",
    })).toHaveAttribute("href", "/tim/27/2026-11-06");
    expect(screen.getByText("Menunggu keputusan", { selector: "p" }).closest("article"))
      .toHaveTextContent("3 hari");
    expect(screen.getByText("Perbaikan diajukan", { selector: "p" }).closest("article"))
      .toHaveTextContent("1");
  });

  it("memfilter anggota berdasarkan nama tanpa membedakan huruf besar-kecil", async () => {
    mockedGetTeam.mockResolvedValue([
      ...teamResponse,
      { ...teamResponse[0], userId: 28, fullName: "Sari Aulia", status: "DRAF", pendingDays: 0 },
    ]);

    render(<TeamDashboard />);

    await screen.findByText("Rina Aulia");
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari anggota" }), {
      target: { value: "sari" },
    });

    expect(screen.getByText("Sari Aulia")).toBeInTheDocument();
    expect(screen.queryByText("Rina Aulia")).not.toBeInTheDocument();
    expect(screen.getByText("Menampilkan 1 dari 2 anggota")).toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Cari anggota" }), {
      target: { value: "" },
    });

    expect(screen.getByText("Rina Aulia")).toBeInTheDocument();
    expect(screen.getByText("Sari Aulia")).toBeInTheDocument();
    expect(screen.queryByText(/Menampilkan/)).not.toBeInTheDocument();
  });

  it("menampilkan keadaan kosong saat pencarian tidak menemukan anggota", async () => {
    mockedGetTeam.mockResolvedValue(teamResponse);

    render(<TeamDashboard />);

    await screen.findByText("Rina Aulia");
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari anggota" }), {
      target: { value: "Budi" },
    });

    expect(screen.getByText('Tidak ada anggota bernama "Budi".')).toBeInTheDocument();
    expect(screen.getByText("Menampilkan 0 dari 1 anggota")).toBeInTheDocument();
  });
});
