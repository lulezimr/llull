export const spotify = "https://open.spotify.com/artist/0SSC8QvDtdAIgnOisG3B0K"
export const youtube = "https://www.youtube.com/@llull.r"
export const official = "https://www.llullin.com"
export const subscribe = "https://www.youtube.com/channel/UCggtl_G_nRh54t44my2IKZg?sub_confirmation=1"

export const videos = [
  { id: "ZYm_3KhlLcI", title: "A Dried-Up Sea", label: "Music video", date: "2026-11-22" },
  { id: "L31JqlgTl3w", title: "Fading Out Inside", label: "Music video", date: "2026-10-17" },
  { id: "PH1_CMg51JU", title: "Numb", label: "Music video", date: "2026-10-01" },
  { id: "Fr8tx_VWbpk", title: "Silence – Demo", label: "Demo", date: "2026-08-25" },
  { id: "zZs-NeIxpUA", title: "I Remain — Demo", label: "Demo", date: "2026-05-14" },
  { id: "gM9RIoI6Vkg", title: "I'm going numb – Demo", label: "Demo", date: "2026-03-22" },
]

export type Video = (typeof videos)[number]

export const releases = [
  {
    key: "a-dried-up-sea", title: "A Dried-up Sea", type: "Single", date: "2026-12-01", duration: "2:32",
    album: "03KTd8LJ2kzYgSfpL87pyS", track: "3Sj8ja49nUekzPdbrTmKEc", video: videos[0],
    description: "A single by llull, released December 1, 2026.",
    spotifyUrl: "https://open.spotify.com/track/3Sj8ja49nUekzPdbrTmKEc",
  },
  {
    key: "fading", title: "Fading Out Inside", type: "Single", date: "2026-09-01", duration: "3:25",
    album: "0AnMpU0drw9ch5p8ygzRTe", track: "1sf9Ohbp5N7x5k1irhQYF1", video: videos[1],
    description: "An alternative rock / grunge song about emotional exhaustion and the feeling of slowly losing yourself.",
  },
  {
    key: "remain", title: "I Remain (Demo)", type: "Single · Demo", date: "2026-05-05", duration: "3:45",
    album: "6RJAHIDXcJfaawkQSmSFii", track: "00VzRXF9X4sbuKv6FKF6H4", video: videos[4],
    description: "A demo about emotional loss, broken trust, and what remains after someone leaves.",
  },
  {
    key: "numb", title: "Numb", type: "Single", date: "2025-10-01", duration: "3:23",
    album: "0bF72vDAVO7xPkYB0hNXBi", track: "2v1iDDoMe5HsvYlqr8oVAU", video: videos[2],
    description: "An alternative rock / grunge song about emotional numbness and losing connection with yourself.",
  },
]

export type Release = (typeof releases)[number]

export const lyrics = [
  { title: "A Dried-Up Sea", video: videos[0], image: `${videos[0].id}.jpg`, verses: [
    ["Verse 1", `I buried summer\nunder snow,\nJust to hide\nwhat wouldn't go.\n\nThe moon grew old\nabove my door,\nStill counting steps\nthat weren't yours anymore.`],
    ["Chorus", `You're the echo\nthe canyon keeps,\nLong after voices\nfall asleep.\n\nLike a lighthouse\nin a dried-up sea,\nStill shining for\nwhat will never be.`],
    ["Verse 2", `I wear your absence\nlike borrowed skin,\nA house of windows\nwith nobody in.\n\nThe clocks grew roots\ninside the walls,\nAnd every hour\nforgot to fall.`],
    ["Bridge", `Some ghosts don't haunt,\nthey quietly stay,\nLike dust on pictures\ntime can't take away.`],
  ] },
  { title: "Fading Out Inside", video: videos[1], image: "fading.jpg", verses: [
    ["Verse 1", `I'm falling through the cracks\nMy shadows pull me down\nI reach for fading light\nBut nothing makes a sound`],
    ["Refrain", `No breath, no reason why\nI'm fading out inside\nNo breath, no reason why\nNothing left behind my eyes`],
    ["Verse 2", `I'm sinking through the dark\nThe walls begin to close\nI feel the fire going down\nAnd something in me breaks`],
    ["Refrain", `No breath, no reason why\nI'm fading out inside\nNo breath, no reason why\nNothing left behind my eyes`],
  ] },
  { title: "Numb", video: videos[2], image: "numb.jpg", verses: [
    ["Verse 1", `I feel cold again\nHands start to shake\nScars on my skin\nWon’t go away\n\nDark in my head\nCan’t feel the pain\nBlood in the sink\nDown the drain`],
    ["Chorus", `I'm going numb\nI can't feel my face\nLight going out\nI fall in place\n\nI'm going numb\nEverything fades\nEyes getting dark\nLost in the grey`],
    ["Verse 2", `I walk slow again\nKnees hit the floor\nI'm fading out\nThen beats no more\n\nMy voice seems far\nLike falling rain\nI close my eyes\nTo hide the pain`],
  ] },
  { title: "Silence", video: videos[3], image: `${videos[3].id}.jpg`, verses: [
    ["Verse 1", `You found me there\nwhere I went numb,\nWhere even days\nfelt hard to touch.\n\nYou spoke so soft\ninside my noise,\nLike silence finally\nfound a voice.`],
    ["Chorus", `Now every night\nforgets to end,\nYour shadow stays\nwhere you once slept.\n\nI still feel warm\nwhere you once were,\nLike empty space\ncan somehow hurt.`],
    ["Bridge", `Some people live\nfor years in you,\nWithout ever\nstaying long.`],
  ] },
  { title: "I Remain", video: videos[4], image: "remain.jpg", verses: [
    ["Verse 1", `I'm falling back,\nbut still I stayed,\nNow you're gone,\nand I remain.`],
    ["Chorus", `I let you in\nwhere no one's been,\nNow all I hear\nis where you've been.`],
    ["Verse 2", `Now every night\nstays too long,\nI taste your name\nin every song.`],
    ["Chorus", `I let you in\nwhere no one's been,\nNow all I hear\nis where you've been.`],
  ] },
]

export type Lyric = (typeof lyrics)[number]
