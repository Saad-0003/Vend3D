"use client";

import { clearAccountCopies } from "@/lib/account/browser-data";
import { forgetConfiguratorDrafts } from "@/stores/configurator-store";
import { addressSchema, type AddressBook, type Address } from "@/lib/account/addresses";
import { PROVINCES } from "@/lib/checkout/address";
import { useLiveCatalog } from "@/stores/catalog-store";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import {
  ArrowRight,
  Loader2,
  MapPin,
  Package,
  Pencil,
  Plus,
  RotateCcw,
  Shapes,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";

import { BlurFade } from "@/components/ui/blur-fade";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DesignCard } from "@/components/designs/design-card";
import {
  AVATAR_READ_ERROR,
  avatarFileError,
  rasterizeAvatar,
} from "@/lib/account/avatar";
import { initialsOf, profileFormSchema, type ProfileFormValues } from "@/lib/account/profile";
import { formatCents } from "@/lib/format";
import { formatOrderDate } from "@/lib/checkout/order";
import { reorderOrder } from "@/lib/orders/reorder";
import { useAuthStore, type AuthUser } from "@/stores/auth-store";
import { useCartStore } from "@/stores/cart-store";
import { useDesignsStore } from "@/stores/designs-store";
import { useOrdersStore } from "@/stores/orders-store";

/**
 * The five `/account` panels.
 *
 * Orders and Saved designs read the same client stores their full screens use,
 * so they are real data and not fixtures. Profile persists through the profile
 * server action; Addresses and Settings are still deliberately browser-local
 * shells until their own backend lands.
 */

/** Panel reveal: one per panel entry, rows inside stagger further where they can. */
const REVEAL = { inView: false, direction: "up", offset: 8, duration: 0.6, blur: "8px" } as const;

function Panel({ children }: { children: React.ReactNode }) {
  return (
    <BlurFade {...REVEAL} className="flex flex-col gap-8">
      {children}
    </BlurFade>
  );
}

function PanelTitle({ children, description }: { children: React.ReactNode; description?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <h2 className="lux-display text-[22px] text-[var(--ivory)]">{children}</h2>
      {description ? (
        <p className="max-w-[52ch] text-[14px] leading-[1.6] text-[var(--muted)]">{description}</p>
      ) : null}
    </div>
  );
}

