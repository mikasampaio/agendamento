CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE "ReservationEventType" AS ENUM ('CREATED');

CREATE TABLE "ReservationEvent" (
  "id" UUID NOT NULL,
  "reservationId" UUID NOT NULL,
  "type" "ReservationEventType" NOT NULL,
  "actorUserId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ReservationEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "IdempotencyRecord" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "operation" VARCHAR(50) NOT NULL,
  "key" VARCHAR(100) NOT NULL,
  "requestHash" CHAR(64) NOT NULL,
  "reservationId" UUID NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IdempotencyRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ReservationEvent_reservationId_createdAt_idx" ON "ReservationEvent"("reservationId", "createdAt");
CREATE UNIQUE INDEX "IdempotencyRecord_reservationId_key" ON "IdempotencyRecord"("reservationId");
CREATE UNIQUE INDEX "IdempotencyRecord_userId_operation_key_key" ON "IdempotencyRecord"("userId", "operation", "key");
CREATE INDEX "IdempotencyRecord_createdAt_idx" ON "IdempotencyRecord"("createdAt");

ALTER TABLE "ReservationEvent" ADD CONSTRAINT "ReservationEvent_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ReservationEvent" ADD CONSTRAINT "ReservationEvent_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IdempotencyRecord" ADD CONSTRAINT "IdempotencyRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "IdempotencyRecord" ADD CONSTRAINT "IdempotencyRecord_reservationId_fkey" FOREIGN KEY ("reservationId") REFERENCES "Reservation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Reservation"
  ADD CONSTRAINT "Reservation_professional_no_overlap"
  EXCLUDE USING gist (
    "professionalId" WITH =,
    tstzrange("startAt", "endAt", '[)') WITH &&
  ) WHERE ("status" <> 'CANCELLED');

ALTER TABLE "Reservation"
  ADD CONSTRAINT "Reservation_client_no_overlap"
  EXCLUDE USING gist (
    "clientId" WITH =,
    tstzrange("startAt", "endAt", '[)') WITH &&
  ) WHERE ("clientId" IS NOT NULL AND "status" <> 'CANCELLED');
