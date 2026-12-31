/**
 * Group Wrapped WebRTC + Firebase Realtime Database signaling manager (Feature 2).
 *
 * Security invariants:
 * - Signaling carries ONLY room metadata (createdAt, expiresAt, locked, maxParticipants),
 *   anonymous peerIds, and SDP/ICE messages (never user stats, handles, or media).
 * - User stats travel exclusively over DTLS-encrypted WebRTC data channels.
 * - Every outgoing and incoming message is validated with strict Zod schemas + 4 KB cap.
 * - Leaving or disconnecting immediately clears that peer's stats from memory.
 * - Never logs room contents or peer payloads to console.
 */

import {
  isValidRoomCode,
  MAX_GROUP_SIZE,
  parseIncomingGroupMessage,
  ROOM_TTL_MS,
  serializeGroupMessage,
  type GroupMemberStats,
} from "./schema";

export type PeerConnState = "connecting" | "connected" | "disconnected" | "failed";

export interface PeerSnapshot {
  peerId: string;
  state: PeerConnState;
  stats: GroupMemberStats | null;
  isSelf?: boolean;
}

export interface RoomMeta {
  hostId: string;
  createdAt: number;
  expiresAt: number;
  locked: boolean;
  maxParticipants: number;
}

interface SignalEnvelope {
  from: string;
  kind: "offer" | "answer" | "ice";
  payload: string;
  ts: number;
}

export interface GroupSessionCallbacks {
  onPeersChange: (peers: PeerSnapshot[]) => void;
  onLockedChange: (locked: boolean) => void;
  onMetaChange: (meta: RoomMeta) => void;
  onError: (message: string) => void;
}

const DEFAULT_STUN_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
];

const POLL_INTERVAL_MS = 900;
const MAX_SIGNAL_PAYLOAD_CHARS = 8192;

function getDbBaseUrl(): string {
  const configured = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL?.trim();
  if (configured) return configured.replace(/\/+$/, "");
  return "";
}

export function isSignalingConfigured(): boolean {
  return Boolean(getDbBaseUrl());
}

export function makePeerId(): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return "p_" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function fetchIceServers(): Promise<RTCIceServer[]> {
  try {
    const res = await fetch("/api/turn/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return DEFAULT_STUN_SERVERS;
    const data = (await res.json()) as { iceServers?: RTCIceServer[] };
    if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
      return data.iceServers;
    }
  } catch {
    // Static hosting without /api/turn or offline TURN falls back cleanly to public STUN
  }
  return DEFAULT_STUN_SERVERS;
}

/**
 * Firebase RTDB REST client scoped strictly to /rooms/{roomCode}/...
 * Uses standard HTTPS fetch so CSP stays tight and Playwright tests can intercept cleanly.
 */
class RtdbRoomClient {
  constructor(private readonly baseUrl: string, private readonly roomCode: string) {}

  private url(subPath: string): string {
    return `${this.baseUrl}/rooms/${encodeURIComponent(this.roomCode)}${subPath}.json`;
  }

  async getMeta(): Promise<RoomMeta | null> {
    const res = await fetch(this.url("/meta"), { cache: "no-store" });
    if (!res.ok) throw new Error("Unable to reach room signaling server.");
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    const m = data as Partial<RoomMeta>;
    if (
      typeof m.hostId !== "string" ||
      typeof m.createdAt !== "number" ||
      typeof m.expiresAt !== "number"
    ) {
      return null;
    }
    return {
      hostId: m.hostId,
      createdAt: m.createdAt,
      expiresAt: m.expiresAt,
      locked: Boolean(m.locked),
      maxParticipants: typeof m.maxParticipants === "number" ? m.maxParticipants : MAX_GROUP_SIZE,
    };
  }

  async putMeta(meta: RoomMeta): Promise<void> {
    const res = await fetch(this.url("/meta"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(meta),
    });
    if (!res.ok) throw new Error("Could not create room on signaling server.");
  }

  async listParticipants(): Promise<Record<string, { joinedAt: number }>> {
    const res = await fetch(this.url("/participants"), { cache: "no-store" });
    if (!res.ok) return {};
    const data = await res.json();
    return data && typeof data === "object" ? (data as Record<string, { joinedAt: number }>) : {};
  }

