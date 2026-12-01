import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import ReviewPage from "@/app/tim/[userId]/[tanggal]/page";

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
vi.mock("@/components/review/DailyLogReview", () => ({
  DailyLogReview: ({ userId, dateIso }: { userId: string; dateIso: string }) => (
    <div data-testid="daily-log-review">{userId}/{dateIso}</div>
  ),
}));

describe("guard halaman /tim/[userId]/[tanggal]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.loading = true;
  });

  it.each([
    ["ATASAN", ["ATASAN"], true],
    ["ADMIN", ["ADMIN"], true],
    ["TALENT", ["TALENT"], false],
    ["roles kosong", [], false],
  ] as const)("memperlakukan %s sesuai akses review", async (_label, roles, allowed) => {
    authState.user = { fullName: "Pengguna", email: "user@contoh.id", roles: [...roles] };
    authState.loading = false;
    const page = await ReviewPage({
      params: Promise.resolve({ userId: "42", tanggal: "2026-11-17" }),
    });

    render(page);

    if (allowed) {
      expect(await screen.findByTestId("daily-log-review")).toHaveTextContent("42/2026-11-17");
      expect(replace).not.toHaveBeenCalled();
    } else {
      expect(screen.queryByTestId("daily-log-review")).not.toBeInTheDocument();
      await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    }
  });
});