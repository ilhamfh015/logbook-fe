"use client";

import { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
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

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Users className="text-brand" size={18} />
            <h2 className="font-bold text-ink">Daftar atasan &amp; tim</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Daftar atasan beserta anggota tim (bawahan langsung) masing-masing.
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

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-500">
            <tr>
              <th className="px-5 py-4 font-semibold">Atasan</th>
              <th className="px-5 py-4 font-semibold">Jenis</th>
              <th className="px-5 py-4 font-semibold">Anggota tim</th>
              <th className="px-5 py-4 text-right font-semibold">Jumlah</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500" role="status">
                  Memuat daftar atasan...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan={4} className="px-5 py-6 text-sm text-red-600">
                  {error}
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-5 py-8 text-center text-sm text-slate-500">
                  {q ? `Tidak ada hasil untuk "${query.trim()}".` : "Belum ada data atasan/tim."}
                </td>
              </tr>
            ) : (
              filtered.map((team) => (
                <tr key={team.supervisorId} className="align-top hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <p className="font-semibold text-ink">{team.supervisorName}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{team.supervisorEmail}</p>
                  </td>
                  <td className="px-5 py-4 text-slate-700">{jenisLabel(team.supervisorJenis)}</td>
                  <td className="px-5 py-4">
                    {team.members.length === 0 ? (
                      <span className="text-xs text-slate-400">Belum ada anggota tim.</span>
                    ) : (
                      <ul className="space-y-2">
                        {team.members.map((m) => (
                          <li key={m.userId} className="text-sm">
                            <span className="font-medium text-ink">{m.fullName}</span>
                            <span className="text-slate-400"> · </span>
                            <span className="text-xs text-slate-500">{m.email}</span>
                            <span className="ml-2 inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {jenisLabel(m.jenis)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-5 py-4 text-right">
                    <span className="inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-brand">
                      {team.teamSize}
                    </span>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
