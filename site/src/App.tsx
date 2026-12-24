import { useEffect, useRef, useState } from "react"
import type { PointerEvent as ReactPointerEvent, ReactNode } from "react"
import { lyrics, releases, spotify, subscribe, videos, youtube } from "./music"
import type { Lyric, Release, Video } from "./music"
import { visualIdentityProjects } from "./data/visualIdentityProjects"
import { audioPlaybackPaused, audioPlaybackStarted, registerAudioPlayer } from "./audioPlayback"
import type { AudioPlaybackHandle } from "./audioPlayback"

type YouTubePlayer = {
  destroy: () => void
  getIframe: () => HTMLIFrameElement
  pauseVideo: () => void
  playVideo: () => void
  stopVideo: () => void
}

type YouTubeApi = {
  Player: new (element: HTMLElement, options: {
    height: string
    width: string
    videoId?: string
    playerVars: Record<string, string | number>
    events: {
      onReady: (event: { target: YouTubePlayer }) => void
      onStateChange: (event: { data: number }) => void
      onError: (event: { data: number }) => void
    }
  }) => YouTubePlayer
  PlayerState: { ENDED: number; PAUSED: number; PLAYING: number }
}

type SpotifyController = {
  addListener: (event: "playback_started" | "playback_update", callback: (event: { data: { isPaused?: boolean; isBuffering?: boolean } }) => void) => void
  destroy: () => void
  pause: () => void
}

type SpotifyIframeApi = {
  createController: (
    element: HTMLElement,
    options: { url: string; width: string; height: string },
    callback: (controller: SpotifyController) => void,
  ) => void
}

declare global {
  interface Window {
    YT?: YouTubeApi
    onYouTubeIframeAPIReady?: () => void
    __llullSpotifyIframeApi?: SpotifyIframeApi
    onSpotifyIframeApiReady?: (api: SpotifyIframeApi) => void
  }
}

let youtubeApiPromise: Promise<YouTubeApi> | null = null
let spotifyApiPromise: Promise<SpotifyIframeApi> | null = null

function loadYouTubeApi() {
  if (window.YT) return Promise.resolve(window.YT)
  if (youtubeApiPromise) return youtubeApiPromise

  youtubeApiPromise = new Promise<YouTubeApi>((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[src="https://www.youtube.com/iframe_api"]')
    script ??= document.createElement("script")
    const previousReady = window.onYouTubeIframeAPIReady
    const restoreReady = () => {
      if (window.onYouTubeIframeAPIReady === handleReady) window.onYouTubeIframeAPIReady = previousReady
    }
    const handleReady = () => {
      restoreReady()
      const api = window.YT
      if (api) resolve(api)
      else {
        youtubeApiPromise = null
        reject(new Error("YouTube player API initialized without an API instance."))
      }
      previousReady?.()
    }
    const handleError = () => {
      restoreReady()
      youtubeApiPromise = null
      script?.remove()
      reject(new Error("YouTube player API failed to load."))
    }

    window.onYouTubeIframeAPIReady = handleReady
    script.addEventListener("error", handleError, { once: true })
    if (!script.src) {
      script.src = "https://www.youtube.com/iframe_api"
      script.async = true
      document.head.appendChild(script)
    }
  })

  return youtubeApiPromise
}

function loadSpotifyIframeApi() {
  if (window.__llullSpotifyIframeApi) return Promise.resolve(window.__llullSpotifyIframeApi)
  if (spotifyApiPromise) return spotifyApiPromise

  spotifyApiPromise = new Promise<SpotifyIframeApi>((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[src="https://open.spotify.com/embed/iframe-api/v1"]')
    script ??= document.createElement("script")
    const previousReady = window.onSpotifyIframeApiReady
    const restoreReady = () => {
      if (window.onSpotifyIframeApiReady === handleReady) window.onSpotifyIframeApiReady = previousReady
    }
    const handleReady = (api: SpotifyIframeApi) => {
      restoreReady()
      window.__llullSpotifyIframeApi = api
      resolve(api)
      previousReady?.(api)
    }
    const handleError = () => {
      restoreReady()
      spotifyApiPromise = null
      script?.remove()
      reject(new Error("Spotify iframe API failed to load."))
    }

    window.onSpotifyIframeApiReady = handleReady
    script.addEventListener("error", handleError, { once: true })
    if (!script.src) {
      script.src = "https://open.spotify.com/embed/iframe-api/v1"
      script.async = true
      document.head.appendChild(script)
    }
  })

  return spotifyApiPromise
}

const frame = "mx-auto w-full px-5 sm:px-9 lg:px-[4%]"
const meta = "font-mono text-sm font-medium uppercase tracking-[.12em]"
const headline = "mobile-heading text-[clamp(2.85rem,7.7vw,8.8rem)] font-bold leading-[.89] tracking-[-.087em] sm:text-[clamp(3rem,8.2vw,8.8rem)]"
const textLink = "inline-flex min-h-11 items-center gap-2 font-mono text-sm uppercase tracking-wide transition-colors hover:text-lilac"
const outline = "inline-flex min-h-12 items-center justify-center gap-3 border border-line px-4 font-mono text-sm uppercase tracking-wide transition-colors hover:border-lilac hover:text-lilac"
const solid = "inline-flex min-h-12 items-center justify-center gap-4 bg-signal px-5 font-mono text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#5940d7]"
const nav = [["Music", "music"], ["Videos", "videos"], ["Visuals", "visuals"], ["Lyrics", "lyrics"], ["About", "about"]]
const latest = (() => {
  const release = releases.find((item) => item.key === "fading")
  if (!release) throw new Error("Featured release 'fading' not found")
  return release
})()
const archive = [
  { title: "Studio session", kind: "Recording photograph", image: "studio.webp" },
  { title: "Fading Out Inside", kind: "Single artwork", image: "fading.jpg" },
  { title: "A Dried-Up Sea", kind: "Video still", image: `${videos[0].id}.jpg` },
  { title: "Numb", kind: "Single artwork", image: "numb.jpg" },
]
type Archive = (typeof archive)[number]
type View = { kind: "release"; item: Release } | { kind: "video"; item: Video } | { kind: "lyric"; item: Lyric } | { kind: "art"; item: Archive }

function Icon({ name, size = 18 }: { name: "up" | "down" | "right" | "play" | "pause" | "close" | "menu" | "spotify" | "youtube"; size?: number }) {
  const geometry = {
    up: <path d="M6 18 18 6M7 6h11v11" />,
    down: <path d="M12 4v16m-6-6 6 6 6-6" />,
    right: <path d="M4 12h16m-6-6 6 6-6 6" />,
    play: <path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none" />,
    pause: <path d="M9 5v14m6-14v14" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <path d="M3 8h18M3 16h18" />,
    spotify: <><circle cx="12" cy="12" r="9" /><path d="M7 10c3.6-1.1 7.5-.7 10.5 1.1M8 13c2.7-.8 5.9-.5 8.4.9M9 15.7c2-.6 4.1-.4 6 .6" /></>,
    youtube: <><rect x="3" y="6" width="18" height="12" rx="3" /><path d="m10 9 5 3-5 3Z" fill="currentColor" stroke="none" /></>,
  }
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{geometry[name]}</svg>
}

function External({ href, children, className = textLink }: { href: string; children: ReactNode; className?: string }) {
  return <a className={className} href={href} target="_blank" rel="noreferrer">{children}<Icon name="up" size={16} /></a>
}

function Photo({ image, alt, className = "", eager = false, fit = "object-cover" }: { image: string; alt: string; className?: string; eager?: boolean; fit?: string }) {
  const [broken, setBroken] = useState(false)
  return <div className={`relative isolate overflow-hidden bg-[#211d28] ${className}`}>
    {!broken ? <img src={`/media/${image}`} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} onError={() => setBroken(true)} className={`absolute inset-0 block size-full ${fit}`} /> :
      <div role={alt ? "img" : undefined} aria-label={alt ? `${alt} — image unavailable` : undefined} className="grid size-full place-items-center bg-[repeating-linear-gradient(135deg,#211d28_0px,#211d28_16px,#272130_16px,#272130_17px)] p-4 text-center font-mono text-sm text-lilac">Image unavailable</div>}
  </div>
}

