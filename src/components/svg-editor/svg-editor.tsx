"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import { Check, Download, Plus, Save, Send, Sparkles } from "lucide-react";

import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { EditorToolbar } from "@/components/svg-editor/editor-toolbar";
import { LayersPanel } from "@/components/svg-editor/layers-panel";
import { PropertiesPanel } from "@/components/svg-editor/properties-panel";
import { useAuthAction } from "@/components/auth/auth-gate";
import { documentToSvg, printWarnings, rasterizeSvg, sizeForZone } from "@/lib/svg-editor/export";
import { importImage } from "@/lib/svg-editor/files";
import { prefetchFonts } from "@/lib/svg-editor/fonts";
import {
  addNode,
  alignNodes,
  cloneNode,
  createDocument,
  distributeNodes,
  duplicateNodes,
  findNode,
  flatten,
  groupNodes,
  nodeDefaults,
  nudge,
  parseDocument,
  refitDocument,
  removeNodes,
  reorderNode,
  ungroupNode,
  updateNode,
} from "@/lib/svg-editor/model";
import { clearDraft, listDesigns, loadLatestDraft, saveDesign as persistDesign, saveDraft } from "@/lib/svg-editor/storage";
import { type DesignDocument, type DesignNode, type EditorTool } from "@/lib/svg-editor/types";
import type { ProductConfig } from "@/lib/products/config";
import type { Viewport } from "@/components/svg-editor/editor-canvas";
import { useAuthStore } from "@/stores/auth-store";
import { cn } from "@/lib/utils";

const EditorCanvas = dynamic(() => import("@/components/svg-editor/editor-canvas"), {
  ssr: false,
  loading: () => <Skeleton className="size-full rounded-none" />,
});

