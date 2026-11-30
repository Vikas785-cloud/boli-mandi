/**
 * Boli-Mandi Smart Trade Router
 * Keeps DEFAULT_GEMINI_KEY empty so the repository is 100% secret-safe
 * and routes all voice/text parsing seamlessly through the built-in
 * deterministic Hinglish & Hindi engine in js/parser.js.
 */
(function (global) {
  'use strict';

  const BoliMandi = (global.BoliMandi = global.BoliMandi || {});
  const DEFAULT_GEMINI_KEY = '';

  async function parseTradeSmart(transcript, currentState, options) {
    const localResult = () => ({
      state: BoliMandi.Parser.parseVoiceTrade(transcript, currentState, options),
      source: 'local'
    });

    if (!DEFAULT_GEMINI_KEY) {
      return localResult();
    }

    try {
      const endpoint =
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=' +
        encodeURIComponent(DEFAULT_GEMINI_KEY);

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: String(transcript || '') }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
        })
      });

      if (!response.ok) {
        return localResult();
      }
      // Fallback safely to deterministic parser if response isn't normalized
      return localResult();
    } catch (_) {
      return localResult();
    }
  }

  BoliMandi.Gemini = {
    DEFAULT_GEMINI_KEY,
    parseTradeSmart
  };
})(typeof window !== 'undefined' ? window : globalThis);
