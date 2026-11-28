-- CreateTable
CREATE TABLE "FinancialTransaction" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "key" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "amountMinor" BIGINT NOT NULL,
    "currency" TEXT NOT NULL,
    "baseCurrency" TEXT NOT NULL DEFAULT 'USD',
    "baseRate" TEXT,
    "baseMinor" BIGINT,
    "orderNumber" INTEGER,
    "orderRate" TEXT,
    "orderMinor" BIGINT,
    "category" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "userId" TEXT NOT NULL,
    "reversalOf" INTEGER,
    CONSTRAINT "FinancialTransaction_orderNumber_fkey" FOREIGN KEY ("orderNumber") REFERENCES "Order" ("number") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "FinancialTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "FinancialTransaction_reversalOf_fkey" FOREIGN KEY ("reversalOf") REFERENCES "FinancialTransaction" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "FinancialTransaction_key_key" ON "FinancialTransaction"("key");

-- CreateIndex
CREATE UNIQUE INDEX "FinancialTransaction_reversalOf_key" ON "FinancialTransaction"("reversalOf");

-- CreateIndex
CREATE INDEX "FinancialTransaction_orderNumber_idx" ON "FinancialTransaction"("orderNumber");

-- CreateIndex
CREATE INDEX "FinancialTransaction_day_currency_idx" ON "FinancialTransaction"("day", "currency");

