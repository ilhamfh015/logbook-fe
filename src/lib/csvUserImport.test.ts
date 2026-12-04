import { describe, expect, it } from "vitest";
import {
  formatUserImportIssue,
  parseCsvRows,
  validateUserImportCsv,
} from "@/lib/csvUserImport";

const HEADER = "email,nama,jenis,email_atasan,admin,password";

describe("parseCsvRows", () => {
  it("menangani kolom berkutip, koma, dan kutip ganda", () => {
    const rows = parseCsvRows(`${HEADER}\nrina@contoh.id,"Rina, S.Kom",KARYAWAN,,"a""b",rahasia123`);

    expect(rows).toHaveLength(2);
    expect(rows[1].cells).toEqual([
      "rina@contoh.id",
      "Rina, S.Kom",
      "KARYAWAN",
      "",
      'a"b',
      "rahasia123",
    ]);
  });

  it("mencatat nomor baris fisik dan melewati baris kosong", () => {
    const rows = parseCsvRows(`${HEADER}\n\nbudi@contoh.id,Budi,KARYAWAN,,,rahasia123\n`);

    expect(rows.map((row) => row.line)).toEqual([1, 3]);
  });
});

describe("validateUserImportCsv", () => {
  it("meloloskan file yang valid", () => {
    const result = validateUserImportCsv(
      `${HEADER}\nrina@contoh.id,Rina Talent,KARYAWAN,atasan@contoh.id,false,rahasia123`,
    );

    expect(result.issues).toEqual([]);
    expect(result.rowCount).toBe(1);
  });

  it("menerima BOM, CRLF, dan nama berkutip", () => {
    const result = validateUserImportCsv(
      `\uFEFF${HEADER}\r\nrina@contoh.id,"Rina, S.Kom",KARYAWAN,,true,rahasia123\r\n`,
    );

    expect(result.issues).toEqual([]);
    expect(result.rowCount).toBe(1);
  });

  it("menolak file kosong", () => {
    const result = validateUserImportCsv("");

    expect(result.rowCount).toBe(0);
    expect(result.issues[0].field).toBe("header");
    expect(result.issues[0].message).toMatch(/kosong/i);
  });

  it("menolak header yang tidak sesuai urutan", () => {
    const result = validateUserImportCsv(
      "nama,email,jenis,email_atasan,admin,password\nRina,rina@contoh.id,KARYAWAN,,,rahasia123",
    );

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].field).toBe("header");
    expect(result.issues[0].message).toContain("email,nama,jenis,email_atasan,admin,password");
  });

  it("menolak header dengan huruf besar karena server peka huruf", () => {
    const result = validateUserImportCsv(
      "Email,nama,jenis,email_atasan,admin,password\nrina@contoh.id,Rina,KARYAWAN,,false,rahasia123",
    );

    expect(result.issues[0].field).toBe("header");
  });

  it("menolak file yang hanya berisi header", () => {
    const result = validateUserImportCsv(HEADER);

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].message).toMatch(/belum berisi baris data/i);
  });

  it("menandai kolom wajib yang kosong", () => {
    const result = validateUserImportCsv(`${HEADER}\n,,, , ,`);

    expect(result.issues.map((issue) => issue.field)).toEqual([
      "email",
      "nama",
      "jenis",
      "password",
    ]);
    expect(result.issues.every((issue) => issue.row === 2)).toBe(true);
  });

  it("menandai format email dan email atasan yang tidak valid", () => {
    const result = validateUserImportCsv(
      `${HEADER}\nrina.contoh.id,Rina,KARYAWAN,bukan-email,false,rahasia123`,
    );

    expect(result.issues.map((issue) => issue.field)).toEqual([
      "email",
      "email_atasan",
    ]);
  });

  it("menandai password yang terlalu pendek", () => {
    const result = validateUserImportCsv(
      `${HEADER}\nrina@contoh.id,Rina,KARYAWAN,,false,12345`,
    );

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({ row: 2, field: "password" });
    expect(result.issues[0].message).toContain("Minimal 6 karakter");
  });

  it("menandai nilai kolom admin yang tidak valid", () => {
    const result = validateUserImportCsv(
      `${HEADER}\nrina@contoh.id,Rina,KARYAWAN,,ya,rahasia123`,
    );

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0]).toMatchObject({ row: 2, field: "admin" });
  });

  it("menandai email duplikat tanpa memandang huruf besar/kecil", () => {
    const result = validateUserImportCsv(
      [
        HEADER,
        "rina@contoh.id,Rina,KARYAWAN,,false,rahasia123",
        "RINA@contoh.id,Rina Duplikat,KARYAWAN,,false,rahasia456",
      ].join("\n"),
    );

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].row).toBe(3);
    expect(result.issues[0].field).toBe("email");
    expect(result.issues[0].message).toContain("baris 2");
  });

  it("menandai baris dengan kolom kurang lengkap", () => {
    const result = validateUserImportCsv(`${HEADER}\nrina@contoh.id,Rina`);

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].row).toBe(2);
    expect(result.issues[0].message).toContain("Kolom belum lengkap");
  });

  it("mencegah admin mencabut hak admin miliknya sendiri", () => {
    const result = validateUserImportCsv(
      `${HEADER}\nadmin@contoh.id,Admin,KARYAWAN,,false,rahasia123`,
      { currentUserEmail: "Admin@contoh.id" },
    );

    expect(result.issues).toHaveLength(1);
    expect(result.issues[0].field).toBe("admin");
    expect(result.issues[0].message).toMatch(/hak admin milik sendiri/i);
  });

  it("mengizinkan baris sendiri selama tetap admin", () => {
    const result = validateUserImportCsv(
      `${HEADER}\nadmin@contoh.id,Admin,KARYAWAN,,true,rahasia123`,
      { currentUserEmail: "admin@contoh.id" },
    );

    expect(result.issues).toEqual([]);
  });

  it("melaporkan nomor baris fisik saat ada baris kosong", () => {
    const result = validateUserImportCsv(
      `${HEADER}\n\nrina.contoh.id,Rina,KARYAWAN,,false,rahasia123`,
    );

    expect(result.issues[0].row).toBe(3);
  });

  it("memformat pesan untuk toast", () => {
    expect(
      formatUserImportIssue({
        row: 4,
        field: "email",
        message: "Format email tidak valid.",
      }),
    ).toBe("Baris 4: Email: Format email tidak valid.");
  });
});
