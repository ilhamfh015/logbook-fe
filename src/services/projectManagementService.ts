import { apiFetch } from "@/services/apiClient";

export type ManagedTalent = {
  userId: number;
  fullName: string;
  email: string;
  jenis: string | null;
};

export type ManagedProject = {
  projectId: number;
  projectName: string;
  clientName: string;
  color: string;
  talents: ManagedTalent[];
};

export type CreateProjectPayload = {
  name: string;
  clientName: string;
  color: string;
  talentIds: number[];
};

export const projectManagementService = {
  getProjects: async (): Promise<ManagedProject[]> => {
    return apiFetch<ManagedProject[]>("/api/project-management/projects");
  },

  getTalents: async (): Promise<ManagedTalent[]> => {
    return apiFetch<ManagedTalent[]>("/api/project-management/talents");
  },

  createProject: async (payload: CreateProjectPayload): Promise<ManagedProject> => {
    return apiFetch<ManagedProject>("/api/project-management/projects", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  assignProject: async (
    projectId: number,
    talentIds: number[],
  ): Promise<ManagedProject> => {
    return apiFetch<ManagedProject>(
      `/api/project-management/projects/${projectId}/assign`,
      {
        method: "POST",
        body: JSON.stringify({ talentIds }),
      },
    );
  },
};