type History = { past: DesignDocument[]; future: DesignDocument[] };
type Panel = "properties" | "layers" | "designs";
type Props = {
  product: ProductConfig;
  zoneId: string;
  onClose: () => void;
  onApply: (svg: string, name: string) => void | Promise<void>;
  onPreview: (svg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
};

const HISTORY_LIMIT = 60;


function initialDocument(product: ProductConfig, zoneId: string): DesignDocument {
  const zone = product.decal.zones.find((z) => z.id === zoneId) ?? product.decal.zones[0];
  const size = sizeForZone(zone?.maxSize ?? [1, 1]);
  const restored = loadLatestDraft(product.slug);
  const base = restored ?? createDocument(product.slug, zone?.id ?? zoneId, size.width, size.height);
  return restored && (restored.slug !== product.slug || restored.width !== size.width || restored.height !== size.height)
    ? refitDocument(restored, size.width, size.height, zone?.id ?? zoneId)
    : base;
}

export function SvgEditor({ product, zoneId, onClose, onApply, onPreview, onDirtyChange }: Props) {
  const run = useAuthAction();
  const signedIn = useAuthStore((s) => s.user !== null);
  const initial = useRef<DesignDocument | null>(null);
  if (!initial.current) initial.current = initialDocument(product, zoneId);
  const [doc, setDoc] = useState<DesignDocument>(initial.current);
  const [history, setHistory] = useState<History>({ past: [], future: [] });
  const [baseline, setBaseline] = useState(() => JSON.stringify(initial.current));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const clipboard = useRef<DesignNode | null>(null);
  const [tool, setTool] = useState<EditorTool>("select");
  const [viewport, setViewport] = useState<Viewport>({ scale: 1, x: 48, y: 40 });
  const [snap, setSnap] = useState(true);
  const [panEnabled, setPanEnabled] = useState(false);
  const [spaceHeld, setSpaceHeld] = useState(false);
  const panMode = panEnabled || spaceHeld;
  const [panel, setPanel] = useState<Panel>("properties");
  const [saved, setSaved] = useState(() => listDesigns(product.slug));
  const [hasApplied, setHasApplied] = useState(false);
  const [storageError, setStorageError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef(onPreview);
  useEffect(() => { previewRef.current = onPreview; }, [onPreview]);

  const dirty = JSON.stringify(doc) !== baseline;
  const selected = selectedIds.length === 1 ? findNode(doc, selectedIds[0] ?? "") : undefined;
  const isEmpty = flatten(doc.nodes).every((node) => node.type === "group");
  const warnings = useMemo(() => printWarnings(doc), [doc]);

  useEffect(() => {
    void prefetchFonts();
  }, []);

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  useEffect(() => {
    if (!dirty) return;
    function beforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [dirty]);

  // Product or zone changed while the editor is open: keep the work, re-fit.
  useEffect(() => {
    const zone = product.decal.zones.find((z) => z.id === zoneId) ?? product.decal.zones[0];
    const size = sizeForZone(zone?.maxSize ?? [1, 1]);
    setDoc((current) =>
      current.width === size.width && current.height === size.height && current.zone === zone?.id
        ? current
        : refitDocument(current, size.width, size.height, zone?.id ?? current.zone),
    );
  }, [product, zoneId]);

  // Autosave a draft; quota failures surface once but never lose the open work.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const problem = saveDraft(product.slug, doc);
      if (problem) setStorageError(problem);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [doc, product.slug]);

  // Debounced live preview, only after the first explicit Apply.
  useEffect(() => {
    if (!hasApplied || isEmpty) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void documentToSvg(doc, { texture: true }).then(({ svg }) => {
        if (!cancelled) previewRef.current(svg);
      });
    }, 400);
    return () => { cancelled = true; window.clearTimeout(timer); };
  }, [doc, hasApplied, isEmpty]);

  const commit = useCallback((next: DesignDocument, doCommit = true) => {
    if (doCommit) {
      setHistory((h) => ({ past: [...h.past, doc].slice(-HISTORY_LIMIT), future: [] }));
    }
    setDoc(next);
  }, [doc]);

  const undo = useCallback(() => {
    const previous = history.past[history.past.length - 1];
    if (!previous) return;
    setHistory((h) => ({ past: h.past.slice(0, -1), future: [doc, ...h.future] }));
    setDoc(previous);
  }, [doc, history]);

  const redo = useCallback(() => {
    const next = history.future[0];
    if (!next) return;
    setHistory((h) => ({ past: [...h.past, doc].slice(-HISTORY_LIMIT), future: h.future.slice(1) }));
    setDoc(next);
  }, [doc, history]);

  const patchSelected = useCallback((patch: Record<string, unknown>) => {
    if (!selected) return;
    try {
      commit(updateNode(doc, selected.id, patch));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "That change could not be applied.");
    }
  }, [commit, doc, selected]);

  const deleteSelection = useCallback(() => {
    if (selectedIds.length === 0) return;
    commit(removeNodes(doc, selectedIds));
    setSelectedIds([]);
  }, [commit, doc, selectedIds]);

  function onCanvasKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    if (event.defaultPrevented || event.target !== event.currentTarget) return;
    if (event.key === "Escape" && (selectedIds.length || tool !== "select")) {
      event.preventDefault();
      event.stopPropagation();
      setSelectedIds([]);
      setTool("select");
      setSpaceHeld(false);
      return;
    }
    const modifier = event.ctrlKey || event.metaKey;
    if (modifier && event.key.toLowerCase() === "z") {
      event.preventDefault();
      if (event.shiftKey) redo(); else undo();
      return;
    }
    if (modifier && event.key.toLowerCase() === "y") { event.preventDefault(); redo(); return; }
    if (modifier && event.key.toLowerCase() === "d") {
      event.preventDefault();
      try { commit(duplicateNodes(doc, selectedIds)); } catch (error) { setNotice(String(error)); }
      return;
    }
    if (modifier && event.key.toLowerCase() === "g") {
      event.preventDefault();
      commit(groupNodes(doc, selectedIds));
      return;
    }
    if (modifier && event.key.toLowerCase() === "c") {
      event.preventDefault();
      clipboard.current = selectedIds.map((id) => findNode(doc, id)).find((node): node is DesignNode => !!node) ?? null;
      return;
    }
    if (modifier && event.key.toLowerCase() === "v" && clipboard.current) {
      event.preventDefault();
      try {
        const copy = cloneNode(clipboard.current);
        commit({ ...doc, nodes: [...doc.nodes, { ...copy, x: copy.x + 24, y: copy.y + 24 }] });
        setSelectedIds([copy.id]);
      } catch (error) { setNotice(String(error)); }
      return;
    }
    if (event.key === "Delete" || event.key === "Backspace") { event.preventDefault(); deleteSelection(); return; }
    if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
      event.preventDefault();
      const step = event.shiftKey ? 10 : 1;
      const dx = event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0;
      const dy = event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0;
      commit(nudge(doc, selectedIds, dx, dy));
      return;
    }
    if (event.code === "Space") { event.preventDefault(); setSpaceHeld(true); }
  }

  async function download(kind: "svg" | "png") {
    try {
      const { svg } = await documentToSvg(doc);
      const data = kind === "svg" ? svg : await rasterizeSvg(svg);
      const url = kind === "svg"
        ? URL.createObjectURL(new Blob([data], { type: "image/svg+xml" }))
        : data;
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${doc.name.replace(/[^a-z0-9-]/gi, "-").toLowerCase() || "design"}.${kind}`;
      anchor.click();
      if (kind === "svg") window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Download failed.");
    }
  }

  function apply() {
    if (isEmpty) return;
    run(async () => {
      try {
        const { svg, fontsMissing } = await documentToSvg(doc, { texture: true });
        await onApply(svg, doc.name);
        setBaseline(JSON.stringify(doc));
        setHasApplied(true);
        if (fontsMissing) toast.warning("A font could not be embedded; a system fallback was used in the export.");
        else toast.success("Design applied to your product");
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Apply failed.");
      }
    });
  }

  function saveToLibrary() {
    if (isEmpty) {
      toast.error("Add something to the canvas before saving.");
      return;
    }
    run(async () => {
      try {
        const { svg } = await documentToSvg(doc);
        const thumbnail = await rasterizeSvg(svg, 256);
        const record = {
          id: doc.id,
          slug: product.slug,
          zone: doc.zone,
          name: doc.name.slice(0, 80),
          document: doc,
          thumbnail,
          updatedAt: new Date().toISOString(),
        };
        const problem = persistDesign(record);
        if (problem) { toast.error(problem); return; }
        setSaved(listDesigns(product.slug));
        setBaseline(JSON.stringify(doc));
        clearDraft(product.slug, doc.id);
        toast.success("Saved to My designs", { description: record.name });
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Save failed.");
      }
    });
  }

  function newDesign() {
    if (dirty && !window.confirm("Discard your unsaved changes and start a new design?")) return;
    const zone = product.decal.zones.find((z) => z.id === zoneId) ?? product.decal.zones[0];
    const size = sizeForZone(zone?.maxSize ?? [1, 1]);
    const next = createDocument(product.slug, zone?.id ?? zoneId, size.width, size.height);
    clearDraft(product.slug, doc.id);
    setDoc(next);
    setHistory({ past: [], future: [] });
    setBaseline(JSON.stringify(next));
    setSelectedIds([]);
    setTool("select");
    setHasApplied(false);
  }

  function reopen(recordId: string) {
    const record = saved.find((item) => item.id === recordId);
    if (!record) return;
    const zone = product.decal.zones.find((z) => z.id === zoneId) ?? product.decal.zones[0];
    const size = sizeForZone(zone?.maxSize ?? [1, 1]);
    const reopened = refitDocument(parseDocument(record.document) ?? record.document, size.width, size.height, zone?.id ?? record.zone);
    commit(reopened);
    setSelectedIds([]);
    setBaseline(JSON.stringify(reopened));
    toast.success(`Reopened “${record.name}”`);
  }

  async function onImageFile(file: File | undefined) {
    if (!file) return;
    try {
      const image = await importImage(file);
      const width = Math.min(image.width, doc.width * 0.4);
      const height = width * (image.height / image.width);
      const node = {
        ...nodeDefaults("image", { x: (doc.width - width) / 2, y: (doc.height - height) / 2 }),
        src: image.src,
        width,
        height,
      };
      commit(addNode(doc, node));
      setSelectedIds([node.id]);
      toast.success("Image added", { description: image.name });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Import failed: PNG/JPG/SVG under 2 MB only.");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  function changeZoom(factor: number) {
    setViewport((v) => ({ ...v, scale: Math.min(4, Math.max(0.25, v.scale * factor)) }));
  }

  return (
    <div className="lux flex h-[100dvh] flex-col overflow-y-auto overscroll-contain bg-[#0a0a0b] text-[#f3f0e8]">
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[var(--hairline)] px-4 py-3">
        <div className="flex min-w-0 flex-auto flex-col gap-1 md:flex-1">
          <span className="lux-mono text-[10px] tracking-[0.16em] text-[var(--lime)] uppercase">Create design · {product.name}</span>
          <Input aria-label="Design name" value={doc.name} maxLength={80} onChange={(e) => commit({ ...doc, name: e.target.value }, false)} className="h-9 max-w-[320px] rounded-[10px] border-[var(--hairline)] bg-[var(--surface-2)] px-3 text-[15px] text-[var(--ivory)]" />
        </div>
        <div className="flex max-w-full items-center gap-2 overflow-x-auto py-1">
          {!signedIn ? (
            <span className="hidden xl:inline lux-mono rounded-full border border-[var(--hairline)] px-3 py-2 text-[10px] tracking-[0.12em] text-[var(--muted)] uppercase">Sign in to apply or save · your draft is kept</span>
          ) : null}
          <Button type="button" variant="ghost" onClick={onClose} className="h-10 rounded-full px-4 text-[13px] text-[var(--muted)] hover:text-[var(--ivory)]">Close</Button>
          <Button type="button" variant="ghost" onClick={newDesign} className="h-10 rounded-full px-4 text-[13px] text-[var(--muted)] hover:text-[var(--ivory)]"><Plus className="size-4" aria-hidden />New</Button>
          <Button type="button" variant="ghost" onClick={() => void download("svg")} className="h-10 rounded-full px-4 text-[13px] text-[var(--muted)] hover:text-[var(--ivory)]"><Download className="size-4" aria-hidden />SVG</Button>
          <Button type="button" variant="ghost" onClick={() => void download("png")} className="h-10 rounded-full px-4 text-[13px] text-[var(--muted)] hover:text-[var(--ivory)]"><Download className="size-4" aria-hidden />PNG</Button>
          <Button type="button" variant="ghost" onClick={saveToLibrary} className="h-10 rounded-full px-4 text-[13px] text-[var(--muted)] hover:text-[var(--ivory)]"><Save className="size-4" aria-hidden />Save</Button>
          <Button type="button" onClick={apply} disabled={isEmpty} className="h-10 rounded-full bg-[var(--lime)] px-5 text-[13px] font-medium text-[var(--ink)] hover:bg-[var(--lime)]/90 disabled:opacity-40"><Send className="size-4" aria-hidden />Apply to product</Button>
        </div>
      </header>

      <EditorToolbar
        tool={tool}
        onTool={setTool}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={undo}
        onRedo={redo}
        snap={snap}
        onSnap={() => setSnap((v) => !v)}
        panMode={panMode}
        onPan={() => setPanEnabled((v) => !v)}
        zoom={viewport.scale}
        onZoom={changeZoom}
        onAlign={(mode) => commit(alignNodes(doc, selectedIds, mode))}
        onDistribute={(axis) => commit(distributeNodes(doc, selectedIds, axis))}
        onGroup={() => commit(groupNodes(doc, selectedIds))}
        onUngroup={() => commit(selectedIds.reduce((current, id) => ungroupNode(current, id), doc))}
        onDuplicate={() => { try { commit(duplicateNodes(doc, selectedIds)); } catch (error) { setNotice(String(error)); } }}
        onDelete={deleteSelection}
        onImportImage={() => fileInput.current?.click()}
        hasSelection={selectedIds.length > 0}
      />

      <div className="flex min-h-[560px] flex-1 flex-col lg:min-h-[340px] lg:flex-row">
        <div
          role="group"
          aria-label="Artwork canvas"
          aria-describedby="canvas-keys"
          tabIndex={0}
          onPointerDownCapture={(event) => event.currentTarget.focus({ preventScroll: true })}
          onKeyDown={onCanvasKeyDown}
          onKeyUp={(event) => { if (event.code === "Space") setSpaceHeld(false); }}
          onBlur={() => setSpaceHeld(false)}
          className="relative min-h-[260px] flex-1 focus-visible:outline-offset-[-3px]"
        >
          <EditorCanvas
            doc={doc}
            selectedIds={selectedIds}
            tool={tool}
            viewport={viewport}
            snap={snap}
            panMode={panMode}
            onChange={commit}
            onSelect={setSelectedIds}
            onViewport={setViewport}
            onToolDone={() => setTool("select")}
            onError={setNotice}
          />
          <input ref={fileInput} type="file" accept=".png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml" className="sr-only" tabIndex={-1} aria-label="Import image" onChange={(e) => void onImageFile(e.target.files?.[0])} />
        </div>
        <aside aria-label="Design panels" className="flex h-64 lg:h-auto w-full shrink-0 flex-col border-t border-[var(--hairline)] bg-[var(--surface-1)] lg:max-h-none lg:w-[320px] lg:border-t-0 lg:border-l">
          <Tabs value={panel} onValueChange={(value) => setPanel(value as Panel)} className="min-h-0 flex-1">
            <TabsList aria-label="Editor panels" className="min-h-12 w-full shrink-0">
              {(["properties", "layers", "designs"] as const).map((id) => (
                <TabsTrigger key={id} value={id} className="capitalize">{id}</TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="properties" className="min-h-0 overflow-y-auto p-4">
              <PropertiesPanel node={selected} onChange={patchSelected} />
            </TabsContent>
            <TabsContent value="layers" className="min-h-0 overflow-y-auto p-4">
              <LayersPanel
                doc={doc}
                selectedIds={selectedIds}
                onSelect={setSelectedIds}
                onReorder={(id, direction) => commit(reorderNode(doc, id, direction))}
                onRename={(id, name) => commit(updateNode(doc, id, { name: name.slice(0, 80) }))}
                onToggleVisible={(id) => { const node = findNode(doc, id); if (node) commit(updateNode(doc, id, { visible: !node.visible })); }}
                onToggleLock={(id) => { const node = findNode(doc, id); if (node) commit(updateNode(doc, id, { locked: !node.locked })); }}
                onDuplicate={(id) => { try { commit(duplicateNodes(doc, [id])); } catch (error) { setNotice(String(error)); } }}
                onDelete={(id) => commit(removeNodes(doc, [id]))}
              />
            </TabsContent>
            <TabsContent value="designs" className="min-h-0 overflow-y-auto p-4">
              <div className="flex flex-col gap-2">
                {saved.length === 0 ? <p className="text-[13px] text-[var(--muted)]">No saved designs for this product yet.</p> : null}
                {saved.map((item) => (
                  <div key={item.id} className="flex items-center gap-3 rounded-[12px] border border-[var(--hairline)] p-2">
                    {item.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumbnail} alt="" className="size-12 rounded-md object-contain" />
                    ) : null}
                    <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--ivory)]">{item.name}</span>
                    <Button type="button" variant="ghost" size="sm" onClick={() => reopen(item.id)} className="rounded-full text-[12px] text-[var(--lime)]">Open</Button>
                  </div>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </aside>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-t border-[var(--hairline)] px-4 py-2.5 text-[11px] text-[var(--muted)]">
        <span aria-live="polite" className={cn("flex items-center gap-1.5", !dirty && "text-[var(--lime)]")}>
          {dirty ? <Sparkles className="size-3.5" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
          {dirty ? "Unsaved changes · draft autosaved" : "All changes saved"}
        </span>
        {isEmpty ? <span className="text-[var(--lime)]">Add a shape, path or text before applying — an empty canvas cannot be printed.</span> : null}
        {warnings.map((warning) => <span key={warning} role="status">{warning}</span>)}
        {notice ? <span role="alert" className="text-[var(--destructive)]">{notice}</span> : null}
        {storageError ? <span role="alert" className="text-[var(--destructive)]">{storageError}</span> : null}
        <span role="status" className="text-sm text-[var(--ivory)]">
          {selectedIds.length ? `${selectedIds.length} selected` : `Tool · ${tool}`}
        </span>
        <details className="ml-auto max-w-lg text-sm">
          <summary className="cursor-pointer py-3 underline underline-offset-4">Canvas shortcuts</summary>
          <p id="canvas-keys" className="pb-2 leading-relaxed">
            Focus the canvas. Use Ctrl or Command with Z to undo, Shift+Z to redo,
            D to duplicate, G to group, C to copy and V to paste. Use arrows to move,
            Shift+arrows for larger steps, Delete to remove, Space to pan and Escape to deselect.
          </p>
        </details>
      </footer>
    </div>
  );
}
