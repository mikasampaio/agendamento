-- Gestão de clientes pelo painel: e-mail volta a ser obrigatório, soft delete, anotações,
-- data de nascimento e pagamentos manuais (histórico lançado pelo gestor, sem gateway).

-- E-mail obrigatório no cadastro (público e pelo gestor).
ALTER TABLE "User" ALTER COLUMN "email" SET NOT NULL;

ALTER TABLE "User" ADD COLUMN "active" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "notes" VARCHAR(2000);
ALTER TABLE "User" ADD COLUMN "birthDate" DATE;

CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'CARD', 'PIX', 'OTHER');

CREATE TABLE "ClientPayment" (
    "id" UUID NOT NULL,
    "clientId" UUID NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "paidOn" DATE NOT NULL,
    "note" VARCHAR(500),
    "createdByUserId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClientPayment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ClientPayment_clientId_paidOn_id_idx" ON "ClientPayment"("clientId", "paidOn", "id");

ALTER TABLE "ClientPayment" ADD CONSTRAINT "ClientPayment_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ClientPayment" ADD CONSTRAINT "ClientPayment_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
