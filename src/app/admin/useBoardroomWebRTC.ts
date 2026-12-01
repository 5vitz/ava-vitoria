'use client';

import { useState, useEffect, useRef, useCallback } from 'react';

export interface RemoteRtcPeer {
  peerId: string;
  username: string;
  displayName: string;
  camOn: boolean;
  micOn: boolean;
  screenOn: boolean;
  connectionState: string;
  stream: MediaStream | null;
}

interface SignalEnvelope {
  id: string;
  fromPeerId: string;
  fromUsername: string;
  fromDisplayName: string;
  toPeerId: string;
  type: 'offer' | 'answer' | 'ice';
  payload: unknown;
}

interface ServerPeerInfo {
  peerId: string;
  username: string;
  displayName: string;
  camOn: boolean;
  micOn: boolean;
  screenOn: boolean;
}

interface UseBoardroomWebRTCArgs {
  enabled: boolean;
  roomId: string;
  username: string;
  displayName: string;
  micActive: boolean;
  camActive: boolean;
  screenShareActive: boolean;
  getLocalMediaStreams: () => {
    audioStream: MediaStream | null;
    videoStream: MediaStream | null;
    screenStream: MediaStream | null;
  };
}

function buildIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ];

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USER || undefined,
      credential: process.env.NEXT_PUBLIC_TURN_PASS || undefined,
    });
  }
  return servers;
}

