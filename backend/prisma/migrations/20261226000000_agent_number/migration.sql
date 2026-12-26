-- AlterEnum
BEGIN;
CREATE TYPE "PerformanceEventType_new" AS ENUM ('IMPRESSION', 'LISTING_VIEW', 'PHONE_REVEAL', 'CALL_CLICK', 'ENQUIRY_SUBMITTED', 'FAVOURITE', 'SHARE', 'MEDIA_INTERACTION', 'RETURN_VISIT');
ALTER TABLE "performance_events" ALTER COLUMN "eventType" TYPE "PerformanceEventType_new" USING ("eventType"::text::"PerformanceEventType_new");
ALTER TYPE "PerformanceEventType" RENAME TO "PerformanceEventType_old";
ALTER TYPE "PerformanceEventType_new" RENAME TO "PerformanceEventType";
DROP TYPE "PerformanceEventType_old";
COMMIT;

-- AlterTable
ALTER TABLE "listings" ADD COLUMN     "primaryName" TEXT,
ADD COLUMN     "primaryPhoneBlocked" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "showPrimaryPhone" BOOLEAN NOT NULL DEFAULT false;

