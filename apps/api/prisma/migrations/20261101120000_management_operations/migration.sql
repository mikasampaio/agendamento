ALTER TYPE "ReservationEventType" ADD VALUE 'COMPLETED';
ALTER TYPE "ReservationEventType" ADD VALUE 'NO_SHOW';
ALTER TABLE "Reservation" ADD COLUMN "walkInName" VARCHAR(100), ADD COLUMN "walkInPhone" VARCHAR(25);
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_walk_in_contact" CHECK (
  ("walkInName" IS NULL AND "walkInPhone" IS NULL)
  OR ("clientId" IS NULL AND "walkInName" IS NOT NULL AND "walkInPhone" IS NOT NULL
      AND length(trim("walkInName")) >= 2 AND length(trim("walkInPhone")) >= 8)
);
ALTER TABLE "ReservationEvent" ADD COLUMN "previousStatus" "ReservationStatus", ADD COLUMN "newStatus" "ReservationStatus";
CREATE INDEX "Reservation_status_startAt_id_idx" ON "Reservation"("status", "startAt", "id");