export function useBoardroomWebRTC({
  enabled,
  roomId,
  username,
  displayName,
  micActive,
  camActive,
  screenShareActive,
  getLocalMediaStreams,
}: UseBoardroomWebRTCArgs) {
  const [rtcStatus, setRtcStatus] = useState<'idle' | 'connecting' | 'connected'>('idle');
  const [remotePeers, setRemotePeers] = useState<RemoteRtcPeer[]>([]);

  const peerIdRef = useRef<string>('');
  const pcsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());
  const peerMetaRef = useRef<Map<string, ServerPeerInfo>>(new Map());
  const makingOfferRef = useRef<Set<string>>(new Set());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  const getLocalTracks = useCallback((): MediaStreamTrack[] => {
    const { audioStream, videoStream, screenStream } = getLocalMediaStreams();
    const tracks: MediaStreamTrack[] = [];

    // Prioriza tela compartilhada quando ativa; senão câmera local
    const activeVideoSource = screenStream || videoStream;
    if (activeVideoSource) {
      const vTrack = activeVideoSource.getVideoTracks().find((t) => t.readyState === 'live');
      if (vTrack) tracks.push(vTrack);
    }

    // Áudio do microfone (ou da câmera se houver)
    const activeAudioSource = audioStream || videoStream;
    if (activeAudioSource) {
      const aTrack = activeAudioSource.getAudioTracks().find((t) => t.readyState === 'live');
      if (aTrack) tracks.push(aTrack);
    }

    return tracks;
  }, [getLocalMediaStreams]);

  const rebuildRemoteList = useCallback(() => {
    const list: RemoteRtcPeer[] = [];
    for (const [pid, meta] of peerMetaRef.current.entries()) {
      const pc = pcsRef.current.get(pid);
      const stream = remoteStreamsRef.current.get(pid) || null;
      list.push({
        peerId: pid,
        username: meta.username,
        displayName: meta.displayName,
        camOn: meta.camOn,
        micOn: meta.micOn,
        screenOn: meta.screenOn,
        connectionState: pc?.connectionState || 'connecting',
        stream,
      });
    }
    setRemotePeers(list);
  }, []);

  const sendSignal = useCallback(
    async (toPeerId: string, type: 'offer' | 'answer' | 'ice', payload: unknown) => {
      if (!peerIdRef.current || !roomId) return;
      try {
        await fetch('/api/admin/boardroom/rtc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'signal',
            roomId,
            peerId: peerIdRef.current,
            fromUsername: username,
            fromDisplayName: displayName,
            toPeerId,
            type,
            payload,
          }),
        });
      } catch {
        // Silencioso
      }
    },
    [roomId, username, displayName]
  );

  const closePeer = useCallback(
    (remotePeerId: string) => {
      const pc = pcsRef.current.get(remotePeerId);
      if (pc) {
        try {
          pc.close();
        } catch {
          // ignore
        }
        pcsRef.current.delete(remotePeerId);
      }
      remoteStreamsRef.current.delete(remotePeerId);
      peerMetaRef.current.delete(remotePeerId);
      pendingIceRef.current.delete(remotePeerId);
      makingOfferRef.current.delete(remotePeerId);
      rebuildRemoteList();
    },
    [rebuildRemoteList]
  );

  const attachTracksToPc = useCallback(
    (pc: RTCPeerConnection) => {
      const desiredTracks = getLocalTracks();
      const senders = pc.getSenders();

      const desiredVideo = desiredTracks.find((t) => t.kind === 'video') || null;
      const desiredAudio = desiredTracks.find((t) => t.kind === 'audio') || null;

      let changed = false;

      // Vídeo
      const videoSender = senders.find((s) => s.track?.kind === 'video');
      if (desiredVideo) {
        if (videoSender) {
          if (videoSender.track !== desiredVideo) {
            videoSender.replaceTrack(desiredVideo).catch(() => {});
          }
        } else {
          pc.addTrack(desiredVideo, new MediaStream([desiredVideo]));
          changed = true;
        }
      } else if (videoSender && videoSender.track) {
        try {
          pc.removeTrack(videoSender);
          changed = true;
        } catch {
          // ignore
        }
      }

      // Áudio
      const audioSender = senders.find((s) => s.track?.kind === 'audio');
      if (desiredAudio) {
        if (audioSender) {
          if (audioSender.track !== desiredAudio) {
            audioSender.replaceTrack(desiredAudio).catch(() => {});
          }
        } else {
          pc.addTrack(desiredAudio, new MediaStream([desiredAudio]));
          changed = true;
        }
      }

      return changed;
    },
    [getLocalTracks]
  );

  const createOfferForPeer = useCallback(
    async (remotePeerId: string, pc: RTCPeerConnection) => {
      if (makingOfferRef.current.has(remotePeerId)) return;
      makingOfferRef.current.add(remotePeerId);
      try {
        // Garante que mesmo sem câmera/mic locais possamos receber vídeo/áudio do outro sócio
        if (pc.getTransceivers().length === 0) {
          pc.addTransceiver('video', { direction: 'recvonly' });
          pc.addTransceiver('audio', { direction: 'recvonly' });
        }
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: true,
        });
        await pc.setLocalDescription(offer);
        await sendSignal(remotePeerId, 'offer', pc.localDescription);
      } catch {
        // Silencioso
      } finally {
        makingOfferRef.current.delete(remotePeerId);
      }
    },
    [sendSignal]
  );

  const ensurePeerConnection = useCallback(
    (remotePeerId: string): RTCPeerConnection => {
      const existing = pcsRef.current.get(remotePeerId);
      if (existing) return existing;

      const pc = new RTCPeerConnection({ iceServers: buildIceServers() });
      pcsRef.current.set(remotePeerId, pc);

      const remoteStream = new MediaStream();
      remoteStreamsRef.current.set(remotePeerId, remoteStream);

      attachTracksToPc(pc);

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          sendSignal(remotePeerId, 'ice', ev.candidate.toJSON());
        }
      };

      pc.ontrack = (ev) => {
        const stream = remoteStreamsRef.current.get(remotePeerId) || new MediaStream();
        if (ev.streams && ev.streams[0]) {
          ev.streams[0].getTracks().forEach((t) => {
            if (!stream.getTracks().some((existingT) => existingT.id === t.id)) {
              stream.addTrack(t);
            }
          });
        } else if (ev.track) {
          if (!stream.getTracks().some((existingT) => existingT.id === ev.track.id)) {
            stream.addTrack(ev.track);
          }
        }
        remoteStreamsRef.current.set(remotePeerId, stream);
        rebuildRemoteList();
      };

      pc.onconnectionstatechange = () => {
        rebuildRemoteList();
        if (pc.connectionState === 'failed') {
          pc.restartIce?.();
        }
      };

      return pc;
    },
    [attachTracksToPc, sendSignal, rebuildRemoteList]
  );

  const handleSignal = useCallback(
    async (sig: SignalEnvelope) => {
      const fromId = sig.fromPeerId;
      if (!fromId || fromId === peerIdRef.current) return;

      const pc = ensurePeerConnection(fromId);

      try {
        if (sig.type === 'offer') {
          const desc = new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit);
          if (pc.signalingState !== 'stable') {
            await Promise.all([
              pc.setLocalDescription({ type: 'rollback' }),
              pc.setRemoteDescription(desc),
            ]).catch(async () => {
              await pc.setRemoteDescription(desc);
            });
          } else {
            await pc.setRemoteDescription(desc);
          }

          attachTracksToPc(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal(fromId, 'answer', pc.localDescription);

          const queued = pendingIceRef.current.get(fromId) || [];
          pendingIceRef.current.delete(fromId);
          for (const c of queued) {
            await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
          }
        } else if (sig.type === 'answer') {
          const desc = new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit);
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(desc);
            const queued = pendingIceRef.current.get(fromId) || [];
            pendingIceRef.current.delete(fromId);
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
          }
        } else if (sig.type === 'ice') {
          const cand = sig.payload as RTCIceCandidateInit;
          if (pc.remoteDescription && pc.remoteDescription.type) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          } else {
            const list = pendingIceRef.current.get(fromId) || [];
            list.push(cand);
            pendingIceRef.current.set(fromId, list);
          }
        }
      } catch {
        // Silencioso
      }
    },
    [ensurePeerConnection, attachTracksToPc, sendSignal]
  );

  // Sincroniza trilhas locais sempre que câmera, microfone ou tela compartilhada mudar
  const syncLocalMedia = useCallback(async () => {
    if (!enabled || !peerIdRef.current || !roomId) return;

    // Atualiza metadados na sala
    fetch('/api/admin/boardroom/rtc', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update',
        roomId,
        peerId: peerIdRef.current,
        username,
        displayName,
        camOn: camActive,
        micOn: micActive,
        screenOn: screenShareActive,
      }),
    }).catch(() => {});

    for (const [remotePeerId, pc] of pcsRef.current.entries()) {
      const needsRenegotiation = attachTracksToPc(pc);
      if (needsRenegotiation && pc.signalingState === 'stable') {
        await createOfferForPeer(remotePeerId, pc);
      }
    }
  }, [enabled, roomId, username, displayName, camActive, micActive, screenShareActive, attachTracksToPc, createOfferForPeer]);

  useEffect(() => {
    if (enabled && rtcStatus === 'connected') {
      const timer = setTimeout(() => {
        syncLocalMedia();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [enabled, rtcStatus, camActive, micActive, screenShareActive, syncLocalMedia]);

  // Ciclo de vida da sala WebRTC (Join + Polling 1.2s + Leave)
  useEffect(() => {
    if (!enabled || !roomId) {
      for (const pid of Array.from(pcsRef.current.keys())) {
        closePeer(pid);
      }
      setRtcStatus('idle');
      return;
    }

    let cancelled = false;
    const myPeerId = `${username}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    peerIdRef.current = myPeerId;
    setRtcStatus('connecting');

    const syncPeersList = async (serverPeers: ServerPeerInfo[]) => {
      const activeRemoteIds = new Set<string>();

      for (const sp of serverPeers) {
        if (sp.peerId === myPeerId) continue;
        activeRemoteIds.add(sp.peerId);
        peerMetaRef.current.set(sp.peerId, sp);

        const alreadyHasPc = pcsRef.current.has(sp.peerId);
        const pc = ensurePeerConnection(sp.peerId);

        // Regra determinística sem colisão: peerId lexicograficamente maior envia o offer inicial
        if (!alreadyHasPc && myPeerId > sp.peerId) {
          await createOfferForPeer(sp.peerId, pc);
        }
      }

      // Remove peers que saíram da sala
      for (const existingId of Array.from(peerMetaRef.current.keys())) {
        if (!activeRemoteIds.has(existingId)) {
          closePeer(existingId);
        }
      }

      rebuildRemoteList();
    };

    const joinRoom = async () => {
      try {
        const res = await fetch('/api/admin/boardroom/rtc', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'join',
            roomId,
            peerId: myPeerId,
            username,
            displayName,
            camOn: camActive,
            micOn: micActive,
            screenOn: screenShareActive,
          }),
        });
        if (!cancelled && res.ok) {
          const data = await res.json();
          setRtcStatus('connected');
          if (Array.isArray(data.peers)) {
            await syncPeersList(data.peers);
          }
        }
      } catch {
        if (!cancelled) setRtcStatus('idle');
      }
    };

    joinRoom();

    const pollInterval = setInterval(async () => {
      if (cancelled || !peerIdRef.current) return;
      try {
        const res = await fetch(
          `/api/admin/boardroom/rtc?roomId=${encodeURIComponent(roomId)}&peerId=${encodeURIComponent(myPeerId)}`
        );
        if (!res.ok || cancelled) return;
        const data = await res.json();
        if (Array.isArray(data.peers)) {
          await syncPeersList(data.peers);
        }
        if (Array.isArray(data.signals)) {
          for (const sig of data.signals) {
            await handleSignal(sig);
          }
        }
      } catch {
        // Silencioso
      }
    }, 1200);

    const handleBeforeUnload = () => {
      navigator.sendBeacon?.(
        '/api/admin/boardroom/rtc',
        new Blob([JSON.stringify({ action: 'leave', roomId, peerId: myPeerId })], {
          type: 'application/json',
        })
      );
    };
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      cancelled = true;
      clearInterval(pollInterval);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      fetch('/api/admin/boardroom/rtc', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'leave', roomId, peerId: myPeerId }),
      }).catch(() => {});
      for (const pid of Array.from(pcsRef.current.keys())) {
        closePeer(pid);
      }
      peerIdRef.current = '';
      setRtcStatus('idle');
    };
  }, [enabled, roomId, username, displayName, ensurePeerConnection, createOfferForPeer, handleSignal, closePeer, rebuildRemoteList]);

  return {
    rtcStatus,
    remotePeers,
    syncLocalMedia,
  };
}
