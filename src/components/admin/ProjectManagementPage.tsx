"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { FolderKanban, LoaderCircle, Plus, RefreshCw } from "lucide-react";
import { ErrorNotice } from "@/components/shared/ErrorNotice";
import { itemsFromApiError, type ErrorItem } from "@/lib/errorItems";
import {
  projectManagementService,
  type ManagedProject,
  type ManagedTalent,
} from "@/services/projectManagementService";

const fieldClass =
  "field-control min-h-10 disabled:cursor-not-allowed disabled:bg-slate-50";
const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

type ProjectManagementPageProps = {
  audience?: "atasan" | "admin";
};

export function ProjectManagementPage({
  audience = "admin",
}: ProjectManagementPageProps) {
  const isAdminAudience = audience === "admin";
  const [projects, setProjects] = useState<ManagedProject[]>([]);
  const [talents, setTalents] = useState<ManagedTalent[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadErrors, setLoadErrors] = useState<ErrorItem[]>([]);
  const [formErrors, setFormErrors] = useState<ErrorItem[]>([]);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState<"create" | "assign" | null>(null);

  const [projectName, setProjectName] = useState("");
  const [clientName, setClientName] = useState("");
  const [color, setColor] = useState("#1565C0");
  const [newTalentIds, setNewTalentIds] = useState<number[]>([]);

  const [selectedProjectId, setSelectedProjectId] = useState("");
  const [assignTalentIds, setAssignTalentIds] = useState<number[]>([]);

  const fetchData = useCallback(async () => {
    return Promise.all([
      projectManagementService.getProjects(),
      projectManagementService.getTalents(),
    ]);
  }, []);

  const applyData = useCallback(
    (nextProjects: ManagedProject[], nextTalents: ManagedTalent[]) => {
      setProjects(nextProjects);
      setTalents(nextTalents);
      setSelectedProjectId((current) => {
        const currentId = Number(current);
        if (nextProjects.some((project) => project.projectId === currentId)) {
          return current;
        }
        return nextProjects.length > 0
          ? String(nextProjects[0].projectId)
          : "";
      });
    },
    [],
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadErrors([]);
    try {
      const [nextProjects, nextTalents] = await fetchData();
      applyData(nextProjects, nextTalents);
    } catch (error) {
      setLoadErrors(itemsFromApiError(error));
    } finally {
      setLoading(false);
    }
  }, [fetchData, applyData]);

  useEffect(() => {
    let active = true;

    void fetchData()
      .then(([nextProjects, nextTalents]) => {
        if (!active) return;
        applyData(nextProjects, nextTalents);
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

  const handleCreateProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    setFormErrors([]);

    const validationErrors: ErrorItem[] = [];
    if (!projectName.trim()) {
      validationErrors.push({ id: "project-name", message: "Nama proyek wajib diisi.", source: "form" });
    }
    if (!clientName.trim()) {
      validationErrors.push({ id: "client-name", message: "Nama client wajib diisi.", source: "form" });
    }
    if (newTalentIds.length === 0) {
      validationErrors.push({ id: "new-talents", message: "Pilih minimal satu talent.", source: "form" });
    }
    if (validationErrors.length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSaving("create");
    try {
      const created = await projectManagementService.createProject({
        name: projectName.trim(),
        clientName: clientName.trim(),
        color,
        talentIds: newTalentIds,
      });
      setNotice(
        `Proyek "${created.projectName}" berhasil dibuat dan ditugaskan ke ${created.talents.length} talent.`,
      );
      setProjectName("");
      setClientName("");
      setNewTalentIds([]);
      setSelectedProjectId(String(created.projectId));
      await loadData();
    } catch (error) {
      setFormErrors(itemsFromApiError(error));
    } finally {
      setSaving(null);
    }
  };

  const handleAssignProject = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setNotice("");
    setFormErrors([]);

    if (!selectedProjectId || assignTalentIds.length === 0) {
      setFormErrors([
        {
          id: "assign-selection",
          message: "Pilih proyek dan minimal satu talent.",
          source: "form",
        },
      ]);
      return;
    }

    setSaving("assign");
    try {
      const assigned = await projectManagementService.assignProject(
        Number(selectedProjectId),
        assignTalentIds,
      );
      setNotice(
        `Proyek "${assigned.projectName}" berhasil ditugaskan ke ${assigned.talents.length} talent.`,
      );
      setAssignTalentIds([]);
      await loadData();
    } catch (error) {
      setFormErrors(itemsFromApiError(error));
    } finally {
      setSaving(null);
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
              ? "Buat proyek baru dan tugaskan ke seluruh talent."
              : "Buat proyek baru dan tugaskan ke anggota tim binaan Anda."}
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
          Memuat data proyek dan talent...
        </p>
      ) : null}

      <ErrorNotice items={loadErrors} variant="banner" />
      <ErrorNotice items={formErrors} variant="banner" />

      {notice ? (
        <p
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          {notice}
        </p>
      ) : null}

      <section className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={(event) => void handleCreateProject(event)}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <h2 className="text-lg font-bold text-ink">Buat proyek baru</h2>
            <p className="mt-1 text-xs text-slate-500">
              Client baru akan dibuat otomatis dari nama yang diisi.
            </p>
          </div>

          <label className="block text-sm font-medium text-slate-700">
            Nama proyek
            <input
              className={`${fieldClass} mt-1 w-full`}
              value={projectName}
              maxLength={120}
              onChange={(event) => setProjectName(event.target.value)}
              placeholder="Misalnya Mobile Banking"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Nama client baru
            <input
              className={`${fieldClass} mt-1 w-full`}
              value={clientName}
              maxLength={120}
              onChange={(event) => setClientName(event.target.value)}
              placeholder="Misalnya Bank XYZ"
            />
          </label>

          <label className="block text-sm font-medium text-slate-700">
            Warna proyek
            <input
              type="color"
              className="mt-1 h-10 w-20 cursor-pointer rounded border border-slate-300 bg-white p-1"
              value={color}
              onChange={(event) => setColor(event.target.value)}
            />
          </label>

          <TalentPicker
            id="new-project-talents"
            label="Talent penerima proyek baru"
            talents={talents}
            selectedIds={newTalentIds}
            onChange={(ids) => setNewTalentIds(ids)}
          />

          <button
            type="submit"
            disabled={saving !== null || loading}
            className={primaryButtonClass}
          >
            {saving === "create" ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
            Buat dan tugaskan
          </button>
        </form>

        <form
          onSubmit={(event) => void handleAssignProject(event)}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <h2 className="text-lg font-bold text-ink">Tugaskan proyek existing</h2>
            <p className="mt-1 text-xs text-slate-500">
              Pilih proyek yang sudah ada lalu centang talent penerimanya.
            </p>
          </div>

          <label className="block text-sm font-medium text-slate-700">
            Proyek
            <select
              id="existing-project"
              className={`${fieldClass} mt-1 w-full`}
              value={selectedProjectId}
              onChange={(event) => setSelectedProjectId(event.target.value)}
            >
              <option value="">Pilih proyek</option>
              {projects.map((project) => (
                <option key={project.projectId} value={project.projectId}>
                  {project.projectName} — {project.clientName}
                </option>
              ))}
            </select>
          </label>

          <TalentPicker
            id="assign-talents"
            label="Talent yang ditugaskan"
            talents={talents}
            selectedIds={assignTalentIds}
            onChange={setAssignTalentIds}
          />

          <button
            type="submit"
            disabled={saving !== null || loading}
            className={primaryButtonClass}
          >
            {saving === "assign" ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}
            Tugaskan proyek
          </button>
        </form>
      </section>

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
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-3 font-semibold">Proyek</th>
                <th className="px-5 py-3 font-semibold">Client</th>
                <th className="px-5 py-3 font-semibold">Talent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {projects.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-5 py-8 text-center text-slate-500">
                    Belum ada proyek aktif.
                  </td>
                </tr>
              ) : (
                projects.map((project) => (
                  <tr key={project.projectId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-semibold text-ink">
                      <span className="mr-2 inline-block h-3 w-3 rounded-full align-middle" style={{ backgroundColor: project.color }} />
                      {project.projectName}
                    </td>
                    <td className="px-5 py-4 text-slate-600">{project.clientName}</td>
                    <td className="px-5 py-4 text-slate-600">
                      {project.talents.length > 0
                        ? project.talents.map((talent) => talent.fullName).join(", ")
                        : "Belum ada talent"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}

function TalentPicker({
  id,
  label,
  talents,
  selectedIds,
  onChange,
}: {
  id: string;
  label: string;
  talents: ManagedTalent[];
  selectedIds: number[];
  onChange: (ids: number[]) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-slate-700">{label}</legend>
      <div className="mt-2 max-h-44 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
        {talents.length === 0 ? (
          <p className="text-xs text-slate-500">Tidak ada talent yang tersedia.</p>
        ) : (
          talents.map((talent) => {
            const inputId = `${id}-${talent.userId}`;
            return (
              <div key={talent.userId} className="flex items-center gap-2">
                <input
                  id={inputId}
                  type="checkbox"
                  checked={selectedIds.includes(talent.userId)}
                  onChange={() =>
                    onChange(
                      selectedIds.includes(talent.userId)
                        ? selectedIds.filter((value) => value !== talent.userId)
                        : [...selectedIds, talent.userId],
                    )
                  }
                  className="h-4 w-4 rounded border-slate-300 text-brand focus-visible:ring-brand"
                />
                <label htmlFor={inputId} className="text-sm text-slate-700">
                  {talent.fullName} <span className="text-slate-400">({talent.email})</span>
                </label>
              </div>
            );
          })
        )}
      </div>
    </fieldset>
  );
}
