import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionResultLike {
  readonly length: number;
  readonly isFinal: boolean;
  [index: number]: { readonly transcript: string };
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
}

interface UseVoiceInputOptions {
  continuous?: boolean;
  interimResults?: boolean;
  lang?: string;
}

export function useVoiceInput(
  onTranscript: (text: string) => void,
  options?: UseVoiceInputOptions
) {
  const [listening, setListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;

  const continuous = options?.continuous ?? false;
  const interimResults = options?.interimResults ?? true;
  const lang = options?.lang ?? 'id-ID';

  const isSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as WindowWithSpeech).SpeechRecognition ||
        (window as WindowWithSpeech).webkitSpeechRecognition
    );

  const stop = useCallback(() => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore already stopped instances
    }
    setInterimTranscript('');
    setListening(false);
  }, []);

  const start = useCallback(() => {
    setVoiceNotice(null);
    setInterimTranscript('');

    const w = window as WindowWithSpeech;
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) {
      setVoiceNotice(
        'Browser ini belum mendukung dikte suara langsung. Gunakan keyboard HP atau contoh cepat di bawah.'
      );
      return;
    }

    try {
      const recognition = new Ctor();
      recognition.lang = lang;
      recognition.interimResults = interimResults;
      recognition.continuous = continuous;

      recognition.onresult = (event) => {
        let interim = '';
        let finalChunk = '';
        for (let i = event.resultIndex ?? 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript?.trim() ?? '';
          if (!text) continue;
          if (result.isFinal) {
            finalChunk = finalChunk ? `${finalChunk} ${text}` : text;
          } else {
            interim = interim ? `${interim} ${text}` : text;
          }
        }
        setInterimTranscript(interim);
        if (finalChunk) {
          onTranscriptRef.current(finalChunk);
        }
      };

      recognition.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setVoiceNotice('Izin mikrofon ditolak. Aktifkan izin mic di browser untuk dikte suara.');
        } else if (event.error === 'no-speech') {
          setVoiceNotice('Belum ada suara terdeteksi. Coba bicara lebih dekat ke mic.');
        } else if (event.error !== 'aborted') {
          setVoiceNotice('Suara belum terbaca dengan jelas. Coba ulangi atau ketik langsung.');
        }
        setInterimTranscript('');
        setListening(false);
      };

      recognition.onend = () => {
        setInterimTranscript('');
        setListening(false);
      };

      recRef.current = recognition;
      recognition.start();
      setListening(true);
    } catch {
      setVoiceNotice('Gagal membuka mikrofon pada perangkat ini.');
      setInterimTranscript('');
      setListening(false);
    }
  }, [continuous, interimResults, lang]);

  const toggle = useCallback(() => {
    if (listening) {
      stop();
    } else {
      start();
    }
  }, [listening, start, stop]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore cleanup stop errors
      }
    };
  }, []);

  return {
    isSupported,
    listening,
    interimTranscript,
    voiceNotice,
    start,
    stop,
    toggle,
    clearNotice: () => setVoiceNotice(null),
  };
}
