import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { AppSidebar } from "@/components/layout/AppSidebar";

const { mockUseAuth } = vi.hoisted(() => ({ mockUseAuth: vi.fn() }));

vi.mock("@/components/auth/AuthProvider", () => ({
  useAuth: mockUseAuth,
}));

function expectDesktopGroups(groups: string[]) {
  const sidebar = screen.getByRole("complementary", { name: "Navigasi utama" });
  const headings = Array.from(sidebar.querySelectorAll("nav > p"))
    .map((heading) => heading.textContent)
    .filter((heading): heading is string => heading !== null);

  expect(headings).toEqual(groups);
  return within(sidebar);
}

function getMobileNavigation() {
  const navigation = screen
    .getAllByRole("navigation", { name: "Navigasi utama" })
    .find((element) => element.classList.contains("md:hidden"));

  expect(navigation).toBeDefined();
  return navigation!;
}

describe("AppSidebar menu Tim", () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  it("menampilkan tiga grup ATASAN dan Tim aktif pada halaman review", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["ATASAN"] } });

    render(<AppSidebar activeItem="review" />);

    const sidebar = expectDesktopGroups(["LOG BOOK SAYA", "Lainnya", "ATASAN"]);

    const teamLinks = sidebar.getAllByRole("link", { name: "Tim" });
    expect(teamLinks.length).toBeGreaterThan(0);
    expect(teamLinks.every((link) => link.getAttribute("href") === "/atasan/tim")).toBe(true);
    expect(teamLinks.every((link) => link.getAttribute("aria-current") === "page")).toBe(true);
  });

  it("menampilkan tiga grup ATASAN dan mengaktifkan Daily Log", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["ATASAN"] } });

    render(<AppSidebar />);

    const sidebar = expectDesktopGroups(["LOG BOOK SAYA", "Lainnya", "ATASAN"]);
    expect(sidebar.getByRole("link", { name: "Daily Log" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(sidebar.getByRole("link", { name: "Tim" })).not.toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("menampilkan tiga grup ATASAN dan mengaktifkan Tim di halaman Tim", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["ATASAN"] } });

    render(<AppSidebar activeItem="tim" />);

    const sidebar = expectDesktopGroups(["LOG BOOK SAYA", "Lainnya", "ATASAN"]);
    expect(sidebar.getByRole("link", { name: "Tim" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("tidak menampilkan menu Tim untuk TALENT", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["TALENT"] } });

    render(<AppSidebar />);

    const sidebar = expectDesktopGroups(["LOG BOOK SAYA", "Lainnya"]);
    expect(sidebar.queryByText("ATASAN")).not.toBeInTheDocument();
    expect(sidebar.queryByRole("link", { name: "Tim" })).not.toBeInTheDocument();
  });

  it("menampilkan tiga grup ADMIN dan mempertahankan menu serta state aktifnya", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["ADMIN"] } });

    render(<AppSidebar activeItem="libur-cuti" />);

    const sidebar = expectDesktopGroups(["LOG BOOK SAYA", "Lainnya", "ADMIN"]);
    expect(sidebar.queryByText("ATASAN")).not.toBeInTheDocument();
    expect(sidebar.getByRole("link", { name: "Libur & Cuti" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(sidebar.getByRole("link", { name: "Pengguna" })).toHaveAttribute(
      "href",
      "/admin/pengguna",
    );
  });

  it("mengaktifkan Tim Admin pada review untuk ADMIN tanpa peran ATASAN", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["ADMIN"] } });

    render(<AppSidebar activeItem="review" />);

    const sidebar = expectDesktopGroups(["LOG BOOK SAYA", "Lainnya", "ADMIN"]);
    const desktopAdminTeam = sidebar.getByRole("link", { name: "Tim" });
    const mobileAdminTeam = within(getMobileNavigation()).getByRole("link", { name: "Tim" });

    expect(desktopAdminTeam).toHaveAttribute("href", "/admin/tim");
    expect(desktopAdminTeam).toHaveAttribute("aria-current", "page");
    expect(mobileAdminTeam).toHaveAttribute("href", "/admin/tim");
    expect(mobileAdminTeam).toHaveAttribute("aria-current", "page");
  });

  it("menampilkan tautan Proyek untuk atasan dan admin", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["ATASAN", "ADMIN"] } });

    render(<AppSidebar activeItem="review" />);

    const sidebar = expectDesktopGroups([
      "LOG BOOK SAYA",
      "Lainnya",
      "ATASAN",
      "ADMIN",
    ]);
    const projectLinks = sidebar.getAllByRole("link", { name: "Proyek" });
    expect(projectLinks.map((link) => link.getAttribute("href"))).toEqual(
      expect.arrayContaining(["/atasan/proyek", "/admin/proyek"]),
    );
  });

  it("mengurutkan grup ATASAN sebelum ADMIN untuk pengguna dengan kedua peran", () => {
    mockUseAuth.mockReturnValue({ user: { roles: ["ATASAN", "ADMIN"] } });

    render(<AppSidebar activeItem="review" />);

    const sidebar = expectDesktopGroups([
      "LOG BOOK SAYA",
      "Lainnya",
      "ATASAN",
      "ADMIN",
    ]);
    const timLinks = sidebar.getAllByRole("link", { name: "Tim" });
    const atasanTim = timLinks.find(
      (link) => link.getAttribute("href") === "/atasan/tim",
    );
    const adminTim = timLinks.find(
      (link) => link.getAttribute("href") === "/admin/tim",
    );

    expect(atasanTim).toHaveAttribute("aria-current", "page");
    expect(adminTim).not.toHaveAttribute("aria-current", "page");
  });
});

