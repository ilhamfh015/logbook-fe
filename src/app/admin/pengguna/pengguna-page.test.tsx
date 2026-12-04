import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PenggunaPage from "@/app/admin/pengguna/page";
import { renderWithToast } from "@/test/renderWithToast";
import { adminService } from "@/services/adminService";

const { authState, replace } = vi.hoisted(() => ({
  authState: {
    user: {
      fullName: "Admin",
      email: "admin@contoh.id",
      roles: ["ADMIN"],
    },
    loading: false,
  },
  replace: vi.fn(),
}));

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: () => authState,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace }),
}));

vi.mock("@/components/layout/AppHeader", () => ({
  AppHeader: () => null,
}));

vi.mock("@/components/layout/AppSidebar", () => ({
  AppSidebar: () => null,
}));

vi.mock("@/services/adminService", () => ({
  adminService: {
    importUsers: vi.fn(),
  },
}));

const HEADER = "email,nama,jenis,email_atasan,admin,password";

function csvFile(content: string, name = "pengguna.csv") {
  return new File([content], name, { type: "text/csv" });
}

function renderPage() {
  const utils = renderWithToast(<PenggunaPage />);
  const input = utils.container.querySelector(
    'input[type="file"]',
  ) as HTMLInputElement;
  return { ...utils, input };
}

async function chooseFile(input: HTMLInputElement, file: File) {
  fireEvent.change(input, { target: { files: [file] } });
  await screen.findByText(file.name);
}

async function submitImport() {
  await userEvent.click(
    screen.getByRole("button", { name: "Validasi dan impor" }),
  );
}

describe("PenggunaPage validasi CSV", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("tidak mengirim file ke server saat validasi client gagal", async () => {
    const { input } = renderPage();
    await chooseFile(
      input,
      csvFile(
        `${HEADER}\nrina.contoh.id,Rina,KARYAWAN,,false,123`,
      ),
    );

    await submitImport();

    const panel = (
      await screen.findByText("File CSV perlu diperbaiki")
    ).closest('[role="alert"]') as HTMLElement;

    expect(
      within(panel).getByText(/Baris 2: Email: Format email tidak valid/),
    ).toBeInTheDocument();
    expect(
      within(panel).getByText(/Baris 2: Password sementara: Minimal 6 karakter/),
    ).toBeInTheDocument();
    expect(adminService.importUsers).not.toHaveBeenCalled();
  });

  it("menolak email duplikat sebelum dikirim ke server", async () => {
    const { input } = renderPage();
    await chooseFile(
      input,
      csvFile(
        [
          HEADER,
          "rina@contoh.id,Rina,KARYAWAN,,false,rahasia123",
          "RINA@contoh.id,Rina Duplikat,KARYAWAN,,false,rahasia456",
        ].join("\n"),
      ),
    );

    await submitImport();

    const panel = (
      await screen.findByText("File CSV perlu diperbaiki")
    ).closest('[role="alert"]') as HTMLElement;

    expect(
      within(panel).getByText(/Baris 3: Email: Sudah dipakai pada baris 2/),
    ).toBeInTheDocument();
    expect(adminService.importUsers).not.toHaveBeenCalled();
  });

  it("mengirim file ke server saat seluruh baris valid", async () => {
    vi.mocked(adminService.importUsers).mockResolvedValue({
      created: 1,
      updated: 0,
      importedEmails: ["rina@contoh.id"],
    });

    const { input } = renderPage();
    const file = csvFile(
      `${HEADER}\nrina@contoh.id,Rina Talent,KARYAWAN,,false,rahasia123`,
    );
    await chooseFile(input, file);

    await submitImport();

    await waitFor(() =>
      expect(adminService.importUsers).toHaveBeenCalledWith(file),
    );
    expect(
      await screen.findByText(/Impor selesai: 1 pengguna dibuat/),
    ).toBeInTheDocument();
    expect(screen.queryByText("File CSV perlu diperbaiki")).not.toBeInTheDocument();
  });

  it("menolak file dengan ekstensi selain CSV", async () => {
    const { input } = renderPage();

    fireEvent.change(input, {
      target: { files: [csvFile(HEADER, "pengguna.txt")] },
    });

    expect(
      await screen.findByText("File harus berformat CSV."),
    ).toBeInTheDocument();
    expect(adminService.importUsers).not.toHaveBeenCalled();
  });
});
