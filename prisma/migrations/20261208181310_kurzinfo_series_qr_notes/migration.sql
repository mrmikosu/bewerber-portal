/*
  Warnings:

  - You are about to drop the column `qrCodeId` on the `ShortCard` table. All the data in the column will be lost.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_QrCode" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "publicationId" TEXT NOT NULL,
    "shortCardId" TEXT,
    "tokenHash" TEXT NOT NULL,
    "copyCode" TEXT,
    "copyIndex" INTEGER,
    "label" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "svgPath" TEXT,
    "recipientName" TEXT,
    "givenAt" DATETIME,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "QrCode_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "PortfolioPublication" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "QrCode_shortCardId_fkey" FOREIGN KEY ("shortCardId") REFERENCES "ShortCard" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_QrCode" ("createdAt", "id", "label", "publicationId", "status", "svgPath", "tokenHash") SELECT "createdAt", "id", "label", "publicationId", "status", "svgPath", "tokenHash" FROM "QrCode";
DROP TABLE "QrCode";
ALTER TABLE "new_QrCode" RENAME TO "QrCode";
CREATE UNIQUE INDEX "QrCode_tokenHash_key" ON "QrCode"("tokenHash");
CREATE UNIQUE INDEX "QrCode_copyCode_key" ON "QrCode"("copyCode");
CREATE TABLE "new_ShortCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "publicationId" TEXT,
    "title" TEXT NOT NULL,
    "contentJson" TEXT NOT NULL DEFAULT '{}',
    "printSize" TEXT NOT NULL DEFAULT 'a6',
    "printMode" TEXT NOT NULL DEFAULT 'color',
    "templateId" TEXT NOT NULL DEFAULT 'color_editorial',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "pdfPath" TEXT,
    "generatedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ShortCard_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ShortCard_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "PortfolioPublication" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ShortCard" ("contentJson", "createdAt", "generatedAt", "id", "pdfPath", "printMode", "printSize", "profileId", "publicationId", "status", "templateId", "title", "updatedAt") SELECT "contentJson", "createdAt", "generatedAt", "id", "pdfPath", "printMode", "printSize", "profileId", "publicationId", "status", "templateId", "title", "updatedAt" FROM "ShortCard";
DROP TABLE "ShortCard";
ALTER TABLE "new_ShortCard" RENAME TO "ShortCard";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
