import { beforeEach, describe, expect, it } from "vitest";

import { isDecalAccepted } from "@/components/studio/controls/decal-dropzone";
import { configurationKey, makeCustomization } from "@/lib/products/customization";
import { configurationSchema, defaultConfiguration } from "@/lib/products/configuration";
import { getProductConfig } from "@/lib/products/config";
import { clearDecalAsset, getDecalAsset, rememberDecalAsset, setDecalAsset } from "@/lib/products/decal-assets";
import { buildOrderRecord, toOrderItems } from "@/lib/checkout/order";
import { sanitizeSvg } from "@/lib/svg-editor/sanitize";
import { documentToSvg } from "@/lib/svg-editor/export";
import { addNode, createDocument, nodeDefaults } from "@/lib/svg-editor/model";
import { listDesigns, loadLatestDraft, saveDesign, saveDraft } from "@/lib/svg-editor/storage";
import type { CartLine } from "@/stores/cart-store";

const slug = "heavyweight-boxy-tee";

beforeEach(() => {
  localStorage.clear();
  clearDecalAsset(slug);
});

describe("editor output uses the existing decal path", () => {
  it("exports a File the upload validator accepts", async () => {
    let design = createDocument(slug, "chest", 1024, 1024, "Logo");
    design = addNode(design, nodeDefaults("rect", { x: 100, y: 100 }));
    const { svg } = await documentToSvg(design);
    const clean = sanitizeSvg(svg);
    const file = new File([clean], "logo.svg", { type: "image/svg+xml" });
    expect(isDecalAccepted(file)).toBeNull();
    expect(isDecalAccepted(new File(["x"], "logo.exe", { type: "application/octet-stream" }))).toMatch(/Upload failed/);
  });

  it("writes only Configuration.decal v1 settings, so cart identity is unchanged", () => {
    const product = getProductConfig(slug);
    if (!product) throw new Error("missing product");
    const decal = { name: "logo.svg", zone: "chest", scale: 1, rotation: 0, offsetX: 0, offsetY: 0, avoidSeams: true };
    const configuration = { ...defaultConfiguration(product), decal };
    expect(configurationSchema.safeParse(configuration).success).toBe(true);

    const customization = makeCustomization(configuration, 2);
    const line: CartLine = {
      id: "l1", slug, name: product.name, configuration: customization.configuration,
      thumbnail: "data:image/png;base64,AA", qty: 2, unitCents: product.priceCents,
    };
    expect(configurationKey(line.configuration)).toContain("logo.svg");
    const items = toOrderItems([line]);
    expect(items[0]?.thumbnail).toBe(line.thumbnail);
    const order = buildOrderRecord({
      id: "o1", checkoutKey: "k1", lines: [line],
      address: { fullName: "A", email: "a@b.c", phone: "1", address: "x", city: "y", province: "z", postalCode: "1" },
      shippingMethodId: "standard", cardBrand: "VISA", cardLast4: "4242",
    });
    expect(order.items[0]?.configuration.decal).toEqual(decal);
    expect(order.items[0]?.thumbnail).toBe(line.thumbnail);
  });

  it("persists editable JSON per product and design and restores artwork by name", async () => {
    let design = createDocument(slug, "chest", 1024, 1024, "Draft");
    design = addNode(design, nodeDefaults("ellipse", { x: 5, y: 5 }));
    expect(saveDraft(slug, design)).toBeNull();
    expect(loadLatestDraft(slug)?.name).toBe("Draft");
    const saved = { id: design.id, slug, zone: "chest", name: "Draft", document: design, updatedAt: design.updatedAt };
    expect(saveDesign(saved)).toBeNull();
    expect(listDesigns(slug)).toHaveLength(1);

    const dataUrl = "data:image/svg+xml;base64,PHN2Zy8+";
    setDecalAsset(slug, { url: dataUrl, name: "logo.svg", mime: "image/svg+xml" });
    rememberDecalAsset(slug, "logo.svg", dataUrl, "image/svg+xml");
    expect(getDecalAsset(slug, "logo.svg")?.dataUrl).toBe(dataUrl);
  });
});
