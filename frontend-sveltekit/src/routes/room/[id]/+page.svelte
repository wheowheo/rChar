<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { getAuth } from '$lib/stores/auth.svelte';
  import { api } from '$lib/api/client';
  import { createPeerConnection, getLocalStream } from '$lib/webrtc/peer';
  import { io, type Socket } from 'socket.io-client';
  import AudioVisualizer from '$lib/components/AudioVisualizer.svelte';

  const auth = getAuth();
  const roomId = page.params.id!;
  const isVoiceMode = page.url.searchParams.get('mode') === 'voice';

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
  let localVideoEl: HTMLVideoElement;

  onMount(async () => {
    auth.init();
    if (!auth.isLoggedIn) { goto('/login'); return; }

    const token = localStorage.getItem('accessToken')!;

    try {
      localStream = await getLocalStream(!isVoiceMode, true);
    } catch {
      localStream = await getLocalStream(false, true);
    }

    // Join room via API
    try { await api.joinRoom(roomId); } catch {}

    // Signaling socket
    signalingSocket = io('http://localhost:3000/signaling', { auth: { token } });

    signalingSocket.on('connect', () => {
      signalingSocket!.emit('join-room', { roomId }, async (res: any) => {
        for (const peerId of res.peers) {
          await createOffer(peerId);
        }
      });
    });

    signalingSocket.on('peer-joined', async (data: any) => {
      // 새 피어가 들어오면 offer를 기다림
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
      if (pc) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
      }
    });

    signalingSocket.on('ice-candidate', async (data: any) => {
      const pc = peerConnections.get(data.peerId);
      if (pc && data.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate));
      }
    });

    signalingSocket.on('peer-left', (data: any) => {
      const pc = peerConnections.get(data.peerId);
      if (pc) { pc.close(); peerConnections.delete(data.peerId); }
      if (remoteStreams.has(data.peerId)) {
        remoteStreams.delete(data.peerId);
        remoteStreams = new Map(remoteStreams);
      }
    });

    signalingSocket.on('media-toggle', (data: any) => {
      // UI 업데이트 용도
    });

    // Chat socket
    chatSocket = io('http://localhost:3000/chat', { auth: { token } });

    chatSocket.on('connect', () => {
      chatSocket!.emit('join-chat', { roomId }, (res: any) => {
        if (res.messages) messages = res.messages;
      });
    });

    chatSocket.on('new-message', (msg: any) => {
      messages = [...messages, msg];
    });
  });

  onDestroy(() => {
    screenStream?.getTracks().forEach((t) => t.stop());
    localStream?.getTracks().forEach((t) => t.stop());
    peerConnections.forEach((pc) => pc.close());
    signalingSocket?.disconnect();
    chatSocket?.disconnect();
  });

  function setupPeerConnection(peerId: string): RTCPeerConnection {
    const pc = createPeerConnection(
      (stream) => {
        remoteStreams.set(peerId, stream);
        remoteStreams = new Map(remoteStreams);
      },
      (candidate) => {
        signalingSocket!.emit('ice-candidate', { targetPeerId: peerId, candidate });
      },
    );

    if (localStream) {
      localStream.getTracks().forEach((track) => pc.addTrack(track, localStream!));
    }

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
    if (localStream) {
      localStream.getAudioTracks().forEach((t) => (t.enabled = !t.enabled));
      audioEnabled = !audioEnabled;
      signalingSocket?.emit('media-toggle', { roomId, audio: audioEnabled });
    }
  }

  function toggleVideo() {
    if (localStream) {
      localStream.getVideoTracks().forEach((t) => (t.enabled = !t.enabled));
      videoEnabled = !videoEnabled;
      signalingSocket?.emit('media-toggle', { roomId, video: videoEnabled });
    }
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
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(screenTrack);
      });

      screenSharing = true;
      signalingSocket?.emit('media-toggle', { roomId, screenShare: true });

      screenTrack.onended = () => stopScreenShare();
    } catch {
      // 사용자가 화면 선택을 취소한 경우
    }
  }

  function stopScreenShare() {
    if (!screenStream) return;

    screenStream.getTracks().forEach((t) => t.stop());
    screenStream = null;

    const cameraTrack = localStream?.getVideoTracks()[0];
    if (cameraTrack) {
      peerConnections.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(cameraTrack);
      });
    }

    screenSharing = false;
    signalingSocket?.emit('media-toggle', { roomId, screenShare: false });
  }

  function sendMessage() {
    if (!messageInput.trim()) return;
    chatSocket?.emit('send-message', { roomId, content: messageInput });
    messageInput = '';
  }

  async function leaveRoom() {
    try { await api.leaveRoom(roomId); } catch {}
    goto('/lobby');
  }

  function setStream(node: HTMLVideoElement, stream: MediaStream) {
    node.srcObject = stream;
    return {
      update(newStream: MediaStream) {
        node.srcObject = newStream;
      },
      destroy() {
        node.srcObject = null;
      },
    };
  }
</script>

