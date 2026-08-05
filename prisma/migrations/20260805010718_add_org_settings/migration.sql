-- CreateTable
CREATE TABLE "OrgSettings" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "ownCompanyNames" TEXT[] DEFAULT ARRAY[]::TEXT[],

    CONSTRAINT "OrgSettings_pkey" PRIMARY KEY ("id")
);
