import { NextRequest, NextResponse } from 'next/server';

export interface RtcSignalEnvelope {
  id: string;
  fromPeerId: string;
  fromUsername: string;
  fromDisplayName: string;
  toPeerId: string;
  type: 'offer' | 'answer' | 'ice';
  payload: unknown;
  createdAt: number;
}

export interface RtcPeerState {
  peerId: string;
  username: string;
  displayName: string;
  camOn: boolean;
  micOn: boolean;
  screenOn: boolean;
  lastSeen: number;
  inbox: RtcSignalEnvelope[];
}

interface RtcRoomStore {
  rooms: Map<string, Map<string, RtcPeerState>>;
}

const PEER_TTL_MS = 18000;

function getStore(): RtcRoomStore {
  const g = globalThis as unknown as { __avaRtcStore?: RtcRoomStore };
  if (!g.__avaRtcStore) {
    g.__avaRtcStore = { rooms: new Map() };
  }
  return g.__avaRtcStore;
}

function pruneRoom(room: Map<string, RtcPeerState>) {
  const now = Date.now();
  for (const [peerId, peer] of room.entries()) {
    if (now - peer.lastSeen > PEER_TTL_MS) {
      room.delete(peerId);
    }
  }
}

function getRoom(roomId: string): Map<string, RtcPeerState> {
  const store = getStore();
  let room = store.rooms.get(roomId);
  if (!room) {
    room = new Map();
    store.rooms.set(roomId, room);
  }
  pruneRoom(room);
  return room;
}

function serializePeers(room: Map<string, RtcPeerState>) {
  return Array.from(room.values()).map((p) => ({
    peerId: p.peerId,
    username: p.username,
    displayName: p.displayName,
    camOn: p.camOn,
    micOn: p.micOn,
    screenOn: p.screenOn,
    lastSeen: p.lastSeen,
  }));
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const roomId = (searchParams.get('roomId') || 'default').trim();
  const peerId = (searchParams.get('peerId') || '').trim();

  if (!peerId) {
    return NextResponse.json({ error: 'peerId obrigatório' }, { status: 400 });
  }

  const room = getRoom(roomId);
  const me = room.get(peerId);
  let signals: RtcSignalEnvelope[] = [];

  if (me) {
    me.lastSeen = Date.now();
    signals = me.inbox.splice(0, me.inbox.length);
  }

  return NextResponse.json({
    ok: true,
    roomId,
    peers: serializePeers(room),
    signals,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body.action || '');
    const roomId = String(body.roomId || 'default').trim();
    const peerId = String(body.peerId || '').trim();

    if (!peerId) {
      return NextResponse.json({ error: 'peerId obrigatório' }, { status: 400 });
    }

    const room = getRoom(roomId);

    if (action === 'join' || action === 'update') {
      const existing = room.get(peerId);
      const username = String(body.username || existing?.username || 'armando').toLowerCase();
      const displayName = String(body.displayName || existing?.displayName || username);

      // Remove qualquer sessão fantasma antiga do mesmo usuário nesta sala (ex.: aba recarregada)
      for (const [otherId, otherPeer] of room.entries()) {
        if (otherId !== peerId && otherPeer.username === username && Date.now() - otherPeer.lastSeen > 5000) {
          room.delete(otherId);
        }
      }

      const nextState: RtcPeerState = {
        peerId,
        username,
        displayName,
        camOn: Boolean(body.camOn),
        micOn: body.micOn !== undefined ? Boolean(body.micOn) : true,
        screenOn: Boolean(body.screenOn),
        lastSeen: Date.now(),
        inbox: existing ? existing.inbox : [],
      };
      room.set(peerId, nextState);

      return NextResponse.json({
        ok: true,
        roomId,
        peers: serializePeers(room),
      });
    }

    if (action === 'signal') {
      const toPeerId = String(body.toPeerId || '').trim();
      const type = body.type as 'offer' | 'answer' | 'ice';
      const payload = body.payload;

      const sender = room.get(peerId);
      const target = room.get(toPeerId);

      if (sender) {
        sender.lastSeen = Date.now();
      }

      if (!target || !type || !payload) {
        return NextResponse.json({ ok: false, reason: 'target_not_found' });
      }

      target.inbox.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        fromPeerId: peerId,
        fromUsername: sender?.username || String(body.fromUsername || ''),
        fromDisplayName: sender?.displayName || String(body.fromDisplayName || ''),
        toPeerId,
        type,
        payload,
        createdAt: Date.now(),
      });

      // Evita acúmulo infinito na caixa
      if (target.inbox.length > 120) {
        target.inbox.splice(0, target.inbox.length - 120);
      }

      return NextResponse.json({ ok: true });
    }

    if (action === 'leave') {
      room.delete(peerId);
      return NextResponse.json({ ok: true, peers: serializePeers(room) });
    }

    return NextResponse.json({ error: 'Ação inválida' }, { status: 400 });
  } catch {
    return NextResponse.json({ error: 'Falha na sinalização WebRTC' }, { status: 500 });
  }
}
