# Deploy

## Container (servidor próprio)

A imagem é um `nginx:1.27-alpine` com a pasta `web/` copiada e a configuração de `nginx.conf`
(MIME de `.glb`, gzip, cache e `/healthz`).

```bash
docker compose up -d --build     # http://<servidor>:8090
docker compose logs -f
curl http://localhost:8090/healthz
```

Para atualizar depois de mudar o código: `git pull && docker compose up -d --build`.

### Imagem pronta (GHCR)

O job `imagem` do workflow `.github/workflows/ci-cd.yml` publica `ghcr.io/mfelipedias/braco-3d` a cada
push na `main` (tags `latest` e `sha-xxxxxxx`) e em tags `v*`, depois que os testes passam (veja
[Pipeline](#pipeline-cicd) abaixo).

```bash
docker pull ghcr.io/mfelipedias/braco-3d:latest
docker run -d -p 8090:80 --restart unless-stopped --name braco-3d ghcr.io/mfelipedias/braco-3d:latest
```

### HTTPS e webcam

Navegadores só liberam a câmera em HTTPS ou em `localhost`. Atrás de um proxy (Caddy, Traefik, nginx,
Cloudflare Tunnel, `tailscale serve`), a aplicação funciona sem ajustes, inclusive em subcaminho.

## GitHub Pages

O job `pages` do workflow `.github/workflows/ci-cd.yml` publica a pasta `web/` em
<https://mfelipedias.github.io/braco-3d/> a cada push na `main`, depois que os testes passam. O Pages
já entrega HTTPS, então os gestos funcionam de qualquer lugar.

## Pipeline (CI/CD)

```
testes  ─┬─>  imagem  (ghcr.io)        push na main, tag v* ou execução manual
fumaca  ─┴─>  pages   (GitHub Pages)   push na main ou execução manual
```

- **testes**: `node --check` em cada módulo de `web/js/` e `npm test` (pasta `tests/`).
- **fumaca**: monta a imagem sem publicar, liga o container e confere `/healthz`, a página, os
  módulos JS, os modelos (com o tipo `model/gltf-binary` do `nginx.conf`) e o modelo de gestos.
- **imagem** e **pages** têm `needs: [testes, fumaca]`: se qualquer teste falhar, nada é publicado.
  Cada um pede só a permissão de que precisa (`packages: write` ou `pages: write`); o resto do
  workflow fica com `contents: read`.
- Em pull request só `testes` e `fumaca` rodam.