function Field({
  label,
  htmlFor,
  error,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={htmlFor} className="lux-mono text-[11px] tracking-[0.16em] text-[var(--muted)] uppercase">
        {label}
      </Label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="px-1 text-[12px] leading-[1.4] text-[var(--destructive)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ profile */

export function ProfilePanel({ user }: { user: AuthUser }) {
  const updateProfile = useAuthStore((s) => s.updateProfile);
  const [preview, setPreview] = useState<string | null>(null);
  const [avatarDataUrl, setAvatarDataUrl] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: { displayName: user.name },
  });

  const nameError = form.formState.errors.displayName?.message;
  const announcement = serverError ?? photoError ?? nameError ?? null;
  const avatarSrc = preview ?? user.avatarUrl ?? "";

  /** Keeps an instant preview, but uploads the canvas-rewritten PNG data URL. */
  async function pick(file: File | undefined) {
    if (!file) return;
    const problem = avatarFileError(file);
    if (problem) {
      setPhotoError(problem);
      if (fileRef.current) fileRef.current.value = "";
      return;
    }
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const dataUrl = await rasterizeAvatar(file);
      setPreview(dataUrl);
      setAvatarDataUrl(dataUrl);
    } catch {
      setPhotoError(AVATAR_READ_ERROR);
    } finally {
      setPhotoBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onSubmit(values: ProfileFormValues) {
    setServerError(null);
    const ok = await updateProfile({
      displayName: values.displayName,
      ...(avatarDataUrl ? { avatarDataUrl } : {}),
    });
    if (!ok) {
      setServerError(useAuthStore.getState().error ?? "We couldn't save your profile. Try again.");
      return;
    }

    const state = useAuthStore.getState();
    const warning = state.profileWarning;
    // Drop the local preview so the persisted avatar URL is what shows next.
    setPreview(null);
    setAvatarDataUrl(null);
    form.reset({ displayName: state.user?.name ?? values.displayName });

    if (warning) {
      toast(warning, { description: "Your name was saved." });
    } else {
      toast.success("Profile updated", { description: values.displayName });
    }
  }

  return (
    <Panel>
      <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col gap-8">
        <p className="sr-only" role="status" data-testid="profile-live">
          {announcement ?? ""}
        </p>

        <PanelTitle description="How you appear across the studio. Your name and photo are saved to your account.">
          Profile
        </PanelTitle>

        {serverError ? (
          <p className="flex items-start gap-2 rounded-[var(--inner-radius)] border border-[color-mix(in_srgb,var(--destructive)_40%,transparent)] bg-[color-mix(in_srgb,var(--destructive)_10%,transparent)] px-4 py-3 text-[13px] leading-[1.5] text-[var(--destructive)]">
            {serverError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-5">
          <span className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--surface-2)] ring-1 ring-[var(--hairline-strong)]">
            {avatarSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarSrc} alt="" className="size-full object-cover" />
            ) : (
              <span className="lux-display text-[22px] text-[var(--ivory)]" aria-hidden>
                {initialsOf(user.name, user.email)}
              </span>
            )}
          </span>

          <div className="flex flex-col items-start gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={photoBusy}
              onClick={() => fileRef.current?.click()}
              className="h-11 rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
            >
              {photoBusy ? (
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
              ) : (
                <Upload className="size-4" strokeWidth={1.5} aria-hidden />
              )}
              {photoBusy ? "Processing…" : "Upload photo"}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => void pick(e.target.files?.[0])}
              className="sr-only"
              aria-label="Upload a profile photo"
            />
            <p className="text-[12px] text-[var(--muted)]">
              PNG, JPG or WebP under 2 MB. Cropped to a square and saved at a public image URL.
            </p>
            {photoError ? (
              <p className="text-[12px] text-[var(--destructive)]">{photoError}</p>
            ) : null}
          </div>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Full name" htmlFor="account-name" error={nameError}>
            <Input
              id="account-name"
              autoComplete="name"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? "account-name-error" : undefined}
              {...form.register("displayName")}
              className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)]"
            />
          </Field>
          <Field label="Email" htmlFor="account-email">
            <Input
              id="account-email"
              value={user.email}
              readOnly
              className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--muted)]"
            />
            <p className="text-[12px] text-[var(--faint)]">Email change comes with verification.</p>
          </Field>
        </div>

        <div className="flex justify-end">
          <Button
            type="submit"
            disabled={form.formState.isSubmitting}
            className="h-11 rounded-full bg-[var(--lime)] px-6 text-[var(--ink)] hover:bg-[var(--lime)]/90"
          >
            {form.formState.isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" strokeWidth={1.5} aria-hidden />
                Saving…
              </>
            ) : (
              "Save changes"
            )}
          </Button>
        </div>
      </form>
    </Panel>
  );
}

/* ------------------------------------------------------------------- orders */

