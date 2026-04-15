<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { push } from 'svelte-spa-router';
  import { getAuth } from '../lib/stores/auth.svelte';
  import { api } from '../lib/api/client';
  import { createPeerConnection, getLocalStream } from '../lib/webrtc/peer';
  import { io, type Socket } from 'socket.io-client';
  import AudioVisualizer from '../lib/components/AudioVisualizer.svelte';

  let { params } = $props<{ params: { id: string } }>();

  const auth = getAuth();
  const isVoiceMode = new URLSearchParams(window.location.hash.split('?')[1] || '').get('mode') === 'voice';

  type VisualizerMode = 'waveform' | 'bars' | 'circular';

  let localStream = $state<MediaStream | null>(null);
  let remoteStreams = $state<Map<string, MediaStream>>(new Map());
  let peerConnections = new Map<string, RTCPeerConnection>();
  let messages = $state<any[]>([]);
  let messageInput = $state('');
  let audioEnabled = $state(true);
  let videoEnabled = $state(!isVoiceMode);
  let screenSharing = $state(false);
  let screenStream = $state<MediaStream | null>(null);
  let visualizerMode = $state<VisualizerMode>('bars');
  let signalingSocket: Socket | null = null;
  let chatSocket: Socket | null = null;

  function setStream(node: HTMLVideoElement, stream: MediaStream) {
    node.srcObject = stream;
    return {
      update(newStream: MediaStream) { node.srcObject = newStream; },
      destroy() { node.srcObject = null; },
    };
  }

  onMount(async () => {
    if (!auth.isLoggedIn) { push('/login'); return; }
    const token = localStorage.getItem('accessToken')!;
    const roomId = params.id;

    try { localStream = await getLocalStream(!isVoiceMode, true); }
    catch { localStream = await getLocalStream(false, true); }

    try { await api.joinRoom(roomId); } catch {}

    signalingSocket = io('http://localhost:3000/signaling', { auth: { token } });

    signalingSocket.on('connect', () => {
      signalingSocket!.emit('join-room', { roomId }, async (res: any) => {
        for (const peerId of res.peers) await createOffer(peerId);
      });
    });

    signalingSocket.on('offer', async (data: any) => {
      const pc = setupPeerConnection(data.peerId);
      await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      signalingSocket!.emit('answer', { targetPeerId: data.peerId, sdp: answer });
    });

    signalingSocket.on('answer', async (data: any) => {
      const pc = peerConnections.get(data.peerId);
      if (pc) await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
    });

    signalingSocket.on('ice-candidate', async (data: any) => {
      const pc = peerConnections.get(data.peerId);
      if (pc && data.candidate) await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
    });

    signalingSocket.on('peer-left', (data: any) => {
      peerConnections.get(data.peerId)?.close();
      peerConnections.delete(data.peerId);
      if (remoteStreams.has(data.peerId)) {
        remoteStreams.delete(data.peerId);
        remoteStreams = new Map(remoteStreams);
      }
    });

    chatSocket = io('http://localhost:3000/chat', { auth: { token } });
    chatSocket.on('connect', () => {
      chatSocket!.emit('join-chat', { roomId }, (res: any) => {
        if (res.messages) messages = res.messages;
      });
    });
    chatSocket.on('new-message', (msg: any) => { messages = [...messages, msg]; });
  });

  onDestroy(() => {
    screenStream?.getTracks().forEach(t => t.stop());
    localStream?.getTracks().forEach(t => t.stop());
    peerConnections.forEach(pc => pc.close());
    signalingSocket?.disconnect();
    chatSocket?.disconnect();
  });

  function setupPeerConnection(peerId: string) {
    const pc = createPeerConnection(
      (stream) => { remoteStreams.set(peerId, stream); remoteStreams = new Map(remoteStreams); },
      (candidate) => { signalingSocket!.emit('ice-candidate', { targetPeerId: peerId, candidate }); },
    );
    if (localStream) localStream.getTracks().forEach(t => pc.addTrack(t, localStream!));
    peerConnections.set(peerId, pc);
    return pc;
  }

  async function createOffer(peerId: string) {
    const pc = setupPeerConnection(peerId);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    signalingSocket!.emit('offer', { targetPeerId: peerId, sdp: offer });
  }

  function toggleAudio() {
    localStream?.getAudioTracks().forEach(t => t.enabled = !t.enabled);
    audioEnabled = !audioEnabled;
  }

  function toggleVideo() {
    localStream?.getVideoTracks().forEach(t => t.enabled = !t.enabled);
    videoEnabled = !videoEnabled;
  }

  async function toggleScreenShare() {
    if (screenSharing) {
      stopScreenShare();
      return;
    }

    try {
      screenStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const screenTrack = screenStream.getVideoTracks()[0];

      peerConnections.forEach((pc) => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack);
      });

      screenSharing = true;
      signalingSocket?.emit('media-toggle', { roomId: params.id, screenShare: true });

      screenTrack.onended = () => stopScreenShare();
    } catch {
      // 사용자가 화면 선택을 취소한 경우
    }
  }

  function stopScreenShare() {
    if (!screenStream) return;

    screenStream.getTracks().forEach(t => t.stop());
    screenStream = null;

    const cameraTrack = localStream?.getVideoTracks()[0];
    if (cameraTrack) {
      peerConnections.forEach((pc) => {
        const sender = pc.getSenders().find(s => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(cameraTrack);
      });
    }

    screenSharing = false;
    signalingSocket?.emit('media-toggle', { roomId: params.id, screenShare: false });
  }

  function sendMessage() {
    if (!messageInput.trim()) return;
    chatSocket?.emit('send-message', { roomId: params.id, content: messageInput });
    messageInput = '';
  }

  async function leaveRoom() {
    try { await api.leaveRoom(params.id); } catch {}
    push('/lobby');
  }
</script>

<div class="room-layout">
  <!-- Stage -->
  <div class="stage">
    {#if isVoiceMode}
      <div class="vis-selector">
        {#each ['bars', 'waveform', 'circular'] as m}
          <button class:active={visualizerMode === m} onclick={() => visualizerMode = m as VisualizerMode}>
            {m === 'bars' ? 'Bars' : m === 'waveform' ? 'Wave' : 'Circular'}
          </button>
        {/each}
      </div>
      <div class="vis-grid">
        <div class="vis-tile">
          <AudioVisualizer stream={localStream} mode={visualizerMode} width={400} height={200} color="#6264a7" label="{auth.user?.nickname} (나)" />
        </div>
        {#each [...remoteStreams.entries()] as [peerId, stream]}
          <div class="vis-tile">
            <AudioVisualizer {stream} mode={visualizerMode} width={400} height={200} color="#7fba7a" label="Peer" />
          </div>
        {/each}
      </div>
    {:else}
      <div class="video-grid">
        <div class="video-tile" class:local={!screenSharing}>
          {#if screenSharing && screenStream}
            <video autoplay muted playsinline use:setStream={screenStream}></video>
          {:else if localStream}
            <video autoplay muted playsinline use:setStream={localStream}></video>
          {/if}
          <span class="tile-name">{auth.user?.nickname} {screenSharing ? '(화면 공유 중)' : '(나)'}</span>
        </div>
        {#each [...remoteStreams.entries()] as [peerId, stream]}
          <div class="video-tile">
            <video autoplay playsinline use:setStream={stream}></video>
            <span class="tile-name">Peer</span>
          </div>
        {/each}
      </div>
    {/if}

    <!-- Control Bar -->
    <div class="control-bar">
      <div class="control-group">
        <button class="ctrl-btn" class:off={!audioEnabled} onclick={toggleAudio} title={audioEnabled ? '마이크 끄기' : '마이크 켜기'}>
          {#if audioEnabled}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm-1 1.93c-3.94-.49-7-3.85-7-7.93h2c0 3.31 2.69 6 6 6s6-2.69 6-6h2c0 4.08-3.06 7.44-7 7.93V19h3v2H9v-2h3v-3.07z"/></svg>
          {:else}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M19 11h-1.7c0 .74-.16 1.43-.43 2.05l1.23 1.23c.56-.98.9-2.09.9-3.28zm-4.02.17c0-.06.02-.11.02-.17V5c0-1.66-1.34-3-3-3S9 3.34 9 5v.18l5.98 5.99zM4.27 3L3 4.27l6.01 6.01V11c0 1.66 1.33 3 2.99 3 .22 0 .44-.03.65-.08l1.66 1.66c-.71.33-1.5.52-2.31.52-2.76 0-5.3-2.1-5.3-5.1H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c.91-.13 1.77-.45 2.55-.9l4.17 4.18L21 19.73 4.27 3z"/></svg>
          {/if}
        </button>
        {#if !isVoiceMode}
          <button class="ctrl-btn" class:off={!videoEnabled} onclick={toggleVideo} title={videoEnabled ? '카메라 끄기' : '카메라 켜기'}>
            {#if videoEnabled}
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>
            {:else}
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M21 6.5l-4 4V7c0-.55-.45-1-1-1H9.82L21 17.18V6.5zM3.27 2L2 3.27 4.73 6H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.21 0 .39-.08.55-.18L19.73 21 21 19.73 3.27 2z"/></svg>
            {/if}
          </button>
        {/if}
        {#if !isVoiceMode}
          <button class="ctrl-btn" class:sharing={screenSharing} onclick={toggleScreenShare} title={screenSharing ? '공유 중지' : '화면 공유'}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M20 18c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2H4c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2H0v2h24v-2h-4zM4 6h16v10H4V6z"/></svg>
          </button>
        {/if}
      </div>
      <button class="ctrl-btn leave" onclick={leaveRoom} title="나가기">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 9c-1.6 0-3.15.25-4.6.72v3.1c0 .39-.23.74-.56.9-.98.49-1.87 1.12-2.66 1.85-.18.18-.43.28-.7.28-.28 0-.53-.11-.71-.29L.29 13.08a.956.956 0 0 1 0-1.36C3.36 8.78 7.44 7 12 7s8.64 1.78 11.71 4.72c.38.37.38.98 0 1.36l-2.48 2.48c-.18.18-.43.29-.71.29-.27 0-.52-.11-.7-.28a11.27 11.27 0 0 0-2.67-1.85.996.996 0 0 1-.56-.9v-3.1C15.15 9.25 13.6 9 12 9z"/></svg>
        <span>나가기</span>
      </button>
    </div>
  </div>

  <!-- Chat Panel -->
  <div class="chat-panel">
    <div class="chat-header">
      <span>모임 채팅</span>
    </div>
    <div class="chat-messages">
      {#each messages as msg}
        <div class="chat-msg">
          <div class="msg-avatar">{msg.nickname?.charAt(0).toUpperCase()}</div>
          <div class="msg-body">
            <span class="msg-author">{msg.nickname}</span>
            <span class="msg-text">{msg.content}</span>
          </div>
        </div>
      {/each}
    </div>
    <form class="chat-input" onsubmit={(e) => { e.preventDefault(); sendMessage(); }}>
      <input bind:value={messageInput} placeholder="메시지 입력..." />
      <button type="submit" disabled={!messageInput.trim()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>
      </button>
    </form>
  </div>
</div>

<style>
  .room-layout {
    display: grid;
    grid-template-columns: 1fr 320px;
    height: calc(100vh - 48px);
    background: var(--teams-bg);
  }

  /* Stage */
  .stage {
    display: flex;
    flex-direction: column;
    background: #1b1a1f;
    position: relative;
  }

  .vis-selector {
    display: flex;
    gap: 4px;
    padding: 12px 16px 0;
  }

  .vis-selector button {
    padding: 4px 12px;
    border-radius: 14px;
    border: 1px solid var(--teams-border);
    background: transparent;
    color: var(--teams-text-secondary);
    font-size: 12px;
    font-family: inherit;
    cursor: pointer;
  }

  .vis-selector button.active {
    background: var(--teams-brand);
    color: white;
    border-color: var(--teams-brand);
  }

  .vis-grid {
    flex: 1;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    justify-content: center;
    align-items: center;
    padding: 16px;
  }

  .vis-tile {
    flex: 1;
    min-width: 300px;
    display: flex;
    justify-content: center;
  }

  .video-grid {
    flex: 1;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
    gap: 4px;
    padding: 4px;
    align-content: center;
  }

  .video-tile {
    position: relative;
    background: var(--teams-surface);
    border-radius: var(--teams-radius-lg);
    overflow: hidden;
    aspect-ratio: 16/9;
  }

  .video-tile video {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  .video-tile.local video { transform: scaleX(-1); }

  .tile-name {
    position: absolute;
    bottom: 8px;
    left: 8px;
    background: rgba(0, 0, 0, 0.7);
    padding: 2px 8px;
    border-radius: var(--teams-radius);
    font-size: 12px;
    color: white;
  }

  /* Control Bar */
  .control-bar {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 12px;
    background: var(--teams-surface);
    border-top: 1px solid var(--teams-border-subtle);
  }

  .control-group {
    display: flex;
    gap: 4px;
  }

  .ctrl-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 40px;
    height: 40px;
    border-radius: var(--teams-radius);
    border: none;
    background: var(--teams-surface-raised);
    color: var(--teams-text);
    cursor: pointer;
    font-family: inherit;
    font-size: 13px;
    transition: background 0.1s;
  }

  .ctrl-btn:hover { background: var(--teams-surface-hover); }

  .ctrl-btn.off {
    background: var(--teams-danger);
    color: white;
  }

  .ctrl-btn.off:hover { background: var(--teams-danger-hover); }

  .ctrl-btn.sharing {
    background: var(--teams-brand);
    color: white;
  }

  .ctrl-btn.sharing:hover { background: var(--teams-brand-hover); }

  .ctrl-btn.leave {
    width: auto;
    padding: 0 16px;
    background: var(--teams-danger);
    color: white;
    margin-left: 12px;
  }

  .ctrl-btn.leave:hover { background: var(--teams-danger-hover); }
  .ctrl-btn.leave span { font-weight: 600; }

  /* Chat Panel */
  .chat-panel {
    display: flex;
    flex-direction: column;
    background: var(--teams-surface);
    border-left: 1px solid var(--teams-border-subtle);
  }

  .chat-header {
    padding: 12px 16px;
    font-size: 14px;
    font-weight: 600;
    color: var(--teams-text);
    border-bottom: 1px solid var(--teams-border-subtle);
    flex-shrink: 0;
  }

  .chat-messages {
    flex: 1;
    overflow-y: auto;
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .chat-msg {
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }

  .msg-avatar {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--teams-brand);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 11px;
    font-weight: 600;
    flex-shrink: 0;
    margin-top: 2px;
  }

  .msg-body {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .msg-author {
    font-size: 12px;
    font-weight: 600;
    color: var(--teams-text);
  }

  .msg-text {
    font-size: 13px;
    color: var(--teams-text-secondary);
    word-break: break-word;
  }

  .chat-input {
    display: flex;
    border-top: 1px solid var(--teams-border-subtle);
    padding: 8px 12px;
    gap: 8px;
    flex-shrink: 0;
  }

  .chat-input input {
    flex: 1;
    padding: 8px 12px;
    background: var(--teams-bg);
    border: 1px solid var(--teams-border);
    border-radius: var(--teams-radius);
    color: var(--teams-text);
    font-size: 13px;
    font-family: inherit;
    outline: none;
  }

  .chat-input input::placeholder { color: var(--teams-text-disabled); }
  .chat-input input:focus { border-color: var(--teams-brand); }

  .chat-input button {
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--teams-brand);
    color: white;
    border: none;
    border-radius: var(--teams-radius);
    cursor: pointer;
    flex-shrink: 0;
  }

  .chat-input button:disabled {
    background: var(--teams-surface-hover);
    color: var(--teams-text-disabled);
    cursor: default;
  }
</style>
