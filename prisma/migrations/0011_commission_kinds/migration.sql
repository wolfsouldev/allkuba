-- Tipos de comisión: PERCENT (porcentaje sobre la venta, en bps), FIXED (monto fijo por partida)
-- y PER_UNIT (monto fijo por unidad). Los datos existentes siguen siendo porcentajes.
ALTER TABLE "Seller" ADD COLUMN "commissionKind" TEXT NOT NULL DEFAULT 'PERCENT'
  CHECK ("commissionKind" IN ('PERCENT', 'FIXED', 'PER_UNIT'));
ALTER TABLE "Seller" ADD COLUMN "commissionMinor" BIGINT NOT NULL DEFAULT 0
  CHECK ("commissionMinor" >= 0);
ALTER TABLE "OrderItem" ADD COLUMN "commissionKind" TEXT NOT NULL DEFAULT 'PERCENT'
  CHECK ("commissionKind" IN ('PERCENT', 'FIXED', 'PER_UNIT'));
ALTER TABLE "OrderItem" ADD COLUMN "commissionMinor" BIGINT NOT NULL DEFAULT 0
  CHECK ("commissionMinor" >= 0);