export function OrdersPanel() {
  useLiveCatalog();
  const orders = useOrdersStore((s) => s.orders);

  if (orders.length === 0) {
    return (
      <Panel>
        <PanelTitle description="Every demo order you place, with its items and shipping address.">
          Orders
        </PanelTitle>
        <EmptyState
          eyebrow="No orders yet"
          title="No orders yet."
          body="Check out with the demo card and the order lands here, ready to reorder."
          icon={<Package className="size-7" strokeWidth={1.5} aria-hidden />}
          action={
            <Button asChild className="h-11 rounded-full bg-[var(--ivory)] px-6 text-[var(--ink)] hover:bg-[var(--ivory)]/90">
              <Link href="/shop">Browse the collection</Link>
            </Button>
          }
        />
      </Panel>
    );
  }

  return (
    <Panel>
      <PanelTitle description="Expand an order for its items, address and a one-click reorder.">
        Orders
      </PanelTitle>

      <Accordion type="single" collapsible className="flex flex-col">
        {orders.map((order, index) => (
          <BlurFade key={order.id} {...REVEAL} delay={index * 0.05}>
            <AccordionItem value={order.id} className="border-[var(--hairline)] px-0">
              <AccordionTrigger className="py-5 hover:text-[var(--ivory)]">
                <span className="flex flex-1 flex-wrap items-center gap-x-8 gap-y-2 pr-2">
                  <span className="lux-mono lux-tabular text-[13px] text-[var(--ivory)]">{order.id}</span>
                  <span className="text-[13px] text-[var(--muted)]">{formatOrderDate(order.createdAt)}</span>
                  <span className="lux-mono lux-tabular text-[13px] text-[var(--ivory)]">
                    {formatCents(order.totalCents)}
                  </span>
                  <Badge
                    variant="outline"
                    className="lux-mono rounded-full border-[color-mix(in_srgb,var(--lime)_35%,transparent)] bg-[var(--lime-glow)] px-2.5 py-1 text-[10px] tracking-[0.14em] text-[var(--lime)] uppercase"
                  >
                    {order.status}
                  </Badge>
                </span>
              </AccordionTrigger>

              <AccordionContent className="flex flex-col gap-5">
                <ul className="flex flex-col gap-3">
                  {order.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4">
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] text-[var(--ivory)]">{item.name}</span>
                        <span className="lux-mono text-[11px] text-[var(--muted)]">
                          Qty {item.qty} · {formatCents(item.unitCents)}
                        </span>
                      </span>
                      <span className="lux-mono lux-tabular text-[13px] text-[var(--ivory)]">
                        {formatCents(item.qty * item.unitCents)}
                      </span>
                    </li>
                  ))}
                </ul>

                <address className="flex flex-col gap-1 rounded-[var(--inner-radius)] bg-[var(--surface-2)] p-4 text-[13px] leading-[1.6] text-[var(--muted)] not-italic">
                  <span className="lux-mono text-[10px] tracking-[0.16em] text-[var(--faint)] uppercase">
                    Shipped to
                  </span>
                  <span className="text-[var(--ivory)]">{order.address.fullName}</span>
                  <span>
                    {order.address.address}, {order.address.city} {order.address.postalCode}
                  </span>
                  <span>
                    {order.address.phone} · {order.cardBrand} •••• {order.cardLast4}
                  </span>
                </address>

                <Button
                  variant="ghost"
                  onClick={() => reorderOrder(order)}
                  className="h-11 w-fit rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
                >
                  <RotateCcw className="size-4" strokeWidth={1.5} aria-hidden />
                  Reorder
                </Button>
              </AccordionContent>
            </AccordionItem>
          </BlurFade>
        ))}
      </Accordion>

      <Button
        asChild
        variant="ghost"
        className="h-11 w-fit rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
      >
        <Link href="/orders">
          View all orders
          <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden />
        </Link>
      </Button>
    </Panel>
  );
}

/* ----------------------------------------------------------- saved designs */

