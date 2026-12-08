-- AlterTable
ALTER TABLE "PortfolioPublication" ADD COLUMN "publicToken" TEXT;

-- CreateTable
CREATE TABLE "DocumentEvent" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "publicationId" TEXT NOT NULL,
    "qrCodeId" TEXT,
    "docId" TEXT NOT NULL,
    "docTitle" TEXT NOT NULL,
    "disposition" TEXT NOT NULL DEFAULT 'inline',
    "occurredAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DocumentEvent_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "PortfolioPublication" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DocumentEvent_qrCodeId_fkey" FOREIGN KEY ("qrCodeId") REFERENCES "QrCode" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Profile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "headline" TEXT,
    "claimQuote" TEXT,
    "skillsJson" TEXT NOT NULL DEFAULT '[]',
    "phone" TEXT,
    "city" TEXT,
    "street" TEXT,
    "postalCode" TEXT,
    "country" TEXT,
    "shortBio" TEXT,
    "linkedinUrl" TEXT,
    "websiteUrl" TEXT,
    "photoPath" TEXT,
    "videoPath" TEXT,
    "videoMime" TEXT,
    "qrStyleJson" TEXT NOT NULL DEFAULT '{}',
    "qrLogoPath" TEXT,
    "publishTemplate" TEXT NOT NULL DEFAULT 'dark',
    "publishSectionsJson" TEXT NOT NULL DEFAULT '[{"id":"header","enabled":true},{"id":"photo","enabled":true},{"id":"bio","enabled":true},{"id":"skills","enabled":true},{"id":"contact","enabled":true},{"id":"career","enabled":true},{"id":"video","enabled":true},{"id":"documents","enabled":true}]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Profile" ("city", "country", "createdAt", "firstName", "id", "lastName", "linkedinUrl", "phone", "photoPath", "postalCode", "publishSectionsJson", "publishTemplate", "qrLogoPath", "qrStyleJson", "shortBio", "street", "updatedAt", "userId", "videoMime", "videoPath", "websiteUrl") SELECT "city", "country", "createdAt", "firstName", "id", "lastName", "linkedinUrl", "phone", "photoPath", "postalCode", "publishSectionsJson", "publishTemplate", "qrLogoPath", "qrStyleJson", "shortBio", "street", "updatedAt", "userId", "videoMime", "videoPath", "websiteUrl" FROM "Profile";
DROP TABLE "Profile";
ALTER TABLE "new_Profile" RENAME TO "Profile";
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");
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
INSERT INTO "new_ShortCard" ("contentJson", "createdAt", "generatedAt", "id", "pdfPath", "printMode", "printSize", "profileId", "publicationId", "qrLogoPath", "qrStyleJson", "quantity", "status", "templateId", "title", "updatedAt") SELECT "contentJson", "createdAt", "generatedAt", "id", "pdfPath", "printMode", "printSize", "profileId", "publicationId", "qrLogoPath", "qrStyleJson", "quantity", "status", "templateId", "title", "updatedAt" FROM "ShortCard";
DROP TABLE "ShortCard";
ALTER TABLE "new_ShortCard" RENAME TO "ShortCard";
CREATE INDEX "ShortCard_profileId_idx" ON "ShortCard"("profileId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "DocumentEvent_publicationId_idx" ON "DocumentEvent"("publicationId");

-- CreateIndex
CREATE INDEX "DocumentEvent_qrCodeId_idx" ON "DocumentEvent"("qrCodeId");

-- CreateIndex
CREATE INDEX "DocumentEvent_docId_idx" ON "DocumentEvent"("docId");

-- CreateIndex
CREATE INDEX "CareerEntry_profileId_idx" ON "CareerEntry"("profileId");

-- CreateIndex
CREATE INDEX "PageSession_publicationId_idx" ON "PageSession"("publicationId");

-- CreateIndex
CREATE INDEX "PageSession_qrCodeId_idx" ON "PageSession"("qrCodeId");

-- CreateIndex
CREATE INDEX "PageSession_visitorHash_idx" ON "PageSession"("visitorHash");

-- CreateIndex
CREATE INDEX "PortfolioDocument_profileId_idx" ON "PortfolioDocument"("profileId");

-- CreateIndex
CREATE INDEX "PortfolioPublication_profileId_status_idx" ON "PortfolioPublication"("profileId", "status");

-- CreateIndex
CREATE INDEX "QrCode_publicationId_idx" ON "QrCode"("publicationId");

-- CreateIndex
CREATE INDEX "QrCode_shortCardId_idx" ON "QrCode"("shortCardId");

-- CreateIndex
CREATE INDEX "ScanEvent_qrCodeId_idx" ON "ScanEvent"("qrCodeId");
