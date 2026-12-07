'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import styles from './boardroom.module.css';
import adminStyles from './admin-cockpit.module.css';
import { useBoardroomWebRTC, RemoteRtcPeer } from './useBoardroomWebRTC';
import { ARCHIVE_FOLDERS, ArchiveFolderId, detectArchiveFolder } from './DepartmentInboxTray';

function RemoteMediaView({ peer }: { peer: RemoteRtcPeer }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const hasLiveVideo = Boolean(
    peer.stream &&
      (peer.camOn || peer.screenOn) &&
      peer.stream.getVideoTracks().some((t) => t.readyState === 'live')
  );

  useEffect(() => {
    if (!peer.stream) return;
    if (hasLiveVideo && videoRef.current) {
      if (videoRef.current.srcObject !== peer.stream) {
        videoRef.current.srcObject = peer.stream;
      }
      videoRef.current.play().catch(() => {});
    } else if (audioRef.current) {
      if (audioRef.current.srcObject !== peer.stream) {
        audioRef.current.srcObject = peer.stream;
      }
      audioRef.current.play().catch(() => {});
    }
  }, [peer.stream, hasLiveVideo, peer.camOn, peer.screenOn]);

  if (hasLiveVideo) {
    return (
      <video
        ref={videoRef}
        autoPlay
        playsInline
        disablePictureInPicture
        controlsList="nodownload nofullscreen noremoteplayback"
        style={{
          width: '100%',
          height: '100%',
          objectFit: peer.screenOn ? 'contain' : 'cover',
          position: 'absolute',
          inset: 0,
          borderRadius: '2px',
          pointerEvents: 'none',
          background: '#000',
        }}
      />
    );
  }

  return <audio ref={audioRef} autoPlay playsInline style={{ display: 'none' }} />;
}

export interface BoardPautaItem {
  id: string;
  title: string;
  created_by: string;
  status: string;
  created_at: string;
}

export interface BoardMessageItem {
  id: string;
  pauta_id: string;
  author_username: string;
  author_name: string;
  subject: string;
  content: string | null;
  recipients: string[];
  copy_sender: boolean;
  attachment_name: string | null;
  attachment_url: string | null;
  attachment_size: number | null;
  attachment_mime: string | null;
  is_system_porteiro: boolean;
  created_at: string;
}

export interface GuestCredentialItem {
  id: string;
  guest_name: string;
  access_code: string;
  access_level: number;
  active: boolean;
}

interface BoardroomPopupProps {
  isOpen: boolean;
  onClose: () => void;
  startLockedNewPauta?: boolean;
  onClearedLockedFlag?: () => void;
  externalPautaTitle?: string | null;
  onClearedExternalPauta?: () => void;
  currentUsername: string;
  currentDisplayName: string;
  level2Guests: GuestCredentialItem[];
  onPautaCreated?: (pauta: BoardPautaItem) => void;
  onOpenInviteModal?: () => void;
}

const PARTNERS_INFO = [
  { username: 'flavio', name: 'Flávio', initials: 'FL', dept: '01 · Jurídico / 02 · Financeiro' },
  { username: 'armando', name: 'Armando', initials: 'AR', dept: '03 · Arq & TI / 04 · Produção' },
  { username: 'gustavo', name: 'Gustavo', initials: 'GU', dept: '05 · SAC / 06 · Mkt Vendas' },
  { username: 'tripoint', name: 'Tripoint', initials: 'TR', dept: '07 · Mkt Produto / 08 · Atelier' },
];

export const DEPARTMENTS_ROUTING = [
  { code: '01', label: 'Flávio — Depto 01 · Jurídico', shortPill: 'Flávio · 01 Jurídico', owner: 'flavio', partnerName: 'Flávio', deptName: 'Depto 01 · Jurídico & Compliance', path: '/admin/juridico' },
  { code: '02', label: 'Flávio — Depto 02 · Financeiro', shortPill: 'Flávio · 02 Financeiro', owner: 'flavio', partnerName: 'Flávio', deptName: 'Depto 02 · Financeiro, Fiscal & ERP', path: '/admin/financeiro' },
  { code: '03', label: 'Armando — Depto 03 · Arquitetura & TI', shortPill: 'Armando · 03 Arq & TI', owner: 'armando', partnerName: 'Armando', deptName: 'Depto 03 · Arquitetura & TI', path: '/admin/engenharia' },
  { code: '04', label: 'Armando — Depto 04 · Produção', shortPill: 'Armando · 04 Produção', owner: 'armando', partnerName: 'Armando', deptName: 'Depto 04 · Produção & Fornecedores', path: '/admin/producao' },
  { code: '05', label: 'Gustavo — Depto 05 · SAC', shortPill: 'Gustavo · 05 SAC', owner: 'gustavo', partnerName: 'Gustavo', deptName: 'Depto 05 · SAC', path: '/admin/atendimento' },
  { code: '06', label: 'Gustavo — Depto 06 · Mkt de Vendas', shortPill: 'Gustavo · 06 Mkt Vendas', owner: 'gustavo', partnerName: 'Gustavo', deptName: 'Depto 06 · Marketing de Vendas', path: '/admin/vendas' },
  { code: '07', label: 'Tripoint — Depto 07 · Mkt de Produto', shortPill: 'Tripoint · 07 Mkt Produto', owner: 'tripoint', partnerName: 'Tripoint', deptName: 'Depto 07 · Marketing de Produto', path: '/admin/marketing' },
  { code: '08', label: 'Tripoint — Depto 08 · Atelier', shortPill: 'Tripoint · 08 Atelier', owner: 'tripoint', partnerName: 'Tripoint', deptName: 'Depto 08 · Atelier Criativo', path: '/admin/atelier' },
];

