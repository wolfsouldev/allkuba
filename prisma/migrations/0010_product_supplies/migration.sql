-- CreateTable
CREATE TABLE "ProductSupply" (
    "productId" INTEGER NOT NULL,
    "accessoryId" INTEGER NOT NULL,
    "perUnit" INTEGER NOT NULL,

    PRIMARY KEY ("productId", "accessoryId"),
    CONSTRAINT "ProductSupply_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductSupply_accessoryId_fkey" FOREIGN KEY ("accessoryId") REFERENCES "Accessory" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProductSupply_perUnit_check" CHECK ("perUnit" BETWEEN 1 AND 10000)
);
