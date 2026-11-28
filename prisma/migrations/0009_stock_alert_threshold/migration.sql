ALTER TABLE "Accessory" ADD COLUMN "stockAlertAt" INTEGER
  CHECK ("stockAlertAt" IS NULL OR "stockAlertAt" BETWEEN 0 AND 1000000);