export default function BoardroomPopup({
  isOpen,
  startLockedNewPauta,
  onClearedLockedFlag,
  externalPautaTitle,
  onClearedExternalPauta,
  currentUsername,
  currentDisplayName,
  level2Guests,
  onPautaCreated,
  onOpenInviteModal,
}: BoardroomPopupProps) {
  const winRef = useRef<HTMLElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [pautas, setPautas] = useState<BoardPautaItem[]>([]);
  const [selectedPautaId, setSelectedPautaId] = useState<string>('');
  const [messages, setMessages] = useState<BoardMessageItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState<boolean>(false);

  // Estado da Trava Obrigatória "Nomear a Pauta"
  const [isPautaLocked, setIsPautaLocked] = useState<boolean>(false);
  const [newPautaTitle, setNewPautaTitle] = useState<string>('');
  const [savingPauta, setSavingPauta] = useState<boolean>(false);

  // Controles de Janela e Ergonomia
  const [isGhost, setIsGhost] = useState<boolean>(false);
  const [isShaded, setIsShaded] = useState<boolean>(false);
  const [isSplit, setIsSplit] = useState<boolean>(true);
  const [isMax, setIsMax] = useState<boolean>(false);

  // Sincronização dinâmica da altura do Header para a Sala nunca sobrar espaço em cima nem cortar embaixo
  useEffect(() => {
    const updateHeaderHeight = () => {
      const el = document.getElementById('adminHeaderWrapper');
      if (el) {
        const rect = el.getBoundingClientRect();
        const bottom = Math.max(80, Math.round(rect.bottom));
        document.documentElement.style.setProperty('--admin-header-height', `${bottom}px`);
      }
    };
    updateHeaderHeight();
    window.addEventListener('resize', updateHeaderHeight);
    return () => window.removeEventListener('resize', updateHeaderHeight);
  }, []);

  // Palco (chat vs vídeo híbrido)
  const [stageMode, setStageMode] = useState<'chat' | 'hybrid'>('chat');
  const [micActive, setMicActive] = useState<boolean>(true);
  const [micLevel, setMicLevel] = useState<number>(0); // 0 a 100 (Sensor de Áudio / VU Meter em tempo real)
  const [camActive, setCamActive] = useState<boolean>(false);
  const [screenShareActive, setScreenShareActive] = useState<boolean>(false);

  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const micOnlyStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafAudioRef = useRef<number | null>(null);

  const stopAudioMeter = useCallback(() => {
    if (rafAudioRef.current) {
      cancelAnimationFrame(rafAudioRef.current);
      rafAudioRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setMicLevel(0);
  }, []);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      const audioTracks = stream.getAudioTracks();
      if (!audioTracks || audioTracks.length === 0) return;

      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;

        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.55;
        source.connect(analyser);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          const activeTrack = stream.getAudioTracks()[0];
          if (!activeTrack || !activeTrack.enabled || activeTrack.readyState !== 'live') {
            setMicLevel(0);
          } else {
            analyser.getByteFrequencyData(dataArray);
            let sum = 0;
            for (let i = 0; i < dataArray.length; i++) {
              sum += dataArray[i];
            }
            const avg = sum / dataArray.length;
            const normalized = Math.min(100, Math.round((avg / 68) * 100));
            setMicLevel(normalized);
          }
          rafAudioRef.current = requestAnimationFrame(tick);
        };

        rafAudioRef.current = requestAnimationFrame(tick);
      } catch {
        // Fallback silencioso caso o navegador bloqueie AudioContext
      }
    },
    [stopAudioMeter]
  );

  // Ativa o sensor do microfone automaticamente ao abrir a aba Vídeo (mesmo antes de ligar a câmera)
  useEffect(() => {
    let cancelled = false;

    const ensureAudioProbe = async () => {
      if (!isOpen || stageMode !== 'hybrid' || !micActive) {
        stopAudioMeter();
        return;
      }

      // Se a câmera já estiver ligada e tiver trilha de áudio, usa o stream dela
      if (localStreamRef.current && localStreamRef.current.getAudioTracks().length > 0) {
        localStreamRef.current.getAudioTracks().forEach((t) => {
          t.enabled = true;
        });
        startAudioMeter(localStreamRef.current);
        return;
      }

      // Caso contrário, abre um stream dedicado de microfone para o sensor funcionar independente da câmera
      try {
        if (!micOnlyStreamRef.current || micOnlyStreamRef.current.getAudioTracks().every((t) => t.readyState !== 'live')) {
          const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          if (cancelled) {
            audioStream.getTracks().forEach((t) => t.stop());
            return;
          }
          micOnlyStreamRef.current = audioStream;
        }
        if (micOnlyStreamRef.current) {
          micOnlyStreamRef.current.getAudioTracks().forEach((t) => {
            t.enabled = true;
          });
          startAudioMeter(micOnlyStreamRef.current);
        }
      } catch {
        setMicLevel(0);
      }
    };

    ensureAudioProbe();

    return () => {
      cancelled = true;
    };
  }, [isOpen, stageMode, micActive, startAudioMeter, stopAudioMeter]);

  // Controle real de Câmera e Microfone locais (WebRTC Nativo)
  const toggleRealCamera = async () => {
    if (camActive) {
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
      }
      if (localVideoRef.current) localVideoRef.current.srcObject = null;
      setCamActive(false);
    } else {
      try {
        // Pede estritamente o vídeo para nunca conflitar com o stream de áudio que já está ativo no Sensor VU Meter
        const videoStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: false,
        });
        localStreamRef.current = videoStream;
        if (localVideoRef.current) localVideoRef.current.srcObject = videoStream;
        setCamActive(true);
      } catch (err: unknown) {
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'NotReadableError' || errName === 'TrackStartError') {
          alert(
            'A câmera já está em uso por outro navegador ou aplicativo (ex.: feche ou desligue a câmera na aba do Firefox para usá-la no Chrome).'
          );
        } else {
          alert(
            'Permissão da câmera bloqueada no navegador. Clique no ícone de configurações (ao lado de avasemlimites.com.br na barra de endereços) e permita o uso da Câmera.'
          );
        }
      }
    }
  };

  // Garante que o elemento <video> receba o stream assim que o React renderizar camActive=true
  useEffect(() => {
    if (camActive && localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
  }, [camActive, stageMode]);

  const toggleRealMic = () => {
    const nextMic = !micActive;
    if (localStreamRef.current) {
      localStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = nextMic;
      });
    }
    if (micOnlyStreamRef.current) {
      micOnlyStreamRef.current.getAudioTracks().forEach((t) => {
        t.enabled = nextMic;
      });
    }
    if (!nextMic) {
      setMicLevel(0);
    }
    setMicActive(nextMic);
  };

  // Controle real de Compartilhamento de Tela (Screen Share Nativo do Navegador — Modo Tela Cheia 100% Dedicado)
  const toggleRealScreenShare = async () => {
    if (screenShareActive) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      if (screenVideoRef.current) screenVideoRef.current.srcObject = null;
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
      setScreenShareActive(false);
    } else {
      try {
        const displayOptions = {
          video: {
            displaySurface: 'browser',
          },
          audio: true,
          selfBrowserSurface: 'include',
          surfaceSwitching: 'include',
          preferCurrentTab: false,
        } as DisplayMediaStreamOptions;

        const stream = await navigator.mediaDevices.getDisplayMedia(displayOptions);
        screenStreamRef.current = stream;
        stream.getVideoTracks()[0].onended = () => {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          setScreenShareActive(false);
          screenStreamRef.current = null;
        };
        setIsShaded(false);
        setIsSplit(false);
        setIsMax(true);
        if (winRef.current) {
          winRef.current.style.top = '0px';
          winRef.current.style.left = '0px';
          winRef.current.style.right = '0px';
          winRef.current.style.bottom = '0px';
          winRef.current.style.width = '100vw';
          winRef.current.style.height = '100vh';
          winRef.current.style.maxHeight = '100vh';
          // Tenta abrir em Tela Cheia nativa do monitor (escondendo barras do navegador)
          winRef.current.requestFullscreen?.().catch(() => {});
        }
        setScreenShareActive(true);
      } catch (err) {
        // Usuário cancelou ou navegador não suporta
      }
    }
  };

  // Garante que o elemento <video> da Tela Compartilhada receba o stream assim que o React renderizar screenShareActive=true
  useEffect(() => {
    if (screenShareActive && screenVideoRef.current && screenStreamRef.current) {
      screenVideoRef.current.srcObject = screenStreamRef.current;
    }
  }, [screenShareActive, stageMode, isMax]);

  // Limpa streams quando fechar o popup
  useEffect(() => {
    return () => {
      stopAudioMeter();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      micOnlyStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, [stopAudioMeter]);

  // Composer
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>(['TODOS']);
  const [copyMe, setCopyMe] = useState<boolean>(true);
  const [subject, setSubject] = useState<string>('');
  const [msgText, setMsgText] = useState<string>('');
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [archiveFolder, setArchiveFolder] = useState<Exclude<ArchiveFolderId, 'TODAS'>>('GERAL');
  const [sending, setSending] = useState<boolean>(false);
  const [messagePriority, setMessagePriority] = useState<'NORMAL' | 'IMPORTANTE' | 'URGENTE'>('NORMAL');

  // Arraste livre da janela
  const draggingRef = useRef<boolean>(false);
  const offsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const normalizedUser =
    currentUsername === 'admin' || !currentUsername ? 'armando' : currentUsername.toLowerCase();

  // Motor WebRTC 100% Nativo AVA (conecta automaticamente os 4 quadros ao abrir a aba Vídeo)
  const [rtcLiveEnabled, setRtcLiveEnabled] = useState<boolean>(true);
  const getLocalMediaStreams = useCallback(
    () => ({
      audioStream: micOnlyStreamRef.current,
      videoStream: localStreamRef.current,
      screenStream: screenStreamRef.current,
    }),
    []
  );

  const { rtcStatus, remotePeers } = useBoardroomWebRTC({
    enabled: Boolean(isOpen && stageMode === 'hybrid' && rtcLiveEnabled),
    roomId: selectedPautaId || 'ava-boardroom-geral',
    username: normalizedUser,
    displayName: currentDisplayName || normalizedUser,
    micActive,
    camActive,
    screenShareActive,
    getLocalMediaStreams,
  });

  // Detecta automaticamente quando outro sócio compartilha a tela para exibir em TELA CHEIA para todos
  const [remoteScreenMinimized, setRemoteScreenMinimized] = useState<boolean>(false);
  const remoteScreenVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteScreenPeer = !screenShareActive
    ? remotePeers.find(
        (rp) =>
          rp.screenOn &&
          rp.stream &&
          rp.stream.getVideoTracks().some((t) => t.readyState === 'live')
      ) || null
    : null;

  useEffect(() => {
    setRemoteScreenMinimized(false);
  }, [remoteScreenPeer?.peerId]);

  useEffect(() => {
    if (remoteScreenPeer?.stream && !remoteScreenMinimized && remoteScreenVideoRef.current) {
      if (remoteScreenVideoRef.current.srcObject !== remoteScreenPeer.stream) {
        remoteScreenVideoRef.current.srcObject = remoteScreenPeer.stream;
      }
      remoteScreenVideoRef.current.play().catch(() => {});
    }
  }, [remoteScreenPeer, remoteScreenMinimized]);

  // Departamentos que pertencem ao sócio logado (DE: Remetente — Depto Origem)
  const myOwnedDepts = DEPARTMENTS_ROUTING.filter((d) => d.owner === normalizedUser);
  const defaultSenderLabel =
    myOwnedDepts.length > 0
      ? myOwnedDepts[0].label
      : `${currentDisplayName || 'Armando'} — Diretoria Executiva`;
  const [senderDeptLabel, setSenderDeptLabel] = useState<string>(defaultSenderLabel);

  useEffect(() => {
    const owned = DEPARTMENTS_ROUTING.filter((d) => d.owner === normalizedUser);
    if (owned.length > 0 && !owned.some((d) => d.label === senderDeptLabel)) {
      setSenderDeptLabel(owned[0].label);
    }
  }, [normalizedUser, senderDeptLabel]);

  // Posicionamento cirúrgico da barra minimizada (Print 2 do Genera) e modo split
  const fitToRightCard = useCallback((shaded: boolean) => {
    const win = winRef.current;
    if (!win) return;
    if (window.innerWidth <= 768) return;

    // Procura o card direito na página ou o container principal para ancorar dentro das bordas
    const rightCandidates = document.querySelectorAll(
      '[data-boardroom-anchor="right-card"], section, .moduleCard'
    );
    let targetRect: DOMRect | null = null;

    if (rightCandidates.length >= 2) {
      targetRect = rightCandidates[1].getBoundingClientRect();
    } else if (rightCandidates.length === 1) {
      targetRect = rightCandidates[0].getBoundingClientRect();
    }

    const inset = 12;

    if (targetRect && targetRect.width >= 340) {
      // Se o card tiver duas colunas ou largura total do container (ex: > 800px), ocupa apenas a metade direita interna
      const isFullWidthCard = targetRect.width > 820;
      const effectiveWidth = isFullWidthCard
        ? Math.floor(targetRect.width * 0.476) - inset * 2
        : Math.floor(targetRect.width) - inset * 2;
      const effectiveLeft = isFullWidthCard
        ? Math.floor(targetRect.right - effectiveWidth - inset)
        : Math.floor(targetRect.left + inset);

      win.style.left = `${effectiveLeft}px`;
      win.style.right = 'auto';
      win.style.width = `${effectiveWidth}px`;

      if (shaded) {
        const bottomTarget = Math.min(window.innerHeight - 56, Math.floor(targetRect.bottom - 44 - inset));
        win.style.top = `${Math.max(158, bottomTarget)}px`;
        win.style.bottom = 'auto';
      } else {
        win.style.top = `${Math.max(158, Math.floor(targetRect.top))}px`;
        win.style.height = `${Math.max(420, window.innerHeight - 190)}px`;
      }
    } else {
      // Fallback seguro alinhado à coluna direita do max-width 1440px
      const containerWidth = Math.min(window.innerWidth, 1440);
      const rightEdge = (window.innerWidth - containerWidth) / 2 + 24;
      const colWidth = Math.floor((containerWidth - 68) * 0.476) - 24;

      win.style.left = 'auto';
      win.style.right = `${rightEdge + 12}px`;
      win.style.width = `${Math.max(340, colWidth)}px`;

      if (shaded) {
        win.style.top = 'auto';
        win.style.bottom = '36px';
      } else {
        win.style.top = '158px';
        win.style.bottom = 'auto';
        win.style.height = `${window.innerHeight - 196}px`;
      }
    }
  }, []);

  // Carrega pautas iniciais
  const fetchPautas = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/boardroom/pautas');
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.pautas)) {
        setPautas(data.pautas);
        if (data.pautas.length > 0 && !selectedPautaId) {
          setSelectedPautaId(data.pautas[0].id);
          setSubject(data.pautas[0].title);
        }
      }
    } catch {
      // Silencioso
    }
  }, [selectedPautaId]);

  useEffect(() => {
    if (isOpen) {
      fetchPautas();
    }
  }, [isOpen, fetchPautas]);

  // Carrega mensagens quando a pauta selecionada muda (com modo silencioso para polling em tempo real)
  const fetchMessages = useCallback(async (pautaId: string, silent = false) => {
    if (!pautaId) return;
    if (!silent) setLoadingMessages(true);
    try {
      const res = await fetch(`/api/admin/boardroom/messages?pautaId=${encodeURIComponent(pautaId)}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.messages)) {
          setMessages((prev) => {
            if (
              prev.length === data.messages.length &&
              prev[prev.length - 1]?.id === data.messages[data.messages.length - 1]?.id
            ) {
              return prev;
            }
            return data.messages;
          });
        }
      }
    } catch {
      // Silencioso
    } finally {
      if (!silent) setLoadingMessages(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen && selectedPautaId) {
      fetchMessages(selectedPautaId, false);
      const found = pautas.find((p) => p.id === selectedPautaId);
      if (found) {
        setSubject(found.title);
      }
      const interval = setInterval(() => {
        fetchMessages(selectedPautaId, true);
      }, 4000);
      return () => clearInterval(interval);
    }
  }, [isOpen, selectedPautaId, pautas, fetchMessages]);

  // Scroll automático para a última mensagem
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Abre trava obrigatória quando clicam em "🚨 CONVOCAR REUNIÃO"
  useEffect(() => {
    if (startLockedNewPauta && isOpen) {
      setIsShaded(false);
      setIsPautaLocked(true);
      setNewPautaTitle('');
      onClearedLockedFlag?.();
    }
  }, [startLockedNewPauta, isOpen, onClearedLockedFlag]);

  // Seleciona ou cria pauta específica vinda da Urna de Votação
  useEffect(() => {
    if (externalPautaTitle && isOpen && pautas.length > 0) {
      setIsShaded(false);
      setIsPautaLocked(false);
      const existing = pautas.find(
        (p) => p.title.toLowerCase() === externalPautaTitle.toLowerCase()
      );
      if (existing) {
        setSelectedPautaId(existing.id);
        setSubject(existing.title);
      } else {
        setSubject(externalPautaTitle);
      }
      onClearedExternalPauta?.();
    }
  }, [externalPautaTitle, isOpen, pautas, onClearedExternalPauta]);

  // Atualiza posição no resize da janela quando minimizado ou split
  useEffect(() => {
    const onResize = () => {
      if (isShaded) fitToRightCard(true);
      else if (isSplit) fitToRightCard(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [isShaded, isSplit, fitToRightCard]);

  // Arraste pelo cabeçalho (Permite subir até o topo absoluto y=0 da tela)
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingRef.current || !winRef.current) return;
      const x = Math.max(0, Math.min(window.innerWidth - 180, e.clientX - offsetRef.current.x));
      const y = Math.max(0, Math.min(window.innerHeight - 48, e.clientY - offsetRef.current.y));
      winRef.current.style.left = `${x}px`;
      winRef.current.style.top = `${y}px`;
      winRef.current.style.right = 'auto';
      winRef.current.style.bottom = 'auto';
    };

    const handleMouseUp = () => {
      draggingRef.current = false;
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  const handleTitlebarMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    if (!winRef.current) return;

    if (isSplit || isMax) {
      setIsSplit(false);
      setIsMax(false);
    }

    draggingRef.current = true;
    const rect = winRef.current.getBoundingClientRect();
    offsetRef.current = {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
    winRef.current.style.right = 'auto';
    winRef.current.style.bottom = 'auto';
    winRef.current.style.left = `${rect.left}px`;
    winRef.current.style.top = `${rect.top}px`;
  };

  const applyWindowModeStyles = useCallback((mode: 'max' | 'split' | 'shaded' | 'free') => {
    const win = winRef.current;
    if (!win) return;
    if (mode === 'max') {
      win.style.top = '0px';
      win.style.left = '0px';
      win.style.right = '0px';
      win.style.bottom = '0px';
      win.style.width = '100vw';
      win.style.height = '100vh';
      win.style.maxHeight = '100vh';
    } else {
      win.style.top = '';
      win.style.bottom = '';
      win.style.left = '';
      win.style.right = '';
      win.style.width = '';
      win.style.height = '';
      win.style.maxHeight = '';
    }
  }, []);

  // Alternadores de ergonomia
  const toggleShade = () => {
    // Minimizar: fecha a janela cheia e ativa o ícone/dock discreto flutuante no canto inferior direito
    setIsMax(false);
    setIsSplit(false);
    setIsShaded(true);
    applyWindowModeStyles('shaded');
  };

  const restoreFromLauncher = () => {
    // Ao clicar no ícone minimizado, abre diretamente na configuração de Meia Página vertical
    setIsShaded(false);
    setIsMax(false);
    setIsSplit(true);
    applyWindowModeStyles('split');
  };

  const toggleSplit = () => {
    setIsMax(false);
    setIsShaded(false);
    const next = !isSplit;
    setIsSplit(next);
    applyWindowModeStyles('split');
  };

  const toggleMax = () => {
    setIsShaded(false);
    const next = !isMax;
    setIsMax(next);
    if (next) {
      setIsSplit(false);
      setStageMode('hybrid');
      applyWindowModeStyles('max');
    } else {
      setIsSplit(true);
      applyWindowModeStyles('split');
    }
  };

  // Confirmação da Trava Obrigatória de Nova Pauta
  const handleConfirmNewPauta = async () => {
    const trimmed = newPautaTitle.trim();
    if (!trimmed) {
      alert('Por favor, digite o Nome da Pauta / Assunto para destravar a Sala de Reuniões.');
      return;
    }

    setSavingPauta(true);
    try {
      const res = await fetch('/api/admin/boardroom/pautas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmed,
          createdBy: normalizedUser,
          authorName: currentDisplayName,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.pauta) {
          setPautas((prev) => [data.pauta, ...prev]);
          setSelectedPautaId(data.pauta.id);
          setSubject(data.pauta.title);
          setIsPautaLocked(false);
          setNewPautaTitle('');
          onPautaCreated?.(data.pauta);
          await fetchMessages(data.pauta.id);
        }
      }
    } catch {
      alert('Erro ao gravar nova pauta.');
    } finally {
      setSavingPauta(false);
    }
  };

  // Seleção de destinatários ("ANEXAR / ENVIAR PARA")
  const handleToggleRecipient = (name: string) => {
    if (name === 'TODOS') {
      setSelectedRecipients(['TODOS']);
      return;
    }

    let next = selectedRecipients.filter((r) => r !== 'TODOS');
    if (next.includes(name)) {
      next = next.filter((r) => r !== name);
    } else {
      next.push(name);
    }

    if (next.length === 0) {
      next = ['TODOS'];
    }
    setSelectedRecipients(next);
  };

  // Envio de mensagem e/ou documento anexado
  const handleSend = async () => {
    if (!selectedPautaId) return;
    const text = msgText.trim();
    const subj = subject.trim() || 'Pauta em Debate';

    if (!text && !pickedFile) return;

    setSending(true);
    try {
      let uploadedMeta: {
        attachmentName?: string;
        attachmentUrl?: string;
        attachmentSize?: number;
        attachmentMime?: string;
      } = {};

      if (pickedFile) {
        const formData = new FormData();
        formData.append('file', pickedFile);
        const upRes = await fetch('/api/admin/boardroom/upload', {
          method: 'POST',
          body: formData,
        });
        if (upRes.ok) {
          uploadedMeta = await upRes.json();
        }
      }

      const authorLabel = senderDeptLabel || currentDisplayName;
      const cleanSubj = subj
        .replace(/^\[(🔴 URGENTE|🟡 IMPORTANTE)\]\s*/i, '')
        .replace(/\[📁\s*[^\]]+\]\s*/gi, '')
        .trim();
      const folderTaggedSubj = pickedFile ? `[📁 ${archiveFolder}] ${cleanSubj}` : cleanSubj;
      const prioritySubj =
        messagePriority === 'URGENTE'
          ? `[🔴 URGENTE] ${folderTaggedSubj}`
          : messagePriority === 'IMPORTANTE'
          ? `[🟡 IMPORTANTE] ${folderTaggedSubj}`
          : folderTaggedSubj;

      const msgRes = await fetch('/api/admin/boardroom/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pautaId: selectedPautaId,
          subject: prioritySubj,
          content: text,
          recipients: selectedRecipients,
          copySender: copyMe,
          authorUsername: normalizedUser,
          authorName: authorLabel,
          ...uploadedMeta,
        }),
      });

      if (msgRes.ok) {
        const data = await msgRes.json();
        setMessages((prev) => [
          ...prev,
          ...(data.message ? [data.message] : []),
          ...(data.porteiroMessage ? [data.porteiroMessage] : []),
        ]);
        setMsgText('');
        setPickedFile(null);
        setMessagePriority('NORMAL');
        if (fileInputRef.current) fileInputRef.current.value = '';
        // Dispara evento global para atualizar imediatamente a Caixa Postal do Departamento aberto atrás
        window.dispatchEvent(
          new CustomEvent('ava:boardroom-doc-sent', {
            detail: {
              priority: messagePriority,
              subject: prioritySubj,
              recipients: selectedRecipients,
              sender: authorLabel,
              attachmentName: uploadedMeta.attachmentName || null,
            },
          })
        );
      }
    } catch {
      alert('Erro ao enviar mensagem ou documento.');
    } finally {
      setSending(false);
    }
  };

  const handleConvocarDoAnexo = async (fileName: string) => {
    setStageMode('hybrid');
    if (!selectedPautaId) return;

    try {
      await fetch('/api/admin/boardroom/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pautaId: selectedPautaId,
          subject: `Reunião de Vídeo sobre Anexo: ${fileName}`,
          content: `🚨 Reunião de Vídeo Convocada sobre o Anexo "${fileName}". Sala de Vídeo aberta para os sócios.`,
          recipients: ['TODOS'],
          copySender: true,
          authorUsername: normalizedUser,
          authorName: currentDisplayName,
        }),
      });
      fetchMessages(selectedPautaId);
    } catch {
      // Silencioso
    }
  };

  if (!isOpen) return null;

  const formatBytes = (bytes?: number | null) => {
    if (!bytes) return '';
    if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  const formatTime = (iso: string) => {
    try {
      const d = new Date(iso);
      return d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  const totalParticipantsCount = 4 + level2Guests.length;

  return (
    <>
      {/* Ícone Discreto de Chat Flutuante no Canto Inferior Direito quando Minimizado */}
      {isShaded && (
        <button
          type="button"
          className={styles.floatingLauncherBtn}
          onClick={restoreFromLauncher}
          title="Clique para expandir a Sala de Reuniões em Meia Página"
        >
          <span className={styles.floatingLauncherIcon}>💬</span>
          <span>SALA DE REUNIÕES</span>
          <span className={styles.floatingLauncherBadge}>
            {level2Guests.length > 0 ? `4+${level2Guests.length}` : '4/4'}
          </span>
        </button>
      )}

      <aside
        ref={winRef}
        className={`${styles.boardroomWindow} ${isGhost ? styles.ghostMode : ''} ${
          isShaded ? styles.shadedMode : ''
        } ${isSplit ? styles.splitMode : ''} ${isMax ? styles.maxMode : ''}`}
      >
      {/* 1. BARRA DE TÍTULO ARRASTÁVEL */}
      <div className={styles.windowTitlebar} onMouseDown={handleTitlebarMouseDown}>
        <div className={styles.titlebarLeft}>
          <span>⋮⋮</span>
          <span className={styles.windowTitle}>🏛️ SALA DE REUNIÕES &amp; COMPARTILHAMENTOS</span>
          <span className={styles.statusBadge}>
            {isPautaLocked
              ? '🔒 Aguardando Nome da Pauta'
              : level2Guests.length > 0
              ? `4+${level2Guests.length} Conectados`
              : '4/4 Sócios'}
          </span>
        </div>

        <div className={styles.titlebarControls}>
          {onOpenInviteModal && (
            <button
              type="button"
              className={styles.winBtn}
              style={{ width: 'auto', padding: '0 10px', fontSize: '11px', fontWeight: 700, gap: '4px' }}
              title="Convidar profissional externo e gerar senha de acesso para a Sala de Reuniões"
              onClick={(e) => {
                e.stopPropagation();
                onOpenInviteModal();
              }}
            >
              🔑 Convidar
            </button>
          )}
          <button
            type="button"
            className={`${styles.winBtn} ${isGhost ? styles.winBtnActive : ''}`}
            title="Modo Fantasma (Transparência para ver a tabela atrás)"
            onClick={() => setIsGhost(!isGhost)}
          >
            👁️
          </button>
          <button
            type="button"
            className={`${styles.winBtn} ${isShaded ? styles.winBtnActive : ''}`}
            title="Minimizar para o rodapé do card direito"
            onClick={toggleShade}
          >
            ▁
          </button>
          <button
            type="button"
            className={`${styles.winBtn} ${isSplit ? styles.winBtnActive : ''}`}
            title="Ancorar na Coluna Direita"
            onClick={toggleSplit}
          >
            ◫
          </button>
          <button
            type="button"
            className={`${styles.winBtn} ${isMax ? styles.winBtnActive : ''}`}
            title="Maximizar para Reunião por Vídeo"
            onClick={toggleMax}
          >
            ⛶
          </button>
        </div>
      </div>

      {/* 2. TRAVA OBRIGATÓRIA DE CRIAÇÃO DE PAUTA */}
      {isPautaLocked && (
        <div className={styles.pautaLockBanner}>
          <div className={styles.lockTitle}>🔒 OBRIGATÓRIO: NOMEAR A PAUTA ANTES DE INICIAR</div>
          <div className={styles.lockDesc}>
            Para evitar conversas soltas sem organização, grave primeiro o{' '}
            <strong>Nome da Pauta / Assunto</strong>. Ele será registrado na lista de Pautas da
            Diretoria e liberará os anexos, o chat e a chamada de vídeo.
          </div>
          <div className={styles.lockInputRow}>
            <input
              type="text"
              className={styles.lockInput}
              value={newPautaTitle}
              onChange={(e) => setNewPautaTitle(e.target.value)}
              placeholder="Ex: Pauta #04 · Homologação Tabela Atacado B2B Dimona"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleConfirmNewPauta();
              }}
            />
            <button
              type="button"
              className={adminStyles.btnPrimary}
              onClick={handleConfirmNewPauta}
              disabled={savingPauta}
            >
              {savingPauta ? 'Gravando...' : 'Gravar Pauta & Liberar Sala'}
            </button>
            <button
              type="button"
              className={adminStyles.executiveHeaderBtn}
              onClick={() => setIsPautaLocked(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {/* MODO CINEMA 100% TELA COMPARTILHADA (OCUPA 100% DA TELA SEM OS 4 VÍDEOS E SEM O CHAT ROUBAREM ESPAÇO) */}
      {screenShareActive && (
        <div className={styles.screenShareFullOverlay}>
          <div className={styles.screenShareFullHeader}>
            <div className={styles.screenShareFullHeaderLeft}>
              <span>🖥️ <strong>TELA COMPARTILHADA AO VIVO</strong> · Pauta: {subject || 'Em Debate'}</span>
              <span className={styles.screenShareMicPill}>
                <span
                  className={styles.camAudioDot}
                  style={{
                    background: !micActive ? '#DC2626' : micLevel > 8 ? '#10B981' : '#6EE7B7',
                    boxShadow: micActive && micLevel > 8 ? '0 0 8px #10B981' : 'none',
                  }}
                />
                <span>
                  {!micActive ? 'MIC MUDO' : micLevel > 8 ? `VOZ (${micLevel}%)` : 'MIC ON'}
                </span>
              </span>
            </div>

            <div className={styles.screenShareFullHeaderRight}>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${
                  micActive ? adminStyles.executiveHeaderBtnActive : ''
                }`}
                style={{ padding: '5px 12px', fontSize: '11px' }}
                onClick={toggleRealMic}
              >
                🎙️ {micActive ? 'Mic ON' : 'Mic Mudo'}
              </button>
              <button
                type="button"
                className={styles.screenShareBackBtn}
                onClick={toggleRealScreenShare}
                title="Encerrar compartilhamento de tela e voltar para os 4 vídeos e chat"
              >
                ⬅ Voltar / Encerrar Compartilhamento
              </button>
            </div>
          </div>

          <div className={styles.screenShareFullStage}>
            <video
              ref={screenVideoRef}
              autoPlay
              playsInline
              muted
              disablePictureInPicture
              controlsList="nodownload nofullscreen noremoteplayback"
              className={styles.screenShareFullVideo}
            />
          </div>
        </div>
      )}

      {/* MODO CINEMA 100% TELA CHEIA AUTOMÁTICO PARA TODOS QUE RECEBEM TELA COMPARTILHADA DE OUTRO SÓCIO */}
      {!screenShareActive && remoteScreenPeer && !remoteScreenMinimized && (
        <div className={styles.screenShareFullOverlay}>
          <div className={styles.screenShareFullHeader}>
            <div className={styles.screenShareFullHeaderLeft}>
              <span>
                🖥️ <strong>{remoteScreenPeer.displayName.toUpperCase()} COMPARTILHANDO A TELA</strong> · Pauta:{' '}
                {subject || 'Em Debate'}
              </span>
              <span className={styles.screenShareMicPill}>
                <span
                  className={styles.camAudioDot}
                  style={{
                    background: !micActive ? '#DC2626' : micLevel > 8 ? '#10B981' : '#6EE7B7',
                    boxShadow: micActive && micLevel > 8 ? '0 0 8px #10B981' : 'none',
                  }}
                />
                <span>
                  {!micActive ? 'MIC MUDO' : micLevel > 8 ? `VOZ (${micLevel}%)` : 'MIC ON'}
                </span>
              </span>
            </div>

            <div className={styles.screenShareFullHeaderRight}>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${
                  micActive ? adminStyles.executiveHeaderBtnActive : ''
                }`}
                style={{ padding: '5px 12px', fontSize: '11px' }}
                onClick={toggleRealMic}
              >
                🎙️ {micActive ? 'Mic ON' : 'Mic Mudo'}
              </button>
              <button
                type="button"
                className={styles.screenShareBackBtn}
                onClick={() => setRemoteScreenMinimized(true)}
                title="Voltar para a grade de 4 vídeos e chat (mantendo a apresentação ativa)"
              >
                ⬇ Minimizar p/ 4 Vídeos
              </button>
            </div>
          </div>

          <div className={styles.screenShareFullStage}>
            <video
              ref={remoteScreenVideoRef}
              autoPlay
              playsInline
              muted
              disablePictureInPicture
              controlsList="nodownload nofullscreen noremoteplayback"
              className={styles.screenShareFullVideo}
            />
          </div>
        </div>
      )}

      {/* CORPO DA SALA */}
      <div
        className={`${styles.boardroomBodyWrapper} ${isPautaLocked ? styles.bodyLocked : ''}`}
      >
        {/* 3. SELETOR DE PAUTA ATIVA + BOTÕES DE PALCO */}
        <div className={styles.pautaSelectorStrip}>
          <div className={styles.pautaSelectGroup}>
            <strong style={{ fontSize: '10.5px', textTransform: 'uppercase' }}>📌 Pauta:</strong>
            <select
              className={styles.pautaDropdown}
              value={selectedPautaId}
              onChange={(e) => setSelectedPautaId(e.target.value)}
            >
              {pautas.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              className={adminStyles.executiveHeaderBtn}
              title="Criar Nova Pauta Obrigatória"
              onClick={() => {
                setIsPautaLocked(true);
                setNewPautaTitle('');
              }}
            >
              + Nova
            </button>
          </div>

          <div className={styles.stageModeGroup}>
            <button
              type="button"
              className={`${adminStyles.executiveHeaderBtn} ${
                stageMode === 'chat' ? adminStyles.executiveHeaderBtnActive : ''
              }`}
              onClick={() => setStageMode('chat')}
            >
              💬 Chat
            </button>
            <button
              type="button"
              className={`${adminStyles.executiveHeaderBtn} ${
                stageMode === 'hybrid' ? adminStyles.executiveHeaderBtnActive : ''
              }`}
              onClick={() => setStageMode('hybrid')}
            >
              📹 Vídeo ({totalParticipantsCount})
            </button>
          </div>
        </div>

        {/* 4. PALCO DE VÍDEO & COMPARTILHAMENTO DE TELA (WEBRTC 100% NATIVO AVA) */}
        {stageMode === 'hybrid' && (
          <div className={styles.videoStage}>
            <div className={styles.videoGrid4}>
              {PARTNERS_INFO.map((p) => {
                const isSelf = p.username === normalizedUser;
                const remotePeer = !isSelf
                  ? remotePeers.find((rp) => rp.username === p.username) || null
                  : null;
                const remoteHasVideo = Boolean(
                  remotePeer &&
                    remotePeer.stream &&
                    (remotePeer.camOn || remotePeer.screenOn) &&
                    remotePeer.stream.getVideoTracks().some((t) => t.readyState === 'live')
                );
                const isVoiceModulating = isSelf && micActive && micLevel > 8;
                return (
                  <div
                    key={p.username}
                    className={`${styles.camCard} ${
                      isSelf || remotePeer ? styles.camCardSpeaking : ''
                    } ${isVoiceModulating ? styles.camCardVoiceActive : ''}`}
                  >
                    {isSelf && camActive ? (
                      <video
                        ref={localVideoRef}
                        autoPlay
                        playsInline
                        muted
                        disablePictureInPicture
                        controlsList="nodownload nofullscreen noremoteplayback"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                          position: 'absolute',
                          inset: 0,
                          borderRadius: '2px',
                          pointerEvents: 'none',
                        }}
                      />
                    ) : !isSelf && remotePeer ? (
                      <>
                        <RemoteMediaView peer={remotePeer} />
                        {!remoteHasVideo && (
                          <>
                            <div className={styles.camInitials}>{p.initials}</div>
                            <div className={styles.camName}>{p.name}</div>
                            <div className={styles.camDept}>{p.dept}</div>
                          </>
                        )}
                      </>
                    ) : (
                      <>
                        <div className={styles.camInitials}>{p.initials}</div>
                        <div className={styles.camName}>
                          {p.name} {isSelf ? '(Você)' : ''}
                        </div>
                        <div className={styles.camDept}>{p.dept}</div>
                      </>
                    )}

                    {/* Sensor Visual de Áudio (VU Meter em Tempo Real no Rodapé do Card Próprio) */}
                    {isSelf && (
                      <div className={styles.camAudioBadge}>
                        <span
                          className={styles.camAudioDot}
                          style={{
                            background: !micActive
                              ? '#DC2626'
                              : micLevel > 8
                              ? '#10B981'
                              : '#6EE7B7',
                            boxShadow: isVoiceModulating ? '0 0 8px #10B981' : 'none',
                          }}
                        />
                        <span>
                          {!micActive
                            ? 'MIC MUDO'
                            : micLevel > 8
                            ? `VOZ (${micLevel}%)`
                            : 'MIC OK'}
                        </span>
                        {micActive && (
                          <div className={styles.vuMeterTrack} title={`Nível de Áudio: ${micLevel}%`}>
                            <div
                              className={styles.vuMeterFill}
                              style={{ width: `${Math.max(6, micLevel)}%` }}
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Badge de Status Ao Vivo do Sócio Remoto Conectado via WebRTC */}
                    {!isSelf && remotePeer && (
                      <div className={styles.camAudioBadge}>
                        <span
                          className={styles.camAudioDot}
                          style={{
                            background: remotePeer.micOn ? '#10B981' : '#F59E0B',
                            boxShadow: '0 0 8px #10B981',
                          }}
                        />
                        <span>
                          {p.name.toUpperCase()} ·{' '}
                          {remotePeer.screenOn
                            ? '🖥️ TELA'
                            : remoteHasVideo
                            ? 'AO VIVO'
                            : remotePeer.micOn
                            ? 'VOZ AO VIVO'
                            : 'CONECTADO'}
                        </span>
                        {remotePeer.screenOn && (
                          <button
                            type="button"
                            onClick={() => setRemoteScreenMinimized(false)}
                            style={{
                              marginLeft: '6px',
                              padding: '1px 6px',
                              fontSize: '10px',
                              fontWeight: 700,
                              background: '#DC2626',
                              color: '#FFF',
                              border: 'none',
                              borderRadius: '2px',
                              cursor: 'pointer',
                            }}
                            title="Expandir tela compartilhada em tela cheia"
                          >
                            ⛶ Tela Cheia
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {level2Guests.map((g) => (
                <div key={g.id} className={styles.camCard}>
                  <div className={styles.camInitials}>CT</div>
                  <div className={styles.camName}>🔑 {g.guest_name}</div>
                  <div className={styles.camDept}>Convidado Especial · Nível 2</div>
                </div>
              ))}
            </div>

            <div className={styles.videoToolbar}>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${styles.videoToolbarBtn} ${
                  micActive ? adminStyles.executiveHeaderBtnActive : ''
                }`}
                onClick={toggleRealMic}
                title="Ativar/Desativar Microfone Local (Sensor de Áudio em Tempo Real)"
              >
                <span>🎙️ {micActive ? 'Mic ON' : 'Mic Mudo'}</span>
                {micActive && (
                  <span className={styles.inlineVuBars} aria-hidden="true">
                    {[18, 35, 55, 75].map((threshold, idx) => {
                      const active = micLevel >= threshold;
                      return (
                        <span
                          key={idx}
                          className={`${styles.inlineVuBar} ${active ? styles.inlineVuBarActive : ''}`}
                          style={{ height: `${5 + idx * 3}px` }}
                        />
                      );
                    })}
                  </span>
                )}
              </button>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${styles.videoToolbarBtn} ${
                  camActive ? adminStyles.executiveHeaderBtnActive : ''
                }`}
                onClick={toggleRealCamera}
                title="Ligar/Desligar Câmera Local"
              >
                📹 {camActive ? 'Câmera ON' : 'Ligar Câmera'}
              </button>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${styles.videoToolbarBtn} ${
                  screenShareActive ? adminStyles.executiveHeaderBtnActive : ''
                }`}
                onClick={toggleRealScreenShare}
                title="Compartilhar Tela em Modo Tela Cheia 100%"
              >
                🖥️ {screenShareActive ? 'Parar Tela' : 'Compartilhar Tela'}
              </button>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${styles.videoToolbarBtn} ${
                  rtcLiveEnabled && rtcStatus === 'connected' ? adminStyles.executiveHeaderBtnActive : ''
                }`}
                onClick={() => setRtcLiveEnabled((prev) => !prev)}
                title="Conectar/Desconectar transmissão WebRTC Nativa AVA entre os 4 Sócios"
              >
                {rtcLiveEnabled
                  ? rtcStatus === 'connected'
                    ? `🟢 Sala Nativa (${1 + remotePeers.length} online)`
                    : '📡 Conectando Sala...'
                  : '📡 Entrar Ao Vivo'}
              </button>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${styles.videoToolbarBtn} ${
                  isMax ? adminStyles.executiveHeaderBtnActive : ''
                }`}
                onClick={toggleMax}
                title="Expandir Sala de Reuniões em Tela Cheia (100% do Monitor, cobrindo o topo)"
              >
                ⛶ {isMax ? 'Restaurar Meia Tela' : 'Tela Cheia (100%)'}
              </button>
              <button
                type="button"
                className={`${adminStyles.executiveHeaderBtn} ${styles.videoToolbarBtn}`}
                style={{ color: '#B91C1C', borderColor: '#B91C1C' }}
                onClick={() => {
                  if (camActive) toggleRealCamera();
                  if (screenShareActive) toggleRealScreenShare();
                  setStageMode('chat');
                }}
              >
                ✕ Sair Vídeo
              </button>
            </div>
          </div>
        )}

        {/* 5. LISTA DE MENSAGENS, DOCUMENTOS E AVISOS DO AGENTE PORTEIRO */}
        <div className={styles.messagesContainer}>
          {loadingMessages && messages.length === 0 ? (
            <div style={{ fontSize: '11.5px', color: '#3F3F46', textAlign: 'center', padding: '16px' }}>
              Carregando histórico e documentos da pauta...
            </div>
          ) : (
            messages.map((m) => {
              const isOwn = m.author_username.toLowerCase() === normalizedUser && !m.is_system_porteiro;
              const recList = Array.isArray(m.recipients) ? m.recipients : ['TODOS'];
              const destDisplay = recList.includes('TODOS')
                ? 'TODOS os Sócios'
                : recList.join(', ');

              if (m.is_system_porteiro) {
                return (
                  <div key={m.id} className={`${styles.msgBubble} ${styles.msgBubblePorteiro}`}>
                    <div className={styles.msgMeta}>
                      <span className={styles.msgAuthor}>{m.author_name}</span>
                      <span className={styles.msgTime}>{formatTime(m.created_at)}</span>
                    </div>
                    <div className={styles.msgBody}>{m.content}</div>
                  </div>
                );
              }

              return (
                <div
                  key={m.id}
                  className={`${styles.msgBubble} ${isOwn ? styles.msgBubbleOwn : ''}`}
                >
                  <div className={styles.msgMeta}>
                    <span className={styles.msgAuthor}>📤 DE: {m.author_name}</span>
                    <span className={styles.msgTime}>{formatTime(m.created_at)}</span>
                  </div>
                  <div className={styles.msgRecipientsLine}>
                    📥 <strong>PARA:</strong> {destDisplay}
                    {m.copy_sender ? ` · ☑️ Cópia p/ Remetente (${m.author_name.split(' ')[0]})` : ''}
                  </div>
                  <div className={styles.msgSubjectLine}>📌 Assunto: {m.subject}</div>
                  {m.content && <div className={styles.msgBody}>{m.content}</div>}

                  {m.attachment_name && (
                    <div className={styles.docAttachmentCard}>
                      <div className={styles.docTitle}>
                        📄 {m.attachment_name}{' '}
                        {m.attachment_size ? `(${formatBytes(m.attachment_size)})` : ''}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                        {m.attachment_url ? (
                          <a
                            href={m.attachment_url}
                            target="_blank"
                            rel="noreferrer"
                            className={adminStyles.executiveHeaderBtn}
                            style={{ textDecoration: 'none' }}
                          >
                            Baixar / Abrir
                          </a>
                        ) : (
                          <button
                            type="button"
                            className={adminStyles.executiveHeaderBtn}
                            onClick={() =>
                              alert(`Documento protocolado na pauta: ${m.attachment_name}`)
                            }
                          >
                            Baixar / Abrir
                          </button>
                        )}
                        <button
                          type="button"
                          className={adminStyles.executiveHeaderBtn}
                          onClick={() => handleConvocarDoAnexo(m.attachment_name!)}
                        >
                          🚨 Convocar Reunião
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* 6. COMPOSER COMPLETO COM ROTEAMENTO DE: REMETENTE (DEPTO) -> PARA: DESTINATÁRIO (DEPTO) */}
        <div className={styles.composerPanel}>
          {/* LINHA 1 DO ROTEAMENTO: DE (REMETENTE & SEU DEPARTAMENTO DE ORIGEM) */}
          <div className={styles.recipientsBar} style={{ borderBottom: '1px dashed rgba(0,0,0,0.12)', paddingBottom: '5px' }}>
            <div className={styles.recipientsLeft}>
              <span className={styles.recLabel}>📤 DE (Remetente · Depto):</span>
              {myOwnedDepts.length > 0 ? (
                myOwnedDepts.map((dept) => {
                  const active = senderDeptLabel === dept.label;
                  return (
                    <button
                      key={dept.code}
                      type="button"
                      className={`${styles.recPill} ${active ? styles.recPillSelected : ''}`}
                      onClick={() => setSenderDeptLabel(dept.label)}
                      title={`Assinar envio como ${dept.label}`}
                    >
                      {dept.shortPill}
                    </button>
                  );
                })
              ) : (
                <span className={`${styles.recPill} ${styles.recPillSelected}`}>
                  {senderDeptLabel}
                </span>
              )}
            </div>

            <label className={styles.copyMeCheck}>
              <input
                type="checkbox"
                checked={copyMe}
                onChange={(e) => setCopyMe(e.target.checked)}
              />
              <span>Arquivar cópia no meu Depto</span>
            </label>
          </div>

          {/* LINHA 2 DO ROTEAMENTO: PARA (DESTINATÁRIO & DEPARTAMENTO DE DESTINO 01 A 08) */}
          <div className={styles.recipientsBar}>
            <div className={styles.recipientsLeft}>
              <span className={styles.recLabel}>📥 PARA (Destinatário · Depto):</span>
              <button
                type="button"
                className={`${styles.recPill} ${
                  selectedRecipients.includes('TODOS') ? styles.recPillSelected : ''
                }`}
                onClick={() => handleToggleRecipient('TODOS')}
                title="Enviar para Todos os 4 Sócios e Todos os 8 Departamentos"
              >
                🏛️ TODOS (01 a 08)
              </button>

              {DEPARTMENTS_ROUTING.map((dept) => {
                const isSelected = selectedRecipients.includes(dept.label);
                return (
                  <button
                    key={dept.code}
                    type="button"
                    className={`${styles.recPill} ${isSelected ? styles.recPillSelected : ''}`}
                    onClick={() => handleToggleRecipient(dept.label)}
                    title={`Enviar para ${dept.label} (aparecerá na Caixa de Entrada de ${dept.path})`}
                  >
                    {dept.shortPill}
                  </button>
                );
              })}

              {level2Guests.map((g) => {
                const guestLabel = `${g.guest_name} (Convidado Nível 2)`;
                const isSelected = selectedRecipients.includes(guestLabel);
                return (
                  <button
                    key={g.id}
                    type="button"
                    className={`${styles.recPill} ${isSelected ? styles.recPillSelected : ''}`}
                    style={{ borderStyle: 'dashed' }}
                    onClick={() => handleToggleRecipient(guestLabel)}
                  >
                    🔑 {g.guest_name}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={styles.subjectRow} style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
            <input
              type="text"
              className={styles.subjectInput}
              style={{ flex: 1, minWidth: '180px' }}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Assunto obrigatório do Anexo / Mensagem..."
            />
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              <span className={styles.recLabel}>🔔 Alerta:</span>
              {(
                [
                  { id: 'NORMAL', label: '🟢 Normal' },
                  { id: 'IMPORTANTE', label: '🟡 Importante' },
                  { id: 'URGENTE', label: '🔴 Urgente' },
                ] as const
              ).map((prio) => (
                <button
                  key={prio.id}
                  type="button"
                  onClick={() => setMessagePriority(prio.id)}
                  className={`${styles.recPill} ${
                    messagePriority === prio.id ? styles.recPillSelected : ''
                  }`}
                  title={`Definir nível de alerta na Caixa Postal do destinatário como ${prio.label}`}
                >
                  {prio.label}
                </button>
              ))}
            </div>
          </div>

          {pickedFile && (
            <div className={styles.pendingFileBar} style={{ flexDirection: 'column', alignItems: 'stretch', gap: '6px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <span>
                  📎 {pickedFile.name} ({formatBytes(pickedFile.size)})
                </span>
                <button
                  type="button"
                  className={adminStyles.executiveHeaderBtn}
                  onClick={() => {
                    setPickedFile(null);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                >
                  ✕ Remover
                </button>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                <span className={styles.recLabel}>📁 Arquivar em:</span>
                {ARCHIVE_FOLDERS.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setArchiveFolder(folder.id)}
                    className={`${styles.recPill} ${
                      archiveFolder === folder.id ? styles.recPillSelected : ''
                    }`}
                  >
                    {folder.icon} {folder.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className={styles.inputActionRow}>
            <input
              ref={fileInputRef}
              type="file"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setPickedFile(f);
                  setArchiveFolder(detectArchiveFolder(f.name, subject, senderDeptLabel));
                }
              }}
            />
            <button
              type="button"
              className={adminStyles.executiveHeaderBtn}
              onClick={() => fileInputRef.current?.click()}
              title="Anexar Documento Corporativo (Jurídico, Fiscal, Planilha, Contrato)"
            >
              📎 Anexar Doc
            </button>
            <input
              type="text"
              className={styles.msgInput}
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              placeholder="Explique o documento, tire dúvidas sobre o voto ou responda aos sócios..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !sending) handleSend();
              }}
            />
            <button
              type="button"
              className={styles.sendArrowBtn}
              onClick={handleSend}
              disabled={sending}
              title="Enviar & Notificar Sócios (Enter)"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="6" y1="18" x2="18" y2="6"></line>
                <polyline points="9 6 18 6 18 15"></polyline>
              </svg>
            </button>
          </div>

          <div className={styles.footerHint}>
            <span>🤖 O Agente Porteiro avisa os sócios selecionados sobre cada anexo/assunto</span>
            <span>⟿ Arraste pelo topo · Redimensione pelo canto</span>
          </div>
        </div>
      </div>
    </aside>
    </>
  );
}