function Signal({ className = "" }: { className?: string }) {
  return <svg viewBox="0 0 300 40" preserveAspectRatio="none" aria-hidden="true" className={className}>
    <path d="M0 20h300" stroke="currentColor" strokeOpacity=".24" />
    {waveTraces.map((path, i) => <path key={path} d={path} fill="none" stroke="currentColor" strokeOpacity={i ? ".43" : "1"} vectorEffect="non-scaling-stroke" strokeWidth={i ? "1" : "1.4"} className={`origin-center motion-safe:animate-wave motion-paused:[animation-play-state:paused] ${i ? "[animation-delay:-2.1s]" : ""}`} />)}
  </svg>
}

const waveTraces = [0, 1].map((layer) => Array.from({ length: 151 }, (_, i) => {
  const envelope = Math.sin(Math.PI * i / 150) ** 1.85
  const carrier = 8 * Math.sin(i * .39 + layer * 2.4) + 4.7 * Math.sin(i * .88 + layer * .8) + 3.3 * Math.sin(i * .17 - layer)
  return `${i === 0 ? "M" : "L"}${i * 2},${(20 + envelope * carrier).toFixed(2)}`
}).join(" "))

function Wordmark({ large = false }: { large?: boolean }) {
  return <span aria-hidden="true" className={`wordmark ${large ? "wordmark--footer" : "wordmark--header"} inline-flex items-center gap-3`}>
    <span className={`wordmark__name leading-none font-bold tracking-[-.075em] ${large ? "wordmark__name--large text-5xl" : "wordmark__name--header text-[41px]"}`}>llull<sup>®</sup></span>
    <AudioVisualizer />
  </span>
}

function Vinyl() {
  const [armDropped, setArmDropped] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [audioError, setAudioError] = useState("")
  const playerMount = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const audioHandle = useRef<AudioPlaybackHandle>({ pause: () => player.current?.pauseVideo() })
  const playWhenReady = useRef(false)
  const armLanded = useRef(false)

  useEffect(() => {
    let disposed = false
    const unregister = registerAudioPlayer(audioHandle.current)
    void loadYouTubeApi().then((api) => {
      const element = playerMount.current
      if (!element || disposed || player.current) return
      player.current = new api.Player(element, {
        height: "200",
        width: "200",
        videoId: videos[4].id,
        playerVars: {
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: () => {
            if (playWhenReady.current && armLanded.current) player.current?.playVideo()
          },
          onStateChange: ({ data }) => {
            if (data === window.YT?.PlayerState.PLAYING) {
              audioPlaybackStarted(audioHandle.current)
              setPlaying(true)
              setAudioError("")
            } else if (data === window.YT?.PlayerState.PAUSED) {
              audioPlaybackPaused(audioHandle.current)
              playWhenReady.current = false
              setPlaying(false)
            } else if (data === window.YT?.PlayerState.ENDED) {
              audioPlaybackPaused(audioHandle.current)
              playWhenReady.current = false
              armLanded.current = false
              setPlaying(false)
              setArmDropped(false)
            }
          },
          onError: () => {
            audioPlaybackPaused(audioHandle.current)
            playWhenReady.current = false
            armLanded.current = false
            setPlaying(false)
            setArmDropped(false)
            setAudioError("I Remain could not be played. Try again in a moment.")
          },
        },
      })
    }).catch(() => {
      if (disposed) return
      playWhenReady.current = false
      armLanded.current = false
      setPlaying(false)
      setArmDropped(false)
      setAudioError("The I Remain player could not be loaded.")
    })

    return () => {
      disposed = true
      unregister()
      player.current?.destroy()
      player.current = null
    }
  }, [])

  const dropNeedle = () => {
    playWhenReady.current = true
    armLanded.current = false
    setArmDropped(true)
    setPlaying(true)
    setAudioError("")
  }

  const resumePlayback = () => {
    playWhenReady.current = true
    setPlaying(true)
    if (armLanded.current) player.current?.playVideo()
  }

  const pausePlayback = () => {
    playWhenReady.current = false
    audioPlaybackPaused(audioHandle.current)
    player.current?.pauseVideo()
    setPlaying(false)
  }

  const stopPlayback = () => {
    playWhenReady.current = false
    armLanded.current = false
    audioPlaybackPaused(audioHandle.current)
    player.current?.stopVideo()
    setPlaying(false)
    setArmDropped(false)
  }

  return <figure className="relative mx-auto w-full min-w-0 sm:max-w-[425px] lg:mx-0 lg:max-w-[clamp(480px,39vw,680px)] lg:justify-self-end xl:mr-[2vw] 2xl:mr-[3vw]">
    <div className="relative isolate mx-auto aspect-square w-[min(100%,270px)] sm:w-full">
      <span aria-hidden="true" className="absolute inset-[4%] rounded-full bg-[#5940bf]/40 blur-3xl" />
      <svg aria-hidden="true" viewBox="0 0 540 540" className="pointer-events-none absolute inset-0 size-full text-lilac" fill="none">
        <circle cx="270" cy="270" r="263" stroke="currentColor" strokeOpacity=".26" strokeDasharray="1 7" />
        <circle cx="270" cy="270" r="254" stroke="currentColor" strokeOpacity=".18" />
        <path d="M16 55V16h39m430 0h39v39m0 430v39h-39m-430 0H16v-39M270 0v17m0 506v17M0 270h17m506 0h17" stroke="currentColor" strokeOpacity=".44" />
      </svg>
      <div className="absolute inset-[5%] rounded-full shadow-[0_18px_40px_#000b,0_0_0_1px_#7561b089]">
        <div className="vinyl-platter absolute inset-0 rounded-full">
          <svg aria-hidden="true" viewBox="0 0 500 500" className="block size-full overflow-visible">
            <defs>
              <radialGradient id="vinyl-press">
                <stop stopColor="#3b3154" />
                <stop offset=".46" stopColor="#211d2a" />
                <stop offset=".69" stopColor="#17151d" />
                <stop offset=".92" stopColor="#111017" />
                <stop offset=".982" stopColor="#24212d" />
                <stop offset="1" stopColor="#0d0c10" />
              </radialGradient>
              <linearGradient id="vinyl-label" x2=".82" y2="1">
                <stop stopColor="#a48aff" />
                <stop offset=".46" stopColor="#785bf5" />
                <stop offset="1" stopColor="#5136b9" />
              </linearGradient>
              <clipPath id="vinyl-label-clip" clipPathUnits="userSpaceOnUse">
                <circle cx="250" cy="250" r="79" />
              </clipPath>
            </defs>
            <circle cx="250" cy="250" r="249" fill="url(#vinyl-press)" />
            {Array.from({ length: 77 }, (_, i) => <circle key={i} cx="250" cy="250" r={86 + i * 2.08} fill="none" stroke={i % 4 === 0 ? "#9a88bc" : "#07060a"} strokeWidth={i % 6 === 0 ? "1.25" : ".7"} strokeOpacity={i % 4 === 0 ? ".31" : ".7"} />)}
            {[102, 154, 199, 240].map((radius, i) => <circle key={radius} cx="250" cy="250" r={radius} fill="none" stroke="#c3b2ec" strokeOpacity=".22" strokeWidth={i === 3 ? 2 : 1} strokeDasharray={`${105 + i * 23} ${19 + i * 17} ${12 + i * 4} 730`} transform={`rotate(${36 + i * 73} 250 250)`} />)}
            <circle cx="250" cy="250" r="245" fill="none" stroke="#a489cc" strokeOpacity=".32" />
            <circle cx="250" cy="250" r="79" fill="url(#vinyl-label)" stroke="#ad98ff" strokeWidth="1.3" />
            <image href="/media/vinyl-center-artwork.jpg" x="171" y="171" width="158" height="158" preserveAspectRatio="xMidYMid slice" clipPath="url(#vinyl-label-clip)" />
            <circle cx="250" cy="250" r="79" fill="none" stroke="#ad98ff" strokeWidth="1.3" />
            <circle cx="250" cy="263" r="6" fill="#110d17" />
            <circle cx="249" cy="261.5" r="1.7" fill="#b5a0eb" opacity=".7" />
            <path d="M237 63h26m-20-5h14m-10-5h6" stroke="#b6a4e3" opacity=".41" />
          </svg>
        </div>
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-full bg-[conic-gradient(from_32deg,#c0afff00_0deg,#c0afff12_22deg,#c9b9ff5c_37deg,#c9b9ff16_45deg,#a991ff00_67deg,#a991ff00_181deg,#a991ff23_218deg,#e0d6f941_233deg,#b7a0f200_269deg)] mask-[radial-gradient(circle_closest-side,transparent_32%,black_40%,black_96%,transparent_100%)] mix-blend-screen" />
      </div>
      <svg aria-hidden="true" viewBox="0 0 540 540" className="pointer-events-none absolute inset-0 size-full overflow-visible">
        <defs>
          <linearGradient id="tonearm-metal" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#b8b4ad" />
            <stop offset=".22" stopColor="#f2eee5" />
            <stop offset=".48" stopColor="#e6e1d8" />
            <stop offset=".7" stopColor="#fffdf5" />
            <stop offset="1" stopColor="#aaa69f" />
          </linearGradient>
          <linearGradient id="tonearm-head" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#f4f0e7" />
            <stop offset=".48" stopColor="#e4dfd6" />
            <stop offset="1" stopColor="#c6c1b9" />
          </linearGradient>
        </defs>
        <g
          className="tonearm"
          style={{ transform: `rotate(${armDropped ? 0 : -28}deg)` }}
          onTransitionEnd={(event) => {
            if (event.target !== event.currentTarget || event.propertyName !== "transform") return
            armLanded.current = armDropped
            if (armDropped && playWhenReady.current) player.current?.playVideo()
          }}
        >
          <g transform="translate(480 72)">
            <path d="M1 30 -25 224 -91 278" transform="translate(2 4)" fill="none" stroke="#09090b" strokeOpacity=".58" strokeWidth="16" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M1 30 -25 224 -91 278" fill="none" stroke="#77736d" strokeWidth="13.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M1 30 -25 224 -91 278" fill="none" stroke="url(#tonearm-metal)" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M-1 32 -27 223 -93 276" fill="none" stroke="#fffdf7" strokeOpacity=".72" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <g className="tonearm-stylus" style={{ transform: `translateY(${armDropped ? 3 : 0}px)`, transitionDelay: armDropped ? "760ms" : "0ms" }}>
              <path d="m-91 268 13 12-26 36q-4 5-9 1l-14-12q-4-4 0-8l28-28q4-4 8-1Z" transform="translate(2 3)" fill="#09090b" opacity=".58" />
              <path d="m-91 268 13 12-26 36q-4 5-9 1l-14-12q-4-4 0-8l28-28q4-4 8-1Z" fill="url(#tonearm-head)" stroke="#f4f0e7" strokeOpacity=".8" strokeWidth="1" />
              <path d="m-91 268 13 12-26 36" fill="none" stroke="#fffdf6" strokeOpacity=".8" strokeWidth="1.4" strokeLinecap="round" />
              <path d="M-111 312 -120 324" fill="none" stroke="#5c5955" strokeWidth="3" strokeLinecap="round" />
              <path d="M-118 322 -123 328" fill="none" stroke="#f4f0e7" strokeWidth="1.5" strokeLinecap="round" />
            </g>
            <g className="tonearm-pivot">
              <circle r="34" fill="#33312e" />
              <circle r="12.3" fill="#9c978f" />
            </g>
          </g>
        </g>
      </svg>
    </div>
    <figcaption className={`${meta} hero-caption mt-2 flex items-center justify-center gap-2 text-muted sm:mt-3`}>
      <span aria-hidden="true" className="size-[5px] bg-lilac" /><span>01 / I Remain</span>
    </figcaption>
    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
      {!armDropped ? (
        <button type="button" onClick={dropNeedle} className={`${outline} min-h-11 cursor-pointer border-[#5c5367] bg-[#141217]/80 hover:bg-[#211b2a]`}>
          <Icon name="play" size={16} /> Drop the needle
        </button>
      ) : (
        <>
          <button type="button" onClick={playing ? pausePlayback : resumePlayback} className={`${outline} min-h-11 cursor-pointer border-[#5c5367] bg-[#141217]/80 hover:bg-[#211b2a]`}>
            <Icon name={playing ? "pause" : "play"} size={16} /> {playing ? "Pause" : "Resume"}
          </button>
          <button type="button" onClick={stopPlayback} className={`${textLink} min-h-11 cursor-pointer px-3 text-muted`}>Stop</button>
        </>
      )}
    </div>
    {audioError && <p role="status" className="mt-2 text-center font-mono text-xs text-[#e2a8b7]">{audioError}</p>}
    <div ref={playerMount} className="vinyl-player" aria-hidden="true" />
  </figure>
}

function SectionTag({ number, children }: { number: string; children: ReactNode }) {
  return <p className={`${meta} flex items-center gap-3 text-lilac`}><span className="text-muted">[ {number} ]</span><span className="h-px w-5 bg-signal" />{children}</p>
}

function dateLabel(date: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(date))
}
const spotifyLink = (release: Release) => release.spotifyUrl ?? `https://open.spotify.com/album/${release.album}`
const youtubeWatch = (video: Video) => `https://www.youtube.com/watch?v=${video.id}`
const number = (index: number) => String(index + 1).padStart(2, "0")

function YouTubeEmbed({ videoId, title, className }: { videoId: string; title: string; className: string }) {
  const mount = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const audioHandle = useRef<AudioPlaybackHandle>({ pause: () => player.current?.pauseVideo() })
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let disposed = false
    const unregister = registerAudioPlayer(audioHandle.current)
    void loadYouTubeApi().then((api) => {
      const element = mount.current
      if (!element || disposed) return

      player.current = new api.Player(element, {
        height: "100%",
        width: "100%",
        videoId,
        playerVars: {
          autoplay: 1,
          playsinline: 1,
          rel: 0,
          enablejsapi: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: ({ target }) => {
            const iframe = target.getIframe()
            iframe.title = title
            iframe.className = "block size-full"
            iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            iframe.allowFullscreen = true
          },
          onStateChange: ({ data }) => {
            if (data === window.YT?.PlayerState.PLAYING) audioPlaybackStarted(audioHandle.current)
            else if (data === window.YT?.PlayerState.PAUSED || data === window.YT?.PlayerState.ENDED) audioPlaybackPaused(audioHandle.current)
          },
          onError: () => {
            audioPlaybackPaused(audioHandle.current)
            setLoadError(true)
          },
        },
      })
    }).catch(() => {
      if (!disposed) setLoadError(true)
    })

    return () => {
      disposed = true
      unregister()
      player.current?.destroy()
      player.current = null
    }
  }, [title, videoId])

  return <div className={className}>
    <div ref={mount} className="size-full bg-black" />
    {loadError && <span role="status" className="sr-only">The video player could not be loaded.</span>}
  </div>
}

