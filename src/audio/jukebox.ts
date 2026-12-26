import { dance } from '../config/rides';

// Every file in the folder joins in by itself. A tempo in its name, such as `sleigh-ride-120bpm.mp3`,
// sets the beat of the dance. Use only music that may be published.
const songs = Object.values(
  import.meta.glob<string>('/public/assets/songs/*.{wav,mp3,m4a,ogg,WAV,MP3,M4A,OGG}', {
    eager: true,
    query: '?url',
    import: 'default',
  }),
);
/** The music and the dance last this long. A shorter song ends by itself. */
const playS = 15;
/** Santa comes with a song that has his name in its file name, and it plays to its end. */
const isSanta = (url: string) => /santa/i.test(decodeURI(url));
const fadeS = 1.2;
const volume = 0.7;

const tempoOf = (url: string) => Number(/(\d{2,3})\s*bpm/i.exec(decodeURI(url))?.[1] ?? dance.bpm);

/** Plays one song at a time, in file name order. `onChange` receives the tempo, or 0 at the end. */
export function createJukebox(onChange: (bpm: number, santa: boolean) => void) {
  const listeners = new AbortController();
  let audio: HTMLAudioElement | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let next = 0;
  let playing = false;

  function stop() {
    clearTimeout(timer);
    audio?.pause();
    audio = undefined;
    if (playing) onChange(0, false);
    playing = false;
  }
  function start() {
    stop();
    playing = true;
    const url = songs[next++ % songs.length];
    if (!url) {
      timer = setTimeout(stop, playS * 1000);
      onChange(dance.bpm, false);
      return;
    }
    const song = new Audio(url);
    audio = song;
    song.volume = volume;
    const end = () => {
      if (audio === song) stop();
    };
    // Song time, so a hidden tab that pauses the song does not use it up.
    song.addEventListener('timeupdate', () => {
      const left = (isSanta(url) ? song.duration : playS) - song.currentTime;
      if (left <= 0) end();
      else song.volume = volume * Math.min(1, left / fadeS);
    });
    song.addEventListener('ended', end);
    song.addEventListener('error', end);
    // They start to dance with the first sound.
    song.addEventListener('playing', () => {
      if (audio === song) onChange(tempoOf(url), isSanta(url));
    });
    song.play().catch(end);
  }
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden) audio?.pause();
      else audio?.play().catch(stop);
    },
    { signal: listeners.signal },
  );
  return {
    hasSongs: songs.length > 0,
    get playing() {
      return playing;
    },
    /** Play a song, or another one than now. */
    next: start,
    stop,
    destroy() {
      listeners.abort();
      stop();
    },
  };
}
