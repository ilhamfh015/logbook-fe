import { render, type RenderOptions } from "@testing-library/react";
import type { ReactElement } from "react";
import { ToastProvider } from "@/components/shared/ToastProvider";

export function renderWithToast(
  ui: ReactElement,
  options?: Omit<RenderOptions, "wrapper">,
) {
  return render(<ToastProvider>{ui}</ToastProvider>, options);
}