function SpotifyPlayer({ item }: { item: Release }) {
  const mount = useRef<HTMLDivElement>(null)
  const controller = useRef<SpotifyController | null>(null)
  const audioHandle = useRef<AudioPlaybackHandle>({ pause: () => controller.current?.pause() })
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    let disposed = false
    const unregister = registerAudioPlayer(audioHandle.current)
    void loadSpotifyIframeApi().then((api) => {
      const element = mount.current
      if (!element || disposed) return

      api.createController(element, {
        url: item.spotifyUrl ?? `https://open.spotify.com/track/${item.track}?theme=0`,
        width: "100%",
        height: "152",
      }, (createdController) => {
        if (disposed) {
          createdController.destroy()
          return
        }
        controller.current = createdController
        createdController.addListener("playback_started", () => audioPlaybackStarted(audioHandle.current))
        createdController.addListener("playback_update", ({ data }) => {
          if (data.isPaused) audioPlaybackPaused(audioHandle.current)
          else if (!data.isBuffering) audioPlaybackStarted(audioHandle.current)
        })
      })
    }).catch(() => {
      if (!disposed) setLoadError(true)
    })

    return () => {
      disposed = true
      unregister()
      controller.current?.pause()
      controller.current?.destroy()
      controller.current = null
    }
  }, [item.track])

  return <div className="min-w-0 border border-line bg-[#141217]">
    <div className="flex min-h-11 items-center justify-between gap-3 px-3">
      <span className={`${meta} text-muted`}>Spotify player</span>
      <Signal className="h-7 w-24 shrink-0 text-lilac sm:w-36" />
    </div>
    <div ref={mount} role="group" aria-label={`Spotify player: ${item.title}`} className="block h-[152px] w-full bg-[#19171c]" />
    {loadError && <p role="status" className="px-3 py-2 font-mono text-xs text-[#e2a8b7]">The Spotify player could not be loaded.</p>}
  </div>
}

