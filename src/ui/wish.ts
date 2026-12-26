type Recognition = {
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => Recognition;
  webkitSpeechRecognition?: new () => Recognition;
};

export function mountWish(deck: HTMLElement, celebrate: () => void, signal: AbortSignal) {
  const form = deck.querySelector<HTMLFormElement>('.wish-form');
  const input = form?.querySelector('textarea');
  const mic = form?.querySelector<HTMLButtonElement>('.wish-mic');
  const send = form?.querySelector<HTMLButtonElement>('.wish-send');
  const status = form?.querySelector<HTMLElement>('.wish-voice-status');
  if (!form || !input || !mic || !send || !status) return;

  const speech = window as SpeechWindow;
  const Recognizer = speech.SpeechRecognition ?? speech.webkitSpeechRecognition;
  let recording: Recognition | undefined;
  let stopping = false;
  const sync = () => {
    send.hidden = send.disabled = !input.value.trim();
  };
  const showListening = (listening: boolean) => {
    mic.setAttribute('aria-pressed', String(listening));
    mic.title = listening ? 'Stop dictation' : 'Dictate your wish';
    mic.setAttribute('aria-label', mic.title);
  };
  function finishVoice(abort = false) {
    const active = recording;
    recording = undefined;
    stopping = false;
    showListening(false);
    if (!active) return;
    active.onresult = active.onerror = active.onend = null;
    if (abort) active.abort();
  }

  const clearVoice = () => {
    finishVoice(true);
    status.textContent = '';
  };
  signal.addEventListener('abort', clearVoice, { once: true });
  window.addEventListener('pagehide', clearVoice, { signal });
  document.addEventListener(
    'visibilitychange',
    () => {
      if (document.hidden && recording) clearVoice();
    },
    { signal },
  );
  input.addEventListener(
    'input',
    () => {
      clearVoice();
      sync();
    },
    { signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (!event.isComposing && event.key === 'Escape' && recording) {
        event.preventDefault();
        clearVoice();
      }
    },
    { signal },
  );
  input.addEventListener(
    'keydown',
    (event) => {
      if (!event.isComposing && event.key === 'Enter' && !event.shiftKey) {
        event.preventDefault();
        form.requestSubmit();
      }
    },
    { signal },
  );

  mic.addEventListener(
    'click',
    () => {
      if (!Recognizer) {
        status.textContent = 'Voice is unavailable here. You can type your wish.';
        return;
      }
      if (recording) {
        if (!stopping) {
          stopping = true;
          status.textContent = 'Finishing…';
          recording.stop();
        }
        return;
      }
      const active = new Recognizer();
      active.interimResults = true;
      const draft = input.value;
      const prefix = draft.trimEnd();
      let heard = false;
      recording = active;
      active.onresult = ({ results }) => {
        const words = Array.from(results, (result) => result[0]?.transcript.trim())
          .filter(Boolean)
          .join(' ');
        heard = Boolean(words);
        input.value = (heard ? [prefix, words].filter(Boolean).join(' ') : draft).slice(
          0,
          input.maxLength,
        );
        sync();
      };
      active.onerror = ({ error }) => {
        finishVoice();
        status.textContent =
          error === 'not-allowed' || error === 'service-not-allowed'
            ? 'Microphone access was denied. You can type your wish.'
            : 'Santa missed that one. Try the mic again or type your wish.';
      };
      active.onend = () => {
        finishVoice();
        if (heard && document.activeElement === mic) input.focus({ preventScroll: true });
        status.textContent = heard
          ? 'Santa heard you. Edit your wish or send it when you’re ready.'
          : 'Santa missed that one. Try the mic again or type your wish.';
      };
      try {
        active.start();
        showListening(true);
        status.textContent = 'Go ahead, tell Santa your wish…';
      } catch {
        finishVoice();
        status.textContent = 'Voice is unavailable here. You can type your wish.';
      }
    },
    { signal },
  );

  form.addEventListener(
    'submit',
    (event) => {
      event.preventDefault();
      if (!input.value.trim()) return;
      form.reset();
      sync();
      clearVoice();
      input.blur();
      celebrate();
    },
    { signal },
  );
  return () => {
    clearVoice();
    form.reset();
    sync();
  };
}
