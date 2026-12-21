CREATE TABLE "AddressBook" (
  "userId" UUID PRIMARY KEY REFERENCES "Profile"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "entries" JSONB NOT NULL
);
ALTER TABLE "AddressBook" ENABLE ROW LEVEL SECURITY;
-- Access only through authenticated, owner-scoped server actions.
