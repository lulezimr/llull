export type AudioPlaybackHandle = {
  pause: () => void
}

const players = new Set<AudioPlaybackHandle>()
let activePlayer: AudioPlaybackHandle | null = null

export function registerAudioPlayer(player: AudioPlaybackHandle) {
  players.add(player)
  return () => {
    players.delete(player)
    if (activePlayer === player) activePlayer = null
  }
}

export function audioPlaybackStarted(player: AudioPlaybackHandle) {
  if (!players.has(player)) return
  if (activePlayer === player) return
  activePlayer = player
  for (const other of players) {
    if (other !== player) other.pause()
  }
}

export function audioPlaybackPaused(player: AudioPlaybackHandle) {
  if (activePlayer === player) activePlayer = null
}
