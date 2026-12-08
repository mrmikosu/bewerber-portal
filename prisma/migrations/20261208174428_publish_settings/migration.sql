-- CreateTable
CREATE TABLE "PortfolioDocument" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'application/pdf',
    "sizeBytes" INTEGER NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PortfolioDocument_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Profile" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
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
    "publishTemplate" TEXT NOT NULL DEFAULT 'dark',
    "publishSectionsJson" TEXT NOT NULL DEFAULT '[{"id":"header","enabled":true},{"id":"photo","enabled":true},{"id":"bio","enabled":true},{"id":"contact","enabled":true},{"id":"career","enabled":true},{"id":"video","enabled":true},{"id":"documents","enabled":true}]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Profile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_Profile" ("city", "country", "createdAt", "firstName", "id", "lastName", "linkedinUrl", "phone", "photoPath", "postalCode", "shortBio", "street", "updatedAt", "userId", "videoMime", "videoPath", "websiteUrl") SELECT "city", "country", "createdAt", "firstName", "id", "lastName", "linkedinUrl", "phone", "photoPath", "postalCode", "shortBio", "street", "updatedAt", "userId", "videoMime", "videoPath", "websiteUrl" FROM "Profile";
DROP TABLE "Profile";
ALTER TABLE "new_Profile" RENAME TO "Profile";
CREATE UNIQUE INDEX "Profile_userId_key" ON "Profile"("userId");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