function Detail({ view, onClose, setView }: { view: View; onClose: () => void; setView: (view: View) => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = dialog.current
    const previous = document.activeElement as HTMLElement | null
    el?.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      el?.close()
      document.body.style.overflow = overflow
      previous?.focus()
    }
  }, [])
  useEffect(() => {
    dialog.current?.scrollTo({ top: 0, behavior: "instant" })
    close.current?.focus()
  }, [view])

  const title = view.item.title
  return <dialog ref={dialog} aria-labelledby="detail-title" onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }} className="fixed inset-0 m-auto max-h-[88dvh] w-[calc(100%_-_2rem)] max-w-5xl overflow-y-auto overscroll-contain border border-line bg-[#141217] text-paper backdrop:bg-black/85">
    <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-[#141217] px-5 py-2 sm:px-8">
      <span className={`${meta} text-lilac`}>{view.kind === "lyric" ? "Lyric sheet" : view.kind === "art" ? "Visual archive" : view.kind === "video" ? "Official video" : "Release notes"}</span>
      <button ref={close} type="button" aria-label="Close detail view" onClick={onClose} className="grid size-11 cursor-pointer place-items-center border border-line hover:border-lilac"><Icon name="close" /></button>
    </div>
    <div className="p-5 sm:p-8">
      <h2 id="detail-title" className="mobile-heading--dialog mb-6 text-4xl font-bold leading-none tracking-[-.07em] sm:text-6xl">{title}</h2>
      {view.kind === "release" && (() => {
        const item = view.item
        const words = lyrics.find((lyric) => lyric.video.id === item.video.id)
        return <div className="grid gap-6 md:grid-cols-[.85fr_1fr] md:gap-9">
          <Photo image={`${item.key}.jpg`} alt={`${title} cover artwork`} className="aspect-square w-full" />
          <div className="space-y-5">
            <p className={`${meta} text-lilac`}>{item.type} / {dateLabel(item.date)} / {item.duration}</p>
            <p className="text-lg text-muted">{item.description}</p>
            <SpotifyPlayer item={item} />
            <External href={spotifyLink(item)} className={outline}>Open in Spotify</External>
            <div className="border-t border-line pt-4">
              <h3 className={`${meta} mb-2 text-lilac`}>Recording credits</h3>
              <p className="text-muted">Lyrics, vocals, production and mastering: llull. Guitars and bass recorded using a Steinberg UR22C.</p>
            </div>
            <div className="flex flex-wrap gap-x-5">
              {words && <button type="button" onClick={() => setView({ kind: "lyric", item: words })} className={`${textLink} cursor-pointer`}>Read lyrics <Icon name="right" /></button>}
              <button type="button" onClick={() => setView({ kind: "video", item: item.video })} className={`${textLink} cursor-pointer`}>Watch video <Icon name="play" /></button>
            </div>
          </div>
        </div>
      })()}
      {view.kind === "video" && <>
        <YouTubeEmbed key={view.item.id} className="aspect-video w-full bg-black" title={`Official video: ${title}`} videoId={view.item.id} />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-x-5">
          <p className={`${meta} text-muted`}>{dateLabel(view.item.date)}</p>
          <External href={youtubeWatch(view.item)}>Watch on YouTube</External>
        </div>
      </>}
      {view.kind === "lyric" && <div className="grid items-start gap-7 md:grid-cols-[.7fr_1fr] md:gap-12">
        <div>
          <Photo key={view.item.image} image={view.item.image} alt={`Artwork or video still for ${title}`} className="aspect-square" />
          <p className={`${meta} mt-4 text-lilac`}>Written by llull</p>
          <External href={youtubeWatch(view.item.video)}>View original source</External>
        </div>
        <div className="space-y-8 border-t border-line pt-5 md:border-t-0 md:border-l md:pt-0 md:pl-8">
          {view.item.verses.map(([label, lines], index) => <section key={`${label}-${index}`}>
            <h3 className={`${meta} mb-2 text-lilac`}>{label}</h3>
            <p className="whitespace-pre-line text-xl leading-relaxed sm:text-2xl">{lines}</p>
          </section>)}
        </div>
      </div>}
      {view.kind === "art" && <>
        <Photo image={view.item.image} alt={`${title} — ${view.item.kind}`} className="h-[min(58dvh,680px)] w-full bg-ink" fit="object-contain" />
        <p className={`${meta} mt-4 text-muted`}>{view.item.kind} / llull</p>
      </>}
    </div>
  </dialog>
}

