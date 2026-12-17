-- Cerealista — o combustível da máquina sai do estoque do diesel (Insumos).
-- Pedido do dono em 17/12/2026: no gasto de COMBUSTÍVEL da máquina ele escolhe
-- o tipo (diesel S10 ou S500) e os litros; o preço do litro vem da compra
-- lançada pela nota em Insumos. O abastecimento vira uma saída do insumo com
-- a máquina (insumo_movimentos), que já é só conferência — não entra no custo
-- da plantação.
--
-- Os dois diesels da fazenda já ficam cadastrados (sem compra: o preço vem da
-- primeira nota lançada).
insert into insumos (nome, categoria, unidade, observacoes)
values
  ('DIESEL S10', 'combustivel', 'L', null),
  ('DIESEL S500', 'combustivel', 'L', null)
on conflict do nothing;
