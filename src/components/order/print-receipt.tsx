import { lineSummary } from "@/lib/cart/line-summary";
import { formatOrderDate } from "@/lib/checkout/order";
import { getShippingMethod } from "@/lib/checkout/shipping";
import { formatCents } from "@/lib/format";
import { cardBrandLabel } from "@/lib/payment/card";
import type { OrderRecord } from "@/stores/orders-store";

/**
 * Print-only receipt. It lives beside the on-screen order page and is revealed
 * solely by the `@media print` rules in globals.css — the approved screen
 * design is untouched. Compact rows keep 1–5 (and typical 6) items on one A4.
 */
export function PrintReceipt({ order }: { order: OrderRecord }) {
  const shipping = getShippingMethod(order.shippingMethodId);
  const created = new Date(order.createdAt);
  const time = created.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const stages = ["PLACED", "PROCESSING", "SHIPPED", "DELIVERED"] as const;
  const current = Math.max(0, stages.indexOf(order.status as (typeof stages)[number]));
  const statusLine =
    order.status === "Cancelled" ? "PLACED > CANCELLED" : stages.slice(0, current + 1).join(" > ");

  return (
    <div className="print-receipt" aria-hidden="true">
      <div className="pr-head">
        <svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true">
          <path d="M13 1 25 7.5 13 14 1 7.5Z" fill="#7A8F00" stroke="#111" strokeWidth="0.8" />
          <path d="M1 7.5 13 14v12L1 19.5Z" fill="#98AF18" stroke="#111" strokeWidth="0.8" />
          <path d="M25 7.5 13 14v12l12-6.5Z" fill="#7A8F00" stroke="#111" strokeWidth="0.8" />
          <path d="M13 14 7 5.5M13 14l6-8.5M13 14v12" stroke="#111" strokeWidth="0.9" fill="none" />
        </svg>
        <span className="pr-wordmark">
          vend<span className="pr-accent">3d</span>
        </span>
      </div>

      <div className="pr-demo">DEMO RECEIPT / NO REAL CHARGE</div>
      <div className="pr-rule" />
      <div className="pr-row">
        <span>ORDER NO</span>
        <span className="pr-strong">{order.id}</span>
      </div>
      <div className="pr-row">
        <span>DATE / TIME</span>
        <span>
          {formatOrderDate(order.createdAt)} {time}
        </span>
      </div>
      <div className="pr-stamp">PAID (DEMO)</div>
      <div className="pr-rule" />

      <div className="pr-section">ITEMS</div>
      {order.items.map((item) => {
        const chips = lineSummary({
          id: item.id,
          slug: item.slug,
          name: item.name,
          configuration: item.configuration,
          thumbnail: "",
          qty: item.qty,
          unitCents: item.unitCents,
        });
        return (
          <div className="pr-item" key={item.id}>
            {/* eslint-disable-next-line @next/next/no-img-element -- print-only data URL */}
            <img
              src={item.thumbnail || `/products/${item.slug}.png`}
              alt=""
              className="pr-thumb"
            />
            <div className="pr-item-body">
              <div className="pr-row">
                <span className="pr-strong">{item.name}</span>
                <span>
                  {item.qty} x {formatCents(item.unitCents)}
                </span>
              </div>
              {chips.length ? <div className="pr-chips">{chips.map((c) => c.label).join(" · ")}</div> : null}
            </div>
          </div>
        );
      })}
      <div className="pr-rule" />

      <div className="pr-row">
        <span>SUBTOTAL</span>
        <span>{formatCents(order.subtotalCents)}</span>
      </div>
      <div className="pr-row">
        <span>SHIPPING ({shipping?.label ?? "Standard"})</span>
        <span>{order.shippingCents === 0 ? "FREE" : formatCents(order.shippingCents)}</span>
      </div>
      <div className="pr-row pr-total">
        <span>TOTAL</span>
        <span>{formatCents(order.totalCents)}</span>
      </div>
      <div className="pr-rule" />

      <div className="pr-section">PAYMENT</div>
      <div className="pr-row">
        <span>METHOD</span>
        <span>
          {cardBrandLabel(order.cardBrand)} ending {order.cardLast4}
        </span>
      </div>
      <div className="pr-row">
        <span>STATUS</span>
        <span>{statusLine}</span>
      </div>
      <div className="pr-rule" />

      <div className="pr-section">SHIP TO</div>
      <div className="pr-strong">{order.address.fullName}</div>
      <div>{order.address.address}</div>
      <div>
        {order.address.city}, {order.address.province} {order.address.postalCode}
      </div>
      <div>{order.address.phone}</div>
      <div className="pr-row">
        <span>DELIVERY</span>
        <span>{shipping?.eta ?? "Standard"}</span>
      </div>
      <div className="pr-rule" />

      {(() => {
        let x = 0;
        const bars = Array.from(order.id).flatMap((char) => {
          const code = char.charCodeAt(0);
          return [1 + (code % 3), 1 + ((code >> 2) % 2), 1 + ((code >> 4) % 3)].map((width) => {
            const rect = { x, width: width * 2 };
            x += width * 2 + 1;
            return rect;
          });
        });
        return (
          <svg
            className="pr-bars"
            viewBox={`0 0 ${x} 26`}
            preserveAspectRatio="none"
            role="img"
            aria-label={`Barcode for ${order.id}`}
          >
            {bars.map((bar, index) => (
              <rect key={index} x={bar.x} y="0" width={bar.width} height="26" fill="#111" />
            ))}
          </svg>
        );
      })()}
      <div className="pr-order-no">{order.id}</div>
      <div className="pr-thanks">Thank you for designing with Vend3D.</div>
    </div>
  );
}
