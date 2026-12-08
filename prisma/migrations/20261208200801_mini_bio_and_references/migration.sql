-- CreateTable
CREATE TABLE "Reference" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" TEXT,
    "url" TEXT,
    "logoPath" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Reference_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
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
    "miniBio" TEXT,
    "linkedinUrl" TEXT,
    "websiteUrl" TEXT,
    "photoPath" TEXT,
    "videoPath" TEXT,
    "videoMime" TEXT,
    "qrStyleJson" TEXT NOT NULL DEFAULT '{}',
    "qrLogoPath" TEXT,
    "publishTemplate" TEXT NOT NULL DEFAULT 'dark',
    "publishSectionsJson" TEXT NOT NULL DEFAULT '[{"id":"header","enabled":true},{"id":"photo","enabled":true},{"id":"bio","enabled":true},{"id":"skills","enabled":true},{"id":"career","enabled":true},{"id":"references","enabled":true},{"id":"video","enabled":true},{"id":"documents","enabled":true},{"id":"contact","enabled":true}]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Profile" ("city", "claimQuote", "country", "createdAt", "firstName", "headline", "id", "lastName", "linkedinUrl", "phone", "photoPath", "postalCode", "publishSectionsJson", "publishTemplate", "qrLogoPath", "qrStyleJson", "shortBio", "skillsJson", "street", "updatedAt", "userId", "videoMime", "videoPath", "websiteUrl") SELECT "city", "claimQuote", "country", "createdAt", "firstName", "headline", "id", "lastName", "linkedinUrl", "phone", "photoPath", "postalCode", "publishSectionsJson", "publishTemplate", "qrLogoPath", "qrStyleJson", "shortBio", "skillsJson", "street", "updatedAt", "userId", "videoMime", "videoPath", "websiteUrl" FROM "Profile";
DROP TABLE "Profile";
ALTER TABLE "new_Profile" RENAME TO "Profile";
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "Reference_profileId_idx" ON "Reference"("profileId");
