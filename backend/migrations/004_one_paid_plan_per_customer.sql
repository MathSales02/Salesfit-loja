-- Última barreira da regra: o mesmo CPF não pode ter dois pedidos pagos do mesmo plano.
CREATE UNIQUE INDEX orders_one_paid_plan_per_cpf ON orders (customer_cpf, plan_id) WHERE status = 'paid';
