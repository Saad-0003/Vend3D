import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const toastMocks = vi.hoisted(() => ({
  toast: vi.fn(),
  success: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(toastMocks.toast, {
    success: toastMocks.success,
    error: vi.fn(),
    warning: vi.fn(),
  }),
}));

import { ProfilePanel } from "@/components/account/account-panels";
import { AVATAR_FILE_ERROR } from "@/lib/account/avatar";
import { useAuthStore, type AuthUser } from "@/stores/auth-store";

const USER: AuthUser = {
  id: "user-1",
  email: "ayesha@example.com",
  name: "Ayesha Khan",
  role: "user",
};

function signInState(user: AuthUser = USER) {
  useAuthStore.setState({
    user,
    hydrated: true,
    pending: false,
    expired: false,
    error: null,
    profileWarning: null,
  });
}

beforeEach(() => {
  toastMocks.toast.mockClear();
  toastMocks.success.mockClear();
  localStorage.clear();
  signInState();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("<ProfilePanel>", () => {
  it("blocks an empty name with inline and live-region errors", async () => {
    const updateProfile = vi.spyOn(useAuthStore.getState(), "updateProfile").mockResolvedValue(true);
    const user = userEvent.setup({ delay: 0 });
    render(<ProfilePanel user={USER} />);

    await user.clear(screen.getByLabelText("Full name"));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(await screen.findAllByText("Name is required")).toHaveLength(2);
    expect(screen.getByTestId("profile-live")).toHaveTextContent("Name is required");
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("submits the trimmed display name and confirms with a toast", async () => {
    const updateProfile = vi.spyOn(useAuthStore.getState(), "updateProfile").mockResolvedValue(true);
    const user = userEvent.setup({ delay: 0 });
    render(<ProfilePanel user={USER} />);

    const name = screen.getByLabelText("Full name");
    await user.clear(name);
    await user.type(name, "  Ayesha K  ");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(updateProfile).toHaveBeenCalledWith({ displayName: "Ayesha K" }),
    );
    await waitFor(() =>
      expect(toastMocks.success).toHaveBeenCalledWith("Profile updated", {
        description: "Ayesha K",
      }),
    );
  });

  it("shows the persisted avatar URL with an initials fallback otherwise", () => {
    const withAvatar = { ...USER, avatarUrl: "https://cdn.example/avatar.png?v=1" };
    signInState(withAvatar);
    const { container, unmount } = render(<ProfilePanel user={withAvatar} />);
    expect(container.querySelector("img")?.getAttribute("src")).toBe(
      "https://cdn.example/avatar.png?v=1",
    );
    unmount();

    render(<ProfilePanel user={USER} />);
    expect(screen.getByText("AK")).toBeInTheDocument();
  });

  it("rejects an SVG photo before reading or uploading it", async () => {
    const updateProfile = vi.spyOn(useAuthStore.getState(), "updateProfile").mockResolvedValue(true);
    render(<ProfilePanel user={USER} />);

    const input = screen.getByLabelText("Upload a profile photo");
    const svg = new File(["<svg xmlns='http://www.w3.org/2000/svg'/>"], "logo.svg", {
      type: "image/svg+xml",
    });
    fireEvent.change(input, { target: { files: [svg] } });

    expect(await screen.findAllByText(AVATAR_FILE_ERROR)).toHaveLength(2);
    expect(screen.getByTestId("profile-live")).toHaveTextContent(AVATAR_FILE_ERROR);
    expect(updateProfile).not.toHaveBeenCalled();
  });

  it("surfaces a non-fatal upload warning after saving the name", async () => {
    const warning = "Name saved; photo upload failed — try a smaller PNG/JPG.";
    vi.spyOn(useAuthStore.getState(), "updateProfile").mockImplementation(async () => {
      useAuthStore.setState({ profileWarning: warning });
      return true;
    });
    const user = userEvent.setup({ delay: 0 });
    render(<ProfilePanel user={USER} />);

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(toastMocks.toast).toHaveBeenCalledWith(warning, { description: "Your name was saved." }),
    );
    expect(toastMocks.success).not.toHaveBeenCalled();
  });

  it("shows the server error inline when the save is rejected", async () => {
    vi.spyOn(useAuthStore.getState(), "updateProfile").mockImplementation(async () => {
      useAuthStore.setState({ error: "Too many profile updates. Try again in a minute." });
      return false;
    });
    const user = userEvent.setup({ delay: 0 });
    render(<ProfilePanel user={USER} />);

    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(
      await screen.findAllByText("Too many profile updates. Try again in a minute."),
    ).toHaveLength(2);
    expect(screen.getByTestId("profile-live")).toHaveTextContent(
      "Too many profile updates. Try again in a minute.",
    );
  });
});