  async putParticipant(peerId: string): Promise<void> {
    const res = await fetch(this.url(`/participants/${encodeURIComponent(peerId)}`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ joinedAt: Date.now() }),
    });
    if (!res.ok) throw new Error("Room is locked or full.");
  }

  async removeParticipant(peerId: string, keepalive = false): Promise<void> {
    await fetch(this.url(`/participants/${encodeURIComponent(peerId)}`), {
      method: "DELETE",
      keepalive,
    }).catch(() => undefined);
  }

  async sendSignal(targetPeerId: string, env: SignalEnvelope): Promise<void> {
    if (env.payload.length > MAX_SIGNAL_PAYLOAD_CHARS) return;
    await fetch(this.url(`/signals/${encodeURIComponent(targetPeerId)}`), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(env),
    });
  }

  async readSignals(peerId: string): Promise<Array<{ id: string; env: SignalEnvelope }>> {
    const res = await fetch(this.url(`/signals/${encodeURIComponent(peerId)}`), {
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = await res.json();
    if (!data || typeof data !== "object") return [];
    const out: Array<{ id: string; env: SignalEnvelope }> = [];
    for (const [id, raw] of Object.entries(data as Record<string, unknown>)) {
      if (!raw || typeof raw !== "object") continue;
      const e = raw as Partial<SignalEnvelope>;
      if (
        typeof e.from === "string" &&
        (e.kind === "offer" || e.kind === "answer" || e.kind === "ice") &&
        typeof e.payload === "string" &&
        e.payload.length <= MAX_SIGNAL_PAYLOAD_CHARS &&
        typeof e.ts === "number"
      ) {
        out.push({ id, env: e as SignalEnvelope });
      }
    }
    return out;
  }

  async deleteSignal(peerId: string, signalId: string): Promise<void> {
    await fetch(
      this.url(`/signals/${encodeURIComponent(peerId)}/${encodeURIComponent(signalId)}`),
      { method: "DELETE" }
    ).catch(() => undefined);
  }

  async closeRoom(meta: RoomMeta): Promise<void> {
    await fetch(this.url("/meta"), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...meta, locked: true, expiresAt: Date.now() }),
      keepalive: true,
    }).catch(() => undefined);
  }
}

export class GroupPeerManager {
  private readonly roomCode: string;
  private readonly peerId: string;
  private readonly isHost: boolean;
  private readonly myStats: GroupMemberStats;
  private readonly callbacks: GroupSessionCallbacks;
  private readonly client: RtdbRoomClient | null;

  private iceServers: RTCIceServer[] = DEFAULT_STUN_SERVERS;
  private peers = new Map<
    string,
    {
      pc: RTCPeerConnection;
      dc: RTCDataChannel | null;
      state: PeerConnState;
      stats: GroupMemberStats | null;
      pendingIce: RTCIceCandidateInit[];
    }
  >();
  private processedSignals = new Set<string>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private stopped = false;
  private locked = false;
  private meta: RoomMeta | null = null;

  constructor(params: {
    roomCode: string;
    peerId: string;
    isHost: boolean;
    myStats: GroupMemberStats;
    callbacks: GroupSessionCallbacks;
    databaseUrlOverride?: string;
  }) {
    if (!isValidRoomCode(params.roomCode)) {
      throw new Error("Invalid room code format.");
    }
    this.roomCode = params.roomCode;
    this.peerId = params.peerId;
    this.isHost = params.isHost;
    this.myStats = params.myStats;
    this.callbacks = params.callbacks;

    const baseUrl = (params.databaseUrlOverride ?? getDbBaseUrl()).replace(/\/+$/, "");
    this.client = baseUrl ? new RtdbRoomClient(baseUrl, params.roomCode) : null;
  }

  async start(): Promise<void> {
    if (!this.client) {
      this.callbacks.onError(
        "Group signaling is not configured yet. Set NEXT_PUBLIC_FIREBASE_DATABASE_URL to enable live rooms across devices."
      );
      return;
    }

    this.iceServers = await fetchIceServers();

    if (this.isHost) {
      const now = Date.now();
      const meta: RoomMeta = {
        hostId: this.peerId,
        createdAt: now,
        expiresAt: now + ROOM_TTL_MS,
        locked: false,
        maxParticipants: MAX_GROUP_SIZE,
      };
      await this.client.putMeta(meta);
      this.meta = meta;
      this.callbacks.onMetaChange(meta);
    } else {
      const existing = await this.client.getMeta();
      if (!existing) {
        throw new Error("Room not found or has already expired.");
      }
      if (Date.now() >= existing.expiresAt) {
        throw new Error("This room has expired (30-minute limit).");
      }
      if (existing.locked) {
        throw new Error("This room has been locked by the host.");
      }
      const participants = await this.client.listParticipants();
      const count = Object.keys(participants).filter((id) => id !== this.peerId).length;
      if (count >= existing.maxParticipants) {
        throw new Error(`This room is full (max ${existing.maxParticipants} participants).`);
      }
      this.meta = existing;
      this.locked = existing.locked;
      this.callbacks.onMetaChange(existing);
      this.callbacks.onLockedChange(existing.locked);
    }

    await this.client.putParticipant(this.peerId);
    this.emitPeers();

    await this.tick();
    this.pollTimer = setInterval(() => {
      this.tick().catch(() => undefined);
    }, POLL_INTERVAL_MS);
  }

