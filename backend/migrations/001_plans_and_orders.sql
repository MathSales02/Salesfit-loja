CREATE TABLE plans (
  id              text PRIMARY KEY,
  name            text NOT NULL,
  description     text NOT NULL,
  features        text[] NOT NULL,
  duration_months integer NOT NULL CHECK (duration_months > 0),
  price_cents     integer NOT NULL CHECK (price_cents > 0),
  active          boolean NOT NULL DEFAULT true
);

CREATE TABLE orders (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id        text NOT NULL REFERENCES plans (id),
  customer_name  text NOT NULL,
  customer_email text NOT NULL,
  customer_cpf   char(11) NOT NULL,
  -- Cópia do preço no momento da compra: mudar o plano não altera pedidos antigos.
  amount_cents   integer NOT NULL CHECK (amount_cents > 0),
  status         text NOT NULL DEFAULT 'pending'
                 CHECK (status IN ('pending', 'paid', 'cancelled', 'failed')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
