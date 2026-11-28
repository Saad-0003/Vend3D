"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SvgEditor } from "@/components/svg-editor/svg-editor";
import type { ProductConfig } from "@/lib/products/config";

/**
 * Full-screen editor shell. Radix supplies the focus trap, focus restore and
 * ARIA wiring; this wrapper only adds the unsaved-changes questions for Esc,
 * the close button and the browser Back button.
 */
export function SvgEditorDialog({
  open,
  onOpenChange,
  product,
  zoneId,
  onApply,
  onPreview,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  product: ProductConfig;
  zoneId: string;
  onApply: (svg: string, name: string) => void;
  onPreview: (svg: string) => void;
}) {
  const [dirty, setDirty] = useState(false);
  const dirtyRef = useRef(false);
  const ignorePop = useRef(false);
  const onDirtyChange = useCallback((value: boolean) => {
    dirtyRef.current = value;
    setDirty(value);
  }, []);

  const close = useCallback(() => {
    if (dirtyRef.current && !window.confirm("Leave the editor? Your draft is saved in this browser and you can reopen it later.")) return;
    ignorePop.current = true;
    onOpenChange(false);
  }, [onOpenChange]);

  // Back button: push a marker while open so one Back closes the editor.
  useEffect(() => {
    if (!open) return;
    window.history.pushState({ svgEditor: true }, "");
    function onPop() {
      if (ignorePop.current) { ignorePop.current = false; return; }
      close();
      if (dirtyRef.current) window.history.pushState({ svgEditor: true }, "");
    }
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [open, close]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
        else onOpenChange(true);
      }}
    >
      <DialogContent
        showCloseButton={false}
        onEscapeKeyDown={(event) => {
          if (dirtyRef.current) event.preventDefault();
          close();
        }}
        onPointerDownOutside={(event) => event.preventDefault()}
        className="fixed top-0 left-0 h-[100dvh] w-screen max-w-none translate-x-0 translate-y-0 gap-0 rounded-none border-0 bg-[var(--ink)] p-0 shadow-none"
      >
        <DialogTitle className="sr-only">Create a design for {product.name}</DialogTitle>
        <DialogDescription className="sr-only">
          Draw shapes and text on the printable area, then apply the design to your product.
          {dirty ? " You have unsaved changes." : ""}
        </DialogDescription>
        <SvgEditor
          product={product}
          zoneId={zoneId}
          onClose={close}
          onApply={onApply}
          onPreview={onPreview}
          onDirtyChange={onDirtyChange}
        />
      </DialogContent>
    </Dialog>
  );
}