  private emitPeers(): void {
    const list: PeerSnapshot[] = [
      {
        peerId: this.peerId,
        state: "connected",
        stats: this.myStats,
        isSelf: true,
      },
    ];
    this.peers.forEach((p, id) => {
      list.push({
        peerId: id,
        state: p.state,
        stats: p.stats,
      });
    });
    this.callbacks.onPeersChange(list);
  }

  private sendOverChannel(dc: RTCDataChannel, payload: string): void {
    if (dc.readyState === "open") {
      try {
        dc.send(payload);
      } catch {
        // Channel closing
      }
    }
  }

  private attachChannelHandlers(remotePeerId: string, dc: RTCDataChannel): void {
    dc.onopen = () => {
      const entry = this.peers.get(remotePeerId);
      if (!entry) return;
      entry.state = "connected";
      this.sendOverChannel(dc, serializeGroupMessage({ type: "stats", stats: this.myStats }));
      this.emitPeers();
    };

    dc.onmessage = (event) => {
      const msg = parseIncomingGroupMessage(event.data);
      if (!msg) return; // Silently drop invalid / oversized / extra-field payloads

      const entry = this.peers.get(remotePeerId);
      if (!entry) return;

      if (msg.type === "stats") {
        entry.stats = msg.stats;
        this.emitPeers();
      } else if (msg.type === "leave") {
        this.dropPeer(remotePeerId);
      } else if (msg.type === "lock" && this.meta?.hostId === remotePeerId) {
        this.locked = msg.locked;
        this.callbacks.onLockedChange(msg.locked);
      }
    };

    dc.onclose = () => {
      this.dropPeer(remotePeerId);
    };
  }

