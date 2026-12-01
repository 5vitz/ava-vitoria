# 📡 Plano de Implementação — Motor de Vídeo & Áudio Nativo WebRTC (AVA Boardroom)

**Data:** 01/12/2026  
**Co-Diretores:** Genera (Armando Sinkovitz) & Maestro Lincoln  
**Objetivo:** Permitir reuniões gerais de vídeo, áudio e compartilhamento de tela entre os 4 sócios (Armando, Flávio, Tripoint e Gustavo) + Convidados Nível 2 **100% dentro dos 4 quadros do painel `https://avasemlimites.com.br/admin`**, sem Google Meet, sem Jitsi e sem nenhum aplicativo externo.

---

## 1. Arquitetura Técnica (WebRTC Full Mesh 4-Way)

Como a Mesa Redonda tem até 4 sócios (+ eventual Convidado Nível 2), a topologia **WebRTC Peer-to-Peer Full Mesh** é ideal: latência mínima, zero custo de servidor de mídia e 100% nativa nos navegadores modernos (Chrome, Firefox, Safari/Android/iOS).

### Camada 1 — Servidor de Sinalização (`src/app/api/admin/boardroom/rtc/route.ts`)
- **Estado Efêmero em Memória (`globalThis.__avaRtcRooms`):** Como o Next.js na VPS Contabo roda em processo único PM2, a sinalização em memória entrega latência `< 2ms`, sem sobrecarregar o PostgreSQL nem exigir migrações.
- **Limpeza Automática (TTL 18s):** Se um sócio fechar o navegador ou perder sinal no celular, o servidor remove o peer automaticamente após 18 segundos sem heartbeat.
- **Operações:**
  - `POST action=join`: Entra na sala da pauta ativa (`roomId = pautaId`), informa `peerId`, `username`, `displayName` e status de mídia (`camOn`, `micOn`, `screenOn`).
  - `POST action=signal`: Entrega envelopes WebRTC (`offer`, `answer`, `ice`) de `fromPeerId` ➔ `toPeerId`.
  - `POST action=leave`: Sai da sala imediatamente.
  - `GET ?roomId=...&peerId=...`: Heartbeat (a cada `1.2s`), retorna lista de participantes online e drena a fila de sinais pendentes para o peer.

### Camada 2 — Hook Cliente WebRTC (`src/app/admin/useBoardroomWebRTC.ts`)
- **ICE Servers:** STUN públicos redundantes (`stun.l.google.com:19302`, `stun1.l.google.com:19302`, `stun.cloudflare.com:3478`) + suporte preparado para servidor TURN próprio na VPS Contabo (`coturn`) caso alguma rede 4G corporativa/restrita bloqueie P2P direto.
- **Prevenção de Colisão (*Glare-Free*):** Comparação lexicográfica determinística (`myPeerId > remotePeerId` inicia o `offer`) garantindo handshake limpo mesmo quando dois sócios entram no mesmo segundo.
- **Renegociação Dinâmica de Trilhas:** Ligar/desligar câmera, alternar microfone ou iniciar compartilhamento de tela atualiza automaticamente todas as conexões ativas (`addTrack` / `replaceTrack` / nova `offer`), sem derrubar a chamada.

### Camada 3 — Integração nos 4 Quadros (`src/app/admin/BoardroomPopup.tsx`)
- **Remoção total do Google Meet e Jitsi Meet.**
- **Conexão Automática ao Abrir a Aba `📹 Vídeo`:** Ao entrar na aba Vídeo, o sócio já se conecta à sala WebRTC da pauta ativa e vê/ouve imediatamente os demais sócios conectados.
- **Renderização Remota por Sócio:**
  - Card do próprio sócio (`isSelf`): vídeo local + sensor VU Meter em tempo real.
  - Cards dos demais sócios (`Flávio`, `Tripoint`, `Gustavo`): renderizam `<video autoPlay playsInline />` (com áudio ligado!) quando o sócio remoto estiver conectado com câmera, ou `<audio autoPlay />` + badge **`🟢 VOZ AO VIVO`** quando estiver apenas com microfone.
  - **Compartilhamento de Tela Remoto:** Quando outro sócio compartilha tela, o stream remoto é exibido com destaque limpo na Sala.

---

## 2. Plano de Validação (Testes E2E)
1. **Teste 1 (Mesma Rede — Notebook + Celular no Wi-Fi):** Armando no notebook + Tripoint no celular abrem `https://avasemlimites.com.br/admin` ➔ Sala de Reuniões ➔ `📹 Vídeo`. Validar vídeo + áudio bidirecional nos quadros `AR` e `TR`.
2. **Teste 2 (Redes Diferentes — Notebook Wi-Fi + Celular 4G/5G):** Validar travessia NAT via STUN. Caso alguma operadora 4G simétrica bloqueie P2P direto, ativar Passo Bônus (instalar `coturn` em 5 minutos na própria VPS Contabo `31.220.102.2`).
3. **Teste 3 (4 Sócios Simultâneos):** Reunião geral com Armando, Flávio, Tripoint e Gustavo nos 4 quadros + teste de Compartilhamento de Tela.
