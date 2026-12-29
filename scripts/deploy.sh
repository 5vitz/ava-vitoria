#!/bin/bash
echo "🚀 INICIANDO DEPLOY AUTOMÁTICO — AVA SEM LIMITES (CONTABO)"
echo "------------------------------------------------------------"

# Notificação local de início
if command -v notify-send >/dev/null 2>&1; then
    notify-send "AVA Sem Limites" "Iniciando deploy automático na Contabo..."
fi

# 1. Carrega as variáveis do arquivo .env local
if [ -f .env ]; then
    export $(cat .env | grep -v '^#' | xargs)
fi

echo "📦 1. Enviando alterações locais para o GitHub..."
git add .
if ! git diff-index --quiet HEAD --; then
    git commit -m "deploy: automatic sync $(date '+%Y-%m-%d %H:%M:%S')"
else
    echo "ℹ️ Nenhuma alteração pendente para commitar."
fi

if [ ! -z "$GITHUB_TOKEN" ]; then
    echo "🔑 Autenticando com Token do GitHub..."
    GIT_TERMINAL_PROMPT=0 git push https://5vitz:$GITHUB_TOKEN@github.com/5vitz/ava-vitoria.git main
    if [ $? -ne 0 ]; then
        echo "❌ ERRO: Falha ao enviar alterações para o GitHub. Verifique se há conflitos ou problemas de token!"
        if command -v notify-send >/dev/null 2>&1; then
            notify-send "AVA Sem Limites" "Erro no git push. Verifique o terminal."
        fi
        if [ -t 0 ]; then
            echo ""
            read -p "Pressione [Enter] para fechar esta janela..."
        fi
        exit 1
    fi
else
    echo "⚠️ GITHUB_TOKEN não configurado no .env! Tentando push padrão..."
    git push
    if [ $? -ne 0 ]; then
        echo "❌ ERRO: Falha ao enviar alterações para o GitHub. Configure o GITHUB_TOKEN!"
        if command -v notify-send >/dev/null 2>&1; then
            notify-send "AVA Sem Limites" "Erro no git push. Configure o GITHUB_TOKEN."
        fi
        if [ -t 0 ]; then
            echo ""
            read -p "Pressione [Enter] para fechar esta janela..."
        fi
        exit 1
    fi
fi

echo "🖥️ 2. Conectando via SSH à VPS Contabo e atualizando o site..."

# Função de conexão inteligente que automatiza o SSH com senha se VPS_PASSWORD existir
connect_ssh() {
  if [ ! -z "$VPS_PASSWORD" ]; then
      # Garante que o sshpass esteja instalado localmente
      if ! command -v sshpass >/dev/null 2>&1; then
          echo "🔄 Instalando sshpass localmente para automação de senha..."
          sudo apt-get install -y sshpass || true
      fi
      sshpass -p "$VPS_PASSWORD" ssh -o StrictHostKeyChecking=no root@31.220.102.2 "$@"
  else
      ssh root@31.220.102.2 "$@"
  fi
}

# Injeta chaves de API do .env local na VPS de forma segura (sem gravar segredos no GitHub)
EXTRA_ENV_CONTENT=""
if [ ! -z "$GEMINI_API_KEY" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}GEMINI_API_KEY=\"${GEMINI_API_KEY}\"\n"
fi
if [ ! -z "$MAGNIFIC_API_KEY" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}MAGNIFIC_API_KEY=\"${MAGNIFIC_API_KEY}\"\n"
fi
if [ ! -z "$DIMONA_API_KEY" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}DIMONA_API_KEY=\"${DIMONA_API_KEY}\"\n"
fi
if [ ! -z "$BLING_CLIENT_ID" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}BLING_CLIENT_ID=\"${BLING_CLIENT_ID}\"\n"
fi
if [ ! -z "$BLING_CLIENT_SECRET" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}BLING_CLIENT_SECRET=\"${BLING_CLIENT_SECRET}\"\n"
fi
if [ ! -z "$BLING_CLIENT_ID" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}BLING_REDIRECT_URI=\"https://avasemlimites.com.br/api/bling/callback\"\n"
fi
if [ ! -z "$MERCADOPAGO_ACCESS_TOKEN" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}MERCADOPAGO_ACCESS_TOKEN=\"${MERCADOPAGO_ACCESS_TOKEN}\"\n"
fi
if [ ! -z "$R2_ACCOUNT_ID" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}R2_ACCOUNT_ID=\"${R2_ACCOUNT_ID}\"\n"
fi
if [ ! -z "$R2_ENDPOINT" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}R2_ENDPOINT=\"${R2_ENDPOINT}\"\n"
fi
if [ ! -z "$R2_PUBLIC_BUCKET" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}R2_PUBLIC_BUCKET=\"${R2_PUBLIC_BUCKET}\"\n"
fi
if [ ! -z "$R2_PRIVATE_BUCKET" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}R2_PRIVATE_BUCKET=\"${R2_PRIVATE_BUCKET}\"\n"
fi
if [ ! -z "$R2_PUBLIC_URL" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}R2_PUBLIC_URL=\"${R2_PUBLIC_URL}\"\n"
fi
if [ ! -z "$R2_ACCESS_KEY_ID" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}R2_ACCESS_KEY_ID=\"${R2_ACCESS_KEY_ID}\"\n"
fi
if [ ! -z "$R2_SECRET_ACCESS_KEY" ]; then
  EXTRA_ENV_CONTENT="${EXTRA_ENV_CONTENT}R2_SECRET_ACCESS_KEY=\"${R2_SECRET_ACCESS_KEY}\"\n"