export function SavedDesignsPanel() {
  useLiveCatalog();
  const designs = useDesignsStore((s) => s.designs);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (designs.length === 0) {
    return (
      <Panel>
        <PanelTitle description="Configurations you saved in the studio, with their price and palette.">
          Saved designs
        </PanelTitle>
        <EmptyState
          eyebrow="Nothing saved yet"
          title="Nothing shaped yet."
          body="Save a design from the studio and it appears here, ready to reopen or order."
          icon={<Shapes className="size-7" strokeWidth={1.5} aria-hidden />}
          action={
            <Button asChild className="h-11 rounded-full bg-[var(--ivory)] px-6 text-[var(--ink)] hover:bg-[var(--ivory)]/90">
              <Link href="/studio">Start designing</Link>
            </Button>
          }
        />
      </Panel>
    );
  }

  return (
    <Panel>
      <PanelTitle description="Your four most recent designs. The library has the full set.">
        Saved designs
      </PanelTitle>

      <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {designs.slice(0, 4).map((design) => (
          <DesignCard key={design.id} design={design} now={now} />
        ))}
      </ul>

      {designs.length > 4 ? (
        <Button asChild variant="ghost" className="h-11 w-fit rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]">
          <Link href="/designs">Open all {designs.length} designs</Link>
        </Button>
      ) : null}
    </Panel>
  );
}

/* ---------------------------------------------------------------- addresses */

const BLANK_ADDRESS: Omit<Address, "id"> = {
  label: "Home",
  fullName: "",
  phone: "",
  address: "",
  city: "",
  province: "Punjab",
  postalCode: "",
};

