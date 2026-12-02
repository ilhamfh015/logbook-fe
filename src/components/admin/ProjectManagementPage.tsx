"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import Select from "react-select";
import { FolderKanban, LoaderCircle, RefreshCw, Trash2, X } from "lucide-react";
import { Dialog } from "@/components/shared/Dialog";
import { ErrorNotice } from "@/components/shared/ErrorNotice";
import { itemsFromApiError, type ErrorItem } from "@/lib/errorItems";
import {
  projectManagementService,
  type ManagedClient,
  type ManagedProject,
  type ManagedTalent,
} from "@/services/projectManagementService";

const NEW_CLIENT_VALUE = "__new_client__";
const NEW_PROJECT_VALUE = "__new_project__";
const DEFAULT_COLOR = "#1565C0";

const fieldClass =
  "field-control min-h-10 disabled:cursor-not-allowed disabled:bg-slate-50";
const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

type ProjectManagementPageProps = {
  audience?: "atasan" | "admin";
};

type ClientOption = {
  value: string;
  label: string;
  color?: string;
};

type ProjectOption = {
  value: string;
  label: string;
  projectId?: number;
};

type TalentOption = {
  value: string;
  label: string;
};

export function ProjectManagementPage({
  audience = "admin",
}: ProjectManagementPageProps) {
  const isAdminAudience = audience === "admin";
  const [clients, setClients] = useState<ManagedClient[]>([]);
  const [projects, setProjects] = useState<ManagedProject[]>([]);
  const [talents, setTalents] = useState<ManagedTalent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState<ErrorItem[]>([]);
  const [formErrors, setFormErrors] = useState<ErrorItem[]>([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ManagedProject | null>(null);
  const [unassigning, setUnassigning] = useState(false);
  const [unassignTarget, setUnassignTarget] = useState<{
    project: ManagedProject;
    talent: ManagedTalent;
  } | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const [clientChoice, setClientChoice] = useState("");
  const [projectChoice, setProjectChoice] = useState("");
  const [newClientName, setNewClientName] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [selectedTalentIds, setSelectedTalentIds] = useState<number[]>([]);

  const clientOptions = useMemo<ClientOption[]>(
    () => [
      ...clients.map((client) => ({
        value: `client:${client.clientId}`,
        label: client.clientName,
        color: client.color,
      })),
      { value: NEW_CLIENT_VALUE, label: "+ Buat client baru" },
    ],
    [clients],
  );

  const projectOptions = useMemo<ProjectOption[]>(
    () => [
      ...projects.map((project) => ({
        value: `project:${project.projectId}`,
        label: `${project.projectName} — ${project.clientName}`,
        projectId: project.projectId,
      })),
      { value: NEW_PROJECT_VALUE, label: "+ Buat proyek baru" },
    ],
    [projects],
  );

  const talentOptions = useMemo<TalentOption[]>(
    () =>
      talents.map((talent) => ({
        value: String(talent.userId),
        label: `${talent.fullName} (${talent.email})`,
      })),
    [talents],
  );

  const isNewProject = projectChoice === NEW_PROJECT_VALUE;
  const isNewClient = clientChoice === NEW_CLIENT_VALUE;
  const selectedProject = projectOptions.find(
    (option) => option.value === projectChoice,
  );
  const selectedClient = clients.find(
    (client) => `client:${client.clientId}` === clientChoice,
  );
  const formDisabled = loading || saving || deleting || unassigning;

  const fetchData = useCallback(async () => {
    return Promise.all([
      projectManagementService.getClients(),
      projectManagementService.getProjects(audience),
      projectManagementService.getTalents(audience),
    ]);
  }, [audience]);

  const applyData = useCallback(
    (
      nextClients: ManagedClient[],
      nextProjects: ManagedProject[],
      nextTalents: ManagedTalent[],
    ) => {
      setClients(nextClients);
      setProjects(nextProjects);
      setTalents(nextTalents);
    },
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadErrors([]);
    try {
      const [nextClients, nextProjects, nextTalents] = await fetchData();
      applyData(nextClients, nextProjects, nextTalents);
    } catch (error) {
      setLoadErrors(itemsFromApiError(error));
    } finally {
      setLoading(false);
    }
  }, [fetchData, applyData]);

  useEffect(() => {
    let active = true;

    void fetchData()
      .then(([nextClients, nextProjects, nextTalents]) => {
        if (!active) return;
        applyData(nextClients, nextProjects, nextTalents);
        setLoadErrors([]);
      })
      .catch((error: unknown) => {
        if (active) setLoadErrors(itemsFromApiError(error));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchData, applyData]);

  const handleProjectChange = (option: ProjectOption | null) => {
    const nextValue = option?.value ?? "";
    setProjectChoice(nextValue);
    setFormErrors([]);
    setNotice("");

    if (nextValue === NEW_PROJECT_VALUE) {
      setClientChoice(
        clients.length > 0 ? `client:${clients[0].clientId}` : "",
      );
      setColor(clients[0]?.color ?? DEFAULT_COLOR);
      return;
    }

    const projectId = Number(nextValue.replace("project:", ""));
    const project = projects.find((item) => item.projectId === projectId);
    const client = clients.find((item) => item.clientName === project?.clientName);
    setClientChoice(client ? `client:${client.clientId}` : "");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    setFormErrors([]);

    const validationErrors: ErrorItem[] = [];
    if (!projectChoice) {
      validationErrors.push({
        id: "project-choice",
        message: "Pilih proyek existing atau buat proyek baru.",
        source: "form",
      });
    }
    if (!isNewProject && !selectedProject?.projectId) {
      validationErrors.push({
        id: "project-choice",
        message: "Proyek tidak valid.",
        source: "form",
      });
    }
    if (isNewProject) {
      if (!clientChoice) {
        validationErrors.push({
          id: "client-choice",
          message: "Pilih client existing atau buat client baru.",
          source: "form",
        });
      }
      if (isNewClient && !newClientName.trim()) {
        validationErrors.push({
          id: "new-client-name",
          message: "Nama client baru wajib diisi.",
          source: "form",
        });
      }
      if (!newProjectName.trim()) {
        validationErrors.push({
          id: "new-project-name",
          message: "Nama proyek baru wajib diisi.",
          source: "form",
        });
      }
    }
    if (selectedTalentIds.length === 0) {
      validationErrors.push({
        id: "talent-ids",
        message: "Pilih minimal satu talent.",
        source: "form",
      });
    }
    if (validationErrors.length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSaving(true);
    try {
      if (!isNewProject) {
        const assigned = await projectManagementService.assignProject(
          selectedProject!.projectId!,
          selectedTalentIds,
        );
        setNotice(
          `Proyek "${assigned.projectName}" berhasil ditugaskan ke ${assigned.talents.length} talent.`,
        );
      } else {
        const created = await projectManagementService.createProject({
          name: newProjectName.trim(),
          clientName: isNewClient
            ? newClientName.trim()
            : selectedClient!.clientName,
          color: isNewClient ? color : selectedClient!.color,
          talentIds: selectedTalentIds,
        });
        setNotice(
          `Proyek "${created.projectName}" berhasil dibuat dan ditugaskan ke ${created.talents.length} talent.`,
        );
      }

      setProjectChoice("");
      setClientChoice("");
      setNewClientName("");
      setNewProjectName("");
      setColor(DEFAULT_COLOR);
      setSelectedTalentIds([]);
      await loadData();
    } catch (error) {
      setFormErrors(itemsFromApiError(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;

    setDeleting(true);
    setNotice("");
    setFormErrors([]);
    try {
      await projectManagementService.deleteProject(deleteTarget.projectId);
      setSuccessMessage(`Proyek "${deleteTarget.projectName}" berhasil dihapus.`);
      setDeleteTarget(null);
      setProjectChoice("");
      setClientChoice("");
      setSelectedTalentIds([]);
      await loadData();
    } catch (error) {
      setDeleteTarget(null);
      setFormErrors(itemsFromApiError(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleUnassign = async () => {
    if (!unassignTarget) return;

    setUnassigning(true);
    setNotice("");
    setFormErrors([]);
    try {
      await projectManagementService.unassignTalent(
        unassignTarget.project.projectId,
        unassignTarget.talent.userId,
        audience,
      );
      setSuccessMessage(
        `Proyek "${unassignTarget.project.projectName}" berhasil dihapus dari ${unassignTarget.talent.fullName}.`,
      );
      setUnassignTarget(null);
      await loadData();
    } catch (error) {
      setUnassignTarget(null);
      setFormErrors(itemsFromApiError(error));
    } finally {
      setUnassigning(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-7 lg:px-8">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FolderKanban className="text-brand" size={23} />
            <h1 className="text-2xl font-bold tracking-tight text-ink">
              Kelola Proyek
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {isAdminAudience
              ? "Pilih proyek existing untuk menugaskan, atau buat proyek baru untuk talent."
              : "Pilih proyek existing untuk menugaskan, atau buat proyek baru untuk tim binaan Anda."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
          Muat ulang
        </button>
      </section>

      {loading ? (
        <p className="flex items-center gap-2 text-sm text-slate-500" role="status">
          <LoaderCircle size={18} className="animate-spin" />
          Memuat data proyek, client, dan talent...
        </p>
      ) : null}

      <ErrorNotice items={loadErrors} variant="banner" />
      <ErrorNotice items={formErrors} variant="banner" />

      {notice ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-sm animate-in fade-in slide-in-from-top-2"
        >
          <div className="rounded-full bg-emerald-200 p-1 text-emerald-700">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </div>
          {notice}
        </div>
      ) : null}

      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <h2 className="text-lg font-bold text-ink">Tugaskan atau buat proyek</h2>
          <p className="mt-1 text-xs text-slate-500">
            Semua pilihan dapat dicari. Pilih &quot;Buat proyek baru&quot; untuk
            membuat proyek dengan client existing atau client baru.
          </p>
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <Field label="Client" htmlFor="project-client">
            <Select<ClientOption>
              inputId="project-client"
              aria-label="Client"
              options={clientOptions}
              value={clientOptions.find((option) => option.value === clientChoice) ?? null}
              onChange={(option) => {
                setClientChoice(option?.value ?? "");
                if (option?.color) setColor(option.color);
                setFormErrors([]);
              }}
              placeholder="Cari client..."
              noOptionsMessage={() => "Client tidak ditemukan"}
              classNamePrefix="react-select"
              className="text-sm"
              isDisabled={formDisabled || !isNewProject}
              isClearable
            />
          </Field>

          <Field label="Proyek" htmlFor="project-choice">
            <Select<ProjectOption>
              inputId="project-choice"
              aria-label="Proyek"
              options={projectOptions}
              value={selectedProject ?? null}
              onChange={handleProjectChange}
              placeholder="Cari proyek atau buat baru..."
              noOptionsMessage={() => "Proyek tidak ditemukan"}
              classNamePrefix="react-select"
              className="text-sm"
              isDisabled={formDisabled}
              isClearable
            />
          </Field>

          {isNewProject && isNewClient ? (
            <Field label="Nama client baru" htmlFor="new-client-name">
              <input
                id="new-client-name"
                className={fieldClass}
                value={newClientName}
                maxLength={120}
                disabled={formDisabled}
                onChange={(event) => setNewClientName(event.target.value)}
                placeholder="Misalnya Bank XYZ"
              />
            </Field>
          ) : isNewProject ? (
            <div /> // Placeholder agar Proyek tetap di kanan
          ) : null}

          {isNewProject ? (
            <Field label="Nama proyek baru" htmlFor="new-project-name">
              <input
                id="new-project-name"
                className={fieldClass}
                value={newProjectName}
                maxLength={120}
                disabled={formDisabled}
                onChange={(event) => setNewProjectName(event.target.value)}
                placeholder="Misalnya Mobile Banking"
              />
            </Field>
          ) : null}

          {isNewProject && isNewClient ? (
            <Field label="Warna proyek" htmlFor="project-color">
              <input
                id="project-color"
                type="color"
                className="h-10 w-20 cursor-pointer rounded border border-slate-300 bg-white p-1 disabled:cursor-not-allowed disabled:opacity-60"
                value={color}
                disabled={formDisabled}
                onChange={(event) => setColor(event.target.value)}
              />
            </Field>
          ) : null}
        </div>

        <Field label="Talent penerima" htmlFor="project-talents">
          <Select<TalentOption, true>
            inputId="project-talents"
            aria-label="Talent penerima"
            options={talentOptions}
            value={talentOptions.filter((option) =>
              selectedTalentIds.includes(Number(option.value)),
            )}
            onChange={(options) =>
              setSelectedTalentIds(options.map((option) => Number(option.value)))
            }
            placeholder="Cari dan pilih talent..."
            noOptionsMessage={() => "Talent tidak ditemukan"}
            classNamePrefix="react-select"
            className="text-sm"
            isMulti
            isDisabled={formDisabled || talents.length === 0}
            closeMenuOnSelect={false}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={formDisabled} className={primaryButtonClass}>
            {saving ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : null}
            {isNewProject ? "Buat dan tugaskan proyek" : "Tugaskan proyek"}
          </button>
          {talents.length === 0 && !loading ? (
            <p className="text-xs text-amber-700">
              Belum ada talent yang dapat menerima proyek.
            </p>
          ) : null}
        </div>
      </form>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-bold text-ink">Daftar proyek aktif</h2>
          <p className="mt-1 text-xs text-slate-500">
            {isAdminAudience
              ? "Seluruh proyek beserta talent yang ditugaskan."
              : "Proyek beserta anggota tim binaan yang ditugaskan."}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Proyek</th>
                <th className="px-5 py-3 font-semibold">Client</th>
                <th className="px-5 py-3 font-semibold">Talent</th>
                {isAdminAudience ? (
                  <th className="px-5 py-3 text-right font-semibold">Aksi</th>
                ) : null}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdminAudience ? 4 : 3}
                    className="px-5 py-8 text-center text-slate-500"
                  >
                    Belum ada proyek aktif.
                  </td>
                </tr>
              ) : (
                projects.map((project) => (
                  <tr
                    key={project.projectId}
                    className="align-top transition-colors hover:bg-slate-50/70"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-1 h-3.5 w-3.5 shrink-0 rounded-full shadow-sm ring-2 ring-white"
                          style={{ backgroundColor: project.color }}
                        />
                        <span className="font-semibold text-ink">
                          {project.projectName}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
                        {project.clientName}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      {project.talents.length > 0 ? (
                        <div className="space-y-2">
                          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            {project.talents.length} talent
                          </p>
                          <ul className="flex flex-wrap gap-2">
                            {project.talents.map((talent) => (
                              <li key={talent.userId}>
                                <span className="group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pl-1 pr-1.5 text-xs text-slate-700 shadow-sm transition hover:border-slate-300">
                                  <span
                                    className="flex h-6 w-6 items-center justify-center rounded-full bg-brand/10 text-[10px] font-bold text-brand"
                                    aria-hidden="true"
                                  >
                                    {initials(talent.fullName)}
                                  </span>
                                  <span className="font-medium">{talent.fullName}</span>
                                  <button
                                    type="button"
                                    aria-label={`Hapus proyek ${project.projectName} dari ${talent.fullName}`}
                                    disabled={formDisabled}
                                    onClick={() =>
                                      setUnassignTarget({ project, talent })
                                    }
                                    className="rounded-full p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    <X size={12} />
                                  </button>
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">
                          Belum ada talent
                        </span>
                      )}
                    </td>
                    {isAdminAudience ? (
                      <td className="px-5 py-4 text-right">
                        <button
                          type="button"
                          aria-label={`Hapus proyek ${project.projectName}`}
                          disabled={formDisabled}
                          onClick={() => setDeleteTarget(project)}
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <Trash2 size={15} />
                          Hapus
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <Dialog
        open={deleteTarget !== null}
        title="Hapus proyek?"
        confirmLabel="Hapus proyek"
        cancelLabel="Batal"
        tone="danger"
        disabled={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      >
        <p>
          Proyek <strong>{deleteTarget?.projectName}</strong> akan dinonaktifkan
          dan tidak lagi tersedia untuk talent. Task yang sudah ada tetap
          tersimpan dengan proyek ini.
        </p>
      </Dialog>

      <Dialog
        open={unassignTarget !== null}
        title="Hapus proyek dari talent?"
        confirmLabel="Hapus penugasan"
        cancelLabel="Batal"
        tone="danger"
        disabled={unassigning}
        onCancel={() => setUnassignTarget(null)}
        onConfirm={() => void handleUnassign()}
      >
        <p>
          Proyek <strong>{unassignTarget?.project.projectName}</strong> akan
          dihapus dari talent{" "}
          <strong>{unassignTarget?.talent.fullName}</strong>. Proyek tetap
          tersedia untuk talent lain.
        </p>
      </Dialog>

      <Dialog
        open={successMessage !== null}
        title=""
        confirmLabel="Tutup"
        onCancel={() => setSuccessMessage(null)}
        onConfirm={() => setSuccessMessage(null)}
      >
        <div className="flex flex-col items-center justify-center py-4 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
            <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </div>
          <h3 className="mb-2 text-xl font-bold text-slate-800">Berhasil Dihapus</h3>
          <p className="text-slate-500">{successMessage}</p>
        </div>
      </Dialog>
    </main>
  );
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="block text-sm font-medium text-slate-700">
      {label}
      <div className="mt-1">{children}</div>
    </label>
  );
}