function FigmaHomePage() {
  const [menu, setMenu] = useState(false)
  const [view, setView] = useState<View | null>(null)
  const [showVideos, setShowVideos] = useState(false)
  const [motionPaused, setMotionPaused] = useState(false)
  const menuToggle = useRef<HTMLButtonElement>(null)
  return <div className="music-site" data-motion={motionPaused ? "paused" : "running"}>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-ink focus:p-3">Skip to music site</a>
    <header className="sticky top-0 z-30 border-b border-line bg-ink/95 backdrop-blur-md" onKeyDown={(event) => { if (menu && event.key === "Escape") { setMenu(false); menuToggle.current?.focus() } }}>
      <div className={`${frame} grid h-[70px] grid-cols-[1fr_auto] items-center md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]`}>
        <a href="#top" aria-label="llull home" className="inline-flex min-h-11 w-fit items-center" onClick={() => setMenu(false)}><Wordmark /></a>
        <nav aria-label="Main navigation" className="hidden gap-2 md:flex lg:gap-5">
          {nav.map(([label, id]) => <a key={id} href={`#${id}`} className={`${textLink} px-2 text-muted`}>{label}</a>)}
        </nav>
        <External href={spotify} className="hidden min-h-11 items-center justify-self-end gap-2 border border-line px-3.5 font-mono text-sm uppercase tracking-wide transition-colors hover:border-lilac hover:text-lilac md:inline-flex"><Icon name="spotify" /> Spotify</External>
        <button type="button" ref={menuToggle} aria-expanded={menu} aria-controls="mobile-nav" onClick={() => setMenu((isOpen) => !isOpen)} className={`${textLink} cursor-pointer md:hidden`}>{menu ? "Close" : "Menu"} <Icon name={menu ? "close" : "menu"} /></button>
      </div>
      <nav id="mobile-nav" aria-label="Mobile navigation" hidden={!menu} className="mobile-nav border-t border-line bg-ink px-5 py-3 sm:px-9 md:hidden">
        {nav.map(([label, id]) => <a key={id} href={`#${id}`} onClick={() => setMenu(false)} className={`mobile-nav-link ${textLink} flex border-b border-line`}>{label}</a>)}
        <External href={spotify} className={`mobile-nav-link ${textLink}`}><Icon name="spotify" /> Spotify</External>
      </nav>
    </header>

    <main id="main">
      <section id="top" aria-labelledby="hero-title" className="relative isolate overflow-hidden border-b border-line bg-[#0c0b0e]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_75%_48%,#24173d_0%,#131018_38%,#0c0b0e_70%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(#b5a0ef0a_1px,transparent_1px),linear-gradient(90deg,#b5a0ef0a_1px,transparent_1px)] bg-size-[72px_72px] mask-[linear-gradient(120deg,transparent,#000)]" />
        <div className={`${frame} relative`}>
          <div className="grid items-center gap-y-5 pt-7 pb-6 sm:grid-cols-[minmax(0,1.03fr)_minmax(0,1fr)] sm:gap-x-5 sm:py-10 lg:min-h-[clamp(540px,42vw,720px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-x-[clamp(1.75rem,3vw,3.5rem)] lg:pt-8 lg:pb-7 2xl:pt-10 2xl:pb-8">
            <div className="min-w-0 animate-open">
              <div className={`${meta} hero-brand mb-4 flex flex-wrap items-center gap-2 text-lilac lg:mb-7 lg:gap-3`}><span className="size-2 animate-beacon bg-signal shadow-[0_0_10px_#6c4fef] motion-paused:[animation-play-state:paused]" /> <span className="normal-case">llull</span><span className="text-muted">/</span> Independent music</div>
              <h1 id="hero-title" className="mobile-heading--hero text-[clamp(3.2rem,11.1vw,5.25rem)] font-bold leading-[.87] tracking-[-.088em] text-white sm:text-[clamp(3.35rem,7.9vw,8.9rem)]">Noise with<br />a pulse<span className="text-signal">.</span></h1>
              <Signal className="mt-3 h-8 w-full max-w-[355px] text-lilac sm:mt-5 sm:h-10" />
              <p className="mt-2 max-w-[26rem] text-base leading-relaxed text-[#d0cbd6] lg:text-xl">Alternative rock & grunge by llull.<br className="hidden sm:block" /> Written, recorded and produced independently.</p>
              <div className="mt-5 grid grid-cols-2 gap-2 md:flex md:flex-wrap lg:mt-7 lg:gap-3">
                <a href="#latest" className={`${solid} w-full min-w-0 text-center !gap-1 !px-1.5 max-[359px]:text-[.75rem] max-[359px]:whitespace-nowrap md:w-auto md:!gap-4 md:!px-5`}><Icon name="play" size={20} /> Latest release</a>
                <a href="#music" className={`${outline} w-full min-w-0 text-center !gap-1 !px-1.5 max-[359px]:text-[.75rem] max-[359px]:whitespace-nowrap md:w-auto md:!gap-3 md:!px-4 border-[#5c5367] bg-ink/55`}>Explore music <Icon name="down" size={16} /></a>
              </div>
            </div>
            <Vinyl />
          </div>
          <div className={`${meta} flex min-h-16 flex-wrap items-center justify-between gap-x-4 border-t border-[#74688385] py-2 text-muted lg:min-h-[60px]`}>
            <span className="hero-location flex items-center gap-2 text-paper"><span aria-hidden="true" className="text-lilac">+</span> Prishtina, Kosovo</span>
            <button type="button" aria-pressed={motionPaused} onClick={() => setMotionPaused(!motionPaused)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 py-2 hover:text-lilac motion-reduce:hidden"><Icon name={motionPaused ? "play" : "pause"} size={16} /> Pause motion</button>
          </div>
        </div>
      </section>

      <section id="latest" className="border-b border-line bg-[#151218]">
        <div className={`${frame} py-12 sm:py-16`}>
          <div className="mb-7 flex flex-wrap items-center justify-between gap-2 sm:mb-9">
            <SectionTag number="01">Latest release</SectionTag>
            <span className={`${meta} text-muted`}>Spotify <span className="text-lilac">/</span> {latest.date.slice(0, 4)}</span>
          </div>
          <div className="grid items-center gap-7 md:grid-cols-[.86fr_1fr] lg:grid-cols-[.85fr_1.15fr] lg:gap-[7.4%]">
            <button type="button" onClick={() => setView({ kind: "release", item: latest })} aria-label={`View release details for ${latest.title}`} className="group relative block w-full cursor-pointer overflow-hidden border border-line text-left">
              <Photo image="fading.jpg" alt="Fading Out Inside single artwork" className="aspect-square duration-500 motion-safe:transition-transform group-hover:scale-[1.03]" />
              <span className="absolute right-3 bottom-3 grid size-12 place-items-center border border-white/60 bg-ink/85 text-white group-hover:bg-signal"><Icon name="up" /></span>
            </button>
            <div className="min-w-0">
              <div className={`${meta} mb-3 flex flex-wrap gap-x-3 gap-y-1 text-lilac`}><span>{latest.type}</span><span className="text-muted">/ {dateLabel(latest.date)}</span></div>
              <h2 className="mobile-heading--feature text-[clamp(2.85rem,6.1vw,7.4rem)] font-bold leading-[.89] tracking-[-.086em] sm:text-[clamp(3rem,6.4vw,7.4rem)]">Fading Out<br />Inside<span className="text-signal">.</span></h2>
              <p className="mt-5 max-w-[34rem] text-lg leading-relaxed text-muted">{latest.description}</p>
              <div className="mt-6 max-w-[40rem]"><SpotifyPlayer item={latest} /></div>
              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1">
                <External href={spotifyLink(latest)} className={outline}><Icon name="spotify" /> Listen on Spotify</External>
                <button type="button" onClick={() => setView({ kind: "release", item: latest })} className={`${textLink} cursor-pointer`}>Release notes <Icon name="right" size={16} /></button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="music" className={`${frame} py-16 sm:py-24`}>
        <SectionTag number="02">The recordings</SectionTag>
        <div className="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-11">
          <h2 className={headline}>Discography<span className="text-signal">.</span></h2>
          <External href={spotify}>Artist on Spotify</External>
        </div>
        <div className="border-t border-line">
          {releases.map((item, index) => <article key={item.key} className="group grid grid-cols-[1fr_auto] items-center border-b border-line transition-colors hover:bg-[#17131e]">
            <button type="button" aria-label={`View release details for ${item.title}`} onClick={() => setView({ kind: "release", item })} className="grid min-w-0 cursor-pointer grid-cols-[auto_1fr] items-center gap-3 p-3 text-left sm:grid-cols-[auto_auto_1fr_auto] sm:gap-5 sm:px-4 sm:py-4">
              <span className={`${meta} hidden text-muted sm:inline`}>{number(index)}</span>
              <Photo image={`${item.key}.jpg`} alt="" className="size-14 sm:size-19" />
              <span className="min-w-0">
                <span className="mobile-item-title mobile-item-title--release block text-xl leading-none font-semibold tracking-[-.05em] group-hover:text-lilac sm:text-4xl">{item.title}</span>
                <span className={`${meta} mt-1 block text-muted`}>{item.type}<span className="block tracking-normal lg:hidden">{dateLabel(item.date)}</span></span>
              </span>
              <span className={`${meta} hidden text-muted lg:inline`}>{dateLabel(item.date)}</span>
            </button>
            <a href={spotifyLink(item)} target="_blank" rel="noreferrer" aria-label={`Listen to ${item.title} on Spotify`} className="mr-2 grid size-11 place-items-center border border-line text-lilac hover:border-lilac sm:mr-4"><Icon name="up" /></a>
          </article>)}
        </div>
      </section>

      <section id="videos" className="border-y border-line bg-[#100d15] py-16 sm:py-24">
        <div className={frame}>
          <SectionTag number="03">Moving image</SectionTag>
          <div className="mt-4 mb-8 flex flex-wrap items-end justify-between gap-4 sm:mb-11">
            <h2 className={headline}>Videos<span className="text-signal">.</span></h2>
            <div className="flex flex-wrap items-center gap-x-4"><External href={youtube}><Icon name="youtube" /> Channel</External><External href={subscribe} className={outline}>Subscribe</External></div>
          </div>
          <div className="grid items-start gap-5 lg:grid-cols-[1.65fr_1fr]">
            <VideoTile item={videos[0]} featured />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-1">
              {videos.slice(1, 3).map((item) => <VideoTile key={item.id} item={item} />)}
            </div>
          </div>
          <div id="more-videos" hidden={!showVideos} className="mt-5">
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{videos.slice(3).map((item) => <VideoTile key={item.id} item={item} />)}</div>
          </div>
          <button type="button" aria-expanded={showVideos} aria-controls="more-videos" onClick={() => setShowVideos(!showVideos)} className={`${outline} mt-6 cursor-pointer`}>{showVideos ? "Hide demos" : "Show more videos"} <span aria-hidden="true">{showVideos ? "−" : "+"}</span></button>
        </div>
      </section>

      <section id="visuals" className={`${frame} py-16 sm:py-24`}>
        <SectionTag number="04">Visual archive</SectionTag>
        <h2 className={`${headline} mt-4 mb-8 sm:mb-12`}>Artwork <span className="text-lilac">&amp;</span><br className="sm:hidden" /> stills<span className="text-signal">.</span></h2>
        <div className="grid gap-x-5 gap-y-7 md:grid-cols-[1.3fr_.7fr] lg:gap-x-9">
          {archive.map((item, index) => <button type="button" key={item.title} onClick={() => setView({ kind: "art", item })} className={`group block min-w-0 cursor-pointer text-left ${index === 1 ? "md:mt-14" : index === 3 ? "md:mt-12" : ""}`}>
            <div className="relative overflow-hidden border border-line">
              <Photo image={item.image} alt="" className={`${index % 2 === 0 ? "aspect-[1.5]" : "aspect-[1.25]"} duration-500 motion-safe:transition-transform group-hover:scale-[1.04]`} />
              <span className="absolute top-3 right-3 grid size-11 place-items-center border border-white/50 bg-ink/90 text-paper group-hover:bg-signal"><Icon name="up" /></span>
            </div>
            <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-line py-3">
              <span className="text-xl font-semibold tracking-[-.04em] sm:text-2xl">{item.title}</span>
              <span className={`${meta} text-muted ${item.kind === "Single artwork" ? "max-md:text-[.8rem]" : ""}`}>{item.kind}</span>
            </span>
          </button>)}
        </div>
      </section>

      <section id="lyrics" className="border-y border-line bg-[#181320] py-16 sm:py-24">
        <div className={`${frame} grid gap-8 md:grid-cols-[.75fr_1fr] md:gap-14`}>
          <div>
            <SectionTag number="05">Songwriting</SectionTag>
            <h2 className={`${headline} mt-4`}>Lyrics<span className="text-signal">.</span></h2>
            <p className="mt-5 max-w-xs text-lg text-muted">Lyric sheets transcribed from llull’s official video descriptions.</p>
          </div>
          <div className="border-t border-[#463b55]">
            {lyrics.map((item, index) => <button type="button" key={item.title} onClick={() => setView({ kind: "lyric", item })} className="group grid min-h-[68px] w-full cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-3 border-b border-[#463b55] px-2 text-left transition-colors hover:bg-ink/45 sm:gap-5 sm:px-3">
              <span className={`${meta} text-lilac`}>{number(index)}</span><span className="text-xl font-semibold tracking-[-.045em] sm:text-3xl">{item.title}</span><span className="text-lilac group-hover:text-white"><Icon name="right" /></span>
            </button>)}
          </div>
        </div>
      </section>

      <section id="about" className={`${frame} grid items-center gap-8 py-16 sm:py-24 md:grid-cols-[.9fr_1.1fr] lg:gap-[8%]`}>
        <figure className="about-portrait order-2 md:order-0">
          <div className="about-portrait-frame">
            <img src="/media/llull-about-guitar.jpg" alt="Lulezim Ramusa (llull)" />
          </div>
        </figure>
        <div>
          <SectionTag number="06">The artist</SectionTag>
          <h2 className={`${headline} mt-4`}>About llull<span className="text-signal">.</span></h2>
          <p className="mt-6 max-w-xl text-xl leading-relaxed text-paper sm:text-2xl">llull is Lulezim Ramusa, an independent vocalist, lead guitarist, composer and songwriter based in Prishtina, Kosovo.</p>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">His music draws on alternative rock and grunge. He writes, records and produces it independently, often keeping his demos close to the way they sounded when he first recorded them.</p>
        </div>
      </section>
    </main>

    <footer className="border-t border-line bg-[#0f0c14]">
      <div className={`${frame} py-9`}>
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-b border-line pb-6">
          <a href="#top" aria-label="llull, back to top" className="inline-flex min-h-11 items-center"><Wordmark large /></a>
          <div className="flex flex-wrap items-center gap-x-5"><External href={spotify}>Spotify</External><External href={youtube}>YouTube</External></div>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 font-mono text-xs font-medium tracking-[.12em] text-muted"><span className="max-md:text-[.7rem]">© {new Date().getFullYear()} llull</span><span className="uppercase">Independent music</span></div>
        <details className="mt-4 max-w-lg text-sm text-muted">
          <summary className="flex min-h-11 w-fit cursor-pointer items-center gap-2 font-mono text-xs font-medium uppercase tracking-[.12em] hover:text-lilac">Platform data <span aria-hidden="true">+</span></summary>
          <p>The catalogue and video list reflect the official profiles at launch. Live counts for YouTube subscribers and views, and Spotify listeners and streams, aren’t connected.</p>
          <div className="flex flex-wrap gap-x-4"><External href={spotify}>Spotify profile</External><External href={youtube}>YouTube channel</External></div>
        </details>
      </div>
    </footer>
    {view && <Detail view={view} onClose={() => setView(null)} setView={setView} />}
  </div>
}

function VideoTile({ item, featured = false }: { item: Video; featured?: boolean }) {
  const [playing, setPlaying] = useState(false)
  const thumbnailQualities = ["maxresdefault", "hqdefault", "sddefault", "mqdefault"]
  const [thumbnailQuality, setThumbnailQuality] = useState(0)
  const thumbnail = `https://i.ytimg.com/vi/${item.id}/${thumbnailQualities[thumbnailQuality]}.jpg`

  if (playing) {
    return (
      <div className={`relative aspect-video w-full overflow-hidden border border-line bg-black ${featured ? "lg:aspect-auto lg:self-stretch" : ""}`}>
        <YouTubeEmbed
          key={item.id}
          className="absolute inset-0 size-full"
          title={`Official video: ${item.title}`}
          videoId={item.id}
        />
        <button
          type="button"
          aria-label={`Close ${item.title} player`}
          onClick={() => setPlaying(false)}
          className="absolute right-3 top-3 z-10 grid size-11 cursor-pointer place-items-center border border-white/60 bg-ink/90 text-paper hover:border-lilac"
        >
          <Icon name="close" />
        </button>
      </div>
    )
  }

  return (
    <button
      type="button"
      aria-label={`Play ${item.title}`}
      onClick={() => setPlaying(true)}
      className={`group relative block aspect-video w-full cursor-pointer overflow-hidden border border-line text-left ${featured ? "lg:aspect-auto lg:self-stretch" : ""}`}
    >
      <img
        src={thumbnail}
        alt={`Thumbnail for ${item.title}`}
        loading={featured ? "eager" : "lazy"}
        onError={() => {
          setThumbnailQuality((quality) =>
            quality < thumbnailQualities.length - 1 ? quality + 1 : quality,
          )
        }}
        className="absolute inset-0 block size-full object-cover duration-500 motion-safe:transition-transform group-hover:scale-[1.04]"
      />
      <span aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(0deg,#08070bea,transparent_74%)]" />
      <span className="absolute top-2 left-2 px-2 py-1.5 font-mono text-xs font-medium uppercase tracking-[.12em] text-paper sm:top-4 sm:left-4">{featured ? "Latest upload" : item.label}</span>
      <span className="absolute inset-0 grid place-items-center" aria-hidden="true">
        <span className={`grid place-items-center rounded-full border border-white/75 bg-ink/80 text-white shadow-[0_8px_30px_#0008] transition-colors group-hover:border-signal group-hover:bg-signal ${featured ? "size-14 sm:size-16" : "size-12"}`}>
          <Icon name="play" size={featured ? 28 : 24} />
        </span>
      </span>
      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 p-3 sm:p-5">
        <span className={`mobile-item-title ${featured ? "mobile-item-title--featured" : ""} font-bold leading-none tracking-[-.055em] ${featured ? "text-2xl sm:text-4xl xl:text-6xl" : "text-xl sm:text-2xl xl:text-3xl"}`}>{item.title}</span>
      </span>
    </button>
  )
}
function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg
      className={down ? "arrow arrow--down" : "arrow"}
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d={down ? "M12 3v17M5 13l7 7 7-7" : "M5 19 19 5M8 5h11v11"} />
    </svg>
  )
}

