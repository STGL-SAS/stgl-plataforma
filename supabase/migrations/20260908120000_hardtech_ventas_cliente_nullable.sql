-- Ventas HARDTECH pueden registrarse sin cliente específico (NN).
alter table public.hardtech_ventas
  alter column cliente_id drop not null;
