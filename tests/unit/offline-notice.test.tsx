import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { OfflineNotice } from "@/components/system/offline-notice";
import { useCartStore } from "@/stores/cart-store";
import { useCatalogStore } from "@/stores/catalog-store";
import { useOfflineStore } from "@/stores/offline-store";

vi.mock("@/lib/offline/connectivity", () => ({
  checkConnectivity: vi.fn(),
  CONNECTIVITY_ENDPOINT: "/api/health",
  CONNECTIVITY_TIMEOUT_MS: 5_000,
}));

import { checkConnectivity } from "@/lib/offline/connectivity";

const probe = vi.mocked(checkConnectivity);
const OFFLINE_TEXT = "You're offline. Changes will sync when you're back.";

describe("offline banner", () => {
  function setOnline(online: boolean) {
    Object.defineProperty(navigator, "onLine", { value: online, configurable: true });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    setOnline(true);
    useOfflineStore.setState({ status: "online" });
    useCatalogStore.setState({ hydrate: vi.fn().mockResolvedValue(undefined), configs: {} });
    useCartStore.setState({ lines: [], syncToServer: vi.fn().mockResolvedValue(undefined) });
    probe.mockResolvedValue(true);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renders nothing on a fresh load, even if the browser reports offline", () => {
    setOnline(false);
    const { container } = render(<OfflineNotice />);
    expect(container).toBeEmptyDOMElement();
    expect(probe).not.toHaveBeenCalled();
  });

  it("pops up only after a mid-session offline event, with polite status and a focusable retry", () => {
    const { container } = render(<OfflineNotice />);
    expect(container).toBeEmptyDOMElement();

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });

    expect(screen.getByText(OFFLINE_TEXT)).toBeInTheDocument();
    const banner = screen.getByRole("status");
    expect(banner).toHaveAttribute("aria-live", "polite");
    expect(container.querySelector("[role='dialog']")).toBeNull();

    const retry = screen.getByRole("button", { name: /Try again/ });
    expect(retry).toBeInTheDocument();
    expect(retry).not.toBeDisabled();
  });

  it("shows Checking... then Still offline without reloading on a failed retry", async () => {
    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      value: { ...window.location, reload },
      configurable: true,
    });
    let settle!: (ok: boolean) => void;
    probe.mockReturnValue(
      new Promise((resolve) => {
        settle = resolve;
      }),
    );

    render(<OfflineNotice />);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    await userEvent.setup().click(screen.getByRole("button", { name: /Try again/ }));

    expect(screen.getByText("Checking...")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Checking/ })).toBeDisabled();

    await act(async () => {
      settle(false);
    });

    expect(await screen.findByText("Still offline")).toBeInTheDocument();
    expect(screen.getByText(OFFLINE_TEXT)).toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();
  });

  it("confirms a real request on success, flushes the cart and shows Back online", async () => {
    render(<OfflineNotice />);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });

    await userEvent.setup().click(screen.getByRole("button", { name: /Try again/ }));

    expect(await screen.findByText("Back online")).toBeInTheDocument();
    expect(probe).toHaveBeenCalledTimes(1);
    expect(useOfflineStore.getState().status).toBe("online");
    expect(useCartStore.getState().syncToServer).toHaveBeenCalledTimes(1);
    expect(useCatalogStore.getState().hydrate).toHaveBeenCalledTimes(1);

    await waitFor(() => expect(screen.queryByText("Back online")).not.toBeInTheDocument(), {
      timeout: 4_000,
    });
  });

  it("retries automatically on the online event rather than hiding optimistically", async () => {
    render(<OfflineNotice />);
    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(screen.getByText(OFFLINE_TEXT)).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("online"));
    });

    expect(await screen.findByText("Back online")).toBeInTheDocument();
    expect(probe).toHaveBeenCalledTimes(1);
  });

  it("backs off on 2s, 5s, 10s while the offline event persists", async () => {
    vi.useFakeTimers();
    probe.mockResolvedValue(false);
    render(<OfflineNotice />);

    act(() => {
      window.dispatchEvent(new Event("offline"));
    });
    expect(probe).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2_000);
    });
    expect(probe).toHaveBeenCalledTimes(1);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(probe).toHaveBeenCalledTimes(2);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(probe).toHaveBeenCalledTimes(3);
  });
});
