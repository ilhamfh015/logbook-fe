"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Users,
  Clock3,
  AlertCircle,
  CalendarOff,
  ArrowUpRight,
  Search,
  X,
} from "lucide-react";
import { ErrorNotice } from "@/components/shared/ErrorNotice";
import { FocusTrap } from "@/components/shared/FocusTrap";
import { SupervisorTeamsPanel } from "@/components/admin/SupervisorTeamsPanel";
import { itemsFromApiError } from "@/lib/errorItems";
import {
  mapPendingDaysByUser,
  mergePendingDaysByUser,
  mapTeamMember,
  type TeamMemberRow,
  type TeamMemberStatus,
  type TeamPendingItem,
} from "@/lib/teamMapper";
import { getPendingDays, getTeam } from "@/services/teamService";

const formatDate = (dateKey: string) =>
  new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${dateKey}T12:00:00+07:00`));

/** Tanggal hari ini menurut zona waktu Jakarta, dalam format yyyy-MM-dd. */
function dateKeyInJakarta() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function isDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth[month - 1];
}

function shiftDate(dateKey: string, days: number) {
  const [year, month, day] = dateKey.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day));
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

export function TeamDashboard({
  audience = "atasan",
}: {
  audience?: "atasan" | "admin";
} = {}) {
  const isAdminAudience = audience === "admin";
  const [requestKey, setRequestKey] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [pendingDetailId, setPendingDetailId] = useState<number | null>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const [requestResult, setRequestResult] = useState<{
    key: number;
    members: TeamMemberRow[];
    errorItems: ReturnType<typeof itemsFromApiError>;
  }>({ key: -1, members: [], errorItems: [] });
  const [pendingDaysResult, setPendingDaysResult] = useState<{
    key: number;
    count: number;
    byUser: Map<number, TeamPendingItem[]>;
    failed: boolean;
  }>({ key: -1, count: 0, byUser: new Map(), failed: false });
  const [repairDaysResult, setRepairDaysResult] = useState<{
    key: number;
    count: number;
    byUser: Map<number, TeamPendingItem[]>;
    failed: boolean;
  }>({ key: -1, count: 0, byUser: new Map(), failed: false });
  const todayKey = dateKeyInJakarta();

  useEffect(() => {
    let active = true;

    Promise.allSettled([
      getTeam(
        isAdminAudience ? "ADMIN" : "ATASAN",
        selectedDate ?? undefined,
      ),
      getPendingDays(),
      getPendingDays("PERBAIKAN_DIAJUKAN"),
    ]).then(([teamResult, pendingResult, repairResult]) => {
      if (!active) return;

      if (teamResult.status === "fulfilled") {
        setRequestResult({
          key: requestKey,
          members: teamResult.value.map(mapTeamMember),
          errorItems: [],
        });
      } else {
        setRequestResult({
          key: requestKey,
          members: [],
          errorItems: itemsFromApiError(teamResult.reason),
        });
      }

      if (pendingResult.status === "fulfilled") {
        setPendingDaysResult({
          key: requestKey,
          count: pendingResult.value.length,
          byUser: mapPendingDaysByUser(pendingResult.value, "menunggu"),
          failed: false,
        });
      } else {
        setPendingDaysResult({ key: requestKey, count: 0, byUser: new Map(), failed: true });
      }

      if (repairResult.status === "fulfilled") {
        setRepairDaysResult({
          key: requestKey,
          count: repairResult.value.length,
          byUser: mapPendingDaysByUser(repairResult.value, "perbaikan"),
          failed: false,
        });
      } else {
        setRepairDaysResult({ key: requestKey, count: 0, byUser: new Map(), failed: true });
      }
    });

    return () => {
      active = false;
    };
  }, [isAdminAudience, requestKey, selectedDate]);

  const loading = requestResult.key !== requestKey;
  const members = loading ? [] : requestResult.members;
  const errorItems = loading ? [] : requestResult.errorItems;
  const hasError = errorItems.length > 0;
  const summaryReady = !loading && !hasError;
  const pendingDaysLoaded = pendingDaysResult.key === requestKey && !pendingDaysResult.failed;
  const pendingDaysFailed = pendingDaysResult.key === requestKey && pendingDaysResult.failed;
  const repairDaysLoaded = repairDaysResult.key === requestKey && !repairDaysResult.failed;
  const repairDaysFailed = repairDaysResult.key === requestKey && repairDaysResult.failed;
  const todayDate = members.find((member) => member.date)?.date ?? todayKey;
  const activeDate = selectedDate ?? todayDate;
  const isToday = activeDate === todayKey;
  const canGoNext = activeDate < todayKey;
  const changeDate = (nextDate: string) => {
    if (nextDate === activeDate) return;
    setSelectedDate(nextDate);
    setRequestKey((key) => key + 1);
  };
  const openDatePicker = () => {
    const input = dateInputRef.current;
    if (!input) return;
    try {
      input.showPicker();
    } catch {
      input.focus();
    }
  };
  const reviewBasePath = isAdminAudience ? "/admin/tim" : "/tim";
  const pendingDays = pendingDaysLoaded
    ? pendingDaysResult.count
    : members.reduce((total, member) => total + member.pendingDays, 0);
  const revisionCount = repairDaysLoaded
    ? repairDaysResult.count
    : members.filter((member) => member.status === "Perbaikan diajukan").length;
  const leaveCount = members.filter((member) => member.status === "Cuti" || member.status === "Libur").length;
  const fallbackWaitingByUser = new Map(members.map((member) => [
    member.id,
    member.pending.map((item) => ({ ...item, kind: "menunggu" as const })),
  ]));
  const fallbackRepairByUser = new Map<number, TeamPendingItem[]>(
    members.flatMap((member): Array<[number, TeamPendingItem[]]> => (
      member.todayRevision ? [[member.id, [member.todayRevision]]] : []
    )),
  );
  const pendingItemsByUser = mergePendingDaysByUser(
    pendingDaysLoaded ? pendingDaysResult.byUser : fallbackWaitingByUser,
    repairDaysLoaded ? repairDaysResult.byUser : fallbackRepairByUser,
  );
  const searchTerm = search.trim().toLocaleLowerCase("id-ID");
  const filteredMembers = searchTerm
    ? members.filter((member) =>
      member.name.toLocaleLowerCase("id-ID").includes(searchTerm)
      || member.jenis.toLocaleLowerCase("id-ID").includes(searchTerm),
    )
    : members;
  const pendingDetailMember =
    pendingDetailId === null
      ? null
      : members.find((member) => member.id === pendingDetailId) ?? null;

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-5 py-7 lg:px-8">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Users className="text-brand" size={23} />
            <h1 className="text-2xl font-bold tracking-tight text-ink">Tim</h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {isAdminAudience
              ? "Seluruh talent yang tercatat dalam Log Book"
              : "Anggota tim yang menjadikan Anda atasan langsung"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-white p-1.5">
          <button
            type="button"
            title="Lihat tanggal sebelumnya"
            aria-label="Hari sebelumnya"
            onClick={() => changeDate(shiftDate(activeDate, -1))}
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <ChevronLeft size={18} />
          </button>

          <label
            title="Pilih tanggal Daily Log tim"
            className="relative flex min-w-44 cursor-pointer items-center justify-center gap-2 rounded-lg px-2 py-1 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 focus-within:ring-2 focus-within:ring-brand/40"
          >
            <CalendarDays size={17} className="text-brand" />
            <span>{formatDate(activeDate)}</span>
            <input
              ref={dateInputRef}
              type="date"
              aria-label="Tanggal"
              value={activeDate}
              max={todayKey}
              onClick={openDatePicker}
              onChange={(event) => {
                const nextDate = event.currentTarget.value;
                if (isDateKey(nextDate) && nextDate <= todayKey) changeDate(nextDate);
              }}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>

          <button
            type="button"
            disabled={!canGoNext}
            title={
              canGoNext
                ? "Lihat tanggal berikutnya"
                : "Tidak dapat melihat tanggal setelah hari ini."
            }
            aria-label="Hari berikutnya"
            onClick={() => changeDate(shiftDate(activeDate, 1))}
            className="rounded-lg p-2 text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight size={18} />
          </button>

          {!isToday ? (
            <button
              type="button"
              onClick={() => changeDate(todayKey)}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-brand transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              Hari ini
            </button>
          ) : null}
        </div>
      </section>

      {isAdminAudience ? <SupervisorTeamsPanel /> : null}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          title={isAdminAudience ? "Total talent" : "Anggota tim"}
          value={summaryReady ? String(members.length) : "—"}
          description={isAdminAudience ? "Seluruh talent aktif" : "Bawahan langsung"}
          icon={<Users size={20} />}
        />
        <SummaryCard
          title="Menunggu keputusan"
          value={summaryReady ? `${pendingDays} hari` : "—"}
          description="Daily Log belum disetujui"
          icon={<Clock3 size={20} />}
        />
        <SummaryCard
          title="Perbaikan diajukan"
          value={summaryReady ? String(revisionCount) : "—"}
          description="Daily Log perlu diperiksa"
          icon={<AlertCircle size={20} />}
        />
        <SummaryCard
          title={isToday ? "Cuti atau libur hari ini" : "Cuti atau libur"}
          value={summaryReady ? (leaveCount > 0 ? String(leaveCount) : "-") : "—"}
          description={isToday ? "Anggota tidak bekerja" : `Anggota tidak bekerja pada ${formatDate(activeDate)}`}
          icon={<CalendarOff size={20} />}
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="font-bold text-ink">
              {isAdminAudience ? "Ringkasan seluruh talent" : "Ringkasan anggota tim"}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {isToday
                ? (isAdminAudience
                  ? "Status aktivitas seluruh talent hari ini"
                  : "Status aktivitas anggota hari ini")
                : (isAdminAudience
                  ? `Status aktivitas seluruh talent pada ${formatDate(activeDate)}`
                  : `Status aktivitas anggota pada ${formatDate(activeDate)}`)}
            </p>
          </div>
          <label className="relative block w-full sm:w-72">
            <span className="sr-only">Cari anggota</span>
            <Search
              size={16}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.currentTarget.value)}
              placeholder="Cari nama anggota..."
              aria-label="Cari anggota"
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-700 placeholder:text-slate-400 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20"
            />
          </label>
        </div>
        {searchTerm ? (
          <p className="px-5 pb-3 text-xs font-medium text-brand">
            Menampilkan {filteredMembers.length} dari {members.length} anggota
          </p>
        ) : null}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500">
              <tr>
                <th className="px-5 py-4 font-semibold">Anggota</th>
                <th className="px-5 py-4 font-semibold">Status</th>
                <th className="px-5 py-4 font-semibold">Jam</th>
                <th className="px-5 py-4 font-semibold">
                  Hari menunggu keputusan
                </th>
                <th className="px-5 py-4 text-right font-semibold">Aksi</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500" role="status">
                    Memuat daftar tim...
                  </td>
                </tr>
              ) : hasError ? (
                <tr>
                  <td colSpan={5} className="px-5 py-5">
                    <div className="space-y-3">
                      <ErrorNotice items={errorItems} variant="banner" />
                      <button
                        type="button"
                        onClick={() => setRequestKey((key) => key + 1)}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                      >
                        Coba lagi
                      </button>
                    </div>
                  </td>
                </tr>
              ) : filteredMembers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                    {searchTerm
                      ? `Tidak ada anggota bernama "${search.trim()}".`
                      : (isAdminAudience
                        ? "Belum ada talent."
                        : "Belum ada anggota tim.")}
                  </td>
                </tr>
              ) : filteredMembers.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50/70">
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blue-100 font-bold text-brand">
                        {member.initial}
                      </div>
                      <div>
                        <p className="font-semibold text-ink">{member.name}</p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {member.jenis}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-5 py-4">
                    <StatusBadge status={member.status} />
                  </td>

                  <td className="px-5 py-4 font-medium text-slate-700">
                    {member.hours}
                  </td>

                  <td className="px-5 py-4">
                    <PendingDaysCell
                      member={member}
                      items={pendingItemsByUser.get(member.id) ?? []}
                      waitingListLoaded={pendingDaysLoaded}
                      onOpenDetail={() => setPendingDetailId(member.id)}
                    />
                  </td>

                  <td className="px-5 py-4 text-right">
                    <Link
                      href={`${reviewBasePath}/${member.id}/${member.date ?? activeDate}`}
                      aria-label={`Buka Daily Log ${member.name}`}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-ink hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                    >
                      Buka <ArrowUpRight size={14} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="border-t border-slate-100 px-5 py-3">
          <p className="text-xs text-slate-500">
            Klik Buka atau Rincian untuk melihat Daily Log. Tombol
            Setujui dan Tolak ada di halaman tersebut. Jam = total harian,
            aktivitas paralel dihitung sekali.
          </p>
          {pendingDaysFailed && (
            <p className="mt-1 text-xs text-slate-500">
              Daftar hari menunggu belum dapat dimuat.
            </p>
          )}
          {repairDaysFailed && (
            <p className="mt-1 text-xs text-slate-500">
              Daftar perbaikan belum dapat dimuat.
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">
            Pilih tanggal pada kalender untuk melihat ringkasan tim pada tanggal
            lain. Tanggal setelah hari ini tidak tersedia.
          </p>
        </div>
      </section>

      {pendingDetailMember ? (
        <PendingDaysDialog
          member={pendingDetailMember}
          items={pendingItemsByUser.get(pendingDetailMember.id) ?? []}
          basePath={reviewBasePath}
          waitingListLoaded={pendingDaysLoaded}
          onClose={() => setPendingDetailId(null)}
        />
      ) : null}
    </main>
  );
}

/** Ringkasan hari yang menunggu keputusan/perbaikan untuk satu anggota tim. */
function summarizePendingItems(
  items: TeamPendingItem[],
  waitingListLoaded: boolean,
  pendingDaysFallback: number,
) {
  const datedItems = items.filter((item) => item.date !== null);
  const waitingDated = datedItems.filter((item) => item.kind !== "perbaikan").length;
  const repairCount = datedItems.filter((item) => item.kind === "perbaikan").length;
  const waitingCount = waitingListLoaded
    ? waitingDated
    : Math.max(pendingDaysFallback, waitingDated);

  return {
    datedItems,
    waitingCount,
    repairCount,
    otherWaiting: Math.max(waitingCount - waitingDated, 0),
  };
}

/**
 * Kolom ringkas: hanya menampilkan jumlah hari menunggu/perbaikan agar tinggi
 * baris tetap pendek. Tanggal lengkap dibuka lewat dialog "Rincian".
 */
function PendingDaysCell({
  member,
  items,
  waitingListLoaded,
  onOpenDetail,
}: {
  member: TeamMemberRow;
  items: TeamPendingItem[];
  waitingListLoaded: boolean;
  onOpenDetail: () => void;
}) {
  const { datedItems, waitingCount, repairCount } = summarizePendingItems(
    items,
    waitingListLoaded,
    member.pendingDays,
  );
  const hasAny = waitingCount > 0 || repairCount > 0 || datedItems.length > 0;

  if (!hasAny) {
    return <span className="text-xs text-slate-400">Tidak ada</span>;
  }

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {waitingCount > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
          <Clock3 size={12} aria-hidden="true" />
          {waitingCount} hari menunggu
        </span>
      ) : null}
      {repairCount > 0 ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-cyan-50 px-2.5 py-1 text-[11px] font-semibold text-cyan-700 ring-1 ring-inset ring-cyan-200">
          <AlertCircle size={12} aria-hidden="true" />
          {repairCount} perbaikan
        </span>
      ) : null}
      {datedItems.length > 0 ? (
        <button
          type="button"
          onClick={onOpenDetail}
          aria-label={`Lihat rincian hari menunggu ${member.name}`}
          className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-brand hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        >
          Rincian
          <ChevronRight size={12} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

/** Dialog berisi daftar tanggal yang menunggu keputusan/perbaikan satu anggota. */
function PendingDaysDialog({
  member,
  items,
  basePath,
  waitingListLoaded,
  onClose,
}: {
  member: TeamMemberRow;
  items: TeamPendingItem[];
  basePath: string;
  waitingListLoaded: boolean;
  onClose: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const { datedItems, otherWaiting } = summarizePendingItems(
    items,
    waitingListLoaded,
    member.pendingDays,
  );

  useEffect(() => {
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
      <button
        type="button"
        tabIndex={-1}
        aria-label="Tutup rincian hari menunggu"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-slate-900/40"
      />
      <FocusTrap active>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Rincian hari menunggu ${member.name}`}
          className="relative z-10 flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="font-bold text-ink">{member.name}</h2>
              <p className="mt-1 text-xs text-slate-500">
                Hari yang menunggu keputusan atau perbaikan
              </p>
            </div>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Tutup rincian"
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 space-y-2 overflow-y-auto px-5 py-4">
            {datedItems.length > 0 ? (
              <ul className="space-y-1.5">
                {datedItems.map((item) => {
                  const isRepair = item.kind === "perbaikan";
                  const itemKey = `${member.id}-${item.kind ?? "menunggu"}-${item.date}`;

                  return (
                    <li key={itemKey}>
                      <Link
                        href={`${basePath}/${member.id}/${item.date}`}
                        aria-label={isRepair
                          ? `Buka perbaikan Daily Log ${member.name} ${item.text}`
                          : `Buka Daily Log ${member.name} ${item.text}`}
                        className={`group flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                          isRepair
                            ? "border-cyan-200 bg-cyan-50 text-cyan-900 hover:border-cyan-300 hover:bg-cyan-100"
                            : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100"
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                            isRepair ? "bg-cyan-500" : "bg-amber-500"
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-xs font-semibold">
                            {item.text}
                          </span>
                          <span className="mt-0.5 flex flex-wrap items-center gap-1 text-[10px] font-medium uppercase tracking-wide opacity-70">
                            {isRepair ? "Perbaikan diajukan" : "Menunggu keputusan"}
                            {item.autoSubmitted ? (
                              <span className="rounded-full bg-white/70 px-1.5 py-0.5 normal-case tracking-normal">
                                terkirim otomatis
                              </span>
                            ) : null}
                          </span>
                        </span>
                        <ChevronRight
                          size={14}
                          className="shrink-0 opacity-50 transition group-hover:translate-x-0.5 group-hover:opacity-80"
                          aria-hidden="true"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">
                Tanggal rincian belum tersedia.
              </p>
            )}

            {otherWaiting > 0 ? (
              <p className="text-[11px] text-slate-500">
                +{otherWaiting} hari lainnya
              </p>
            ) : null}
          </div>
        </div>
      </FocusTrap>
    </div>
  );
}

function SummaryCard({
  title,
  value,
  description,
  icon,
}: {
  title: string;
  value: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500">{title}</p>
          <p className="mt-3 text-2xl font-bold tracking-tight text-ink">
            {value}
          </p>
        </div>
        <div className="rounded-xl bg-blue-50 p-3 text-brand">{icon}</div>
      </div>
      <p className="mt-2 text-xs text-slate-400">{description}</p>
    </article>
  );
}

function StatusBadge({ status }: { status: TeamMemberStatus }) {
  const styles: Record<TeamMemberStatus, string> = {
    Draf: "bg-slate-100 text-slate-700",
    "Belum mulai": "bg-amber-50 text-amber-700",
    Cuti: "bg-purple-50 text-purple-700",
    Menunggu: "bg-amber-50 text-amber-700",
    Disetujui: "bg-slate-100 text-slate-700",
    Ditolak: "bg-red-50 text-red-700",
    "Perbaikan diajukan": "bg-amber-50 text-amber-700",
    "Draf dibuka kembali": "bg-slate-100 text-slate-700",
    Libur: "bg-purple-50 text-purple-700",
    "Status tidak diketahui": "bg-slate-100 text-slate-700",
    Terlewat: "bg-red-50 text-red-700",
  };

  return (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${styles[status]}`}
    >
      {status}
    </span>
  );
}
