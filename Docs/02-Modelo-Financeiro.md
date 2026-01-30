# Modelo Financeiro

## Gateway de Pagamento (Unica taxa restante)

### Comparativo de Gateways

| Gateway | Taxa Cartao | Taxa PIX | Taxa Boleto |
|---------|-------------|----------|-------------|
| **Asaas** | 2.99% + R$0.49 | 0.99% | R$3.49 |
| Pagar.me | 3.79% + R$0.39 | 0.99% | R$2.90 |
| Stripe | 3.9% + R$0.39 | 1.4% | Nao disponivel |

### Recomendacao

**Asaas** - Melhor custo-beneficio:
- Melhor custo geral
- Bom suporte brasileiro
- PIX com taxa baixa (0.99%)
- API bem documentada
- Sandbox para testes

---

## Exemplos de Receita Real

### Evento Pequeno (500 inscricoes a R$80)

**Receita bruta:** R$40.000

| Cenario | Taxa | Receita Liquida |
|---------|------|-----------------|
| **ANTES** (Central da Corrida) | 10% = -R$4.000 | R$36.000 |
| **DEPOIS** (Plataforma propria) | 3% = -R$1.200 | R$38.800 |
| **GANHO** | | **+R$2.800 (7%)** |

### Evento Grande (2.000 inscricoes a R$120)

**Receita bruta:** R$240.000

| Cenario | Taxa | Receita Liquida |
|---------|------|-----------------|
| **ANTES** (Central da Corrida) | 10% = -R$24.000 | R$216.000 |
| **DEPOIS** (Plataforma propria) | 3% = -R$7.200 | R$232.800 |
| **GANHO** | | **+R$16.800 (7%)** |

---

## ROI do Desenvolvimento

### Calculo de Retorno

Se o projeto custar **R$20.000** para desenvolver:

| Eventos | Economia por Evento | Total Economizado |
|---------|---------------------|-------------------|
| 1 evento grande | R$16.800 | R$16.800 |
| 2 eventos grandes | R$16.800 | R$33.600 |
| 3 eventos grandes | R$16.800 | R$50.400 |

**Com apenas 2 eventos grandes, o investimento ja se paga!**

---

## Simulador de Economia Anual

Considerando 12 eventos por ano (media):

| Tipo de Evento | Qtd/Ano | Economia/Evento | Total Anual |
|----------------|---------|-----------------|-------------|
| Pequenos (500 pessoas) | 6 | R$2.800 | R$16.800 |
| Medios (1.000 pessoas) | 4 | R$7.000 | R$28.000 |
| Grandes (2.000 pessoas) | 2 | R$16.800 | R$33.600 |
| **TOTAL ANUAL** | | | **R$78.400** |

---

## Detalhamento de Taxas por Metodo de Pagamento

### PIX (Recomendado para Atletas)

- Taxa Asaas: **0.99%**
- Confirmacao: Instantanea
- Melhor experiencia para o usuario

**Exemplo:** Inscricao de R$100
- Taxa: R$0.99
- Conta Passos recebe: R$99.01

### Cartao de Credito

- Taxa Asaas: **2.99% + R$0.49**
- Permite parcelamento
- Maior taxa, porem conveniente

**Exemplo:** Inscricao de R$100
- Taxa: R$3.48
- Conta Passos recebe: R$96.52

### Boleto Bancario

- Taxa Asaas: **R$3.49 (fixo)**
- Vencimento configuravel
- Risco de nao pagamento

**Exemplo:** Inscricao de R$100
- Taxa: R$3.49
- Conta Passos recebe: R$96.51
