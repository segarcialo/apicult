-- CreateEnum
CREATE TYPE "TicketStatusEnum" AS ENUM ('open', 'closed');

-- AlterTable
ALTER TABLE "ticket" ADD COLUMN     "status" "TicketStatusEnum" NOT NULL DEFAULT E'open',
ALTER COLUMN "creation_date" DROP NOT NULL;