function AudioVisualizer() {
  return (
    <span className="audio-visualizer" aria-hidden="true">
      <span className="audio-visualizer__bar motion-paused:[animation-play-state:paused]" />
      <span className="audio-visualizer__bar motion-paused:[animation-play-state:paused]" />
      <span className="audio-visualizer__bar motion-paused:[animation-play-state:paused]" />
      <span className="audio-visualizer__bar motion-paused:[animation-play-state:paused]" />
      <span className="audio-visualizer__bar motion-paused:[animation-play-state:paused]" />
    </span>
  )
}

function WaveField({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointer = useRef({ x: 0.5, y: 0.5, inside: false })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext("2d")
    if (!context) return

    let frame = 0
    let width = 0
    let height = 0
    let reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height)
      const lines = width < 700 ? 26 : 42
      const points = 160
      const energy = active ? 1 : 0.35

      for (let line = 0; line < lines; line += 1) {
        const yBase = (height / (lines - 1)) * line
        context.beginPath()
        for (let point = 0; point <= points; point += 1) {
          const x = (width / points) * point
          const centerPull = Math.exp(
            -Math.pow((x - width * 0.52) / (width * 0.29), 2),
          )
          const pointerDistance = pointer.current.inside
            ? Math.exp(
                -Math.pow((x - pointer.current.x * width) / (width * 0.14), 2),
              )
            : 0
          const phase =
            point * 0.24 +
            line * 0.51 +
            (reducedMotion ? 0 : time * 0.0014 * energy)
          const harmonic =
            Math.sin(phase) * 10 +
            Math.sin(phase * 0.47 + line * 0.8) * 18 +
            Math.cos(phase * 1.8) * 3
          const lineCenter = (line - lines / 2) / (lines / 2)
          const envelope = Math.pow(1 - Math.min(Math.abs(lineCenter), 1), 1.8)
          const pointerWave =
            Math.sin(point * 0.42 + time * 0.003) *
            pointerDistance *
            (30 + pointer.current.y * 25)
          const y =
            yBase +
            harmonic * centerPull * envelope * energy +
            pointerWave * envelope
          if (point === 0) context.moveTo(x, y)
          else context.lineTo(x, y)
        }
        const accent =
          line === Math.floor(lines * 0.36) || line === Math.floor(lines * 0.63)
        context.strokeStyle = accent
          ? "rgba(117, 108, 255, .82)"
          : `rgba(236, 235, 227, ${0.11 + line * 0.002})`
        context.lineWidth = accent ? 1.15 : 0.7
        context.stroke()
      }
      frame = requestAnimationFrame(draw)
    }

    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer.current = {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height,
        inside: true,
      }
    }
    const onLeave = () => {
      pointer.current.inside = false
    }
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const onMotionChange = () => {
      reducedMotion = media.matches
    }

    resize()
    window.addEventListener("resize", resize)
    canvas.addEventListener("pointermove", onMove)
    canvas.addEventListener("pointerleave", onLeave)
    const unsubscribeMedia = subscribeMediaQuery(media, onMotionChange)
    frame = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
      canvas.removeEventListener("pointermove", onMove)
      canvas.removeEventListener("pointerleave", onLeave)
      unsubscribeMedia()
    }
  }, [active])

  return <canvas ref={canvasRef} className="wave-field" aria-hidden="true" />
}