describe("AppSidebar navigasi mobile", () => {
  beforeEach(() => {
    mockUseAuth.mockReset();
  });

  it.each([
    ["TALENT", ["TALENT"], "grid-cols-5", ["/", "/jejak", "/ringkasan", "/contoh", "/pengaturan"]],
    [
      "ATASAN",
      ["ATASAN"],
      "grid-cols-7",
      ["/", "/jejak", "/ringkasan", "/contoh", "/pengaturan", "/atasan/tim", "/atasan/proyek"],
    ],
    [
      "ADMIN",
      ["ADMIN"],
      "grid-cols-9",
      ["/", "/jejak", "/ringkasan", "/contoh", "/pengaturan", "/admin/tim", "/admin/proyek", "/admin/libur-cuti", "/admin/pengguna"],
    ],
    [
      "ATASAN+ADMIN",
      ["ATASAN", "ADMIN"],
      "grid-cols-11",
      ["/", "/jejak", "/ringkasan", "/contoh", "/pengaturan", "/atasan/tim", "/atasan/proyek", "/admin/tim", "/admin/proyek", "/admin/libur-cuti", "/admin/pengguna"],
    ],
    ["roles kosong", [], "grid-cols-5", ["/", "/jejak", "/ringkasan", "/contoh", "/pengaturan"]],
  ] as const)("menampilkan menu %s dengan kolom dan item yang sesuai", (_role, roles, gridClass, hrefs) => {
    mockUseAuth.mockReturnValue({ user: { roles: [...roles] } });

    render(<AppSidebar activeItem="ringkasan" />);

    const navigation = getMobileNavigation();
    const mobile = within(navigation);
    expect(navigation).toHaveClass(gridClass);
    expect(Array.from(mobile.getAllByRole("link")).map((link) => link.getAttribute("href")))
      .toEqual(hrefs);
    expect(mobile.getByRole("link", { name: "Ringkasan" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(mobile.getByRole("link", { name: "Jejak" })).not.toHaveAttribute("aria-current");
  });

  it.each([
    ["ATASAN", ["ATASAN"], "grid-cols-5"],
    ["ATASAN+ADMIN", ["ATASAN", "ADMIN"], "grid-cols-9"],
  ] as const)("membentangkan tautan Tim aktif untuk %s", (_role, roles, gridClass) => {
    mockUseAuth.mockReturnValue({ user: { roles: [...roles] } });

    render(<AppSidebar activeItem="tim" />);

    const navigation = getMobileNavigation();
    const mobile = within(navigation);
    const teamLinks = mobile.getAllByRole("link", { name: /^Tim$/ });
    const atasanTeamLink = teamLinks.find((link) => link.getAttribute("href") === "/atasan/tim");

    expect(navigation).toHaveClass(gridClass);
    expect(atasanTeamLink).toHaveClass("col-span-5");
    expect(atasanTeamLink).toHaveAttribute("aria-current", "page");
    if (teamLinks.length > 1) {
      const adminTeamLink = teamLinks.find((link) => link.getAttribute("href") === "/admin/tim");
      expect(adminTeamLink).not.toHaveAttribute("aria-current");
    }
  });
});