<div class="room">
  <div class="video-area">
    {#if isVoiceMode}
      <div class="vis-selector">
        <button class:active={visualizerMode === 'bars'} onclick={() => visualizerMode = 'bars'}>Bars</button>
        <button class:active={visualizerMode === 'waveform'} onclick={() => visualizerMode = 'waveform'}>Wave</button>
        <button class:active={visualizerMode === 'circular'} onclick={() => visualizerMode = 'circular'}>Circular</button>
      </div>

      <div class="visualizer-grid">
        <div class="vis-tile">
          <AudioVisualizer stream={localStream} mode={visualizerMode} width={400} height={200} color="#7c3aed" label="{auth.user?.nickname} (나)" />
        </div>
        {#each [...remoteStreams.entries()] as [peerId, stream]}
          <div class="vis-tile">
            <AudioVisualizer {stream} mode={visualizerMode} width={400} height={200} color="#059669" label="Peer" />
          </div>
        {/each}
      </div>
    {:else}
      <div class="video-grid">
        <div class="video-tile" class:local={!screenSharing}>
          {#if screenSharing && screenStream}
            <video autoplay muted playsinline use:setStream={screenStream}></video>
          {:else if localStream}
            <video
              bind:this={localVideoEl}
              autoplay
              muted
              playsinline
              use:setStream={localStream}
            ></video>
          {/if}
          <span class="label">{auth.user?.nickname} {screenSharing ? '(화면 공유 중)' : '(나)'}</span>
        </div>

        {#each [...remoteStreams.entries()] as [peerId, stream]}
          <div class="video-tile">
            <video autoplay playsinline use:setStream={stream}></video>
            <span class="label">Peer</span>
          </div>
        {/each}
      </div>
    {/if}

    <div class="controls">
      <button class:off={!audioEnabled} onclick={toggleAudio}>
        {audioEnabled ? 'Mic ON' : 'Mic OFF'}
      </button>
      {#if !isVoiceMode}
        <button class:off={!videoEnabled} onclick={toggleVideo}>
          {videoEnabled ? 'Cam ON' : 'Cam OFF'}
        </button>
        <button class:sharing={screenSharing} onclick={toggleScreenShare}>
          {screenSharing ? '공유 중지' : '화면 공유'}
        </button>
      {/if}
      <button class="leave" onclick={leaveRoom}>나가기</button>
    </div>
  </div>

  <div class="chat-area">
    <h3>채팅</h3>
    <div class="messages">
      {#each messages as msg}
        <div class="message">
          <span class="author">{msg.nickname}</span>
          <span class="text">{msg.content}</span>
        </div>
      {/each}
    </div>
    <form onsubmit={(e) => { e.preventDefault(); sendMessage(); }}>
      <input bind:value={messageInput} placeholder="메시지 입력..." />
      <button type="submit">전송</button>
    </form>
  </div>
</div>

<svelte:head>
  <title>rChar - 채팅방</title>
</svelte:head>

<style>
  .room { display: grid; grid-template-columns: 1fr 300px; gap: 1rem; height: calc(100vh - 120px); }

  .video-area { display: flex; flex-direction: column; }
  .video-grid { flex: 1; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 0.5rem; }

  .vis-selector { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
  .vis-selector button { padding: 0.4rem 0.8rem; border-radius: 6px; border: 1px solid #444; background: #1a1a2e; color: #aaa; cursor: pointer; }
  .vis-selector button.active { background: #7c3aed; color: white; border-color: #7c3aed; }
  .visualizer-grid { flex: 1; display: flex; flex-wrap: wrap; gap: 1rem; justify-content: center; align-items: center; }
  .vis-tile { flex: 1; min-width: 300px; display: flex; justify-content: center; }
  .video-tile { position: relative; background: #1a1a2e; border-radius: 8px; overflow: hidden; aspect-ratio: 16/9; }
  .video-tile video { width: 100%; height: 100%; object-fit: cover; }
  .video-tile.local video { transform: scaleX(-1); }
  .video-tile .label { position: absolute; bottom: 8px; left: 8px; background: rgba(0,0,0,0.6); padding: 0.2rem 0.5rem; border-radius: 4px; font-size: 0.8rem; }

  .controls { display: flex; gap: 0.5rem; justify-content: center; padding: 1rem 0; }
  .controls button { padding: 0.5rem 1rem; border-radius: 6px; border: 1px solid #444; background: #1a1a2e; color: #e0e0e0; cursor: pointer; }
  .controls button:hover { background: #2a2a3e; }
  .controls button.off { background: #ef4444; border-color: #ef4444; color: white; }
  .controls button.sharing { background: #7c3aed; border-color: #7c3aed; color: white; }
  .controls button.leave { background: #dc2626; border-color: #dc2626; color: white; }

  .chat-area { display: flex; flex-direction: column; background: #1a1a2e; border-radius: 8px; border: 1px solid #333; overflow: hidden; }
  .chat-area h3 { padding: 0.75rem 1rem; margin: 0; border-bottom: 1px solid #333; color: #7c3aed; }

  .messages { flex: 1; overflow-y: auto; padding: 0.5rem; display: flex; flex-direction: column; gap: 0.3rem; }
  .message { padding: 0.3rem 0; }
  .message .author { color: #7c3aed; font-size: 0.85rem; margin-right: 0.5rem; }
  .message .text { color: #e0e0e0; font-size: 0.9rem; }

  .chat-area form { display: flex; border-top: 1px solid #333; }
  .chat-area form input { flex: 1; padding: 0.6rem; background: #0f0f23; border: none; color: #e0e0e0; }
  .chat-area form input:focus { outline: none; }
  .chat-area form button { background: #7c3aed; color: white; border: none; padding: 0.6rem 1rem; cursor: pointer; }
</style>

