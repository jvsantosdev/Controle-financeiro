-- AlterTable
ALTER TABLE "Transaction" ADD COLUMN     "purchaseTime" TEXT;

-- CreateTable
CREATE TABLE "PrintReading" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrintReading_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PrintReading_userId_createdAt_idx" ON "PrintReading"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PrintReading_createdAt_idx" ON "PrintReading"("createdAt");

-- AddForeignKey
ALTER TABLE "PrintReading" ADD CONSTRAINT "PrintReading_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
