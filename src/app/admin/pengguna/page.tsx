"use client";

import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Download, Upload } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { RolePageGuard } from "@/components/auth/RolePageGuard";
import { ImportResult } from "@/components/admin/ImportResult";
import { ImportValidationIssues } from "@/components/admin/ImportValidationIssues";
import { useAuth } from "@/components/auth/AuthProvider";
import { useToast } from "@/components/shared/ToastProvider";
import {
  formatUserImportIssue,
  validateUserImportCsv,
  type UserImportIssue,
} from "@/lib/csvUserImport";
import { ApiError } from "@/services/apiClient";
import {
  adminService,
  type AdminImportResponse,
} from "@/services/adminService";

const MAX_IMPORT_FILE_SIZE = 5 * 1024 * 1024;

export default function PenggunaPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const { user } = useAuth();

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [validationIssues, setValidationIssues] = useState<UserImportIssue[]>(
    [],
  );
  const [importResult, setImportResult] = useState<AdminImportResponse | null>(
    null,
  );

  const resetResult = () => {
    setValidationIssues([]);
    setImportResult(null);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      resetResult();
      toast.error("File harus berformat CSV.");
      event.target.value = "";
      return;
    }

    if (file.size > MAX_IMPORT_FILE_SIZE) {
      setSelectedFile(null);
      resetResult();
      toast.error("Ukuran file CSV maksimal 5MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
    resetResult();
  };

  const handleChooseFile = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleValidate = async () => {
    if (!selectedFile) return;

    resetResult();

    if (selectedFile.size === 0) {
      toast.error("File CSV tidak boleh kosong.");
      return;
    }

    setIsImporting(true);
    try {
      let content: string;
      try {
        content = await selectedFile.text();
      } catch {
        toast.error("File CSV tidak dapat dibaca. Pilih ulang filenya.");
        return;
      }

      const { issues } = validateUserImportCsv(content, {
        currentUserEmail: user?.email,
      });

      if (issues.length > 0) {
        setValidationIssues(issues);
        toast.error(
          issues.length === 1
            ? formatUserImportIssue(issues[0])
            : `${formatUserImportIssue(issues[0])} (+${issues.length - 1} masalah lain)`,
        );
        return;
      }

      const result = await adminService.importUsers(selectedFile);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      setImportResult(result);
      toast.success(
        `Impor selesai: ${result.created} pengguna dibuat dan ${result.updated} diperbarui.`,
      );
    } catch (error) {
      toast.error(
        error instanceof ApiError
          ? error.message
          : "Impor gagal. Silakan coba lagi.",
      );
    } finally {
      setIsImporting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const csvContent = "email,nama,jenis,email_atasan,admin,password\n" +
                       "contoh@email.com,Nama Pengguna,USER,atasan@email.com,false,password123";
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", "template_impor_pengguna.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleFinish = () => {
    setSelectedFile(null);
    setImportResult(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <RolePageGuard access="admin">
      <main className="min-h-screen bg-surface text-ink">
        <div className="flex min-h-screen w-full">
          <AppSidebar activeItem="pengguna" />

          <section className="min-w-0 flex-1">
            <AppHeader />

          <div className="mx-auto w-full max-w-6xl px-6 py-8">
            <div className="mb-8">
              <p className="mb-2 text-sm font-medium text-brand">ADMIN</p>

              <h1 className="text-2xl font-bold">Pengguna Impor CSV</h1>

              <p className="mt-2 text-sm text-slate-500">
                Kelola data pengguna melalui file CSV.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">
                  Impor Pengguna
                </h2>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="flex items-center gap-2 text-sm font-medium text-brand hover:text-blue-700"
                  >
                    <Download size={16} />
                    Unduh Template
                  </button>
                </div>
              </div>

              <p className="mt-1 text-sm text-slate-500">
                Unggah file CSV untuk menambahkan atau memperbarui data pengguna secara massal. File
                diperiksa di browser terlebih dahulu sebelum dikirim ke server.
              </p>

              <div className="mt-4 rounded-lg border border-slate-100 bg-slate-50 p-4">
                <p className="text-sm font-medium text-slate-700">
                  Format kolom (urutkan):
                </p>
                <code className="mt-2 block rounded bg-white px-3 py-2 text-xs text-slate-600 border border-slate-200">
                  email, nama, jenis, email_atasan, admin, password
                </code>
                <p className="mt-2 text-xs text-slate-500">
                  Email harus valid, password sementara minimal 6 karakter, kolom admin berisi
                  true/false, dan satu email hanya boleh muncul sekali dalam file.
                </p>
              </div>

              <div className="mt-8 flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 py-12 text-center">
                <Upload size={32} className="text-slate-400" />
                <p className="mt-3 text-sm font-medium text-slate-700">
                  {selectedFile ? selectedFile.name : "Belum ada file dipilih"}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Maksimum 5MB, format .csv
                </p>

                <input
                  ref={fileInputRef}
                  id="csv-file"
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={handleChooseFile}
                  className="mt-6 rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-inset ring-slate-300 hover:bg-slate-50"
                >
                  {selectedFile ? "Ganti File" : "Pilih File"}
                </button>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={handleValidate}
                  disabled={!selectedFile || isImporting}
                  className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                >
                  {isImporting
                    ? "Memvalidasi dan mengimpor..."
                    : "Validasi dan impor"}
                </button>
              </div>
            </div>

            <ImportValidationIssues issues={validationIssues} />

            {importResult ? (
              <ImportResult
                created={importResult.created}
                updated={importResult.updated}
                importedEmails={importResult.importedEmails ?? []}
                rows={importResult.rows ?? []}
                onFinish={handleFinish}
              />
            ) : null}
          </div>
          </section>
        </div>
      </main>
    </RolePageGuard>
  );
}