fi
if [ ! -z "$EXTRA_ENV_CONTENT" ]; then
  printf "%b" "$EXTRA_ENV_CONTENT" | connect_ssh "cat > /tmp/ava_extra_env && chmod 600 /tmp/ava_extra_env"
fi

connect_ssh << 'EOF'
  # Verifica se a pasta ~/ava-vitoria existe na VPS, senão clona
  if [ ! -d "/root/ava-vitoria" ]; then
      echo "📦 Clonando repositório ava-vitoria na VPS..."
      git clone https://github.com/5vitz/ava-vitoria.git /root/ava-vitoria || { echo "❌ ERRO: Falha ao clonar repositório!"; exit 1; }
  fi

  cd /root/ava-vitoria || { echo "❌ ERRO: Pasta /root/ava-vitoria não encontrada na VPS!"; exit 1; }
  
  # Guarda commit anterior para detectar se dependências ou schema mudaram
  PREV_HEAD=$(git rev-parse HEAD 2>/dev/null || echo "")

  # Força a atualização do repositório
  git reset --hard
  git pull || { echo "❌ ERRO: Falha ao rodar git pull no VPS!"; exit 1; }
  
  # Criar ou atualizar o arquivo .env de produção na VPS
  echo "📝 Configurando arquivo .env de produção na VPS..."
  cat << 'ENV' > .env
DATABASE_URL="postgresql://ava_vitoria_user:AvaVitoriaSecretPass!@localhost:5432/ava_vitoria_prod?schema=public"
NEXTAUTH_SECRET="f6c8d76d4001cbe13658514101e52dbbfa9796e6"
NEXTAUTH_URL="https://avasemlimites.com.br"
ENV
  if [ -f /tmp/ava_extra_env ]; then
      cat /tmp/ava_extra_env >> .env
      rm -f /tmp/ava_extra_env
  fi

  # Carrega variáveis de ambiente comuns para garantir que o PM2 e Node sejam localizados
  export PATH=$PATH:/usr/local/bin:/usr/bin:/root/.nvm/versions/node/*/bin
  [ -s "$HOME/.nvm/nvm.sh" ] && \. "$HOME/.nvm/nvm.sh"
  [ -s "$HOME/.profile" ] && \. "$HOME/.profile"
  [ -s "$HOME/.bashrc" ] && \. "$HOME/.bashrc"
  
  # Só roda npm install se node_modules não existir ou se package.json / package-lock.json mudaram
  if [ ! -d "node_modules" ] || [ -z "$PREV_HEAD" ] || git diff --name-only "$PREV_HEAD" HEAD | grep -qE '^(package\.json|package-lock\.json)$'; then
      echo "📦 Dependências alteradas — instalando pacotes npm na VPS..."
      npm install --no-audit --no-fund || { echo "❌ ERRO: Falha ao rodar npm install no VPS!"; exit 1; }
  else
      echo "⚡ package.json inalterado — pulando npm install!"
  fi

  # Só roda prisma db push se schema.prisma mudou
  if [ -z "$PREV_HEAD" ] || git diff --name-only "$PREV_HEAD" HEAD | grep -q '^prisma/schema\.prisma$'; then
      echo "⚡ Schema Prisma alterado — sincronizando banco de dados..."
      npx prisma db push || { echo "❌ ERRO: Falha ao rodar prisma db push no VPS!"; exit 1; }
  else
      echo "⚡ Schema Prisma inalterado — pulando prisma db push!"
  fi
  
  # Compilar Next.js
  echo "📦 Compilando aplicação Next.js (Build)..."
  npm run build || { echo "❌ ERRO: Falha ao rodar npm run build no VPS!"; exit 1; }
  
  # Reiniciar serviço no PM2
  echo "🔄 Iniciando/Reiniciando serviço Next.js com PM2..."
  pm2 restart ava-vitoria --update-env || pm2 start npm --name "ava-vitoria" -- start || {
      echo "❌ ERRO: Falha ao gerenciar processo PM2!"; exit 1;
  }
  pm2 save || true

  # Aguarda o Next.js responder na porta 3000 antes de abrir o navegador (evita 502 Bad Gateway)
  echo "⏳ Aguardando servidor Next.js ficar online..."
  for i in $(seq 1 20); do
      if curl -fsS -o /dev/null --max-time 2 http://127.0.0.1:3000; then
          echo "🟢 Servidor online em ${i}s!"
          break
      fi
      sleep 1
  done
  
  echo "✅ DEPLOY CONCLUÍDO COM SUCESSO NA VPS CONTABO!"
EOF

# Notificação local de conclusão e abertura de navegador
if [ $? -eq 0 ]; then
  if command -v notify-send >/dev/null 2>&1; then
    notify-send "AVA Sem Limites" "Deploy concluído com sucesso na Contabo!"
  fi
  # Abre o site oficial seguro
  firefox "https://avasemlimites.com.br" &
else
  if command -v notify-send >/dev/null 2>&1; then
    notify-send "AVA Sem Limites" "Erro durante o deploy da Contabo. Verifique os logs."
  fi
fi

# Se o script estiver rodando em um terminal interativo (ex: duplo clique no atalho), aguarda o Enter
if [ -t 0 ]; then
  echo ""
  read -p "Pressione [Enter] para fechar esta janela..."
fi
