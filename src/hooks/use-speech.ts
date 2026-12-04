/**
 * Sovereign Dual-Mode Voice Hook (src/hooks/use-speech.ts)
 * 
 * Mode A: Mercury Voice Proxy (WebSocket streaming to Deepgram with 48-hex ephemeral session token)
 * Mode B: Zero-Tollbooth Web Speech Fallback (webkitSpeechRecognition / SpeechRecognition)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createVoiceDictationController } from '../utils/voiceDictation';

export interface SovereignVoiceConfig {
  mode: 'browser' | 'mercury';
  mercuryEndpoint?: string;
  sessionToken?: string;
  lang?: string;
}

export function useSovereignSpeech(
  onFinalText: (text: string) => void,
  config: SovereignVoiceConfig = { mode: 'browser' }
) {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);

  const wsRef = useRef<WebSocket | null>(null);
  const browserControllerRef = useRef<ReturnType<typeof createVoiceDictationController> | null>(null);

  // Initialize browser voice controller (Mode B fallback)
  useEffect(() => {
    const controller = createVoiceDictationController(
      {
        onRecordingChange: (recording) => setIsListening(recording),
        onInterimTranscript: (interim) => setInterimText(interim),
        onFinalTranscript: (final) => onFinalText(final),
        onError: (err) => setError(err),
        onSupportChange: (sup) => setSupported(sup),
      },
      { lang: config.lang || 'en-US' }
    );
    browserControllerRef.current = controller;

    return () => {
      controller.destroy();
    };
  }, [config.lang, onFinalText]);

  const startListening = useCallback(() => {
    setError(null);
    if (config.mode === 'mercury' && config.mercuryEndpoint && config.sessionToken) {
      try {
        setIsListening(true);
        const wsUrl = `${config.mercuryEndpoint.replace(/^http/, 'ws')}?token=${config.sessionToken}`;
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        ws.onopen = () => {
          // Connected to Mercury Voice Proxy
        };

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.interim) {
              setInterimText(data.interim);
            }
            if (data.final) {
              onFinalText(data.final);
              setInterimText('');
            }
          } catch {
            // Raw text message fallback
            if (event.data) {
              onFinalText(event.data);
            }
          }
        };

        ws.onerror = () => {
          setError('Mercury voice socket error. Falling back to browser speech recognition.');
          setIsListening(false);
          wsRef.current = null;
          // Fallback to browser mode
          browserControllerRef.current?.start();
        };

        ws.onclose = () => {
          setIsListening(false);
          wsRef.current = null;
        };
      } catch (err: any) {
        setError(err?.message || 'Failed to connect to Mercury Voice proxy.');
        setIsListening(false);
        browserControllerRef.current?.start();
      }
    } else {
      // Mode B: Browser Native Web Speech
      browserControllerRef.current?.start();
    }
  }, [config, onFinalText]);

  const stopListening = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
      setIsListening(false);
      setInterimText('');
    } else {
      browserControllerRef.current?.stop();
    }
  }, []);

  const toggleListening = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return {
    isListening,
    interimText,
    error,
    supported,
    startListening,
    stopListening,
    toggleListening,
  };
}
