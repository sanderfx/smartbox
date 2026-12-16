# SmartBox — versão 1 (protótipo)

## Instalação rápida no GitHub Pages
1. Extraia o ZIP. No seu repositório smartbox, escolha Add file > Upload files. Envie os arquivos que estão dentro do ZIP, diretamente na raiz do repositório. Commit changes.
2. Settings > Pages > Build and deployment > Deploy from a branch > main > /(root) > Save. O repositório precisa permitir Pages. Abra a URL indicada em Pages.
3. Abra Administração, cadastre uma unidade fictícia (bloco 1, casa 101, dois nomes e telefones fictícios). Volte ao portal no mesmo navegador e faça uma entrega. Confira o painel. O simulador usa localStorage e não sincroniza entre aparelhos. Não abra HTML diretamente pelo explorador, pois módulos JS precisam de HTTP(S).
4. A URL do portal poderá ser transformada em QR Code depois de publicado. O QR Code não é credencial de acesso.

## Supabase (teste conectado, opcional)
1. Abra o projeto Supabase > SQL Editor > New query. Cole schema.sql e execute uma vez. Use projeto vazio; o script não é uma migração para banco existente.
2. Authentication > Users > Add user > Create new user. Crie uma conta administrativa, confirme o e-mail conforme opções do painel. Não compartilhe a senha.
3. No SQL Editor, execute o comando abaixo, substituindo apenas o e-mail pelo e-mail administrativo:
   `insert into public.admins(user_id) select id from auth.users where email='SEU_EMAIL';`
4. Nas configurações do projeto/API, copie Project URL e a chave publishable (ou anon). Nunca use chave secret, service_role ou senha do banco no frontend.
5. Edite config.js no GitHub: `mode: 'supabase', url: 'SUA_URL', key: 'SUA_CHAVE_PUBLICA'`. Salve e aguarde a publicação.
6. Abra admin.html, entre com a conta e cadastre unidades fictícias. No mesmo navegador, abra index.html e teste uma entrega. O banco mantém registros entre aparelhos, mas o modo conectado só permite registrar entregas a administradores autenticados. Visitantes públicos não têm acesso aos dados privados nem podem inserir entregas no servidor nesta versão.

## Limitações e produção
- Interface responsiva, cadastro de unidades/blocos 1–8, até dois moradores, histórico e retirada simulada; LED, buzzer e câmera são apenas estados visuais/sonoros do navegador. Nenhum equipamento real é controlado, nenhuma imagem é capturada, nenhum WhatsApp é enviado.
- O documento de teste são quatro dígitos fictícios; não é verificação de identidade. Não use dados reais neste protótipo. O armazenamento local não é seguro para dados pessoais.
- Antes de abrir ao público: autorização de entrega no servidor com proteção contra abuso, revisão de privacidade e LGPD, testes de segurança e integração de notificações com consentimento. Controle físico e instalação por profissional qualificado, sem acesso a encomendas anteriores. Não vincule uma fechadura ao simulador.
- Os arquivos não foram publicados automaticamente no seu GitHub nem executados no seu Supabase.
