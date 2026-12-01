import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import AdminTimRoute from "@/app/admin/tim/page";
import AdminReviewPage from "@/app/admin/tim/[userId]/[tanggal]/page";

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
vi.mock("@/components/review/DailyLogReview", () => ({
  DailyLogReview: () => <div data-testid="daily-log-review" />,
}));

async function renderRoute(route: "Tim" | "review") {
  if (route === "Tim") return render(<AdminTimRoute />);

  const page = await AdminReviewPage({
    params: Promise.resolve({ userId: "42", tanggal: "2026-11-17" }),
  });
  return render(page);
}

describe("guard halaman admin Tim", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.loading = true;
  });

  it.each(["Tim", "review"] as const)("merender route %s untuk ADMIN", async (route) => {
    authState.user = { fullName: "Admin", email: "admin@contoh.id", roles: ["ADMIN"] };
    authState.loading = false;

    await renderRoute(route);

    expect(screen.getByTestId(route === "Tim" ? "team-dashboard" : "daily-log-review"))
      .toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    ["ATASAN", ["ATASAN"]],
    ["TALENT", ["TALENT"]],
  ] as const)("mengalihkan %s dari kedua route admin", async (_role, roles) => {
    authState.user = { fullName: "Pengguna", email: "user@contoh.id", roles: [...roles] };
    authState.loading = false;

    await renderRoute("Tim");
    await renderRoute("review");

    expect(screen.queryByTestId("team-dashboard")).not.toBeInTheDocument();
    expect(screen.queryByTestId("daily-log-review")).not.toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledTimes(2));
    expect(replace).toHaveBeenNthCalledWith(1, "/");
    expect(replace).toHaveBeenNthCalledWith(2, "/");
  });
});