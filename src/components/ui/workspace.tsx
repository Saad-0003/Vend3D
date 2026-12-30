"use client";

import {
  createContext,
  useContext,
  useLayoutEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { LucideIcon } from "lucide-react";

import styles from "./workspace.module.css";

const wide = "(min-width: 1024px) and (min-height: 580px)";
function subscribe(listener: () => void) {
  const query = window.matchMedia(wide);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

export type WorkspaceTool = { id: string; label: string; icon: LucideIcon; content: ReactNode };

const ActiveTool = createContext<string | undefined>(undefined);

export function useActiveTool() {
  return useContext(ActiveTool);
}

export function Workspace({
  header,
  children,
  tools,
  footer,
  defaultTool,
  showFooter,
}: {
  header: ReactNode;
  children: ReactNode;
  tools: WorkspaceTool[];
  footer?: ReactNode;
  defaultTool?: string;
  showFooter?: boolean;
}) {
  const panel = useId();
  const [expanded, setExpanded] = useState(false);
  const desktop = useSyncExternalStore(
    subscribe,
    () => window.matchMedia(wide).matches,
    () => false,
  );
  const [selection, select] = useState<string | null>();
  const active = tools.find(
    ({ id }) => id === (selection === undefined && desktop ? defaultTool : selection),
  );
  const trigger = useRef<HTMLButtonElement | null>(null);
  const done = useRef<HTMLButtonElement>(null);

  const focusPanel = useRef(false);
  useLayoutEffect(() => {
    if (focusPanel.current && active) done.current?.focus({ preventScroll: true });
    focusPanel.current = false;
  }, [active]);

  function close() {
    select(null);
    setExpanded(false);
    trigger.current?.focus({ preventScroll: true });
  }

  return (
    <div
      className={styles.shell}
      data-workspace
      data-open={!!active && !showFooter}
      onKeyDown={(event) => {
        if (
          event.key === "Escape" &&
          active &&
          !event.defaultPrevented &&
          !event.nativeEvent.isComposing &&
          event.currentTarget.contains(event.target as Node)
        ) {
          event.preventDefault();
          close();
        }
      }}
    >
      <div className={styles.header}>{header}</div>
      <div className={styles.stage}>
        <ActiveTool.Provider value={showFooter ? undefined : active?.id}>{children}</ActiveTool.Provider>
      </div>
      <div className={styles.tools} role="group" aria-label="Editing tools">
        {tools.map(({ id, icon: Icon, label }) => (
          <button
            key={id}
            type="button"
            aria-expanded={id === active?.id}
            aria-controls={panel}
            ref={id === active?.id ? trigger : undefined}
            onClick={() => {
              if (id === active?.id) return close();
              focusPanel.current = true;
              select(id);
            }}
          >
            <Icon size={19} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <aside
        id={panel}
        className={styles.panel}
        data-expanded={expanded}
        hidden={!active}
        aria-label={active?.label}
      >
        <div className={styles.bar}>
          <strong>{active?.label}</strong>
          <button
            type="button"
            className={styles.resize}
            aria-pressed={expanded}
            onClick={(event) => {
              // WebKit can drop focus to the document on a pointer click, losing Escape.
              event.currentTarget.focus({ preventScroll: true });
              setExpanded((value) => !value);
            }}
          >
            {expanded ? "Shrink" : "Expand"}
          </button>
          <button ref={done} type="button" onClick={close}>
            Done
          </button>
        </div>
        {tools.map(({ id, content }) => (
          <div key={id} hidden={id !== active?.id} className={styles.body}>
            {content}
          </div>
        ))}
      </aside>
      {footer && <div className={styles.footer}>{footer}</div>}
    </div>
  );
}
