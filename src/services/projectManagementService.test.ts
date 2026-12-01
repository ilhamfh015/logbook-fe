import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiFetch } from "@/services/apiClient";
import { projectManagementService } from "@/services/projectManagementService";

vi.mock("@/services/apiClient", () => ({
  apiFetch: vi.fn(),
}));

const mockedApiFetch = vi.mocked(apiFetch);

describe("projectManagementService", () => {
  beforeEach(() => {
    mockedApiFetch.mockReset();
  });

  it("mengambil daftar client, proyek, dan talent yang dapat ditugaskan", async () => {
    mockedApiFetch.mockResolvedValueOnce([]);
    mockedApiFetch.mockResolvedValueOnce([]);
    mockedApiFetch.mockResolvedValueOnce([]);

    await projectManagementService.getClients();
    await projectManagementService.getProjects("atasan");
    await projectManagementService.getTalents();

    expect(mockedApiFetch).toHaveBeenNthCalledWith(
      1,
      "/api/project-management/clients",
    );
    expect(mockedApiFetch).toHaveBeenNthCalledWith(
      2,
      "/api/project-management/projects?audience=atasan",
    );
    expect(mockedApiFetch).toHaveBeenNthCalledWith(
      3,
      "/api/project-management/talents?audience=admin",
    );
  });

  it("mengirim payload pembuatan proyek baru", async () => {
    const response = {
      projectId: 9,
      projectName: "Proyek Baru",
      clientName: "Client Baru",
      color: "#1565C0",
      talents: [],
    };
    mockedApiFetch.mockResolvedValue(response);

    await expect(
      projectManagementService.createProject({
        name: "Proyek Baru",
        clientName: "Client Baru",
        color: "#1565C0",
        talentIds: [3, 4],
      }),
    ).resolves.toEqual(response);

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/project-management/projects",
      {
        method: "POST",
        body: JSON.stringify({
          name: "Proyek Baru",
          clientName: "Client Baru",
          color: "#1565C0",
          talentIds: [3, 4],
        }),
      },
    );
  });

  it("mengirim penugasan proyek existing ke endpoint yang benar", async () => {
    mockedApiFetch.mockResolvedValue({});

    await projectManagementService.assignProject(7, [5]);

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/project-management/projects/7/assign",
      {
        method: "POST",
        body: JSON.stringify({ talentIds: [5] }),
      },
    );
  });

  it("mengirim request hapus proyek ke endpoint yang benar", async () => {
    mockedApiFetch.mockResolvedValue(undefined);

    await projectManagementService.deleteProject(7);

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/project-management/projects/7",
      { method: "DELETE" },
    );
  });

  it("mengirim request hapus proyek dari talent ke endpoint yang benar", async () => {
    mockedApiFetch.mockResolvedValue(undefined);

    await projectManagementService.unassignTalent(7, 3);

    expect(mockedApiFetch).toHaveBeenCalledWith(
      "/api/project-management/projects/7/talents/3?audience=admin",
      { method: "DELETE" },
    );
  });
});
