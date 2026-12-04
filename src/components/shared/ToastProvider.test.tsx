import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider, useToast } from "@/components/shared/ToastProvider";

function ToastHarness() {
  const toast = useToast();

  return (
    <div>
      <button type="button" onClick={() => toast.success("Berhasil disimpan.")}>
        Tampilkan sukses
      </button>
      <button type="button" onClick={() => toast.error("Gagal menyimpan.")}>
        Tampilkan galat
      </button>
      <button type="button" onClick={() => toast.info("Sedang diproses.")}>
        Tampilkan info
      </button>
    </div>
  );
}

function renderHarness() {
  return render(
    <ToastProvider>
      <ToastHarness />
    </ToastProvider>,
  );
}

describe("ToastProvider", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("menampilkan notifikasi sukses lalu menghilangkannya otomatis", () => {
    vi.useFakeTimers();
    renderHarness();

    fireEvent.click(screen.getByRole("button", { name: "Tampilkan sukses" }));

    expect(screen.getByRole("status")).toHaveTextContent("Berhasil disimpan.");

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("menampilkan notifikasi galat sebagai alert dan dapat ditutup manual", () => {
    renderHarness();

    fireEvent.click(screen.getByRole("button", { name: "Tampilkan galat" }));

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Gagal menyimpan.");

    fireEvent.click(
      screen.getByRole("button", { name: "Tutup notifikasi" }),
    );

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("membatasi jumlah notifikasi yang tampil bersamaan", () => {
    renderHarness();

    const successButton = screen.getByRole("button", { name: "Tampilkan sukses" });
    const infoButton = screen.getByRole("button", { name: "Tampilkan info" });

    fireEvent.click(successButton);
    fireEvent.click(infoButton);
    fireEvent.click(successButton);
    fireEvent.click(infoButton);
    fireEvent.click(successButton);
    fireEvent.click(infoButton);

    expect(screen.getAllByRole("status")).toHaveLength(4);
  });
});
