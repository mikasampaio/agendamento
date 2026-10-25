CREATE TYPE "ReservationStatus" AS ENUM ('CONFIRMED', 'CANCELLED', 'COMPLETED', 'NO_SHOW');

CREATE TABLE "WeeklyScheduleInterval" (
  "id" UUID NOT NULL,
  "professionalId" UUID NOT NULL,
  "weekday" INTEGER NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  CONSTRAINT "WeeklyScheduleInterval_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WeeklyScheduleInterval_minutes_check" CHECK (
    "weekday" BETWEEN 0 AND 6 AND
    "startMinute" BETWEEN 0 AND 1439 AND
    "endMinute" BETWEEN 1 AND 1440 AND
    "startMinute" < "endMinute"
  )
);

CREATE TABLE "ExceptionalBlock" (
  "id" UUID NOT NULL,
  "professionalId" UUID NOT NULL,
  "date" DATE NOT NULL,
  "startMinute" INTEGER NOT NULL,
  "endMinute" INTEGER NOT NULL,
  "reason" VARCHAR(200) NOT NULL,
  CONSTRAINT "ExceptionalBlock_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ExceptionalBlock_minutes_check" CHECK (
    "startMinute" BETWEEN 0 AND 1439 AND
    "endMinute" BETWEEN 1 AND 1440 AND
    "startMinute" < "endMinute"
  )
);

CREATE TABLE "Reservation" (
  "id" UUID NOT NULL,
  "professionalId" UUID NOT NULL,
  "serviceId" UUID NOT NULL,
  "clientId" UUID,
  "startAt" TIMESTAMPTZ(3) NOT NULL,
  "endAt" TIMESTAMPTZ(3) NOT NULL,
  "status" "ReservationStatus" NOT NULL DEFAULT 'CONFIRMED',
  "serviceName" VARCHAR(100) NOT NULL,
  "priceCents" INTEGER NOT NULL,
  "durationMinutes" INTEGER NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Reservation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "Reservation_period_check" CHECK ("startAt" < "endAt"),
  CONSTRAINT "Reservation_snapshot_check" CHECK ("priceCents" >= 0 AND "durationMinutes" BETWEEN 1 AND 1440)
);

CREATE INDEX "WeeklyScheduleInterval_professionalId_weekday_idx" ON "WeeklyScheduleInterval"("professionalId", "weekday");
CREATE INDEX "ExceptionalBlock_professionalId_date_idx" ON "ExceptionalBlock"("professionalId", "date");
CREATE INDEX "Reservation_professionalId_startAt_endAt_idx" ON "Reservation"("professionalId", "startAt", "endAt");
CREATE INDEX "Reservation_clientId_startAt_endAt_idx" ON "Reservation"("clientId", "startAt", "endAt");

ALTER TABLE "WeeklyScheduleInterval" ADD CONSTRAINT "WeeklyScheduleInterval_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ExceptionalBlock" ADD CONSTRAINT "ExceptionalBlock_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_professionalId_fkey" FOREIGN KEY ("professionalId") REFERENCES "Professional"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_serviceId_fkey" FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
