-- Múltiplas unidades (18/11/2026). Aditiva: a unidade existente (id 1) recebe todos os dados atuais.

ALTER TYPE "Role" ADD VALUE 'OWNER';

-- A unidade deixa de ter chave fixa 1 e passa a ter ID sequencial e estado ativo.
ALTER TABLE "Establishment" DROP CONSTRAINT IF EXISTS "Establishment_id_check";
CREATE SEQUENCE "Establishment_id_seq" OWNED BY "Establishment"."id";
ALTER TABLE "Establishment" ALTER COLUMN "id" SET DEFAULT nextval('"Establishment_id_seq"');
SELECT setval('"Establishment_id_seq"', COALESCE((SELECT MAX("id") FROM "Establishment"), 0) + 1, false);
ALTER TABLE "Establishment" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;

-- Serviços e profissionais pertencem a uma unidade; os existentes ficam com a unidade atual.
ALTER TABLE "Service" ADD COLUMN "unitId" INTEGER;
UPDATE "Service" SET "unitId" = (SELECT MIN("id") FROM "Establishment");
ALTER TABLE "Service" ALTER COLUMN "unitId" SET NOT NULL;
ALTER TABLE "Service" ADD CONSTRAINT "Service_unitId_fkey"
  FOREIGN KEY ("unitId") REFERENCES "Establishment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Service_unitId_idx" ON "Service"("unitId");

ALTER TABLE "Professional" ADD COLUMN "unitId" INTEGER;
UPDATE "Professional" SET "unitId" = (SELECT MIN("id") FROM "Establishment");
ALTER TABLE "Professional" ALTER COLUMN "unitId" SET NOT NULL;
ALTER TABLE "Professional" ADD CONSTRAINT "Professional_unitId_fkey"
  FOREIGN KEY ("unitId") REFERENCES "Establishment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Professional_unitId_idx" ON "Professional"("unitId");

-- Reservas guardam a unidade e a fotografia de nome/endereço na confirmação.
ALTER TABLE "Reservation"
  ADD COLUMN "unitId" INTEGER,
  ADD COLUMN "unitName" VARCHAR(100),
  ADD COLUMN "unitAddress" VARCHAR(500);
UPDATE "Reservation" AS r
SET "unitId" = p."unitId", "unitName" = e."name", "unitAddress" = e."address"
FROM "Professional" AS p
JOIN "Establishment" AS e ON e."id" = p."unitId"
WHERE p."id" = r."professionalId";
ALTER TABLE "Reservation"
  ALTER COLUMN "unitId" SET NOT NULL,
  ALTER COLUMN "unitName" SET NOT NULL,
  ALTER COLUMN "unitAddress" SET NOT NULL;
ALTER TABLE "Reservation" ADD CONSTRAINT "Reservation_unitId_fkey"
  FOREIGN KEY ("unitId") REFERENCES "Establishment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "Reservation_unitId_startAt_id_idx" ON "Reservation"("unitId", "startAt", "id");

-- Atribuição de gestores a unidades. Gestores existentes mantêm o acesso que já tinham.
CREATE TABLE "ManagerUnit" (
  "userId" UUID NOT NULL,
  "unitId" INTEGER NOT NULL,
  CONSTRAINT "ManagerUnit_pkey" PRIMARY KEY ("userId", "unitId"),
  CONSTRAINT "ManagerUnit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "ManagerUnit_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Establishment"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "ManagerUnit_unitId_idx" ON "ManagerUnit"("unitId");
INSERT INTO "ManagerUnit" ("userId", "unitId")
SELECT u."id", e."id" FROM "User" AS u CROSS JOIN "Establishment" AS e WHERE u."role" = 'MANAGER';
