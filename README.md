# SmartBox V2 — atualização
- Substitua index.html, admin.html, app.js, admin.js, data.js e style.css no GitHub. Preserve config.js se já configurado.
- Se já executou SQL V1, execute atualizacao-v2.sql no SQL Editor. Se banco novo, execute schema.sql em vez da migração.
- Em Authentication > Users crie usuário administrativo com e-mail e senha, e confirme e-mail. No SQL Editor execute separadamente: insert into public.admins(user_id) select id from auth.users where email='SEU_EMAIL' on conflict do nothing;
- Configure config.js com mode: 'supabase', Project URL e chave pública publishable/anon. Nunca use senha do banco ou service_role.
- Acesse admin.html diretamente. O painel exige login Supabase e autorização admins; ao recarregar a página a sessão anterior é encerrada. Desative cadastro público no Supabase se não necessário.
- Para testar entrega conectada, faça login no painel e abra index.html em outra aba do mesmo navegador. Portal conectado ainda não aceita entregadores públicos sem autenticação. Modo demo local não permite acesso ao painel e não sincroniza com Supabase.
- Use somente dados fictícios. RG/CPF são selecionáveis, mas somente tipo e últimos quatro caracteres são persistidos. Validação de formato não comprova identidade. Cores aproximadas das marcas. Hardware, câmera e WhatsApp continuam simulados.
