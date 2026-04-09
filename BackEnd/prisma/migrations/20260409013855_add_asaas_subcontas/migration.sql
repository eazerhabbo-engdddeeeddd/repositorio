-- CreateTable
CREATE TABLE "asaas_subcontas" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "asaas_account_id" TEXT NOT NULL,
    "wallet_id" TEXT NOT NULL,
    "api_key" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "cpf_cnpj" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asaas_subcontas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "asaas_subcontas_evento_id_key" ON "asaas_subcontas"("evento_id");

-- CreateIndex
CREATE UNIQUE INDEX "asaas_subcontas_asaas_account_id_key" ON "asaas_subcontas"("asaas_account_id");

-- CreateIndex
CREATE UNIQUE INDEX "asaas_subcontas_wallet_id_key" ON "asaas_subcontas"("wallet_id");

-- CreateIndex
CREATE INDEX "asaas_subcontas_wallet_id_idx" ON "asaas_subcontas"("wallet_id");

-- AddForeignKey
ALTER TABLE "asaas_subcontas" ADD CONSTRAINT "asaas_subcontas_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
