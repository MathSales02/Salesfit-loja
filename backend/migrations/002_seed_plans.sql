INSERT INTO plans (id, name, description, features, duration_months, price_cents) VALUES
  ('essencial', 'Essencial', 'Para começar a treinar com orientação.',
   ARRAY['Treino personalizado', 'Ajuste mensal do treino'], 1, 9900),
  ('evolucao', 'Evolução', 'Treino e alimentação acompanhados por três meses.',
   ARRAY['Treino personalizado', 'Orientação alimentar', 'Ajustes quinzenais'], 3, 24900),
  ('performance', 'Performance', 'Acompanhamento próximo para metas de longo prazo.',
   ARRAY['Treino personalizado', 'Orientação alimentar', 'Ajustes semanais', 'Videochamada mensal'], 6, 44900);
