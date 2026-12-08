-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ScanEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "qrCodeId" TEXT,
    "occurredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deviceType" TEXT,
    CONSTRAINT "ScanEvent_qrCodeId_fkey" FOREIGN KEY ("qrCodeId") REFERENCES "QrCode" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ScanEvent" ("deviceType", "id", "occurredAt", "qrCodeId") SELECT "deviceType", "id", "occurredAt", "qrCodeId" FROM "ScanEvent";
DROP TABLE "ScanEvent";
ALTER TABLE "new_ScanEvent" RENAME TO "ScanEvent";
CREATE INDEX "ScanEvent_qrCodeId_idx" ON "ScanEvent"("qrCodeId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
