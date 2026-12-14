-- CreateEnum
CREATE TYPE "PaymentMethodOwner" AS ENUM ('PERSONAL', 'BUSINESS');

-- AlterTable
ALTER TABLE "PaymentMethod" ADD COLUMN     "owner" "PaymentMethodOwner" NOT NULL DEFAULT 'PERSONAL';
