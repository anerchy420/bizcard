-- CreateTable
CREATE TABLE "NotificationState" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "slackFollowUpNotifiedAt" TIMESTAMP(3),

    CONSTRAINT "NotificationState_pkey" PRIMARY KEY ("id")
);
