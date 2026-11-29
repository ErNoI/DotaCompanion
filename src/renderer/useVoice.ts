import { useEffect, useRef } from 'react';
import { Announcer } from '../shared/announcer';
import type { GameSnapshot } from '../shared/gameTracker';
import { VOICE_ITEMS, type VoicePreferences } from '../shared/preferences';

const ALL_IDS = new Set(VOICE_ITEMS.map((item) => item.id));

/** Speaks text with the Windows text-to-speech voice. */
export function speak(text: string, volume: number): void {
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.volume = volume;
  utterance.rate = 1.05;
  window.speechSynthesis.speak(utterance);
}

/** Reads out upcoming events as they come within their lead time. */
export function useVoiceAnnouncements(
  game: GameSnapshot | null,
  voice: VoicePreferences,
): void {
  const announcer = useRef(new Announcer());

  useEffect(() => {
    // Keep feeding the announcer when voice is off, so turning it back on
    // doesn't read out events that are already counting down.
    const muted = voice.enabled ? new Set(voice.muted) : ALL_IDS;
    for (const { text } of announcer.current.next(game, muted)) {
      speak(text, voice.volume);
    }
  }, [game, voice]);
}
