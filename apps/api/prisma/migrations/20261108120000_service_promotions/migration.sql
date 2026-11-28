-- Promoções por serviço, aplicadas pela data civil do atendimento (fuso da unidade).
CREATE TYPE "PromotionKind" AS ENUM ('PERCENT', 'AMOUNT');

CREATE TABLE "ServicePromotion" (
  "id" UUID NOT NULL PRIMARY KEY,
  "serviceId" UUID NOT NULL,
  "kind" "PromotionKind" NOT NULL,
  "value" INTEGER NOT NULL,
  "startDate" DATE NOT NULL,
  "endDate" DATE NOT NULL,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServicePromotion_value" CHECK (
    ("kind" = 'PERCENT' AND "value" BETWEEN 1 AND 100)
    OR ("kind" = 'AMOUNT' AND "value" >= 1)
  ),
  CONSTRAINT "ServicePromotion_period" CHECK ("startDate" <= "endDate")
);

ALTER TABLE "ServicePromotion" ADD CONSTRAINT "ServicePromotion_serviceId_fkey"
  FOREIGN KEY ("serviceId") REFERENCES "Service"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "ServicePromotion_serviceId_endDate_idx" ON "ServicePromotion"("serviceId", "endDate");

-- Um serviço não pode ter duas promoções no mesmo dia (btree_gist já criado na migração de agendamentos).
ALTER TABLE "ServicePromotion"
  ADD CONSTRAINT "ServicePromotion_no_overlap"
  EXCLUDE USING gist (
    "serviceId" WITH =,
    daterange("startDate", "endDate", '[]') WITH &&
  );

-- Fotografia do desconto confirmado; reservas anteriores ficam com zero.
ALTER TABLE "Reservation"
  ADD COLUMN "discountCents" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "Reservation_discount" CHECK ("discountCents" >= 0);
