import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AdminLeavePage from "@/app/admin/libur-cuti/page";
import PenggunaPage from "@/app/admin/pengguna/page";

const { authState, replace } = vi.hoisted(() => ({
  authState: {
    user: null as { fullName: string; email: string; roles: string[] } | null,
    loading: true,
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
    getHolidays: vi.fn().mockResolvedValue([]),
    getTalentOptions: vi.fn().mockResolvedValue([]),
    getLeaves: vi.fn().mockResolvedValue([]),
    addHoliday: vi.fn(),
    deleteHoliday: vi.fn(),
    addLeave: vi.fn(),
    deleteLeave: vi.fn(),
    importUsers: vi.fn(),
  },
}));

const adminPages = [
  {
    name: "Libur dan Cuti",
    Page: AdminLeavePage,
    heading: "Libur dan Cuti",
  },
  {
    name: "Pengguna",
    Page: PenggunaPage,
    heading: "Pengguna Impor CSV",
  },
];

describe.each(adminPages)("guard halaman $name", ({ Page, heading }) => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.loading = true;
  });

  it.each([
    ["ADMIN", ["ADMIN"]],
    ["admin", ["admin"]],
  ])("merender konten untuk role %s", async (_role, roles) => {
    authState.user = { fullName: "Admin", email: "admin@contoh.id", roles };
    authState.loading = false;

    render(<Page />);

    expect(await screen.findByRole("heading", { name: heading })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    ["TALENT", ["TALENT"]],
    ["ATASAN", ["ATASAN"]],
    ["roles kosong", []],
  ])("tidak merender dan mengarahkan role %s ke beranda", async (_role, roles) => {
    authState.user = { fullName: "Pengguna", email: "user@contoh.id", roles };
    authState.loading = false;

    render(<Page />);

    expect(screen.getByRole("status")).toHaveTextContent("Memeriksa akses...");
    expect(screen.queryByRole("heading", { name: heading })).not.toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it("menampilkan status pemeriksaan selama auth memuat", () => {
    render(<Page />);

    expect(screen.getByRole("status")).toHaveTextContent("Memeriksa akses...");
    expect(screen.queryByRole("heading", { name: heading })).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});
