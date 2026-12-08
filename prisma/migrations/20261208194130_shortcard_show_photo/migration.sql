-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_ShortCard" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "publicationId" TEXT,
    "title" TEXT NOT NULL,
    "contentJson" TEXT NOT NULL DEFAULT '{}',
    "printSize" TEXT NOT NULL DEFAULT 'a6',
    "printLayout" TEXT NOT NULL DEFAULT 'a4_sheet',
    "printMode" TEXT NOT NULL DEFAULT 'color',
    "templateId" TEXT NOT NULL DEFAULT 'color_editorial',
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "showPhoto" BOOLEAN NOT NULL DEFAULT true,
    "qrStyleJson" TEXT,
    "qrLogoPath" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "pdfPath" TEXT,
    "generatedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ShortCard_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ShortCard_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "PortfolioPublication" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_ShortCard" ("contentJson", "createdAt", "generatedAt", "id", "pdfPath", "printLayout", "printMode", "printSize", "profileId", "publicationId", "qrLogoPath", "qrStyleJson", "quantity", "status", "templateId", "title", "updatedAt") SELECT "contentJson", "createdAt", "generatedAt", "id", "pdfPath", "printLayout", "printMode", "printSize", "profileId", "publicationId", "qrLogoPath", "qrStyleJson", "quantity", "status", "templateId", "title", "updatedAt" FROM "ShortCard";
DROP TABLE "ShortCard";
ALTER TABLE "new_ShortCard" RENAME TO "ShortCard";
CREATE INDEX "ShortCard_profileId_idx" ON "ShortCard"("profileId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
