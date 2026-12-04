import { AlertCircle } from "lucide-react";
import {
  formatUserImportIssue,
  type UserImportIssue,
} from "@/lib/csvUserImport";

const MAX_VISIBLE_ISSUES = 20;

export function ImportValidationIssues({
  issues,
}: {
  issues: UserImportIssue[];
}) {
  if (issues.length === 0) return null;

  const visibleIssues = issues.slice(0, MAX_VISIBLE_ISSUES);
  const hiddenCount = issues.length - visibleIssues.length;

  return (
    <div
      role="alert"
      className="mt-6 rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900"
    >
      <div className="flex items-start gap-3">
        <AlertCircle size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-red-600" />
        <div className="min-w-0">
          <p className="font-semibold">File CSV perlu diperbaiki</p>
          <p className="mt-1 text-red-800">
            Tidak ada data yang dikirim ke server. Perbaiki {issues.length}{" "}
            masalah berikut, lalu unggah ulang filenya.
          </p>

          <ul className="mt-3 space-y-2">
            {visibleIssues.map((issue, index) => (
              <li
                key={`${issue.row}-${issue.field ?? "baris"}-${index}`}
                className="rounded-lg bg-white/70 px-3 py-2 leading-5"
              >
                {formatUserImportIssue(issue)}
              </li>
            ))}
          </ul>

          {hiddenCount > 0 ? (
            <p className="mt-2 font-medium">
              ... dan {hiddenCount} masalah lainnya.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