export function AddressesPanel() {
  const [book, setBook] = useState<AddressBook | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const addresses = book?.entries ?? [];
  useEffect(() => {
    let active = true;
    void import("@/server/actions/addresses").then((mod) => mod.readAddressBook())
      .then((data) => { if (active) setBook(data); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  const [editing, setEditing] = useState<Address | null>(null);
  const [adding, setAdding] = useState(false);
  const open = adding || editing !== null;

  async function persist(entries: Address[]) {
    if (saving || !book) return;
    setSaving(true);
    try {
      const { saveAddressBook } = await import("@/server/actions/addresses");
      setBook(await saveAddressBook({ revision: book.revision, entries }));
      setEditing(null);
      setAdding(false);
      toast.success("Addresses updated");
    } catch {
      toast.error("Could not save. Check your connection or reload to see recent edits.");
    } finally {
      setSaving(false);
    }
  }

  function save(next: Omit<Address, "id">) {
    const result = addressSchema.safeParse({ ...next, id: editing?.id ?? crypto.randomUUID() });
    if (!result.success) {
      toast.error(result.error.issues[0]?.message ?? "Check the address fields.");
      return;
    }
    return persist(editing ? addresses.map((a) => a.id === editing.id ? result.data : a) : [...addresses, result.data]);
  }

  if (!book) return <div role="status">{failed ? <>
    <p>Saved addresses are unavailable. You can still type an address at checkout.</p>
    <Button type="button" className="mt-3 min-h-11" onClick={() => {
      setFailed(false);
      setAttempt((value) => value + 1);
    }}>Retry addresses</Button>
  </> : "Loading addresses…"}</div>;

  return (
    <Panel>
      <PanelTitle description="The first address is your default. Use sample shipping details for this demo.">
        Addresses
      </PanelTitle>

      {addresses.length === 0 ? (
        <EmptyState
          eyebrow="No addresses yet"
          title="No addresses yet."
          body="Save an address to use at checkout."
          icon={<MapPin className="size-7" strokeWidth={1.5} aria-hidden />}
          action={
            <Button
              onClick={() => setAdding(true)}
              className="h-11 rounded-full bg-[var(--lime)] px-6 text-[var(--ink)] hover:bg-[var(--lime)]/90"
            >
              <Plus className="size-4" strokeWidth={1.5} aria-hidden />
              Add address
            </Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3">
            {addresses.map((address, index) => (
              <BlurFade key={address.id} {...REVEAL} delay={index * 0.05}>
                <div className="flex items-start justify-between gap-4 rounded-[var(--inner-radius)] border border-[var(--hairline)] bg-[var(--surface-2)] p-5">
                  <div className="flex min-w-0 flex-col gap-1">
                    <span className="lux-eyebrow text-[var(--lime)]">{address.label}{index === 0 ? " · Default" : ""}</span>
                    {index > 0 && <button type="button" disabled={saving} className="min-h-11 text-left underline" onClick={() => persist([address, ...addresses.filter((a) => a.id !== address.id)])}>Make default</button>}
                    <span className="text-[14px] text-[var(--ivory)]">{address.fullName}</span>
                    <span className="text-[13px] leading-[1.6] text-[var(--muted)]">
                      {address.address}, {address.city}, {address.province} {address.postalCode}
                    </span>
                    <span className="text-[13px] text-[var(--muted)]">{address.phone}</span>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${address.label} address`}
                      onClick={() => setEditing(address)}
                      className="size-11 rounded-full text-[var(--muted)] hover:text-[var(--ivory)]"
                    >
                      <Pencil className="size-4" strokeWidth={1.5} aria-hidden />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${address.label} address`}
                      onClick={() => {
                        if (window.confirm(`Remove ${address.label} from your account?`)) {
                          void persist(addresses.filter((a) => a.id !== address.id));
                        }
                      }}
                      className="size-11 rounded-full text-[var(--muted)] hover:text-[var(--destructive)]"
                    >
                      <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
                    </Button>
                  </div>
                </div>
              </BlurFade>
            ))}
          </div>

          <Button
            onClick={() => setAdding(true)}
            variant="ghost"
            className="h-11 w-fit rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)] hover:bg-[var(--surface-2)]"
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden />
            Add address
          </Button>
        </>
      )}

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next) {
            setAdding(false);
            setEditing(null);
          }
        }}
      >
        {/* Keyed so switching between "add" and a saved address remounts the
            draft instead of carrying the previous form's values over. */}
        <AddressDialog key={editing?.id ?? "new"} initial={editing} saving={saving} onSave={save} />
      </Dialog>
    </Panel>
  );
}

function AddressDialog({
  initial,
  saving,
  onSave,
}: {
  initial: Address | null;
  saving: boolean;
  onSave: (address: Omit<Address, "id">) => void;
}) {
  const [draft, setDraft] = useState<Omit<Address, "id">>(initial ?? BLANK_ADDRESS);
  const complete =
    draft.fullName.trim() !== "" &&
    draft.address.trim() !== "" &&
    draft.city.trim() !== "" &&
    draft.phone.trim() !== "";

  const set = (key: keyof Omit<Address, "id">) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setDraft((d) => ({ ...d, [key]: e.target.value }));

  return (
    <DialogContent className="lux max-h-[90dvh] overflow-y-auto gap-5 rounded-[var(--card-radius)] border-[var(--hairline)] bg-[var(--surface-1)] p-6 text-[var(--ivory)] [box-shadow:var(--inner-highlight)] sm:max-w-[520px]">
      <DialogHeader>
        <DialogTitle className="lux-display text-[22px]">
          {initial ? "Edit address" : "Add an address"}
        </DialogTitle>
        <DialogDescription className="text-[var(--muted)]">
          Save sample shipping details to your account.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Label" htmlFor="address-label">
          <Input
            id="address-label"
            value={draft.label}
            onChange={set("label")}
            placeholder="Home"
            className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)]"
          />
        </Field>
        <Field label="Full name" htmlFor="address-name">
          <Input
            id="address-name"
            value={draft.fullName}
            onChange={set("fullName")}
            className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)]"
          />
        </Field>
        <Field label="Street address" htmlFor="address-street">
          <Input
            id="address-street"
            value={draft.address}
            onChange={set("address")}
            className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)] sm:col-span-2"
          />
        </Field>
        <Field label="City" htmlFor="address-city">
          <Input
            id="address-city"
            value={draft.city}
            onChange={set("city")}
            className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)]"
          />
        </Field>
        <Field label="Province" htmlFor="address-province">
          <select id="address-province" value={draft.province}
            onChange={(e) => setDraft({ ...draft, province: e.target.value as Address["province"] })}
            className="h-11 w-full rounded-lg bg-[var(--surface-2)] px-3">
            {PROVINCES.map((province) => <option key={province}>{province}</option>)}
          </select>
        </Field>
        <Field label="Postal code" htmlFor="address-postal">
          <Input
            id="address-postal"
            value={draft.postalCode}
            onChange={set("postalCode")}
            className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)]"
          />
        </Field>
        <Field label="Phone" htmlFor="address-phone">
          <Input
            id="address-phone"
            value={draft.phone}
            onChange={set("phone")}
            className="h-11 rounded-full bg-[var(--surface-2)] px-4 text-[var(--ivory)] sm:col-span-2"
          />
        </Field>
      </div>

      <DialogFooter className="gap-2">
        <DialogClose asChild>
          <Button variant="ghost" className="h-11 rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)]">
            Cancel
          </Button>
        </DialogClose>
        <Button
          disabled={!complete || saving}
          onClick={() => onSave(draft)}
          className="h-11 rounded-full bg-[var(--lime)] px-6 text-[var(--ink)] hover:bg-[var(--lime)]/90"
        >
          Save address
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}

