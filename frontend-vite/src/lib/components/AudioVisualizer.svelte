<script lang="ts">
  import { onMount, onDestroy } from 'svelte';

  type VisualizerMode = 'waveform' | 'bars' | 'circular';

  let {
    stream,
    mode = 'bars',
    width = 300,
    height = 150,
    color = '#7c3aed',
    label = '',
  }: {
    stream: MediaStream | null;
    mode?: VisualizerMode;
    width?: number;
    height?: number;
    color?: string;
    label?: string;
  } = $props();

  let canvas: HTMLCanvasElement;
  let animationId: number;
  let audioCtx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let freqData: Uint8Array | null = null;
  let timeData: Uint8Array | null = null;

  $effect(() => {
    if (stream && canvas) {
      setupAudio(stream);
    }
    return () => {
      cleanup();
    };
  });

  function setupAudio(mediaStream: MediaStream) {
    cleanup();

    audioCtx = new AudioContext();
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 256;
    source = audioCtx.createMediaStreamSource(mediaStream);
    source.connect(analyser);

    freqData = new Uint8Array(analyser.frequencyBinCount);
    timeData = new Uint8Array(analyser.frequencyBinCount * 2);

    draw();
  }

  function cleanup() {
    if (animationId) cancelAnimationFrame(animationId);
    source?.disconnect();
    audioCtx?.close();
    audioCtx = null;
    analyser = null;
    source = null;
    freqData = null;
    timeData = null;
  }

  function draw() {
    if (!analyser || !canvas) return;

    const ctx = canvas.getContext('2d')!;
    const bufferLength = analyser.frequencyBinCount;

    const render = () => {
      animationId = requestAnimationFrame(render);

      ctx.fillStyle = '#1b1a1f';
      ctx.fillRect(0, 0, width, height);

      if (mode === 'waveform') drawWaveform(ctx, bufferLength);
      else if (mode === 'bars') drawBars(ctx, bufferLength);
      else if (mode === 'circular') drawCircular(ctx, bufferLength);
    };

    render();
  }

  function drawWaveform(ctx: CanvasRenderingContext2D, bufferLength: number) {
    if (!timeData) return;
    analyser!.fftSize = bufferLength * 2;
    analyser!.getByteTimeDomainData(timeData);
    const dataArray = timeData;

    ctx.lineWidth = 2;
    ctx.strokeStyle = color;
    ctx.beginPath();

    const sliceWidth = width / dataArray.length;
    let x = 0;

    for (let i = 0; i < dataArray.length; i++) {
      const v = dataArray[i] / 128.0;
      const y = (v * height) / 2;

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);

      x += sliceWidth;
    }

    ctx.lineTo(width, height / 2);
    ctx.stroke();
  }

  function drawBars(ctx: CanvasRenderingContext2D, bufferLength: number) {
    if (!freqData) return;
    analyser!.getByteFrequencyData(freqData);
    const dataArray = freqData;

    const barWidth = (width / bufferLength) * 2.5;
    let x = 0;

    for (let i = 0; i < bufferLength; i++) {
      const barHeight = (dataArray[i] / 255) * height;

      const hue = (i / bufferLength) * 60 + 260;
      ctx.fillStyle = `hsl(${hue}, 70%, ${50 + (dataArray[i] / 255) * 30}%)`;

      ctx.fillRect(x, height - barHeight, barWidth, barHeight);

      // 반사 효과
      ctx.globalAlpha = 0.3;
      ctx.fillRect(x, height, barWidth, barHeight * 0.3);
      ctx.globalAlpha = 1.0;

      x += barWidth + 1;
    }
  }

  function drawCircular(ctx: CanvasRenderingContext2D, bufferLength: number) {
    if (!freqData) return;
    analyser!.getByteFrequencyData(freqData);
    const dataArray = freqData;

    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(cx, cy) * 0.4;

    // 원형 베이스
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = color + '33';
    ctx.lineWidth = 1;
    ctx.stroke();

    // 주파수 바를 원형으로 배치
    const bars = Math.min(bufferLength, 64);
    for (let i = 0; i < bars; i++) {
      const angle = (i / bars) * Math.PI * 2 - Math.PI / 2;
      const barHeight = (dataArray[i] / 255) * radius * 1.2;

      const x1 = cx + Math.cos(angle) * radius;
      const y1 = cy + Math.sin(angle) * radius;
      const x2 = cx + Math.cos(angle) * (radius + barHeight);
      const y2 = cy + Math.sin(angle) * (radius + barHeight);

      const hue = (i / bars) * 60 + 260;
      ctx.strokeStyle = `hsl(${hue}, 80%, ${55 + (dataArray[i] / 255) * 30}%)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // 중앙 원 (전체 볼륨)
    const avgVolume = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
    const pulseRadius = radius * 0.3 + (avgVolume / 255) * radius * 0.3;
    const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, pulseRadius);
    gradient.addColorStop(0, color + 'cc');
    gradient.addColorStop(1, color + '00');
    ctx.beginPath();
    ctx.arc(cx, cy, pulseRadius, 0, Math.PI * 2);
    ctx.fillStyle = gradient;
    ctx.fill();
  }

  onDestroy(() => {
    cleanup();
  });
</script>

<div class="visualizer">
  {#if label}
    <span class="vis-label">{label}</span>
  {/if}
  <canvas bind:this={canvas} {width} {height}></canvas>
</div>

<style>
  .visualizer {
    position: relative;
    display: inline-block;
    border-radius: 8px;
    overflow: hidden;
    border: 1px solid var(--teams-border-subtle, #2d2c31);
  }

  canvas {
    display: block;
    background: #1b1a1f;
  }

  .vis-label {
    position: absolute;
    top: 6px;
    left: 8px;
    font-size: 0.75rem;
    color: #888;
    z-index: 1;
  }
</style>
