-- Categorias de serviço da rede (mesma marca em todas as unidades); filtro no app e base de relatório.
CREATE TABLE "ServiceCategory" (
  "id" UUID NOT NULL PRIMARY KEY,
  "name" VARCHAR(100) NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true
);

-- Categoria opcional do serviço; RESTRICT impede remover categoria em uso.
ALTER TABLE "Service" ADD COLUMN "categoryId" UUID;

ALTER TABLE "Service" ADD CONSTRAINT "Service_categoryId_fkey"
  FOREIGN KEY ("categoryId") REFERENCES "ServiceCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "Service_categoryId_idx" ON "Service"("categoryId");
