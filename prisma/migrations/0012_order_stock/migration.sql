-- Las existencias se descuentan al guardar el pedido; cada movimiento queda vinculado a su pedido.
ALTER TABLE "InventoryMove" ADD COLUMN "orderNumber" INTEGER REFERENCES "Order" ("number") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "InventoryMove_orderNumber_idx" ON "InventoryMove"("orderNumber");