function MusicWave({ active }: { active: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pointer = useRef({ x: 0.5, y: 0.5, inside: false })

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const context = canvas.getContext("2d")
    if (!context) return

    let frame = 0
    let width = 0
    let height = 0
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      const ratio = Math.min(window.devicePixelRatio || 1, 2)
      width = rect.width
      height = rect.height
      canvas.width = Math.round(width * ratio)
      canvas.height = Math.round(height * ratio)
      context.setTransform(ratio, 0, 0, ratio, 0, 0)
    }

    const waveY = (
      x: number,
      time: number,
      layer: number,
      amplitude: number,
    ) => {
      const normalized = x / Math.max(width, 1)
      const cursorPull = pointer.current.inside
        ? Math.exp(-Math.pow((normalized - pointer.current.x) / 0.16, 2)) *
          (pointer.current.y - 0.5) *
          100
        : 0
      const envelope = Math.sin(normalized * Math.PI)
      return (
        height / 2 +
        Math.sin(normalized * 18 + time * (0.0011 + layer * 0.00009) + layer) *
          amplitude *
          envelope +
        Math.cos(normalized * 7 - time * 0.0007 + layer * 1.7) *
          amplitude *
          0.45 +
        cursorPull * envelope
      )
    }

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height)
      const motionTime = media.matches ? 0 : time
      const energy = active ? 1 : 0.42

      context.strokeStyle = "rgba(233, 232, 223, .14)"
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(0, height / 2)
      context.lineTo(width, height / 2)
      context.stroke()

      const bars = width < 700 ? 46 : 92
      for (let index = 0; index < bars; index += 1) {
        const x = (index / (bars - 1)) * width
        const normalized = index / (bars - 1)
        const envelope = Math.pow(Math.sin(normalized * Math.PI), 0.65)
        const pulse =
          0.35 +
          Math.abs(
            Math.sin(index * 0.81 + motionTime * 0.0024) *
              Math.cos(index * 0.17 - motionTime * 0.0013),
          )
        const barHeight = (7 + pulse * 64 * energy) * envelope
        const highlighted = index % 11 === 0 || index % 17 === 0
        context.strokeStyle = highlighted
          ? "rgba(117, 108, 255, .9)"
          : "rgba(233, 232, 223, .32)"
        context.lineWidth = highlighted ? 2 : 1
        context.beginPath()
        context.moveTo(x, height / 2 - barHeight)
        context.lineTo(x, height / 2 + barHeight)
        context.stroke()
      }

      for (let layer = 0; layer < 7; layer += 1) {
        const amplitude = (16 + layer * 7) * energy
        context.beginPath()
        for (let x = -5; x <= width + 5; x += 5) {
          const y = waveY(x, motionTime, layer, amplitude)
          if (x === -5) context.moveTo(x, y)
          else context.lineTo(x, y)
        }
        context.strokeStyle =
          layer === 2
            ? "rgba(117, 108, 255, .95)"
            : layer === 5
              ? "rgba(181, 176, 255, .65)"
              : `rgba(233, 232, 223, ${0.08 + layer * 0.035})`
        context.lineWidth = layer === 2 ? 2.2 : 0.8
        context.stroke()
      }

      for (let particle = 0; particle < 28; particle += 1) {
        const progress =
          (particle / 28 +
            motionTime * (0.000015 + (particle % 4) * 0.000004)) %
          1
        const x = progress * width
        const layer = particle % 7
        const y = waveY(x, motionTime, layer, (16 + layer * 7) * energy)
        context.beginPath()
        context.arc(x, y, particle % 6 === 0 ? 2.4 : 1.1, 0, Math.PI * 2)
        context.fillStyle =
          particle % 6 === 0
            ? "rgba(117, 108, 255, .95)"
            : "rgba(233, 232, 223, .55)"
        context.fill()
      }

      frame = requestAnimationFrame(draw)
    }

    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      pointer.current = {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height,
        inside: true,
      }
    }
    const onLeave = () => {
      pointer.current.inside = false
    }

    resize()
    window.addEventListener("resize", resize)
    canvas.addEventListener("pointermove", onMove)
    canvas.addEventListener("pointerleave", onLeave)
    frame = requestAnimationFrame(draw)

    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
      canvas.removeEventListener("pointermove", onMove)
      canvas.removeEventListener("pointerleave", onLeave)
    }
  }, [active])

  return (
    <div className={`music-wave ${active ? "is-active" : ""}`}>
      <div className="music-wave-meta" aria-hidden="true">
        <span>AMPLITUDE / 02</span>
        <span>{active ? "LIVE FREQUENCY" : "SIGNAL RESTING"}</span>
        <span>44.1 KHZ</span>
      </div>
      <canvas
        ref={canvasRef}
        aria-label="Interactive generative audio visualization"
      />
      <div className="wave-orbit wave-orbit--one" aria-hidden="true" />
      <div className="wave-orbit wave-orbit--two" aria-hidden="true" />
    </div>
  )
}

function PracticeRowContent({
  practice,
}: {
  practice: typeof practices[number]
}) {
  return (
    <>
      <span>{practice.number}</span>
      <h3>{practice.title}</h3>
      <p>{practice.note}</p>
      <Arrow />
    </>
  )
}

function PortfolioHeader() {
  const [menuOpen, setMenuOpen] = useState(false)
  const links = [
    ["Work", "/work/visual-identities/"],
    ["Sound", "/#sound"],
    ["About", "/#about"],
    ["Contact", "/#contact"],
  ]

  return (
    <header className="site-header">
      <div className="brand-lockup">
        <a className="logo" href="/" aria-label="llull, home">
          llull<sup>®</sup>
        </a>
        <AudioVisualizer />
      </div>
      <p className="header-practice">
        Independent creative practice
        <br />
        Prishtina, Kosovo
      </p>
      <button
        className="menu-toggle"
        type="button"
        aria-expanded={menuOpen}
        aria-controls="portfolio-nav"
        onClick={() => setMenuOpen((value) => !value)}
      >
        {menuOpen ? "Close" : "Menu"}
      </button>
      <nav
        id="portfolio-nav"
        className={menuOpen ? "is-open" : ""}
        aria-label="Primary navigation"
        aria-hidden={
          !menuOpen && window.matchMedia("(max-width: 900px)").matches
        }
      >
        {links.map(([label, href], index) => (
          <a
            key={label}
            href={href}
            tabIndex={
              !menuOpen && window.matchMedia("(max-width: 900px)").matches
                ? -1
                : undefined
            }
            onClick={() => setMenuOpen(false)}
          >
            <small>0{index + 1}</small>
            {label}
          </a>
        ))}
      </nav>
    </header>
  )
}

