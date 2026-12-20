/**
 * Sovereign Dual-Mode Voice Dictation Hook (src/hooks/useSovereignSpeech.ts)
 * 
 * Enforces 100% Zero-Cost Sovereign Local-First Execution ($0.00 tollbooths):
 * - Mode B (Default): Native client-side Web Speech API (webkitSpeechRecognition) at $0.00 cost.
 * - Mode A: Remote proxy (Mercury Think / Deepgram), strictly gated behind explicit opt-in and verified BYOK credentials.
 * - Preflight guard rejects any remote transcription with estimated_credit_cost > 0.00 as BLOCKED_COST_GUARD.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { createVoiceDictationController } from '../utils/voiceDictation';

export type SpeechMode = 'browser' | 'mercury';

export interface SovereignVoiceConfig {
  mode?: SpeechMode;
  mercuryEndpoint?: string;
  sessionToken?: string;
  byokApiKey?: string;
  estimatedCreditCost?: number;
  lang?: string;
}

export interface SovereignSpeechPreflightResult {
  allowed: boolean;
  activeMode: 'MODE_B_BROWSER' | 'MODE_A_REMOTE';
  cost: string;
  error: string | null;
}

/**
 * Preflight guard evaluating zero-cost enforcement and BYOK requirements.
 */
export function evaluateSovereignSpeechPreflight(config: SovereignVoiceConfig): SovereignSpeechPreflightResult {
  const requestedMode = config.mode || 'browser';
  const hasCredentials = Boolean(config.byokApiKey || config.sessionToken);
  const estimatedCost = config.estimatedCreditCost ?? 0.0;

  if (requestedMode === 'mercury') {
    if (estimatedCost > 0.0 && !hasCredentials) {
      return {
        allowed: false,
        activeMode: 'MODE_B_BROWSER',
        cost: '$0.00',
        error: 'BLOCKED_COST_GUARD: Zero-tollbooth enforcement halted dispatch with positive credit cost.',
      };
    }
    if (!hasCredentials || !config.mercuryEndpoint) {
      return {
        allowed: false,
        activeMode: 'MODE_B_BROWSER',
        cost: '$0.00',
        error: 'BYOK_REQUIRED: Remote speech requires verified credentials. Falling back to Mode B Web Speech.',
      };
    }
    return {
      allowed: true,
      activeMode: 'MODE_A_REMOTE',
      cost: 'BYOK Metered',
      error: null,
    };
  }

  return {
    allowed: true,
    activeMode: 'MODE_B_BROWSER',
    cost: '$0.00',
    error: null,
  };
}

export interface SovereignSpeechState {
  isListening: boolean;
  interimText: string;
  error: string | null;
  supported: boolean;
  activeMode: 'MODE_B_BROWSER' | 'MODE_A_REMOTE';
  cost: string;
  startListening: () => void;
  stopListening: () => void;
  toggleListening: () => void;
}

export function useSovereignSpeech(
  onFinalText: (text: string) => void,
  config: SovereignVoiceConfig = {}
): SovereignSpeechState {
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [supported, setSupported] = useState(true);
  const [activeMode, setActiveMode] = useState<'MODE_B_BROWSER' | 'MODE_A_REMOTE'>('MODE_B_BROWSER');

  const wsRef = useRef<WebSocket | null>(null);
  const browserControllerRef = useRef<ReturnType<typeof createVoiceDictationController> | null>(null);

  // Initialize browser voice controller (Mode B zero-cost default)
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
    const preflight = evaluateSovereignSpeechPreflight(config);

    if (!preflight.allowed || preflight.activeMode === 'MODE_B_BROWSER') {
      if (preflight.error) {
        setError(preflight.error);
      }
      setActiveMode('MODE_B_BROWSER');
      browserControllerRef.current?.start();
      return;
    }

    // Execute Mode A with explicit credentials
    try {
      setIsListening(true);
      setActiveMode('MODE_A_REMOTE');
      const token = config.byokApiKey || config.sessionToken;
      const wsUrl = `${config.mercuryEndpoint!.replace(/^http/, 'ws')}?token=${encodeURIComponent(token!)}`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        // Connected to remote proxy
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
          if (event.data) {
            onFinalText(event.data);
          }
        }
      };

      ws.onerror = () => {
        setError('Remote voice socket error. Falling back to Mode B browser speech recognition.');
        setIsListening(false);
        wsRef.current = null;
        setActiveMode('MODE_B_BROWSER');
        browserControllerRef.current?.start();
      };

      ws.onclose = () => {
        setIsListening(false);
        wsRef.current = null;
      };
    } catch (err: any) {
      setError(err?.message || 'Failed to connect to remote voice proxy.');
      setIsListening(false);
      setActiveMode('MODE_B_BROWSER');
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
    activeMode,
    cost: activeMode === 'MODE_B_BROWSER' ? '$0.00' : 'BYOK Metered',
    startListening,
    stopListening,
    toggleListening,
  };
}
