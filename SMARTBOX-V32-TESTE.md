# SmartBox V3.2 — laboratório com Supabase

Este branch preserva o portal original e o banco de entregas. A porta traseira é manual e não possui sensor.
O arquivo simulador-v32.html continua funcional sem banco; a aba de testes na nuvem exige sessão administrativa e migração aplicada.

## Arquivos
- simulador-v32.html: simulação da tampa frontal, 08h00–21h05, falha de internet, LED e resumo de testes.
- supabase/migrations/20261216_simulation_runs.sql: tabela independente com RLS; apenas administradores autenticados podem inserir/resgatar seus próprios resumos. Nenhum endereço, nome, documento ou chave é enviado.

## Sequência de validação
1. Verificar a função public.is_admin() no projeto correto. Executar a migração em ambiente de teste.
2. Confirmar que usuários anônimos e usuários autenticados não administradores não conseguem ler nem inserir.
3. Confirmar que cada administrador só consulta seus próprios resumos, sem permissões de atualização ou exclusão pela aplicação.
4. Publicar a página em ambiente de teste e entrar no painel administrativo no mesmo navegador.
5. Simular uma entrega, salvar o resumo, consultar o histórico e verificar a contagem. Testar também sessão expirada e banco indisponível.
6. Não ligar dispositivos físicos a este simulador. Ele não é um serviço de autorização e não comprova entrega física.

A migração de chave única e a validação de segurança na produção permanecem etapas separadas e pendentes. Não mesclar ou ativar antes de testar.
