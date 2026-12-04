import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ProjectManagementPage } from "@/components/admin/ProjectManagementPage";
import { renderWithToast } from "@/test/renderWithToast";
import { ApiError } from "@/services/apiClient";
import {
  projectManagementService,
  type ManagedClient,
  type ManagedProject,
  type ManagedTalent,
} from "@/services/projectManagementService";

vi.mock("@/services/projectManagementService", () => ({
  projectManagementService: {
    getClients: vi.fn(),
    getProjects: vi.fn(),
    getTalents: vi.fn(),
    createProject: vi.fn(),
    assignProject: vi.fn(),
    deleteProject: vi.fn(),
    unassignTalent: vi.fn(),
  },
}));

type User = ReturnType<typeof userEvent.setup>;

const clients: ManagedClient[] = [
  { clientId: 1, clientName: "Bank XYZ", color: "#1565C0" },
  { clientId: 2, clientName: "Asuransi ABC", color: "#B45309" },
];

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

async function chooseOption(user: User, name: string, optionName: string | RegExp) {
  const input = screen.getByRole("combobox", { name });
  await user.click(input);
  const listbox = await screen.findByRole("listbox");
  await user.click(within(listbox).getByRole("option", { name: optionName }));
}

describe("ProjectManagementPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(projectManagementService.getClients).mockResolvedValue(clients);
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
    vi.mocked(projectManagementService.deleteProject).mockResolvedValue(undefined);
    vi.mocked(projectManagementService.unassignTalent).mockResolvedValue(undefined);
  });

  it("menampilkan proyek dan pilihan proyek yang dapat dicari", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="admin" />);

    expect(await screen.findByText("Mobile Banking")).toBeInTheDocument();
    expect(
      within(screen.getByRole("table")).getByText("Rina Talent"),
    ).toBeInTheDocument();

    const projectInput = screen.getByRole("combobox", { name: "Proyek" });
    await user.click(projectInput);
    await user.type(projectInput, "Mobile");

    const listbox = await screen.findByRole("listbox");
    expect(
      within(listbox).getByRole("option", { name: "Mobile Banking — Bank XYZ" }),
    ).toBeInTheDocument();
    expect(
      within(listbox).queryByRole("option", { name: "+ Buat proyek baru" }),
    ).not.toBeInTheDocument();
  });

  it("menyaring daftar client pada dropdown", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="admin" />);
    await screen.findByText("Mobile Banking");

    await chooseOption(user, "Proyek", "+ Buat proyek baru");

    const clientInput = screen.getByRole("combobox", { name: "Client" });
    await user.click(clientInput);
    await user.type(clientInput, "Asuransi");

    const listbox = await screen.findByRole("listbox");
    expect(
      within(listbox).getByRole("option", { name: "Asuransi ABC" }),
    ).toBeInTheDocument();
    expect(
      within(listbox).queryByRole("option", { name: "Bank XYZ" }),
    ).not.toBeInTheDocument();
  });

  it("membuat proyek baru dengan client existing", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="admin" />);
    await screen.findByText("Mobile Banking");

    await chooseOption(user, "Proyek", "+ Buat proyek baru");
    await user.type(
      screen.getByRole("textbox", { name: "Nama proyek baru" }),
      "Proyek Baru",
    );
    await chooseOption(user, "Talent penerima", /Budi Talent/);
    await user.click(
      screen.getByRole("button", { name: "Buat dan tugaskan proyek" }),
    );

    await waitFor(() => {
      expect(projectManagementService.createProject).toHaveBeenCalledWith({
        name: "Proyek Baru",
        clientName: "Bank XYZ",
        color: "#1565C0",
        talentIds: [4],
      });
    });
    expect(
      screen.getByText(/Proyek "Proyek Baru" berhasil dibuat/),
    ).toBeInTheDocument();
  });

  it("membuat proyek baru dengan client baru", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="atasan" />);
    await screen.findByText("Mobile Banking");

    await chooseOption(user, "Proyek", "+ Buat proyek baru");
    await chooseOption(user, "Client", "+ Buat client baru");
    await user.type(
      screen.getByRole("textbox", { name: "Nama proyek baru" }),
      "Proyek Baru",
    );
    await user.type(
      screen.getByRole("textbox", { name: "Nama client baru" }),
      "Client Baru",
    );
    await chooseOption(user, "Talent penerima", /Rina Talent/);
    await user.click(
      screen.getByRole("button", { name: "Buat dan tugaskan proyek" }),
    );

    await waitFor(() => {
      expect(projectManagementService.createProject).toHaveBeenCalledWith({
        name: "Proyek Baru",
        clientName: "Client Baru",
        color: "#1565C0",
        talentIds: [3],
      });
    });
  });

  it("menugaskan proyek existing ke talent yang dipilih", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="atasan" />);
    await screen.findByText("Mobile Banking");

    await chooseOption(user, "Proyek", "Mobile Banking — Bank XYZ");
    await chooseOption(user, "Talent penerima", /Rina Talent/);
    await user.click(screen.getByRole("button", { name: "Tugaskan proyek" }));

    await waitFor(() => {
      expect(projectManagementService.assignProject).toHaveBeenCalledWith(1, [3]);
    });
    expect(projectManagementService.createProject).not.toHaveBeenCalled();
  });

  it("menolak submit bila talent belum dipilih", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="admin" />);
    await screen.findByText("Mobile Banking");

    await chooseOption(user, "Proyek", "Mobile Banking — Bank XYZ");
    await user.click(screen.getByRole("button", { name: "Tugaskan proyek" }));

    expect(
      await screen.findByText("Pilih minimal satu talent."),
    ).toBeInTheDocument();
    expect(projectManagementService.assignProject).not.toHaveBeenCalled();
  });

  it("menghapus proyek setelah dikonfirmasi", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="admin" />);
    await screen.findByText("Mobile Banking");

    await user.click(
      screen.getByRole("button", { name: "Hapus proyek Mobile Banking" }),
    );

    expect(
      screen.getByRole("alertdialog", { name: "Hapus proyek?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hapus proyek" }));

    await waitFor(() => {
      expect(projectManagementService.deleteProject).toHaveBeenCalledWith(1);
    });
    expect(
      screen.getByText(/Proyek "Mobile Banking" berhasil dihapus/),
    ).toBeInTheDocument();
  });

  it("menampilkan error bila hapus proyek ditolak", async () => {
    const user = userEvent.setup();
    vi.mocked(projectManagementService.deleteProject).mockRejectedValueOnce(
      new ApiError(403, "Hanya admin yang dapat menghapus proyek"),
    );
    renderWithToast(<ProjectManagementPage audience="admin" />);
    await screen.findByText("Mobile Banking");

    await user.click(
      screen.getByRole("button", { name: "Hapus proyek Mobile Banking" }),
    );
    await user.click(screen.getByRole("button", { name: "Hapus proyek" }));

    expect(
      await screen.findByText("Hanya admin yang dapat menghapus proyek"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });

  it("tidak menampilkan hapus proyek global untuk atasan", async () => {
    renderWithToast(<ProjectManagementPage audience="atasan" />);
    await screen.findByText("Mobile Banking");

    expect(projectManagementService.getProjects).toHaveBeenCalledWith("atasan");
    expect(
      screen.queryByRole("button", { name: "Hapus proyek Mobile Banking" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Hapus proyek Mobile Banking dari Rina Talent",
      }),
    ).toBeInTheDocument();
  });

  it("menghapus proyek dari talent tertentu setelah dikonfirmasi", async () => {
    const user = userEvent.setup();
    renderWithToast(<ProjectManagementPage audience="admin" />);
    await screen.findByText("Mobile Banking");

    await user.click(
      screen.getByRole("button", {
        name: "Hapus proyek Mobile Banking dari Rina Talent",
      }),
    );

    expect(
      screen.getByRole("alertdialog", { name: "Hapus proyek dari talent?" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Hapus penugasan" }));

    await waitFor(() => {
      expect(projectManagementService.unassignTalent).toHaveBeenCalledWith(
        1,
        3,
        "admin",
      );
    });
    expect(
      screen.getByText(/Proyek "Mobile Banking" berhasil dihapus dari Rina Talent/),
    ).toBeInTheDocument();
  });

  it("menampilkan error bila hapus proyek dari talent ditolak", async () => {
    const user = userEvent.setup();
    vi.mocked(projectManagementService.unassignTalent).mockRejectedValueOnce(
      new ApiError(403, "Tidak memiliki akses ke talent ini"),
    );
    renderWithToast(<ProjectManagementPage audience="atasan" />);
    await screen.findByText("Mobile Banking");

    await user.click(
      screen.getByRole("button", {
        name: "Hapus proyek Mobile Banking dari Rina Talent",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Hapus penugasan" }));

    expect(
      await screen.findByText("Tidak memiliki akses ke talent ini"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
  });
});
