import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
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

  it("menampilkan daftar atasan dan anggota tim", async () => {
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

    render(<SupervisorTeamsPanel />);

    expect(screen.getByText("Memuat daftar atasan...")).toBeInTheDocument();
    expect(await screen.findByText("Budi Atasan")).toBeInTheDocument();
    expect(screen.getByText("budi@contoh.id")).toBeInTheDocument();
    expect(screen.getByText("Ani Talent")).toBeInTheDocument();
    expect(screen.getByText("ani@contoh.id")).toBeInTheDocument();
    expect(screen.getByText("Cici Talent")).toBeInTheDocument();
    expect(screen.getByText("2 anggota")).toBeInTheDocument();
  });

  it("menampilkan pesan kosong saat tidak ada atasan", async () => {
    getSupervisorTeams.mockResolvedValue([]);
    render(<SupervisorTeamsPanel />);
    expect(await screen.findByText("Belum ada data atasan/tim.")).toBeInTheDocument();
  });

  it("menampilkan pesan galat saat gagal memuat", async () => {
    getSupervisorTeams.mockRejectedValue(new Error("fail"));
    render(<SupervisorTeamsPanel />);
    expect(await screen.findByText("Daftar atasan belum dapat dimuat.")).toBeInTheDocument();
  });
});
