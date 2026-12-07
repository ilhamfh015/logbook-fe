import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SupervisorTeamsPanel } from "@/components/admin/SupervisorTeamsPanel";

const { getSupervisorTeams } = vi.hoisted(() => ({
  getSupervisorTeams: vi.fn(),
}));

vi.mock("@/services/adminService", () => ({
  adminService: { getSupervisorTeams },
}));

describe("SupervisorTeamsPanel", () => {
  beforeEach(() => {
    getSupervisorTeams.mockReset();
  });

  it("menampilkan daftar atasan lalu anggota tim saat diklik", async () => {
    getSupervisorTeams.mockResolvedValue([
      {
        supervisorId: 10,
        supervisorName: "Budi Atasan",
        supervisorEmail: "budi@contoh.id",
        supervisorJenis: "KARYAWAN",
        teamSize: 2,
        members: [
          { userId: 1, fullName: "Ani Talent", email: "ani@contoh.id", jenis: "MAGANG" },
          { userId: 2, fullName: "Cici Talent", email: "cici@contoh.id", jenis: "PKL" },
        ],
      },
    ]);

    const user = userEvent.setup();
    render(<SupervisorTeamsPanel />);

    expect(screen.getByText("Memuat daftar atasan...")).toBeInTheDocument();
    expect(await screen.findByText("Budi Atasan")).toBeInTheDocument();
    expect(screen.getAllByText("budi@contoh.id").length).toBeGreaterThan(0);

    // Anggota belum tampil sebelum diklik.
    expect(screen.queryByText("Ani Talent")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Lihat tim Budi Atasan" }));

    expect(await screen.findByText("Anggota tim Budi Atasan")).toBeInTheDocument();
    expect(screen.getByText("Ani Talent")).toBeInTheDocument();
    expect(screen.getByText("ani@contoh.id")).toBeInTheDocument();
    expect(screen.getByText("Cici Talent")).toBeInTheDocument();
  });

  it("menampilkan pesan kosong saat tidak ada atasan", async () => {
    getSupervisorTeams.mockResolvedValue([]);
    render(<SupervisorTeamsPanel />);
    expect(await screen.findByText("Belum ada data atasan.")).toBeInTheDocument();
  });

  it("menampilkan pesan galat saat gagal memuat", async () => {
    getSupervisorTeams.mockRejectedValue(new Error("fail"));
    render(<SupervisorTeamsPanel />);
    expect(await screen.findByText("Daftar atasan belum dapat dimuat.")).toBeInTheDocument();
  });
});
