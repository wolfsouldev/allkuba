ALTER TABLE "InventoryMove" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'LEGACY';
ALTER TABLE "InventoryMove" ADD COLUMN "stockAfter" INTEGER;
ALTER TABLE "InventoryMove" ADD COLUMN "requestKey" TEXT;

-- A document link identifies a sale. Leave older free-text movements unclassified.
UPDATE "InventoryMove" SET "kind" = 'INVOICE' WHERE "documentId" IS NOT NULL;
CREATE UNIQUE INDEX "InventoryMove_requestKey_key" ON "InventoryMove"("requestKey");
CREATE INDEX "InventoryMove_createdAt_id_idx" ON "InventoryMove"("createdAt", "id");
