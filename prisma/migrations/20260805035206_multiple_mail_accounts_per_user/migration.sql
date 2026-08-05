-- DropIndex
DROP INDEX "MailAccount_userId_key";

-- AlterTable
ALTER TABLE "MailAccount" ADD COLUMN     "label" TEXT;

-- CreateIndex
CREATE INDEX "MailAccount_userId_idx" ON "MailAccount"("userId");
