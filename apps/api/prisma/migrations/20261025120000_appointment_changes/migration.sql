ALTER TYPE "ReservationEventType" ADD VALUE 'CANCELLED';
ALTER TYPE "ReservationEventType" ADD VALUE 'RESCHEDULED';
DROP INDEX "IdempotencyRecord_reservationId_key";
ALTER TABLE "IdempotencyRecord" ADD COLUMN "result" JSONB;
ALTER TABLE "ReservationEvent"
 ADD COLUMN "reason" VARCHAR(500),
 ADD COLUMN "previousStartAt" TIMESTAMPTZ(3),
 ADD COLUMN "previousEndAt" TIMESTAMPTZ(3),
 ADD COLUMN "newStartAt" TIMESTAMPTZ(3),
 ADD COLUMN "newEndAt" TIMESTAMPTZ(3);
CREATE INDEX "IdempotencyRecord_reservationId_idx" ON "IdempotencyRecord"("reservationId");
