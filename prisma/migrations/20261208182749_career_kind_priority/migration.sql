-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_CareerEntry" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "profileId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'job',
    "employer" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "location" TEXT,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT,
    "isCurrent" BOOLEAN NOT NULL DEFAULT false,
    "featured" BOOLEAN NOT NULL DEFAULT false,
    "isHighestDegree" BOOLEAN NOT NULL DEFAULT false,
    "description" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CareerEntry_profileId_fkey" FOREIGN KEY ("profileId") REFERENCES "Profile" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_CareerEntry" ("createdAt", "description", "employer", "endDate", "id", "isCurrent", "location", "position", "profileId", "sortOrder", "startDate") SELECT "createdAt", "description", "employer", "endDate", "id", "isCurrent", "location", "position", "profileId", "sortOrder", "startDate" FROM "CareerEntry";
DROP TABLE "CareerEntry";
ALTER TABLE "new_CareerEntry" RENAME TO "CareerEntry";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
