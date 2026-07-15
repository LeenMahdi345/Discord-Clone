/**
 * ICE server configuration (research.md §3a). A public STUN server always
 * ships; a TURN relay is added when configured via environment variables so
 * participants behind symmetric NAT/restrictive firewalls can still connect.
 */
export function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [{ urls: "stun:stun.l.google.com:19302" }];

  const turnUrl = process.env.NEXT_PUBLIC_TURN_URL;
  if (turnUrl) {
    servers.push({
      urls: turnUrl,
      username: process.env.NEXT_PUBLIC_TURN_USERNAME,
      credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL,
    });
  }

  return servers;
}

export type SignalPayload =
  | { kind: "offer"; sdp: string }
  | { kind: "answer"; sdp: string }
  | { kind: "ice-candidate"; candidate: RTCIceCandidateInit };

export function serializeSignal(payload: SignalPayload): string {
  return JSON.stringify(payload);
}

export function parseSignal(payload: string): SignalPayload {
  return JSON.parse(payload) as SignalPayload;
}

export type CallMeshCallbacks = {
  sendSignal: (toUserId: string, payload: SignalPayload) => void;
  onRemoteStream: (userId: string, stream: MediaStream | null) => void;
};

/**
 * Full-mesh WebRTC peer-connection manager for a Call (research.md §3, §3b).
 * Owns one `RTCPeerConnection` per remote participant.
 *
 * Negotiation convention: the newly-joining participant always offers to
 * every participant already present; existing participants only ever answer
 * — this avoids the glare problem (both sides offering simultaneously)
 * without needing a tie-breaker.
 */
export class CallMesh {
  private readonly peers = new Map<string, RTCPeerConnection>();
  private localStream: MediaStream | null = null;
  private hasBootstrapped = false;
  // `getUserMedia()` is async; `reconcile()`/`handleSignal()` can otherwise
  // run before it resolves (e.g. the roster query resolving faster than
  // camera/mic permission grants), creating a peer connection with
  // `this.localStream` still null. The connection still negotiates and
  // reaches "connected" (ICE/DTLS don't require media), but with zero local
  // tracks ever added — so it "connects" while carrying no audio/video.
  // Every path that creates a peer connection must await this first.
  private startPromise: Promise<MediaStream> | null = null;

  constructor(
    private readonly selfUserId: string,
    private readonly callbacks: CallMeshCallbacks,
  ) {}

  async start(constraints: MediaStreamConstraints = { audio: true, video: true }): Promise<MediaStream> {
    this.startPromise = navigator.mediaDevices.getUserMedia(constraints).then((stream) => {
      this.localStream = stream;
      return stream;
    });
    return this.startPromise;
  }

  /** Resolves once local media is ready (or immediately if `start()` was
   * never called — tests/edge cases that construct a mesh without media). */
  private async ensureStarted(): Promise<void> {
    if (this.startPromise) {
      await this.startPromise;
    }
  }

  getLocalStream(): MediaStream | null {
    return this.localStream;
  }

