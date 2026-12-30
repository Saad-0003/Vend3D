import { afterEach, expect, it, vi } from "vitest";
import { rasterizeAvatar } from "@/lib/account/avatar";

const file = new File(["sample"], "avatar.png", { type: "image/png" });

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function image(width: number, height: number, invalid = false) {
  vi.stubGlobal("Image", class {
    naturalWidth = width;
    naturalHeight = height;
    onload?: () => void;
    onerror?: () => void;
    set src(_url: string) {
      if (invalid) this.onerror?.();
      else this.onload?.();
    }
  });
}

it.each([[800, 600, 100, 0], [600, 800, 0, 100]])(
  "centers a %i by %i source on a square PNG",
  async (width, height, x, y) => {
    image(width, height);
    const drawImage = vi.fn();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({ drawImage } as unknown as CanvasRenderingContext2D);
    const encode = vi.spyOn(HTMLCanvasElement.prototype, "toDataURL")
      .mockReturnValueOnce("data:image/png;base64,AA==").mockReturnValueOnce("data:,");
    expect(await rasterizeAvatar(file)).toBe("data:image/png;base64,AA==");
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), x, y, 600, 600, 0, 0, 512, 512);
    expect(encode).toHaveBeenCalledWith("image/png");
    await expect(rasterizeAvatar(file)).rejects.toThrow("ENCODE_FAILED");
  },
);

it("rejects unreadable, corrupt and empty sources before encoding", async () => {
  image(0, 0, true);
  await expect(rasterizeAvatar(file)).rejects.toThrow("DECODE_FAILED");
  image(0, 0);
  await expect(rasterizeAvatar(file)).rejects.toThrow("EMPTY_IMAGE");
  image(100, 200);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  await expect(rasterizeAvatar(file)).rejects.toThrow("NO_CANVAS");
  vi.stubGlobal("FileReader", class {
    onerror?: () => void;
    readAsDataURL() { this.onerror?.(); }
  });
  await expect(rasterizeAvatar(file)).rejects.toThrow("READ_FAILED");
});
