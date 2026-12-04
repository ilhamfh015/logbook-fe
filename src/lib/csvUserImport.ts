export const USER_IMPORT_HEADERS = [
  "email",
  "nama",
  "jenis",
  "email_atasan",
  "admin",
  "password",
] as const;

export type UserImportField = (typeof USER_IMPORT_HEADERS)[number] | "header";

export type UserImportIssue = {
  /** Nomor baris fisik pada file (baris header = 1). */
  row: number;
  field?: UserImportField;
  message: string;
};

export type UserImportValidation = {
  issues: UserImportIssue[];
  /** Jumlah baris data (tanpa header dan baris kosong). */
  rowCount: number;
};

export type UserImportValidationOptions = {
  currentUserEmail?: string | null;
};

export const IMPORT_PASSWORD_MIN_LENGTH = 6;

const EMAIL_PATTERN = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

const FIELD_LABELS: Record<UserImportField, string> = {
  header: "Header",
  email: "Email",
  nama: "Nama",
  jenis: "Jenis",
  email_atasan: "Email atasan",
  admin: "Admin",
  password: "Password sementara",
};

type ParsedCsvRow = {
  cells: string[];
  /** Nomor baris fisik tempat record dimulai. */
  line: number;
};

/**
 * Parser CSV ringan (RFC 4180) agar kolom bertanda kutip dan nama yang
 * mengandung koma tidak salah dipisah sebelum dikirim ke server.
 */
export function parseCsvRows(content: string): ParsedCsvRow[] {
  const rows: ParsedCsvRow[] = [];
  let cells: string[] = [];
  let field = "";
  let inQuotes = false;
  let line = 1;
  let rowLine = 1;

  const commitRow = () => {
    cells.push(field);
    const isBlank = cells.length === 1 && cells[0].trim() === "";
    if (!isBlank) rows.push({ cells, line: rowLine });
    cells = [];
    field = "";
  };

  for (let index = 0; index < content.length; index += 1) {
    const char = content[index];

    if (inQuotes) {
      if (char === '"') {
        if (content[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          inQuotes = false;
        }
      } else {
        if (char === "\n") line += 1;
        field += char;
      }
      continue;
    }

    if (char === '"' && field === "") {
      inQuotes = true;
    } else if (char === ",") {
      cells.push(field);
      field = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && content[index + 1] === "\n") index += 1;
      commitRow();
      line += 1;
      rowLine = line;
    } else {
      field += char;
    }
  }

  if (field !== "" || cells.length > 0) commitRow();

  return rows;
}

export function validateUserImportCsv(
  content: string,
  options: UserImportValidationOptions = {},
): UserImportValidation {
  const rows = parseCsvRows(content.replace(/^\uFEFF/, ""));

  if (rows.length === 0) {
    return {
      rowCount: 0,
      issues: [
        {
          row: 1,
          field: "header",
          message: "File CSV kosong. Unduh template lalu isi datanya terlebih dahulu.",
        },
      ],
    };
  }

  const header = rows[0].cells.map((cell) => cell.trim());
  const headerMatches =
    header.length >= USER_IMPORT_HEADERS.length &&
    USER_IMPORT_HEADERS.every((name, index) => header[index] === name);

  if (!headerMatches) {
    return {
      rowCount: 0,
      issues: [
        {
          row: 1,
          field: "header",
          message: `Header CSV harus berurutan: ${USER_IMPORT_HEADERS.join(",")}.`,
        },
      ],
    };
  }

  const dataRows = rows.slice(1);
  const issues: UserImportIssue[] = [];
  const firstRowByEmail = new Map<string, number>();
  const currentUserEmail = options.currentUserEmail?.trim().toLowerCase() ?? "";

  if (dataRows.length === 0) {
    issues.push({
      row: 1,
      field: "header",
      message: "File CSV belum berisi baris data pengguna.",
    });
  }

  for (const { cells, line } of dataRows) {
    if (cells.length < USER_IMPORT_HEADERS.length) {
      issues.push({
        row: line,
        message: `Kolom belum lengkap. Urutan yang benar: ${USER_IMPORT_HEADERS.join(",")}.`,
      });
      continue;
    }

    const values = USER_IMPORT_HEADERS.reduce<Record<string, string>>(
      (accumulator, name, index) => {
        accumulator[name] = cells[index]?.trim() ?? "";
        return accumulator;
      },
      {},
    );

    const email = values.email;
    const normalizedEmail = email.toLowerCase();

    if (!email) {
      issues.push({ row: line, field: "email", message: "Wajib diisi." });
    } else if (!EMAIL_PATTERN.test(email)) {
      issues.push({
        row: line,
        field: "email",
        message: "Format email tidak valid, contoh: nama@perusahaan.co.id.",
      });
    } else {
      const firstLine = firstRowByEmail.get(normalizedEmail);
      if (firstLine !== undefined) {
        issues.push({
          row: line,
          field: "email",
          message: `Sudah dipakai pada baris ${firstLine}. Hapus baris duplikat.`,
        });
      } else {
        firstRowByEmail.set(normalizedEmail, line);
      }
    }

    if (!values.nama) {
      issues.push({ row: line, field: "nama", message: "Wajib diisi." });
    }

    if (!values.jenis) {
      issues.push({ row: line, field: "jenis", message: "Wajib diisi." });
    }

    if (values.email_atasan && !EMAIL_PATTERN.test(values.email_atasan)) {
      issues.push({
        row: line,
        field: "email_atasan",
        message: "Format email atasan tidak valid. Kosongkan jika tidak ada.",
      });
    }

    const admin = values.admin;
    if (admin && !/^(true|false)$/i.test(admin)) {
      issues.push({
        row: line,
        field: "admin",
        message: "Gunakan 'true' atau 'false' (boleh dikosongkan untuk false).",
      });
    }

    if (currentUserEmail && normalizedEmail === currentUserEmail && admin.toLowerCase() !== "true") {
      issues.push({
        row: line,
        field: "admin",
        message: "Anda tidak dapat mencabut hak admin milik sendiri.",
      });
    }

    if (!values.password) {
      issues.push({ row: line, field: "password", message: "Wajib diisi." });
    } else if (values.password.length < IMPORT_PASSWORD_MIN_LENGTH) {
      issues.push({
        row: line,
        field: "password",
        message: `Minimal ${IMPORT_PASSWORD_MIN_LENGTH} karakter.`,
      });
    }
  }

  return { issues, rowCount: dataRows.length };
}

export function formatUserImportIssue(issue: UserImportIssue): string {
  const label = issue.field ? `${FIELD_LABELS[issue.field]}: ` : "";
  return `Baris ${issue.row}: ${label}${issue.message}`;
}