  setMicEnabled(enabled: boolean) {
    this.localStream?.getAudioTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  setCameraEnabled(enabled: boolean) {
    this.localStream?.getVideoTracks().forEach((track) => {
      track.enabled = enabled;
    });
  }

  private createPeerConnection(remoteUserId: string): RTCPeerConnection {
    const pc = new RTCPeerConnection({ iceServers: getIceServers() });

    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        pc.addTrack(track, this.localStream);
      }
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.callbacks.sendSignal(remoteUserId, {
          kind: "ice-candidate",
          candidate: event.candidate.toJSON(),
        });
      }
    };

    pc.ontrack = (event) => {
      this.callbacks.onRemoteStream(remoteUserId, event.streams[0] ?? null);
    };

    pc.onconnectionstatechange = () => {
      if (["closed", "failed", "disconnected"].includes(pc.connectionState)) {
        this.callbacks.onRemoteStream(remoteUserId, null);
      }
    };

    this.peers.set(remoteUserId, pc);
    return pc;
  }

  private async offerTo(remoteUserId: string) {
    await this.ensureStarted();
    const pc = this.createPeerConnection(remoteUserId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    this.callbacks.sendSignal(remoteUserId, { kind: "offer", sdp: offer.sdp! });
  }

  private closePeer(remoteUserId: string) {
    const pc = this.peers.get(remoteUserId);
    if (pc) {
      pc.close();
      this.peers.delete(remoteUserId);
    }
    this.callbacks.onRemoteStream(remoteUserId, null);
  }

  /** Current `RTCPeerConnection.connectionState` per remote participant —
   * exposed so the UI (and smoke tests) can observe when the mesh actually
   * reaches "connected", not just that a roster entry exists. */
  getConnectionStates(): Record<string, RTCPeerConnectionState> {
    const states: Record<string, RTCPeerConnectionState> = {};
    for (const [userId, pc] of this.peers) {
      states[userId] = pc.connectionState;
    }
    return states;
  }

  /**
   * Diffs the current roster against active connections, and closes/removes
   * any connection for a participant no longer in the roster (every client
   * does this, on every update).
   *
   * Offering, however, is asymmetric by design (research.md §3b): only the
   * *first* call to `reconcile()` after this mesh starts — i.e. bootstrapping
   * against whoever is already in the call at the moment we join — offers to
   * roster members missing from the local map. On every later update, newly
   * arrived participants are left for THEM to offer to us (we were already in
   * their own bootstrap snapshot), and we only ever answer via
   * `handleSignal`. A client offering to every "missing" peer on every
   * update — including ones that appeared after us — would make both sides
   * of a later join offer each other simultaneously (glare).
   */
  reconcile(rosterUserIds: string[]) {
    const roster = new Set(rosterUserIds.filter((id) => id !== this.selfUserId));

    if (!this.hasBootstrapped) {
      this.hasBootstrapped = true;
      for (const userId of roster) {
        if (!this.peers.has(userId)) {
          void this.offerTo(userId);
        }
      }
    }

    for (const userId of Array.from(this.peers.keys())) {
      if (!roster.has(userId)) {
        this.closePeer(userId);
      }
    }
  }

  /** Handles an incoming signal from `fromUserId` — existing participants
   * only ever answer. Defensive against out-of-order/duplicate signals
   * (inherent to async, unordered delivery): a signal that doesn't match the
   * connection's current negotiation state is dropped rather than thrown,
   * since `RTCPeerConnection` throws on e.g. an answer applied twice. */
  async handleSignal(fromUserId: string, payload: SignalPayload) {
    // Ensures a peer connection created here (answering an incoming offer)
    // gets our local tracks added, same as `offerTo` — otherwise a fast
    // incoming offer (received before our own `getUserMedia()` resolves)
    // would produce an answer with no outgoing media.
    await this.ensureStarted();
    let pc = this.peers.get(fromUserId);

    if (payload.kind === "offer") {
      if (!pc) {
        pc = this.createPeerConnection(fromUserId);
      }
      if (pc.signalingState !== "stable") {
        // Glare: we also have a pending local offer to this peer. No
        // id-based tie-breaker (research.md §3b) — drop the incoming offer;
        // our own in-flight offer still completes normally.
        return;
      }
      await pc.setRemoteDescription({ type: "offer", sdp: payload.sdp });
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.callbacks.sendSignal(fromUserId, { kind: "answer", sdp: answer.sdp! });
    } else if (payload.kind === "answer") {
      if (pc?.signalingState === "have-local-offer") {
        await pc.setRemoteDescription({ type: "answer", sdp: payload.sdp });
      }
    } else if (payload.kind === "ice-candidate") {
      await pc?.addIceCandidate(payload.candidate).catch(() => {});
    }
  }

  /** Tears down every peer connection and stops local tracks. */
  stop() {
    for (const userId of Array.from(this.peers.keys())) {
      this.closePeer(userId);
    }
    this.localStream?.getTracks().forEach((track) => track.stop());
    this.localStream = null;
  }
}
