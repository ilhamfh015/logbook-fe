import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import ReviewPage from "@/app/tim/[userId]/[tanggal]/page";
import { getTalentDailyLog } from "@/services/reviewService";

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
vi.mock("@/services/reviewService", () => ({ getTalentDailyLog: vi.fn() }));
vi.mock("@/components/preview/TimelinePreview", () => ({
  TimelinePreview: () => null,
  formatDuration: () => "0 menit",
}));
vi.mock("@/components/review/ReviewDecisionPanel", () => ({ ReviewDecisionPanel: () => null }));

const reviewLog = {
  id: 1,
  userId: 42,
  talentName: "Talent",
  talentJenis: "PKL",
  supervisorName: "Atasan",
  supervisorEmail: "atasan@contoh.id",
  logDate: "2026-11-17",
  status: "Menunggu" as const,
  submittedAt: null,
  autoSubmitted: false,
  rejectionReason: null,
  revisionReason: null,
  decidedByName: null,
  decidedAt: null,
  totalDurationMinutes: 0,
  tasks: [],
};

describe("guard halaman /tim/[userId]/[tanggal]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getTalentDailyLog).mockResolvedValue(reviewLog);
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
      expect(await screen.findByRole("link", { name: "‹ Kembali ke Tim" })).toHaveAttribute(
        "href",
        roles.some((role) => role === "ATASAN") ? "/atasan/tim" : "/admin/tim",
      );
      expect(replace).not.toHaveBeenCalled();
    } else {
      expect(screen.queryByTestId("daily-log-review")).not.toBeInTheDocument();
      await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
    }
  });
});