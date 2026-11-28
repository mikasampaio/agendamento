-- Endereço estruturado do estabelecimento. A coluna "address" permanece como texto
-- formatado (derivado pela API) para a projeção pública e o app mobile.
-- Registros existentes não são reinterpretados: os campos ficam nulos até a próxima edição.
ALTER TABLE "Establishment"
  ADD COLUMN "postalCode" CHAR(8),
  ADD COLUMN "street" VARCHAR(200),
  ADD COLUMN "number" VARCHAR(20),
  ADD COLUMN "complement" VARCHAR(100) NOT NULL DEFAULT '',
  ADD COLUMN "neighborhood" VARCHAR(100),
  ADD COLUMN "city" VARCHAR(100),
  ADD COLUMN "state" CHAR(2);

ALTER TABLE "Establishment" ADD CONSTRAINT "Establishment_structured_address" CHECK (
  (
    "postalCode" IS NULL AND "street" IS NULL AND "number" IS NULL
    AND "neighborhood" IS NULL AND "city" IS NULL AND "state" IS NULL
  )
  OR (
    -- IS NOT NULL explícito: em CHECK, comparações com NULL resultam NULL e seriam aceitas.
    "postalCode" IS NOT NULL AND "street" IS NOT NULL AND "number" IS NOT NULL
    AND "neighborhood" IS NOT NULL AND "city" IS NOT NULL AND "state" IS NOT NULL
    AND "postalCode" ~ '^[0-9]{8}$' AND "state" ~ '^[A-Z]{2}$'
    AND length(trim("street")) >= 2 AND length(trim("number")) >= 1
    AND length(trim("neighborhood")) >= 2 AND length(trim("city")) >= 2
  )
);
