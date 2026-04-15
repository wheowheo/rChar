const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:localhost:3478' },
    {
      urls: 'turn:localhost:3478',
      username: 'rchar',
      credential: 'rchar_turn_password',
    },
  ],
};

export function createPeerConnection(
  onTrack: (stream: MediaStream) => void,
  onIceCandidate: (candidate: RTCIceCandidate) => void,
): RTCPeerConnection {
  const pc = new RTCPeerConnection(ICE_SERVERS);

  pc.ontrack = (event) => {
    if (event.streams[0]) {
      onTrack(event.streams[0]);
    }
  };

  pc.onicecandidate = (event) => {
    if (event.candidate) {
      onIceCandidate(event.candidate);
    }
  };

  return pc;
}

export async function getLocalStream(
  video = true,
  audio = true,
): Promise<MediaStream> {
  return navigator.mediaDevices.getUserMedia({ video, audio });
}
