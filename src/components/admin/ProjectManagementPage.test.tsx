import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectManagementPage } from "@/components/admin/ProjectManagementPage";
import {
  projectManagementService,
  type ManagedProject,
  type ManagedTalent,
} from "@/services/projectManagementService";

vi.mock("@/services/projectManagementService", () => ({
  projectManagementService: {
    getProjects: vi.fn(),
    getTalents: vi.fn(),
    createProject: vi.fn(),
    assignProject: vi.fn(),
  },
}));

const talents: ManagedTalent[] = [
  { userId: 3, fullName: "Rina Talent", email: "rina@contoh.id", jenis: "MAGANG" },
  { userId: 4, fullName: "Budi Talent", email: "budi@contoh.id", jenis: "KARYAWAN" },
];

const project: ManagedProject = {
  projectId: 1,
  projectName: "Mobile Banking",
  clientName: "Bank XYZ",
  color: "#1565C0",
  talents: [talents[0]],
};

describe("ProjectManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(projectManagementService.getProjects).mockResolvedValue([project]);
    vi.mocked(projectManagementService.getTalents).mockResolvedValue(talents);
    vi.mocked(projectManagementService.createProject).mockResolvedValue({
      ...project,
      projectId: 2,
      projectName: "Proyek Baru",
      clientName: "Client Baru",
      talents: [talents[1]],
    });
    vi.mocked(projectManagementService.assignProject).mockResolvedValue(project);
  });

  it("menampilkan proyek dan talent yang diterima dari API", async () => {
    render(<ProjectManagementPage audience="admin" />);

    expect(await screen.findByText("Mobile Banking")).toBeInTheDocument();
    expect(
      within(screen.getByRole("table")).getByText("Rina Talent"),
    ).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Proyek" })).toHaveValue("1");
  });

  it("membuat proyek baru dengan client dan talent yang dipilih", async () => {
    const user = userEvent.setup();
    render(<ProjectManagementPage audience="admin" />);

    await screen.findByText("Mobile Banking");
    await user.type(screen.getByRole("textbox", { name: "Nama proyek" }), "Proyek Baru");
    await user.type(screen.getByRole("textbox", { name: "Nama client baru" }), "Client Baru");
    await user.click(
      within(
        screen.getByRole("group", { name: "Talent penerima proyek baru" }),
      ).getByRole("checkbox", { name: /Budi Talent/ }),
    );
    await user.click(
      screen.getByRole("button", { name: "Buat dan tugaskan" }),
    );

    await waitFor(() => {
      expect(projectManagementService.createProject).toHaveBeenCalledWith({
        name: "Proyek Baru",
        clientName: "Client Baru",
        color: "#1565C0",
        talentIds: [4],
      });
    });
    expect(
      screen.getByText(/Proyek "Proyek Baru" berhasil dibuat/),
    ).toBeInTheDocument();
  });

  it("menugaskan proyek existing ke talent yang dipilih", async () => {
    const user = userEvent.setup();
    render(<ProjectManagementPage audience="atasan" />);

    await screen.findByText("Mobile Banking");
    await user.click(
      within(
        screen.getByRole("group", { name: "Talent yang ditugaskan" }),
      ).getByRole("checkbox", { name: /Rina Talent/ }),
    );
    await user.click(
      screen.getByRole("button", { name: "Tugaskan proyek" }),
    );

    await waitFor(() => {
      expect(projectManagementService.assignProject).toHaveBeenCalledWith(1, [3]);
    });
  });

  it("menolak submit bila talent belum dipilih", async () => {
    const user = userEvent.setup();
    render(<ProjectManagementPage audience="admin" />);

    await screen.findByText("Mobile Banking");
    await user.type(screen.getByRole("textbox", { name: "Nama proyek" }), "Proyek Baru");
    await user.type(screen.getByRole("textbox", { name: "Nama client baru" }), "Client Baru");
    await user.click(
      screen.getByRole("button", { name: "Buat dan tugaskan" }),
    );

    expect(await screen.findByText("Pilih minimal satu talent.")).toBeInTheDocument();
    expect(projectManagementService.createProject).not.toHaveBeenCalled();
  });
});
