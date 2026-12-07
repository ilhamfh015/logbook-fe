"use client";

import { Fragment, useEffect, useState } from "react";
import { ChevronDown, Mail, Search, Users } from "lucide-react";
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
  const [openId, setOpenId] = useState<number | null>(null);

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
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-slate-100 px-5 py-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
            <Users size={20} />
          </div>
          <div>
            <h2 className="font-bold text-ink">Daftar atasan</h2>
            <p className="text-xs text-slate-500">
              Klik nama atasan untuk melihat anggota timnya.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {!loading && !error ? (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                {filtered.length} atasan
              </span>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                {totalMembers} anggota
              </span>
            </div>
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
              onChange={(e) => {
                setQuery(e.currentTarget.value);
                setOpenId(null);
              }}
              placeholder="Cari atasan atau anggota..."
              aria-label="Cari atasan atau anggota"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 transition focus:border-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </label>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50/80 text-xs text-slate-500">
            <tr>
              <th className="px-5 py-3.5 font-semibold">Atasan</th>
              <th className="px-5 py-3.5 font-semibold">Email</th>
              <th className="px-5 py-3.5 font-semibold">Jenis</th>
              <th className="px-5 py-3.5 text-right font-semibold">Anggota tim</th>
              <th className="w-12 px-4 py-3.5"><span className="sr-only">Buka</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500" role="status">
                  Memuat daftar atasan...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-sm text-red-600">{error}</td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-sm text-slate-500">
                  {q ? `Tidak ada hasil untuk "${query.trim()}".` : "Belum ada data atasan."}
                </td>
              </tr>
            ) : (
              filtered.map((team) => {
                const open = openId === team.supervisorId;
                return (
                  <Fragment key={team.supervisorId}>
                    <tr
                      className={`cursor-pointer transition-colors ${open ? "bg-blue-50/40" : "hover:bg-slate-50/70"}`}
                      onClick={() => setOpenId(open ? null : team.supervisorId)}
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${open ? "bg-brand text-white" : "bg-amber-100 text-amber-700"}`}>
                            {initial(team.supervisorName)}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-ink">{team.supervisorName}</p>
                            <p className="mt-0.5 text-xs text-slate-400 sm:hidden">{team.supervisorEmail}</p>
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-5 py-4 text-slate-600 sm:table-cell">
                        <span className="inline-flex items-center gap-1.5">
                          <Mail size={13} className="text-slate-400" aria-hidden="true" />
                          <span className="truncate">{team.supervisorEmail}</span>
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                          {jenisLabel(team.supervisorJenis)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className={`inline-flex min-w-8 items-center justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${team.teamSize > 0 ? "bg-brand/10 text-brand" : "bg-slate-100 text-slate-500"}`}>
                          {team.teamSize}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-slate-400">
                        <button
                          type="button"
                          aria-label={open ? `Tutup tim ${team.supervisorName}` : `Lihat tim ${team.supervisorName}`}
                          aria-expanded={open}
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenId(open ? null : team.supervisorId);
                          }}
                          className="rounded-md p-1 transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                        >
                          <ChevronDown size={18} className={`transition-transform ${open ? "rotate-180" : ""}`} />
                        </button>
                      </td>
                    </tr>
                    {open ? (
                      <tr>
                        <td colSpan={5} className="bg-slate-50/60 px-5 py-4">
                          <div className="rounded-xl border border-slate-200 bg-white">
                            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                              <p className="text-sm font-semibold text-ink">
                                Anggota tim {team.supervisorName}
                              </p>
                              <p className="text-xs text-slate-500">{team.teamSize} orang</p>
                            </div>
                            {team.members.length === 0 ? (
                              <p className="px-4 py-6 text-center text-sm text-slate-500">
                                Belum ada anggota tim.
                              </p>
                            ) : (
                              <ul className="divide-y divide-slate-100">
                                {team.members.map((m, index) => (
                                  <li key={m.userId} className="flex items-center gap-3 px-4 py-3">
                                    <span className="w-5 shrink-0 text-xs text-slate-400">{index + 1}</span>
                                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xs font-bold text-brand">
                                      {initial(m.fullName)}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm font-medium text-ink">{m.fullName}</p>
                                      <p className="truncate text-xs text-slate-500">{m.email}</p>
                                    </div>
                                    <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                      {jenisLabel(m.jenis)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </td>
                      </tr>
                    ) : null}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