/* ----------------------------------------------------------------- settings */

export function SettingsPanel() {
  const [confirming, setConfirming] = useState(false);
  const signOut = useAuthStore((s) => s.signOut);
  const pending = useAuthStore((state) => state.pending);

  async function clearLocalData() {
    const owner = useAuthStore.getState().user?.id;
    try {
      await signOut();
    } catch {
      toast.error("Could not sign out. Check your connection and try again.");
      return;
    }
    if (owner) {
      try {
        forgetConfiguratorDrafts(owner);
        clearAccountCopies(localStorage, owner);
      } catch {
        toast.error("Signed out. Clear site data in your browser to remove local copies.");
        return;
      }
    }
    useDesignsStore.setState({ designs: [] });
    useOrdersStore.setState({ orders: [] });
    useCartStore.setState({ lines: [] });
    toast("Signed out and cleared local copies");
  }

  return (
    <Panel>
      <PanelTitle description="Manage shopping data on this device.">Settings</PanelTitle>

      <div className="flex flex-col gap-3 border-t border-[var(--hairline)] pt-6">
        <h3 className="lux-display text-[18px] text-[var(--destructive)]">Clear local copies</h3>
        <p className="max-w-[52ch] text-[13px] leading-[1.6] text-[var(--muted)]">
          Sign out and remove your cart, orders, designs and artwork drafts from this browser. Download any local artwork you want to keep first. Your account and
          server records remain available.
        </p>
        <Button
          variant="ghost"
          onClick={() => setConfirming(true)}
          className="h-11 w-fit rounded-full px-5 text-[var(--destructive)] ring-1 ring-[color-mix(in_srgb,var(--destructive)_40%,transparent)] hover:bg-[var(--destructive)]/10"
        >
          <Trash2 className="size-4" strokeWidth={1.5} aria-hidden />
          Clear local copies
        </Button>
      </div>

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent className="lux max-h-[90dvh] overflow-y-auto gap-5 rounded-[var(--card-radius)] border-[var(--hairline)] bg-[var(--surface-1)] p-6 text-[var(--ivory)] [box-shadow:var(--inner-highlight)] sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle className="lux-display text-[22px]">Clear local copies and sign out?</DialogTitle>
            <DialogDescription className="text-[var(--muted)]">
              You will lose unsynced cart items, designs and orders on this device. Synced records can return when you sign in again.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="ghost" className="h-11 rounded-full px-5 text-[var(--ivory)] ring-1 ring-[var(--hairline-strong)]">
                Cancel
              </Button>
            </DialogClose>
            <Button
              disabled={pending}
              onClick={clearLocalData}
              className="h-11 rounded-full bg-[var(--destructive)] px-5 text-[var(--ink)] hover:bg-[var(--destructive)]/90"
            >
              Clear and sign out
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Panel>
  );
}
