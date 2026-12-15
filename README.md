# Aethra Client

Cliente de Minecraft 1.8.9 (launcher + mod Legacy Fabric) com HUD, mods de PvP, cosméticos e comunidade.

**Site:** https://aethraclient.github.io/aethra-client/

- **Baixar:** a versão mais recente fica em [Releases](https://github.com/AethraClient/aethra-client/releases/latest) (`AethraClientSetup.exe`, Windows).
- **Comunidade:** configs de HUD/mods e texturas (resource packs) publicadas pelos jogadores. Qualquer um baixa pelo site, pelo launcher ou dentro do jogo; para publicar é preciso entrar com a conta Google no site.

## Como o site funciona

Site estático (GitHub Pages) + [Supabase](https://supabase.com) no plano gratuito (login Google, banco e arquivos).
`supabase.sql` tem a tabela, o bucket e as regras de acesso: todos leem; só quem está logado publica, na própria pasta; cada um só apaga o que é seu; até 20 publicações por hora; arquivos até 20 MB.
A chave em `config.js` é a chave pública ("anon") do Supabase: ela é feita para ficar no navegador, quem protege os dados são as regras do banco.
