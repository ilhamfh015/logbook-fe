import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import TeamPage from "@/app/atasan/tim/page";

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

vi.mock("@/components/layout/AppHeader", () => ({ AppHeader: () => null }));
vi.mock("@/components/layout/AppSidebar", () => ({ AppSidebar: () => null }));
vi.mock("@/components/atasan/TeamDashboard", () => ({
  TeamDashboard: () => <div data-testid="team-dashboard" />,
}));

describe("guard halaman /atasan/tim", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.loading = true;
  });

  it.each([
    ["ATASAN", ["ATASAN"], true],
    ["TALENT", ["TALENT"], false],
    ["ADMIN", ["ADMIN"], false],
    ["ATASAN+ADMIN", ["ATASAN", "ADMIN"], true],
    ["roles kosong", [], false],
  ] as const)("memperlakukan %s sesuai akses Tim", async (_label, roles, allowed) => {
    authState.user = { fullName: "Pengguna", email: "user@contoh.id", roles: [...roles] };
    authState.loading = false;

    render(<TeamPage />);

    if (allowed) {
      expect(await screen.findByTestId("team-dashboard")).toBeInTheDocument();
      expect(replace).not.toHaveBeenCalled();
    } else {
      expect(screen.queryByTestId("team-dashboard")).not.toBeInTheDocument();
      await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    }
  });
});