function VisualIdentitiesPage() {
  const [activeProject, setActiveProject] =
    useState<typeof visualIdentityProjects[number] | null>(null)
  const lightboxRef = useRef<HTMLDivElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const lastTriggerRef = useRef<HTMLAnchorElement>(null)
  const listingScrollPosition = useRef(0)

  const handleProjectPointerMove = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return
    }

    const bounds = event.currentTarget.getBoundingClientRect()
    const x = ((event.clientX - bounds.left) / bounds.width - 0.5) * 20
    const y = ((event.clientY - bounds.top) / bounds.height - 0.5) * 20

    const rings = event.currentTarget.querySelector<HTMLElement>(
      ".portfolio-project-image__rings--identity",
    )
    if (!rings) return

    for (const [layer, depth] of [
      ["outer", 0.35],
      ["middle", 0.55],
      ["inner", 0.75],
    ] as const) {
      rings.style.setProperty(`--${layer}-x`, `${x * depth}px`)
      rings.style.setProperty(`--${layer}-y`, `${y * depth}px`)
    }
  }

  const handleProjectPointerLeave = (
    event: ReactPointerEvent<HTMLDivElement>,
  ) => {
    const rings = event.currentTarget.querySelector<HTMLElement>(
      ".portfolio-project-image__rings--identity",
    )
    if (!rings) return

    for (const layer of ["outer", "middle", "inner"] as const) {
      rings.style.setProperty(`--${layer}-x`, "0px")
      rings.style.setProperty(`--${layer}-y`, "0px")
    }
  }

  useEffect(() => {
    if (!activeProject) return

    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = "hidden"
    closeButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault()
        setActiveProject(null)
        return
      }

      if (event.key !== "Tab" || !lightboxRef.current) return
      const focusable = lightboxRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
      )
      if (!focusable.length) return

      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      document.documentElement.style.overflow = previousOverflow
      window.scrollTo(0, listingScrollPosition.current)
      lastTriggerRef.current?.focus({ preventScroll: true })
    }
  }, [activeProject])

  return (
    <>
      <main
        className="portfolio-page portfolio-listing"
        aria-hidden={activeProject ? true : undefined}
        inert={activeProject !== null}
      >
        <PortfolioHeader />
        <section className="portfolio-content">
          <div className="section-label">
            <p>Selected visual work / 01</p>
            <p>
              Identity systems
              <br />
              and visual languages.
            </p>
          </div>
          <div className="portfolio-heading">
            <h1>
              Visual
              <br />
              <em>identities.</em>
            </h1>
            <span className="edition">
              05
              <br />
              PROJECTS
            </span>
          </div>
          <div className="portfolio-project-grid">
            {visualIdentityProjects.map((project, index) => (
              <a
                className="portfolio-project-card"
                href={`/work/visual-identities/${project.slug}/`}
                key={project.slug}
                onClick={(event) => {
                  event.preventDefault()
                  listingScrollPosition.current = window.scrollY
                  lastTriggerRef.current = event.currentTarget
                  setActiveProject(project)
                }}
              >
                <div
                  className="portfolio-project-image portfolio-project-image--identity"
                  onPointerMove={handleProjectPointerMove}
                  onPointerLeave={handleProjectPointerLeave}
                  onPointerDown={handleProjectPointerMove}
                  onPointerUp={handleProjectPointerLeave}
                  onPointerCancel={handleProjectPointerLeave}
                >
                  <img src={project.coverImage} alt={project.coverAlt} />
                  <span
                    className="portfolio-project-image__rings portfolio-project-image__rings--identity"
                    aria-hidden="true"
                  />
                  <span className="portfolio-project-image__number">
                    PROJECT / {String(index + 1).padStart(2, "0")}
                  </span>
                  <Arrow />
                </div>
                <div
                  className={`portfolio-project-copy${
                    project.description
                      ? ""
                      : " portfolio-project-copy--no-description"
                  }`}
                >
                  <h2>{project.title}</h2>
                  {project.description && <p>{project.description}</p>}
                </div>
              </a>
            ))}
          </div>
          <a className="portfolio-back-link" href="/#work">
            <Arrow down />
            <span>Back to selected work</span>
          </a>
        </section>
      </main>
      {activeProject && (
        <div
          className="portfolio-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${activeProject.title} project presentation`}
          ref={lightboxRef}
        >
          <button
            className="portfolio-lightbox__close"
            type="button"
            aria-label="Close project presentation"
            onClick={() => setActiveProject(null)}
            ref={closeButtonRef}
          >
            <span aria-hidden="true">×</span>
          </button>
          <div className="portfolio-lightbox__scroll">
            <BrandPresentationPage project={activeProject} overlay />
          </div>
        </div>
      )}
    </>
  )
}

function BrandPresentationPage({
  project,
  overlay = false,
}: {
  project: typeof visualIdentityProjects[number]
  overlay?: boolean
}) {
  useEffect(() => {
    const items = document.querySelectorAll<HTMLElement>("[data-reveal]")
    if (typeof IntersectionObserver === "undefined") {
      items.forEach((item) => item.classList.add("is-visible"))
      return
    }

    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach(
          (entry) =>
            entry.isIntersecting && entry.target.classList.add("is-visible"),
        ),
      { threshold: 0.12 },
    )
    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [project.slug])

  return (
    <main
      className={`portfolio-page portfolio-presentation portfolio-presentation--natural${
        overlay ? " portfolio-presentation--overlay" : ""
      }`}
    >
      {!overlay && <PortfolioHeader />}
      <section className="portfolio-content">
        {!overlay && (
          <div className="portfolio-breadcrumbs">
            <a href="/">Home</a>
            <span>/</span>
            <a href="/work/visual-identities/">Visual identities</a>
            <span>/</span>
            <span>{project.title}</span>
          </div>
        )}
        <div className="portfolio-project-intro" data-reveal>
          <div>
            <p className="section-label-text">
              {"category" in project ? project.category : "Visual identity"}
              {"year" in project && project.year ? ` / ${project.year}` : ""}
            </p>
            <h1>{project.title}</h1>
            {project.description && (
              <p className="portfolio-project-description">
                {project.description}
              </p>
            )}
          </div>
          {project.overview && (
            <p className="portfolio-project-overview">{project.overview}</p>
          )}
        </div>
        {project.details.length > 0 && (
          <div className="portfolio-project-details" data-reveal>
            {project.details.map((detail) => (
              <section key={detail.label}>
                <h2>{detail.label}</h2>
                <p>{detail.text}</p>
              </section>
            ))}
          </div>
        )}
        <div className="portfolio-visuals">
          {project.sections.map((section, index) => (
            <figure className="portfolio-visual" key={section.id} data-reveal>
              <img
                src={section.image}
                alt={section.imageAlt}
                loading={index === 0 ? "eager" : "lazy"}
              />
              {(section.title || section.description) && (
                <figcaption>
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <div>
                    {section.title && <h2>{section.title}</h2>}
                    {section.description && <p>{section.description}</p>}
                  </div>
                </figcaption>
              )}
            </figure>
          ))}
        </div>
        {!overlay && (
          <a className="portfolio-back-link" href="/work/visual-identities/">
            <Arrow down />
            <span>All visual identities</span>
          </a>
        )}
      </section>
    </main>
  )
}

function PortfolioRouter() {
  const pathname = window.location.pathname.replace(/\/+$/, "") || "/"
  const listingPath = "/work/visual-identities"
  const project = visualIdentityProjects.find(
    (item) => pathname === `${listingPath}/${item.slug}`,
  )

  if (pathname === listingPath) return <VisualIdentitiesPage />
  if (project) return <BrandPresentationPage project={project} />
  return <FigmaHomePage />
}


function App() {
  return <PortfolioRouter />
}

export default App
