"use client";

import { useEffect, useState } from "react";
import { Mail, Search, Users } from "lucide-react";
import { adminService, type AdminSupervisorTeam } from "@/services/adminService";

function jenisLabel(value: string | null | undefined) {
  switch (value?.trim().toUpperCase()) {
    case "MAGANG":
      return "Magang";
    case "PKL":
      return "PKL";
    case "KARYAWAN":
      return "Karyawan";
    default:
      return "-";
  }
}

function initial(name: string) {
  return (name.trim() || "?").charAt(0).toLocaleUpperCase("id-ID");
}

export function SupervisorTeamsPanel() {
  const [teams, setTeams] = useState<AdminSupervisorTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let active = true;
    void adminService
      .getSupervisorTeams()
      .then((data) => {
        if (!active) return;
        setTeams(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (active) setError("Daftar atasan belum dapat dimuat.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const q = query.trim().toLocaleLowerCase("id-ID");
  const filtered = q
    ? teams.filter((t) => {
        const inSupervisor =
          t.supervisorName.toLocaleLowerCase("id-ID").includes(q) ||
          t.supervisorEmail.toLocaleLowerCase("id-ID").includes(q);
        const inMember = t.members.some(
          (m) =>
            m.fullName.toLocaleLowerCase("id-ID").includes(q) ||
            m.email.toLocaleLowerCase("id-ID").includes(q),
        );
        return inSupervisor || inMember;
      })
    : teams;

  const totalMembers = filtered.reduce((sum, t) => sum + t.members.length, 0);

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-brand">
              <Users size={18} />
            </div>
            <div>
              <h2 className="font-bold text-ink">Daftar atasan &amp; tim</h2>
              <p className="text-xs text-slate-500">
                Atasan dan anggota tim (bawahan langsung) masing-masing.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {!loading && !error ? (
            <p className="text-xs font-medium text-slate-500">
              <span className="font-semibold text-ink">{filtered.length}</span> atasan
              <span className="mx-1.5 text-slate-300">•</span>
              <span className="font-semibold text-ink">{totalMembers}</span> anggota
            </p>
          ) : null}
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Cari atasan atau anggota</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.currentTarget.value)}
              placeholder="Cari atasan atau anggota..."
              aria-label="Cari atasan atau anggota"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 transition focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </label>
        </div>
      </div>

      {loading ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500" role="status">
          Memuat daftar atasan...
        </p>
      ) : error ? (
        <p className="px-5 py-8 text-sm text-red-600">{error}</p>
      ) : filtered.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-slate-500">
          {q ? `Tidak ada hasil untuk "${query.trim()}".` : "Belum ada data atasan/tim."}
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 p-5 xl:grid-cols-2">
          {filtered.map((team) => (
            <article
              key={team.supervisorId}
              className="flex min-w-0 flex-col rounded-xl border border-slate-200 bg-slate-50/30"
            >
              <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-700 ring-2 ring-white">
                    {initial(team.supervisorName)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate font-semibold text-ink">{team.supervisorName}</p>
                      <span className="inline-flex rounded-full bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-inset ring-slate-200">
                        {jenisLabel(team.supervisorJenis)}
                      </span>
                    </div>
                    <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-xs text-slate-500">
                      <Mail size={12} className="shrink-0 text-slate-400" aria-hidden="true" />
                      <span className="truncate">{team.supervisorEmail}</span>
                    </p>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-brand/10 px-2.5 py-1 text-[11px] font-semibold text-brand">
                  {team.teamSize} anggota
                </span>
              </div>

              <div className="flex-1 px-4 py-3">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Anggota tim
                </p>
                {team.members.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-sm text-slate-500">
                    Belum ada anggota tim.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {team.members.map((m) => (
                      <li
                        key={m.userId}
                        className="flex items-center gap-3 rounded-lg border border-slate-100 bg-white px-3 py-2.5"
                      >
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-brand">
                          {initial(m.fullName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-ink">{m.fullName}</p>
                          <p className="truncate text-xs text-slate-500">{m.email}</p>
                        </div>
                        <span className="hidden shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 sm:inline-flex">
                          {jenisLabel(m.jenis)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
