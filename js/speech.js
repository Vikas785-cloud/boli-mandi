/**
 * Boli-Mandi Web Speech Recognition & Hindi Speech Synthesis
 * Supports hi-IN with automatic fallback to en-IN and graceful permission handling.
 */
(function (global) {
  'use strict';

  const BoliMandi = (global.BoliMandi = global.BoliMandi || {});

  function getRecognitionCtor() {
    return (
      global.SpeechRecognition ||
      global.webkitSpeechRecognition ||
      global.mozSpeechRecognition ||
      global.msSpeechRecognition ||
      null
    );
  }

  let recognition = null;
  let recognitionCtorRef = null;
  let isListening = false;
  let shouldKeepListening = false;
  let pausedForTts = false;
  let activeCallbacks = null;
  let currentLang = 'hi-IN';
  let fallbackAttempted = false;
  let accumulatedFinal = '';
  let restartTimer = null;
  let activeVoiceManager = null;

  // Session permission & reuse tracking to prevent repeated browser mic prompts
  let cachedPermissionState = 'unknown'; // 'unknown' | 'prompt' | 'granted' | 'denied'
  let permissionWatcherBound = false;
  let micWarmupDone = false;
  let persistentMicStream = null;
  let warmupPromise = null;
  let confirmedStartInSession = false;
  let consecutiveSilenceRestarts = 0;
  const MAX_SILENCE_RESTARTS = 2;

  function isInsecureOriginForMic() {
    try {
      if (global.location && global.location.protocol === 'file:') return true;
      if (global.location && global.location.hostname === '0.0.0.0') return true;
      if (global.isSecureContext === false) return true;
    } catch (_) {
      // ignore location checks
    }
    return false;
  }

  function releaseMicWarmup() {
    if (persistentMicStream && typeof persistentMicStream.getTracks === 'function') {
      try {
        persistentMicStream.getTracks().forEach((track) => track.stop());
      } catch (_) {
        // ignore
      }
    }
    persistentMicStream = null;
    micWarmupDone = false;
  }

  function hasLiveWarmupStream() {
    if (!persistentMicStream || typeof persistentMicStream.getTracks !== 'function') return false;
    return persistentMicStream.getTracks().some((t) => t.readyState === 'live');
  }

  async function queryMicPermissionState() {
    try {
      const perms = global.navigator && global.navigator.permissions;
      if (!perms || typeof perms.query !== 'function') {
        return cachedPermissionState;
      }
      const status = await perms.query({ name: 'microphone' });
      if (status && status.state) {
        cachedPermissionState = status.state;
        if (!permissionWatcherBound) {
          permissionWatcherBound = true;
          status.onchange = () => {
            cachedPermissionState = status.state || cachedPermissionState;
            if (cachedPermissionState === 'denied') {
              releaseMicWarmup();
              shouldKeepListening = false;
            }
          };
        }
        return cachedPermissionState;
      }
    } catch (_) {
      // Safari/WebViews do not always support permissions.query({ name: 'microphone' })
    }
    return cachedPermissionState;
  }

  function canFastStartSync() {
    const hasGetUserMedia = Boolean(global.navigator && global.navigator.mediaDevices && typeof global.navigator.mediaDevices.getUserMedia === 'function');
    if (!hasGetUserMedia) return true;
    if (cachedPermissionState === 'granted') return true;
    if (micWarmupDone && (!persistentMicStream || hasLiveWarmupStream())) return true;
    return false;
  }

  async function ensureMicPermission() {
    if (!isRecognitionSupported()) {
      return { ok: false, state: 'unsupported', message: getUnsupportedReasonMessage() };
    }

    // On file:// pages Chrome may hide mediaDevices/permissions persistence while webkitSpeechRecognition still works directly:
    // allow SpeechRecognition to run natively rather than pre-blocking, and only advise localhost/HTTPS if SpeechRecognition actually rejects.
    const mediaDevices = global.navigator && global.navigator.mediaDevices;
    if (isInsecureOriginForMic() && (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function')) {
      return { ok: true, state: 'direct' };
    }

    const permState = await queryMicPermissionState();
    if (permState === 'denied') {
      return {
        ok: false,
        state: 'denied',
        message: 'Mic permission denied. Click the lock/mic icon in Chrome/Edge address bar to allow microphone access.'
      };
    }
    if (permState === 'granted') {
      micWarmupDone = true;
      return { ok: true, state: 'granted' };
    }

    if (micWarmupDone && (!persistentMicStream || hasLiveWarmupStream())) {
      return { ok: true, state: cachedPermissionState };
    }

    if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
      return { ok: true, state: cachedPermissionState };
    }

    if (!warmupPromise) {
      warmupPromise = mediaDevices.getUserMedia({ audio: true })
        .then(async (stream) => {
          micWarmupDone = true;
          const postState = await queryMicPermissionState();
          if (postState === 'granted') {
            // Permission is persistently granted for this origin; close warmup stream cleanly so tab mic dot does not linger when idle
            try {
              stream.getTracks().forEach((track) => track.stop());
            } catch (_) {
              // ignore
            }
            persistentMicStream = null;
            return { ok: true, state: 'granted' };
          }
          // Ephemeral ("Allow this time") / WebView permission: hold muted stream during tab session so SpeechRecognition never re-prompts
          try {
            stream.getTracks().forEach((track) => {
              track.enabled = false;
            });
          } catch (_) {
            // ignore
          }
          persistentMicStream = stream;
          return { ok: true, state: postState || 'prompt' };
        })
        .catch((err) => {
          const name = String(err?.name || '');
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            cachedPermissionState = 'denied';
            micWarmupDone = false;
            return {
              ok: false,
              state: 'denied',
              message: 'Mic permission denied. Click the lock/mic icon in Chrome/Edge address bar to allow microphone access.'
            };
          }
          if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            return {
              ok: false,
              state: 'no-device',
              message: 'No microphone detected on this device. Connect a mic or use the editable text box.'
            };
          }
          // NotReadableError / AbortError in exclusive audio drivers: fall back directly to SpeechRecognition
          micWarmupDone = true;
          return { ok: true, state: cachedPermissionState, fallbackToSpeech: true };
        })
        .finally(() => {
          warmupPromise = null;
        });
    }

    return warmupPromise;
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('beforeunload', releaseMicWarmup);
  }

  function isRecognitionSupported() {
    return Boolean(getRecognitionCtor());
  }

  function isSynthesisSupported() {
    return Boolean(global.speechSynthesis && typeof global.SpeechSynthesisUtterance === 'function');
  }

  function getUnsupportedReasonMessage() {
    try {
      if (global.location && global.location.protocol === 'file:') {
        return 'Live voice mic is blocked on file:// pages. Run "node server.js" and open http://localhost:3000 in Chrome or Edge, or use the text box / sample chips.';
      }
      if (global.location && global.location.hostname === '0.0.0.0') {
        return 'Open http://localhost:3000 (not 0.0.0.0) so Chrome remembers microphone permission persistently.';
      }
      if (global.isSecureContext === false) {
        return 'Live voice mic requires HTTPS or http://localhost:3000. Open on localhost/HTTPS in Chrome or Edge, or use the text box / sample chips.';
      }
    } catch (_) {
      // ignore location checks in non-browser runtimes
    }
    return 'Live voice recognition is not available in this browser view. Open http://localhost:3000 in Chrome/Edge or use the sample chips / editable input.';
  }

  function clearAccumulatedTranscript() {
    accumulatedFinal = '';
  }

  function startListening(callbacks) {
    const {
      lang = currentLang,
      onStart,
      onInterim,
      onFinal,
      onError,
      onEnd,
      onLangFallback
    } = callbacks || {};

    const SpeechRecognitionCtor = getRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      if (onError) {
        onError('unsupported', getUnsupportedReasonMessage());
      }
      return false;
    }

    if (cachedPermissionState === 'denied') {
      if (onError) {
        onError('not-allowed', 'Mic permission denied. Click the lock/mic icon in Chrome/Edge address bar to allow microphone access.');
      }
      return false;
    }

    if (isListening && recognition) {
      stopListening();
      return false;
    }

    currentLang = lang;
    fallbackAttempted = false;
    accumulatedFinal = '';
    consecutiveSilenceRestarts = 0;
    shouldKeepListening = true;
    pausedForTts = false;
    activeCallbacks = {
      lang: currentLang,
      onStart,
      onInterim,
      onFinal,
      onError,
      onEnd,
      onLangFallback
    };

    return launchRecognition(activeCallbacks);
  }

  function canAutoRestartMic() {
    if (!shouldKeepListening || pausedForTts) return false;
    if (cachedPermissionState === 'denied' || cachedPermissionState === 'prompt' && !micWarmupDone) {
      return false;
    }
    return cachedPermissionState === 'granted' || micWarmupDone || confirmedStartInSession;
  }

  function launchRecognition(opts, forceRecreate) {
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    const SpeechRecognitionCtor = getRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      if (opts.onError) opts.onError('unsupported', getUnsupportedReasonMessage());
      return false;
    }
    try {
      // Reuse the existing recognition object cleanly across starts so browsers do not treat every turn as a brand-new mic request
      if (!recognition || recognitionCtorRef !== SpeechRecognitionCtor || forceRecreate) {
        recognition = new SpeechRecognitionCtor();
        recognitionCtorRef = SpeechRecognitionCtor;
      }
      recognition.lang = opts.lang;
      recognition.interimResults = true;
      recognition.continuous = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (pausedForTts) {
          isListening = false;
          try {
            recognition.stop();
          } catch (_) {
            // ignore
          }
          return;
        }
        isListening = true;
        confirmedStartInSession = true;
        if (cachedPermissionState === 'unknown') {
          cachedPermissionState = 'granted';
        }
        if (opts.onStart) opts.onStart(opts.lang);
      };

      recognition.onresult = (event) => {
        if (pausedForTts) {
          return;
        }
        consecutiveSilenceRestarts = 0;
        let interimText = '';
        let latestFinalChunk = '';
        let gotFinal = false;

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const text = result[0]?.transcript || '';
          if (result.isFinal) {
            gotFinal = true;
            latestFinalChunk = (latestFinalChunk + ' ' + text).trim();
            accumulatedFinal = (accumulatedFinal + ' ' + text).trim();
          } else {
            interimText += text;
          }
        }
        if (opts.onInterim) {
          opts.onInterim((accumulatedFinal + ' ' + interimText).trim(), accumulatedFinal, interimText);
        }
        if (gotFinal && opts.onFinal) {
          opts.onFinal(accumulatedFinal, latestFinalChunk);
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error || 'unknown';

        if ((code === 'language-not-supported' || code === 'service-not-allowed') && opts.lang === 'hi-IN' && !fallbackAttempted && (cachedPermissionState === 'granted' || confirmedStartInSession || micWarmupDone)) {
          fallbackAttempted = true;
          currentLang = 'en-IN';
          opts.lang = 'en-IN';
          if (opts.onLangFallback) opts.onLangFallback('en-IN');
          try {
            recognition.abort();
          } catch (_) {
            // ignore
          }
          launchRecognition(opts, false);
          return;
        }

        // Only continue across brief silence if permission is already confirmed AND under retry limit
        if (code === 'no-speech' && canAutoRestartMic() && consecutiveSilenceRestarts < MAX_SILENCE_RESTARTS) {
          consecutiveSilenceRestarts += 1;
          return;
        }

        if (code === 'aborted' && (pausedForTts || !shouldKeepListening)) {
          return;
        }

        shouldKeepListening = false;
        isListening = false;
        let msg = 'Microphone error (' + code + '). You can type or click a 1-Click Sample Command.';
        if (code === 'not-allowed' || code === 'permission-denied') {
          cachedPermissionState = 'denied';
          confirmedStartInSession = false;
          releaseMicWarmup();
          msg = isInsecureOriginForMic()
            ? 'Mic blocked because page is not served on http://localhost:3000 or HTTPS. Run "node server.js" and open http://localhost:3000.'
            : 'Mic permission denied. Click the lock/mic icon in Chrome/Edge address bar to allow microphone access.';
        } else if (code === 'service-not-allowed') {
          msg = 'Speech recognition service is blocked in this browser profile/context. Try standard Chrome or Edge at http://localhost:3000.';
        } else if (code === 'no-speech') {
          if (opts.onEnd) opts.onEnd(accumulatedFinal);
          return;
        } else if (code === 'audio-capture') {
          msg = 'No microphone detected on this device. Connect a mic or use the editable text box.';
        } else if (code === 'network') {
          msg = 'Speech service network error. Check internet or use offline text / 1-Click Sample Commands.';
        }
        if (opts.onError) opts.onError(code, msg);
      };

      recognition.onend = () => {
        isListening = false;
        if (pausedForTts) {
          return;
        }
        if (canAutoRestartMic() && activeCallbacks && consecutiveSilenceRestarts <= MAX_SILENCE_RESTARTS) {
          consecutiveSilenceRestarts += 1;
          restartTimer = setTimeout(() => {
            if (canAutoRestartMic()) {
              launchRecognition(activeCallbacks, false);
            }
          }, 180);
          return;
        }
        shouldKeepListening = false;
        if (opts.onEnd) opts.onEnd(accumulatedFinal);
      };

      try {
        recognition.start();
      } catch (startErr) {
        if (startErr && startErr.name === 'InvalidStateError' && !forceRecreate) {
          // If reused instance was mid-stop, recreate cleanly once
          recognition = new SpeechRecognitionCtor();
          recognitionCtorRef = SpeechRecognitionCtor;
          return launchRecognition(opts, true);
        }
        throw startErr;
      }
      return true;
    } catch (err) {
      isListening = false;
      shouldKeepListening = false;
      if (opts.onError) {
        opts.onError('init-error', 'Could not start microphone: ' + (err?.message || 'Unknown error'));
      }
      return false;
    }
  }

  function stopListening() {
    shouldKeepListening = false;
    pausedForTts = false;
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    if (recognition) {
      try {
        recognition.stop();
      } catch (_) {
        // ignore
      }
    }
    isListening = false;
  }

  function getListeningState() {
    return isListening;
  }

  function setPreferredLang(lang) {
    currentLang = lang === 'en-IN' ? 'en-IN' : 'hi-IN';
    return currentLang;
  }

  function getPreferredLang() {
    return currentLang;
  }

  // ---------------------------------------------------------------------------
  // Hindi Voice Read-Back (window.speechSynthesis)
  // ---------------------------------------------------------------------------

  function buildHindiSpeechSummary(parchi) {
    if (!parchi) return '';

    const party = parchi.partyName || 'Vyapari';
    if (parchi.tradeType === 'SETTLEMENT') {
      return `${party} ne ${parchi.cashPaid} rupaye baaki udhaar jama kar diye hain. Hisab chukta ho gaya. Dhanyavaad.`;
    }

    const shiftText = parchi.shift === 'Evening' ? 'Shaam ki shift.' : 'Subah ki shift.';
    const actionVerb = parchi.tradeType === 'SALE' ? 'ko becha' : 'se kharida';
    const itemsText = (parchi.items || [])
      .map((it) => {
        const commLabel = it.commodityHi || it.commodity;
        const bagsText = it.bags && it.unit !== 'Bori' ? `${it.bags} bori, ` : '';
        const fatText = it.fat ? `, fat ${it.fat} pratishat` : '';
        const clrText = it.clr ? `, CLR ${it.clr}` : '';
        const snfText = it.snf ? `, SNF ${it.snf} pratishat` : '';
        return `${bagsText}${it.qty} ${it.unit} ${commLabel}${fatText}${clrText}${snfText}, rate ${it.rate} rupaye, kul ${it.lineTotal} rupaye`;
      })
      .join('. Aur ');

    const dedVal = Number(parchi.deductions) || 0;
    const dedText = dedVal > 0 ? `Katoti ${dedVal} rupaye ghatakar net rashi ${parchi.netTotal ?? parchi.subtotal} rupaye.` : '';
    const paidText = parchi.cashPaid > 0 ? `${parchi.cashPaid} rupaye jama ho gaye` : 'koi cash jama nahi hua';
    const dueText =
      parchi.balanceDue > 0
        ? `Baaki udhaar ${parchi.balanceDue} rupaye hai.`
        : 'Poora hisaab chukta hai, koi udhaar baaki nahi hai.';

    const slipNumClean = String(parchi.slipId || 'Bill #1').replace(/Bill\s*#|#/gi, '').trim();
    return `Namaste. Bill number ${slipNumClean}. ${shiftText} ${party} ${actionVerb}. ${itemsText}. Kul rashi ${parchi.subtotal} rupaye. ${dedText} ${paidText}. ${dueText}`.replace(/\s+/g, ' ').trim();
  }

  function buildBalanceLookupSpeech(details) {
    if (!details || !details.found) {
      const name = details?.partyName || 'is vyapari';
      return `Khata mein ${name} ka koi purana hisab nahi mila.`;
    }
    if (details.pendingUdhaar > 0) {
      return `${details.partyName} ka kul ${details.pendingUdhaar} rupaye udhaar baaki hai. Kul ${details.totalTrades} saude darj hain.`;
    }
    return `${details.partyName} ka koi udhaar baaki nahi hai, poora hisaab chukta hai.`;
  }

  function speakText(text, callbacks) {
    const { onStart, onEnd, onError } = callbacks || {};
    if (!isSynthesisSupported()) {
      if (onError) onError('Text-to-Speech is not supported in this browser.');
      return false;
    }

    const synth = global.speechSynthesis;
    if (synth.speaking) {
      synth.cancel();
    }

    if (!text) return false;

    // Pause continuous recognition briefly while TTS speaks to avoid self-echo
    if (shouldKeepListening && recognition && isListening) {
      pausedForTts = true;
      try {
        recognition.stop();
      } catch (_) {
        // ignore
      }
    }

    const resumeIfNeeded = () => {
      if (pausedForTts) {
        pausedForTts = false;
        if (canAutoRestartMic() && activeCallbacks && !isListening && !restartTimer) {
          restartTimer = setTimeout(() => {
            restartTimer = null;
            if (canAutoRestartMic() && !isListening) {
              launchRecognition(activeCallbacks, false);
            }
          }, 220);
        }
      }
    };

    const utterance = new global.SpeechSynthesisUtterance(text);
    utterance.lang = 'hi-IN';
    utterance.rate = 0.96;
    utterance.pitch = 1.0;

    const voices = synth.getVoices ? synth.getVoices() : [];
    const hindiVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase() === 'hi-in') ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('hi')) ||
      voices.find((v) => v.lang && v.lang.toLowerCase() === 'en-in');

    if (hindiVoice) {
      utterance.voice = hindiVoice;
    }

    utterance.onstart = () => {
      if (onStart) onStart();
    };
    utterance.onend = () => {
      resumeIfNeeded();
      if (onEnd) onEnd();
    };
    utterance.onerror = () => {
      resumeIfNeeded();
      if (onEnd) onEnd();
    };

    synth.speak(utterance);
    return true;
  }

  function speakParchi(parchi, callbacks) {
    const { onEnd } = callbacks || {};
    if (isSynthesisSupported() && global.speechSynthesis.speaking) {
      global.speechSynthesis.cancel();
      if (onEnd) onEnd();
      return false;
    }
    const text = buildHindiSpeechSummary(parchi);
    return speakText(text, callbacks);
  }

  function stopSpeaking() {
    if (isSynthesisSupported()) {
      global.speechSynthesis.cancel();
    }
  }

  class VoiceManager {
    constructor(options) {
      this.lang = (options && options.lang) || 'hi-IN';
      this.onStateChange = options && typeof options.onStateChange === 'function' ? options.onStateChange : null;
      this.onResult = options && typeof options.onResult === 'function' ? options.onResult : null;
      this.onError = options && typeof options.onError === 'function' ? options.onError : null;
      this.listening = false;
      this._pausedByCaller = false;
    }

    get supported() {
      return isRecognitionSupported();
    }

    setLanguage(lang) {
      this.lang = setPreferredLang(lang);
      if (this.listening && activeVoiceManager === this) {
        this.stop();
        this.start();
      }
      return this.lang;
    }

    start() {
      if (!this.supported) {
        if (this.onError) {
          this.onError(getUnsupportedReasonMessage(), 'unsupported');
        }
        return false;
      }

      if (activeVoiceManager && activeVoiceManager !== this) {
        activeVoiceManager.stop();
      }
      if (isListening && activeVoiceManager === this) {
        return true;
      }

      activeVoiceManager = this;
      this._pausedByCaller = false;

      return startListening({
        lang: this.lang,
        onStart: () => {
          this.listening = true;
          if (this.onStateChange) this.onStateChange(true);
        },
        onInterim: (combined) => {
          if (this.onResult) {
            this.onResult({ transcript: combined, isFinal: false });
          }
        },
        onFinal: (fullTranscript, latestFinalChunk) => {
          if (this.onResult) {
            this.onResult({
              transcript: fullTranscript,
              latestFinalChunk,
              isFinal: true
            });
          }
        },
        onLangFallback: (newLang) => {
          this.lang = newLang;
        },
        onError: (code, msg) => {
          if (!pausedForTts && !this._pausedByCaller) {
            this.listening = false;
            if (activeVoiceManager === this) activeVoiceManager = null;
            if (this.onStateChange) this.onStateChange(false);
            if (this.onError) this.onError(msg, code);
          }
        },
        onEnd: () => {
          if (!pausedForTts && !this._pausedByCaller) {
            this.listening = false;
            if (activeVoiceManager === this) activeVoiceManager = null;
            if (this.onStateChange) this.onStateChange(false);
          }
        }
      });
    }

    stop() {
      this._pausedByCaller = false;
      if (activeVoiceManager === this) {
        stopListening();
        activeVoiceManager = null;
      }
      if (this.listening) {
        this.listening = false;
        if (this.onStateChange) this.onStateChange(false);
      }
    }

    toggle() {
      if (this.listening) {
        this.stop();
        return false;
      }
      return this.start();
    }

    pauseForTTS() {
      if (!this.listening && !shouldKeepListening) return;
      this._pausedByCaller = true;
      pausedForTts = true;
      if (restartTimer) {
        clearTimeout(restartTimer);
        restartTimer = null;
      }
      if (recognition && isListening) {
        try {
          recognition.stop();
        } catch (_) {
          // ignore
        }
      }
    }

    resumeAfterTTS() {
      if (!this._pausedByCaller && !pausedForTts) return;
      this._pausedByCaller = false;
      pausedForTts = false;
      if (canAutoRestartMic() && activeCallbacks && activeVoiceManager === this && !isListening && !restartTimer) {
        restartTimer = setTimeout(() => {
          restartTimer = null;
          if (canAutoRestartMic() && activeVoiceManager === this && !isListening) {
            launchRecognition(activeCallbacks, false);
          }
        }, 220);
      }
    }
  }

  BoliMandi.Speech = {
    VoiceManager,
    isRecognitionSupported,
    isSynthesisSupported,
    getUnsupportedReasonMessage,
    ensureMicPermission,
    canFastStartSync,
    releaseMicWarmup,
    getCachedPermissionState: () => cachedPermissionState,
    startListening,
    stopListening,
    clearAccumulatedTranscript,
    getListeningState,
    setPreferredLang,
    getPreferredLang,
    speakParchi,
    speakText,
    stopSpeaking,
    buildHindiSpeechSummary,
    buildBalanceLookupSpeech
  };
  function buildEodSpeechSummary(eod, shopName) {
    if (!eod) return 'आज का हिसाब उपलब्ध नहीं है।';
    const parts = [];
    parts.push(`${shopName ? shopName + ' का ' : ''}${eod.dateKey || 'आज'} का हिसाब।`);
    parts.push(`आज कुल ${eod.totalBills || 0} पर्चियाँ बनीं।`);
    parts.push(`कुल बिक्री ${Math.round(eod.totalSales || 0)} रुपये हुई।`);
    if (eod.totalPurchases > 0) {
      parts.push(`माल खरीद ${Math.round(eod.totalPurchases)} रुपये की हुई।`);
    }
    parts.push(`गल्ले में नेट नकद ${Math.round(eod.netCashInDrawer || 0)} रुपये और यूपीआई ${Math.round(eod.upiCollected || 0)} रुपये आया।`);
    if (eod.newUdhaarToday > 0) {
      parts.push(`आज का नया उधार ${Math.round(eod.newUdhaarToday)} रुपये है।`);
    }
    if (eod.udhaarRecoveredToday > 0) {
      parts.push(`आज उधार वसूली ${Math.round(eod.udhaarRecoveredToday)} रुपये हुई।`);
    }
    if (Array.isArray(eod.outOfStockItems) && eod.outOfStockItems.length > 0) {
      const names = eod.outOfStockItems.map((it) => it.commodityHi || it.commodity).join(', ');
      parts.push(`ध्यान दें, ${names} का स्टॉक खत्म हो गया है।`);
    }
    if (Array.isArray(eod.lowStockItems) && eod.lowStockItems.length > 0) {
      const names = eod.lowStockItems.map((it) => it.commodityHi || it.commodity).join(', ');
      parts.push(`${names} कम बचा है।`);
    }
    return parts.join(' ');
  }

  function speakEodSummary(eod, shopName, callbacks) {
    const text = buildEodSpeechSummary(eod, shopName);
    speakText(text, callbacks);
    return text;
  }

  const AUTH_WIZARD_STEPS = {
    1: { step: 1, field: 'ownerName', label: 'Owner Name', prompt: 'Apna naam boliye' },
    2: { step: 2, field: 'shopName', label: 'Shop Name', prompt: 'Apni dukaan ka naam boliye' },
    3: { step: 3, field: 'businessType', label: 'Business Type', prompt: 'Apna kaam chuniye: Sabzi, Kirana, Dairy, ya Mandi' },
    4: { step: 4, field: 'pin', label: '4-Digit PIN', prompt: '4 digit PIN boliye' }
  };

  function getAuthWizardPrompt(step) {
    return AUTH_WIZARD_STEPS[step] || null;
  }

  function speakAuthWizardStep(step, voiceManager, callbacks) {
    const q = getAuthWizardPrompt(step);
    if (!q) return false;
    clearAccumulatedTranscript();
    if (voiceManager && voiceManager.listening) {
      voiceManager.pauseForTTS();
    }
    const finish = () => {
      clearAccumulatedTranscript();
      if (voiceManager) voiceManager.resumeAfterTTS();
      if (callbacks && typeof callbacks.onEnd === 'function') callbacks.onEnd(q);
    };
    if (!isSynthesisSupported()) {
      finish();
      return false;
    }
    return speakText(q.prompt, {
      onStart: callbacks && callbacks.onStart,
      onEnd: finish,
      onError: finish
    });
  }

  function buildStockUpdateSpeech(items) {
    if (!Array.isArray(items) || items.length === 0) {
      return 'स्टॉक अपडेट हो गया है।';
    }
    const desc = items
      .map((it) => `${it.commodityHi || it.commodity} ${it.qty} ${it.unit || ''}`)
      .join(' और ');
    return `स्टॉक में ${desc} जोड़ दिया गया है।`;
  }

  if (BoliMandi.Speech) {
    BoliMandi.Speech.AUTH_WIZARD_STEPS = AUTH_WIZARD_STEPS;
    BoliMandi.Speech.getAuthWizardPrompt = getAuthWizardPrompt;
    BoliMandi.Speech.speakAuthWizardStep = speakAuthWizardStep;
    BoliMandi.Speech.buildEodSpeechSummary = buildEodSpeechSummary;
    BoliMandi.Speech.speakEodSummary = speakEodSummary;
    BoliMandi.Speech.buildStockUpdateSpeech = buildStockUpdateSpeech;
  }
})(typeof window !== 'undefined' ? window : globalThis);