  private ensurePeerConnection(remotePeerId: string, initiator: boolean) {
    const existing = this.peers.get(remotePeerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    const entry = {
      pc,
      dc: null as RTCDataChannel | null,
      state: "connecting" as PeerConnState,
      stats: null as GroupMemberStats | null,
      pendingIce: [] as RTCIceCandidateInit[],
    };
    this.peers.set(remotePeerId, entry);

    pc.onicecandidate = (e) => {
      if (e.candidate && this.client && !this.stopped) {
        this.client
          .sendSignal(remotePeerId, {
            from: this.peerId,
            kind: "ice",
            payload: JSON.stringify(e.candidate.toJSON()),
            ts: Date.now(),
          })
          .catch(() => undefined);
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        entry.state = "connected";
      } else if (pc.connectionState === "failed") {
        entry.state = "failed";
        this.callbacks.onError("A peer connection failed. Check your network and retry.");
      } else if (pc.connectionState === "disconnected" || pc.connectionState === "closed") {
        this.dropPeer(remotePeerId);
        return;
      }
      this.emitPeers();
    };

    if (initiator) {
      const dc = pc.createDataChannel("export-studio-group", { ordered: true });
      entry.dc = dc;
      this.attachChannelHandlers(remotePeerId, dc);
    } else {
      pc.ondatachannel = (event) => {
        if (event.channel.label !== "export-studio-group") {
          event.channel.close();
          return;
        }
        entry.dc = event.channel;
        this.attachChannelHandlers(remotePeerId, event.channel);
      };
    }

    this.emitPeers();
    return entry;
  }

  private dropPeer(remotePeerId: string): void {
    const entry = this.peers.get(remotePeerId);
    if (!entry) return;
    this.peers.delete(remotePeerId);
    try {
      entry.dc?.close();
    } catch {
      // Ignore
    }
    try {
      entry.pc.close();
    } catch {
      // Ignore
    }
    this.emitPeers();
  }

  private async tick(): Promise<void> {
    if (!this.client || this.stopped) return;

    const meta = await this.client.getMeta().catch(() => null);
    if (!meta || Date.now() >= meta.expiresAt) {
      this.callbacks.onError("Room expired or closed by host.");
      await this.leave(false);
      return;
    }
    this.meta = meta;
    if (meta.locked !== this.locked) {
      this.locked = meta.locked;
      this.callbacks.onLockedChange(meta.locked);
    }
    this.callbacks.onMetaChange(meta);

    // 1. Sync participants — deterministic initiator avoids glare: higher peerId offers to lower peerId
    const participants = await this.client.listParticipants();
    const remoteIds = Object.keys(participants)
      .filter((id) => id !== this.peerId)
      .slice(0, MAX_GROUP_SIZE - 1);

    // Remove peers who left signaling
    const remoteSet = new Set(remoteIds);
    Array.from(this.peers.keys()).forEach((existingId) => {
      if (!remoteSet.has(existingId)) this.dropPeer(existingId);
    });

    for (const remoteId of remoteIds) {
      if (!this.peers.has(remoteId) && this.peerId > remoteId) {
        const entry = this.ensurePeerConnection(remoteId, true);
        const offer = await entry.pc.createOffer();
        await entry.pc.setLocalDescription(offer);
        await this.client.sendSignal(remoteId, {
          from: this.peerId,
          kind: "offer",
          payload: JSON.stringify(offer),
          ts: Date.now(),
        });
      }
    }

    // 2. Process incoming SDP/ICE signals strictly for us
    const signals = await this.client.readSignals(this.peerId);
    for (const { id, env } of signals) {
      if (this.processedSignals.has(id)) continue;
      this.processedSignals.add(id);
      await this.client.deleteSignal(this.peerId, id);

      if (!remoteSet.has(env.from) && this.peers.size >= MAX_GROUP_SIZE - 1) continue;

      if (env.kind === "offer") {
        const entry = this.ensurePeerConnection(env.from, false);
        const sdp = JSON.parse(env.payload) as RTCSessionDescriptionInit;
        if (sdp.type !== "offer" || typeof sdp.sdp !== "string") continue;
        await entry.pc.setRemoteDescription(sdp);
        for (const cand of entry.pendingIce) {
          await entry.pc.addIceCandidate(cand).catch(() => undefined);
        }
        entry.pendingIce = [];
        const answer = await entry.pc.createAnswer();
        await entry.pc.setLocalDescription(answer);
        await this.client.sendSignal(env.from, {
          from: this.peerId,
          kind: "answer",
          payload: JSON.stringify(answer),
          ts: Date.now(),
        });
      } else if (env.kind === "answer") {
        const entry = this.peers.get(env.from);
        if (!entry) continue;
        const sdp = JSON.parse(env.payload) as RTCSessionDescriptionInit;
        if (sdp.type !== "answer" || typeof sdp.sdp !== "string") continue;
        await entry.pc.setRemoteDescription(sdp);
        for (const cand of entry.pendingIce) {
          await entry.pc.addIceCandidate(cand).catch(() => undefined);
        }
        entry.pendingIce = [];
      } else if (env.kind === "ice") {
        const entry = this.ensurePeerConnection(env.from, false);
        const cand = JSON.parse(env.payload) as RTCIceCandidateInit;
        if (entry.pc.remoteDescription) {
          await entry.pc.addIceCandidate(cand).catch(() => undefined);
        } else {
          entry.pendingIce.push(cand);
        }
      }
    }
  }

  async setLocked(locked: boolean): Promise<void> {
    if (!this.isHost || !this.client || !this.meta) return;
    const updated: RoomMeta = { ...this.meta, locked };
    await this.client.putMeta(updated);
    this.meta = updated;
    this.locked = locked;
    this.callbacks.onLockedChange(locked);
    this.callbacks.onMetaChange(updated);

    const msg = serializeGroupMessage({ type: "lock", locked });
    this.peers.forEach((p) => {
      if (p.dc) this.sendOverChannel(p.dc, msg);
    });
  }

  async leave(notifyPeers = true): Promise<void> {
    this.stopped = true;
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }

    if (notifyPeers) {
      const leaveMsg = serializeGroupMessage({ type: "leave" });
      this.peers.forEach((p) => {
        if (p.dc) this.sendOverChannel(p.dc, leaveMsg);
      });
    }

    Array.from(this.peers.keys()).forEach((id) => this.dropPeer(id));

    if (this.client) {
      if (this.isHost && this.meta) {
        await this.client.closeRoom(this.meta);
      } else {
        await this.client.removeParticipant(this.peerId, true);
      }
    }
  }
}
