import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { RolePageGuard } from "@/components/auth/RolePageGuard";

const { authState, replace } = vi.hoisted(() => ({
  authState: {
    user: null as { roles?: (string | null | undefined)[] } | null,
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

const accessCases = ["team", "review", "admin", "project"] as const;

const allowedCases = [
  ["team", ["ATASAN"]],
  ["review", ["ATASAN"]],
  ["review", ["ADMIN"]],
  ["admin", ["ADMIN"]],
  ["project", ["ATASAN"]],
  ["project", ["ADMIN"]],
] as const;

describe("RolePageGuard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = null;
    authState.loading = true;
  });

  it.each(allowedCases)("merender anak untuk access %s dengan roles %j", async (access, roles) => {
    authState.user = { roles: [...roles] };
    authState.loading = false;

    render(
      <RolePageGuard access={access}>
        <div>Anak terlindungi</div>
      </RolePageGuard>,
    );

    expect(await screen.findByText("Anak terlindungi")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each(accessCases)("menolak TALENT untuk access %s", async (access) => {
    authState.user = { roles: ["TALENT"] };
    authState.loading = false;

    render(
      <RolePageGuard access={access}>
        <div>Anak terlindungi</div>
      </RolePageGuard>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memeriksa akses...");
    expect(screen.queryByText("Anak terlindungi")).not.toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it.each(accessCases)("menerima kombinasi ATASAN+ADMIN untuk access %s", async (access) => {
    authState.user = { roles: ["ATASAN", "ADMIN"] };
    authState.loading = false;

    render(
      <RolePageGuard access={access}>
        <div>Anak terlindungi</div>
      </RolePageGuard>,
    );

    expect(await screen.findByText("Anak terlindungi")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([
    ["team", ["atasan"]],
    ["review", ["admin"]],
    ["admin", ["admin"]],
    ["project", ["atasan"]],
  ] as const)("menerima role huruf kecil untuk access %s", async (access, roles) => {
    authState.user = { roles: [...roles] };
    authState.loading = false;

    render(
      <RolePageGuard access={access}>
        <div>Anak terlindungi</div>
      </RolePageGuard>,
    );

    expect(await screen.findByText("Anak terlindungi")).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });

  it.each([[], undefined])("menangani roles %j tanpa merender anak", async (roles) => {
    authState.user = { roles };
    authState.loading = false;

    render(
      <RolePageGuard access="team">
        <div>Anak terlindungi</div>
      </RolePageGuard>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memeriksa akses...");
    expect(screen.queryByText("Anak terlindungi")).not.toBeInTheDocument();
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/"));
  });

  it.each([
    [null, true],
    [null, false],
    [{ roles: ["ATASAN"] }, true],
  ] as const)("menampilkan status dan tidak redirect saat user %j, loading %s", (user, loading) => {
    authState.user = user ? { roles: [...user.roles] } : null;
    authState.loading = loading;

    render(
      <RolePageGuard access="team">
        <div>Anak terlindungi</div>
      </RolePageGuard>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Memeriksa akses...");
    expect(screen.queryByText("Anak terlindungi")).not.toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});