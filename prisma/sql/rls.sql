-- Phase 2 RLS + DB-level checks (plan.md Phase 2 rules).
-- Run with `psql "$DIRECT_URL" -f prisma/sql/rls.sql` after `db:migrate`, or
-- paste into the Supabase SQL editor. Prisma uses the service role and
-- bypasses RLS by design (ARCHITECTURE.md §7) — ownership is also enforced in
-- code, this is defense-in-depth for any future client-direct access.

-- CHECK constraints Prisma cannot express -------------------------------
ALTER TABLE "CartItem" ADD CONSTRAINT cartitem_quantity_range CHECK ("quantity" >= 1 AND "quantity" <= 10);
ALTER TABLE "Product" ADD CONSTRAINT product_price_nonnegative CHECK ("basePriceCents" >= 0);
ALTER TABLE "Order"   ADD CONSTRAINT order_total_nonnegative   CHECK ("totalCents" >= 0);
ALTER TABLE "Order"   ADD CONSTRAINT order_last4_shape          CHECK ("cardLast4" ~ '^[0-9]{4}$');
ALTER TABLE "OrderItem" ADD CONSTRAINT orderitem_qty_positive  CHECK ("quantity" >= 1);
ALTER TABLE "OrderItem" ADD CONSTRAINT orderitem_price_nonnegative CHECK ("unitPriceCents" >= 0);

-- RLS on every table ----------------------------------------------------
ALTER TABLE "Profile" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Product" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Design" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "CartItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "RateLimitEntry" ENABLE ROW LEVEL SECURITY;

-- Product: catalog is public read; writes go through the service role only.
CREATE POLICY "products_public_read" ON "Product"
  FOR SELECT USING (active = true);

-- Profile: a user reads only their own row; role itself is not sensitive to its owner.
CREATE POLICY "profile_own_read" ON "Profile"
  FOR SELECT USING (id = auth.uid());

-- Design: strictly owner-scoped. "Anyone can read the product's designs" is
-- NOT granted — opening another user's design id must 403 in code AND here.
CREATE POLICY "designs_owner_all" ON "Design"
  FOR ALL USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

-- Cart: owner-scoped.
CREATE POLICY "cart_owner_all" ON "CartItem"
  FOR ALL USING ("userId" = auth.uid()) WITH CHECK ("userId" = auth.uid());

-- Orders: owner reads own orders (items inherit through joins in app code);
-- no client writes — only placeOrder (service role) writes orders.
CREATE POLICY "orders_owner_read" ON "Order"
  FOR SELECT USING ("userId" = auth.uid());

CREATE POLICY "orderitems_owner_read" ON "OrderItem"
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM "Order" o
      WHERE o."id" = "orderId" AND o."userId" = auth.uid()
    )
  );

-- RateLimitEntry: service role only; no client policy at all.
