"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Search, Users } from "lucide-react";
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
      return "Lainnya";
  }
}

export function SupervisorTeamsPanel() {
  const [teams, setTeams] = useState<AdminSupervisorTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [openIds, setOpenIds] = useState<Set<number>>(new Set());

  useEffect(() => {
    let active = true;
    void adminService
      .getSupervisorTeams()
      .then((data) => {
        if (!active) return;
        setTeams(Array.isArray(data) ? data : []);
        setOpenIds(new Set((Array.isArray(data) ? data : []).map((t) => t.supervisorId)));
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

  const toggle = (id: number) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Users className="text-brand" size={18} />
            <h2 className="font-bold text-ink">Daftar atasan &amp; tim</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Lihat siapa saja atasan dan anggota tim (bawahan langsung) masing-masing.
          </p>
        </div>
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
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
          />
        </label>
      </div>

      {loading ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500" role="status">
          Memuat daftar atasan...
        </p>
      ) : error ? (
        <p className="px-5 py-6 text-sm text-red-600">{error}</p>
      ) : filtered.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-slate-500">
          {q ? `Tidak ada hasil untuk "${query.trim()}".` : "Belum ada data atasan/tim."}
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {filtered.map((team) => {
            const open = openIds.has(team.supervisorId);
            return (
              <li key={team.supervisorId}>
                <button
                  type="button"
                  onClick={() => toggle(team.supervisorId)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand"
                  aria-expanded={open}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700">
                      {(team.supervisorName || "?").charAt(0).toLocaleUpperCase("id-ID")}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-ink">{team.supervisorName}</p>
                      <p className="truncate text-xs text-slate-500">
                        {team.supervisorEmail}
                        {team.supervisorJenis ? ` · ${jenisLabel(team.supervisorJenis)}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      {team.teamSize} anggota
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-slate-400 transition ${open ? "rotate-180" : ""}`}
                      aria-hidden="true"
                    />
                  </div>
                </button>
                {open && (
                  <div className="border-t border-slate-100 bg-slate-50/40 px-5 py-3">
                    {team.members.length === 0 ? (
                      <p className="py-2 text-sm text-slate-500">Belum ada anggota tim.</p>
                    ) : (
                      <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                        {team.members.map((m) => (
                          <li key={m.userId} className="flex items-center gap-3 px-4 py-3">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-brand">
                              {(m.fullName || "?").charAt(0).toLocaleUpperCase("id-ID")}
                            </div>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-ink">{m.fullName}</p>
                              <p className="truncate text-xs text-slate-500">
                                {m.email} · {jenisLabel(m.jenis)}
                              </p>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
