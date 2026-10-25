CREATE TABLE "Establishment" (
  "id" INTEGER NOT NULL DEFAULT 1 PRIMARY KEY CHECK ("id" = 1),
  "name" VARCHAR(100) NOT NULL,
  "address" VARCHAR(500) NOT NULL,
  "phone" VARCHAR(25) NOT NULL,
  "timezone" VARCHAR(100) NOT NULL
);

CREATE TABLE "Service" (
  "id" UUID NOT NULL PRIMARY KEY,
  "name" VARCHAR(100) NOT NULL,
  "description" VARCHAR(2000) NOT NULL,
  "priceCents" INTEGER NOT NULL CHECK ("priceCents" >= 0),
  "durationMinutes" INTEGER NOT NULL CHECK ("durationMinutes" BETWEEN 1 AND 1440),
  "active" BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE "Professional" (
  "id" UUID NOT NULL PRIMARY KEY,
  "name" VARCHAR(100) NOT NULL,
  "bio" VARCHAR(2000) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE "ProfessionalService" (
  "professionalId" UUID NOT NULL REFERENCES "Professional"("id") ON DELETE RESTRICT,
  "serviceId" UUID NOT NULL REFERENCES "Service"("id") ON DELETE RESTRICT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  PRIMARY KEY ("professionalId", "serviceId")
);

CREATE INDEX "ProfessionalService_serviceId_enabled_idx" ON "ProfessionalService"("serviceId", "enabled");
