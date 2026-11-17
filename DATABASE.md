# Base de Dados — Plataforma de Nutrição

## Objetivo

Esquema MySQL simples para um MVP com reservas de consultas, acompanhamento de clientes e um **Lead Magnet inteligente**. O lead magnet recolhe contactos através de um questionário e gera um relatório educativo com IA.

## Tabelas

### `users`
Utilizadores registados (clientes e nutricionista).

| Campo | Tipo | Observações |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `name` | VARCHAR(150) | NOT NULL |
| `email` | VARCHAR(255) | NOT NULL, UNIQUE |
| `password_hash` | VARCHAR(255) | NULL |
| `role` | ENUM('CLIENT', 'NUTRITIONIST') | NOT NULL |
| `created_at` | DATETIME | NOT NULL |
| `updated_at` | DATETIME | NOT NULL |

### `appointments`
Reservas de consultas.

| Campo | Tipo | Observações |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `client_id` | INT | FK → `users.id` |
| `nutritionist_id` | INT | FK → `users.id` |
| `scheduled_at` | DATETIME | NOT NULL |
| `status` | ENUM('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED') | NOT NULL |
| `notes` | TEXT | NULL |
| `created_at` | DATETIME | NOT NULL |
| `updated_at` | DATETIME | NOT NULL |

### `follow_ups`
Registos de acompanhamento associados a consultas.

| Campo | Tipo | Observações |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `appointment_id` | INT | FK → `appointments.id` |
| `notes` | TEXT | NOT NULL |
| `created_at` | DATETIME | NOT NULL |
| `updated_at` | DATETIME | NOT NULL |

### `leads`
Contactos captados pelo Lead Magnet, sem necessidade de conta.

| Campo | Tipo | Observações |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `name` | VARCHAR(150) | NOT NULL |
| `email` | VARCHAR(255) | NOT NULL |
| `status` | ENUM('NEW', 'CONTACTED', 'CONVERTED') | NOT NULL |
| `marketing_consent` | BOOLEAN | NOT NULL, DEFAULT FALSE |
| `created_at` | DATETIME | NOT NULL |
| `updated_at` | DATETIME | NOT NULL |

### `lead_assessments`
Respostas do questionário e relatório gerado por IA.

| Campo | Tipo | Observações |
|---|---|---|
| `id` | INT | PK, AUTO_INCREMENT |
| `lead_id` | INT | FK → `leads.id` |
| `answers` | JSON | NOT NULL |
| `ai_report` | TEXT | NULL, até ser gerado |
| `created_at` | DATETIME | NOT NULL |
| `updated_at` | DATETIME | NOT NULL |

## Relações

- `users` **1:N** `appointments` como cliente (`client_id`).
- `users` **1:N** `appointments` como nutricionista (`nutritionist_id`).
- `appointments` **1:N** `follow_ups`.
- `leads` **1:N** `lead_assessments`.

```mermaid
erDiagram
    users ||--o{ appointments : "client_id"
    users ||--o{ appointments : "nutritionist_id"
    appointments ||--o{ follow_ups : "appointment_id"
    leads ||--o{ lead_assessments : "lead_id"
```

## Fluxos principais

**Reserva:** cliente escolhe horário → backend valida disponibilidade → cria reserva → envia confirmação/notificação → nutricionista acompanha o estado.

**Lead Magnet:** visitante responde ao questionário → fornece contacto → sistema guarda lead e respostas → IA gera relatório educativo → relatório é enviado → visitante é convidado a reservar consulta.

**Acompanhamento:** nutricionista consulta uma reserva concluída → regista notas de acompanhamento associadas à consulta.

## Regras do MVP

1. Uma única tabela `users` serve clientes e nutricionista; o backend valida o `role` apropriado em cada operação.
2. Os leads não precisam de conta. Uma eventual conversão em cliente pode ser associada por processo de aplicação, sem FK adicional nesta versão.
3. As respostas do questionário ficam em `JSON`, para permitir perguntas variáveis sem novas tabelas.
4. A disponibilidade é inicialmente configurada no backend; impedir reservas sobrepostas exige validação atómica/transacional, não apenas verificação prévia na interface.
5. Definir uma duração fixa por consulta no MVP e guardar datas/horas de forma consistente, preferencialmente UTC.
6. Não gerar diagnósticos ou prescrições alimentares com IA; limitar o relatório a informação educativa geral.
7. Recolher o mínimo de dados pessoais, controlar acesso aos relatórios e definir retenção/eliminação. O consentimento de marketing é independente da base legal para processar quaisquer dados de saúde.

## Referências técnicas

- [MySQL — JSON Data Type](https://dev.mysql.com/doc/refman/8.4/en/json.html)
- [MySQL — Foreign Key Constraints](https://dev.mysql.com/doc/refman/8.4/en/create-table-foreign-keys.html)
