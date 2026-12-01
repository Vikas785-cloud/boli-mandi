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
  let micGranted = false;
  let warmupPromise = null;
  let confirmedStartInSession = false;
  let consecutiveSilenceRestarts = 0;
  const MAX_SILENCE_RESTARTS = 2;
  let silenceCommitTimer = null;
  let pendingInterimText = '';
  let pendingInterimAlternatives = [];
  const SILENCE_COMMIT_MS = 1300;

  function clearSilenceCommitTimer() {
    if (silenceCommitTimer) {
      clearTimeout(silenceCommitTimer);
      silenceCommitTimer = null;
    }
  }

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
    micGranted = false;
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
        if (cachedPermissionState === 'granted') {
          micGranted = true;
        }
        if (!permissionWatcherBound) {
          permissionWatcherBound = true;
          status.onchange = () => {
            cachedPermissionState = status.state || cachedPermissionState;
            if (cachedPermissionState === 'granted') {
              micGranted = true;
            } else if (cachedPermissionState === 'denied') {
              micGranted = false;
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
    if (cachedPermissionState === 'granted' || micGranted) return true;
    return false;
  }

  async function ensureMicPermission() {
    if (!isRecognitionSupported()) {
      return { ok: false, state: 'unsupported', message: getUnsupportedReasonMessage() };
    }

    const mediaDevices = global.navigator && global.navigator.mediaDevices;
    if (isInsecureOriginForMic() && (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function')) {
      return { ok: true, state: 'direct' };
    }

    const permState = await queryMicPermissionState();
    if (permState === 'denied') {
      micGranted = false;
      return {
        ok: false,
        state: 'denied',
        message: 'Mic permission denied. Click Allow on the microphone/lock icon in your browser address bar.'
      };
    }
    if (permState === 'granted' || micGranted) {
      micGranted = true;
      return { ok: true, state: 'granted' };
    }

    if (!mediaDevices || typeof mediaDevices.getUserMedia !== 'function') {
      return { ok: true, state: cachedPermissionState };
    }

    // Only request getUserMedia once when permission is still 'prompt'
    if (!warmupPromise) {
      warmupPromise = mediaDevices.getUserMedia({ audio: true })
        .then(async (stream) => {
          try {
            if (stream && typeof stream.getTracks === 'function') {
              stream.getTracks().forEach((t) => t.stop());
            }
          } catch (_) {
            // ignore
          }
          micGranted = true;
          const postState = await queryMicPermissionState();
          return { ok: true, state: postState === 'granted' ? 'granted' : 'prompt' };
        })
        .catch((err) => {
          const name = String(err?.name || '');
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            cachedPermissionState = 'denied';
            micGranted = false;
            return {
              ok: false,
              state: 'denied',
              message: 'Mic permission denied. Click Allow on the microphone/lock icon in your browser address bar.'
            };
          }
          if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
            return {
              ok: false,
              state: 'no-device',
              message: 'No microphone detected on this device. Connect a mic or use the editable text box.'
            };
          }
          micGranted = true;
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
      continuous = true,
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

    if (isListening && recognition) {
      stopListening();
      return false;
    }

    // Reset transient denied flag on an explicit new start attempt in case user clicked Allow in address bar
    if (cachedPermissionState === 'denied') {
      cachedPermissionState = 'unknown';
    }

    currentLang = lang;
    fallbackAttempted = false;
    accumulatedFinal = '';
    pendingInterimText = '';
    clearSilenceCommitTimer();
    consecutiveSilenceRestarts = 0;
    shouldKeepListening = true;
    pausedForTts = false;
    activeCallbacks = {
      lang: currentLang,
      continuous: Boolean(continuous),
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
    if (cachedPermissionState === 'denied' || (cachedPermissionState === 'prompt' && !micGranted)) {
      return false;
    }
    return cachedPermissionState === 'granted' || micGranted || confirmedStartInSession;
  }

  function launchRecognition(opts, forceRecreate) {
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    clearSilenceCommitTimer();
    const SpeechRecognitionCtor = getRecognitionCtor();
    if (!SpeechRecognitionCtor) {
      if (opts.onError) opts.onError('unsupported', getUnsupportedReasonMessage());
      return false;
    }
    try {
      // Reuse ONE persistent SpeechRecognition instance across starts so browsers never re-prompt inside restart loops
      if (!recognition || recognitionCtorRef !== SpeechRecognitionCtor || forceRecreate) {
        recognition = new SpeechRecognitionCtor();
        recognitionCtorRef = SpeechRecognitionCtor;
      }
      recognition.lang = opts.lang;
      recognition.interimResults = true;
      recognition.continuous = opts.continuous !== false;
      recognition.maxAlternatives = 3;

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
        micGranted = true;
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
        clearSilenceCommitTimer();

        let interimText = '';
        let latestFinalChunk = '';
        let gotFinal = false;
        const latestAlternatives = [];

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (!result) continue;
          const alts = [];
          const altCount = typeof result.length === 'number' ? result.length : 3;
          for (let k = 0; k < altCount; k++) {
            const altText = result[k] && result[k].transcript ? String(result[k].transcript).trim() : '';
            if (altText && !alts.includes(altText)) {
              alts.push(altText);
              if (!latestAlternatives.includes(altText)) {
                latestAlternatives.push(altText);
              }
            }
          }
          const text = alts[0] || '';
          if (!text) continue;
          if (result.isFinal) {
            gotFinal = true;
            latestFinalChunk = (latestFinalChunk + ' ' + text).trim();
            accumulatedFinal = (accumulatedFinal + ' ' + text).trim();
          } else {
            interimText = (interimText + ' ' + text).trim();
          }
        }

        if (gotFinal) {
          pendingInterimText = '';
          pendingInterimAlternatives = [];
        } else {
          pendingInterimText = interimText;
          pendingInterimAlternatives = latestAlternatives.slice();
        }

        const combined = (accumulatedFinal + ' ' + interimText).trim();
        if (opts.onInterim) {
          opts.onInterim(combined, accumulatedFinal, interimText, latestAlternatives);
        }
        if (gotFinal && opts.onFinal) {
          opts.onFinal(accumulatedFinal, latestFinalChunk, latestAlternatives);
          return;
        }

        // 1.3-second silence auto-commit timer when Chrome holds short utterances in interim state
        if (!gotFinal && pendingInterimText && opts.onFinal) {
          silenceCommitTimer = setTimeout(() => {
            silenceCommitTimer = null;
            const committedChunk = pendingInterimText.trim();
            const committedAlts = pendingInterimAlternatives.slice();
            if (!committedChunk || pausedForTts) return;
            pendingInterimText = '';
            pendingInterimAlternatives = [];
            accumulatedFinal = (accumulatedFinal + ' ' + committedChunk).trim();
            opts.onFinal(accumulatedFinal, committedChunk, committedAlts);
          }, SILENCE_COMMIT_MS);
          if (silenceCommitTimer && typeof silenceCommitTimer.unref === 'function') {
            silenceCommitTimer.unref();
          }
        }
      };

      recognition.onerror = (event) => {
        const code = event?.error || 'unknown';
        clearSilenceCommitTimer();

        if (code === 'language-not-supported' && opts.lang === 'hi-IN' && !fallbackAttempted && (cachedPermissionState === 'granted' || confirmedStartInSession || micGranted)) {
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

        if (code === 'aborted') {
          isListening = false;
          if (!pausedForTts) {
            shouldKeepListening = false;
            if (opts.onEnd) opts.onEnd(accumulatedFinal);
          }
          return;
        }

        shouldKeepListening = false;
        isListening = false;
        let msg = 'Microphone error (' + code + '). You can type or click a 1-Click Sample Command.';
        if (code === 'not-allowed' || code === 'permission-denied' || code === 'service-not-allowed') {
          cachedPermissionState = 'denied';
          confirmedStartInSession = false;
          releaseMicWarmup();
          msg = isInsecureOriginForMic()
            ? 'Microphone access blocked. Click Allow in your browser address bar, or open http://localhost:3000 so Chrome saves microphone permission permanently.'
            : 'Microphone permission denied. Please click Allow on the microphone/lock icon in your browser address bar.';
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
        clearSilenceCommitTimer();

        // Flush any uncommitted interim speech immediately when Chrome closes an utterance cleanly
        if (!pausedForTts && pendingInterimText) {
          const chunk = pendingInterimText.trim();
          const chunkAlts = pendingInterimAlternatives.slice();
          pendingInterimText = '';
          pendingInterimAlternatives = [];
          if (chunk) {
            accumulatedFinal = (accumulatedFinal + ' ' + chunk).trim();
            if (opts.onFinal) opts.onFinal(accumulatedFinal, chunk, chunkAlts);
          }
        }

        if (pausedForTts) {
          return;
        }
        if (canAutoRestartMic() && activeCallbacks && consecutiveSilenceRestarts <= MAX_SILENCE_RESTARTS) {
          consecutiveSilenceRestarts += 1;
          restartTimer = setTimeout(() => {
            if (canAutoRestartMic()) {
              launchRecognition(activeCallbacks, false);
            }
          }, 150);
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
    pendingInterimText = '';
    pendingInterimAlternatives = [];
    clearSilenceCommitTimer();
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

  /**
   * Speaks prompt text via speechSynthesis while pausing/aborting active recognition
   * to prevent speaker echo, with a safety fallback timer if Chrome stalls onend.
   */
  function speakAndListen(text, lang, resumeAfter, callbacks) {
    const { onStart, onEnd, onError } = callbacks || {};
    const targetLang = typeof lang === 'string' && lang ? lang : 'hi-IN';

    if (shouldKeepListening && recognition && isListening) {
      pausedForTts = true;
      clearSilenceCommitTimer();
      pendingInterimText = '';
      try {
        recognition.abort();
      } catch (_) {
        try {
          recognition.stop();
        } catch (_err) {
          // ignore
        }
      }
      isListening = false;
    }

    const resumeNow = () => {
      const wasPaused = pausedForTts;
      pausedForTts = false;
      if (typeof resumeAfter === 'function') {
        resumeAfter();
      } else if (wasPaused && canAutoRestartMic() && activeCallbacks && !isListening && !restartTimer) {
        restartTimer = setTimeout(() => {
          restartTimer = null;
          if (canAutoRestartMic() && !isListening) {
            launchRecognition(activeCallbacks, false);
          }
        }, 150);
      }
      if (typeof onEnd === 'function') onEnd();
    };

    if (!text) {
      resumeNow();
      return false;
    }

    if (!isSynthesisSupported()) {
      resumeNow();
      if (onError) onError('Text-to-Speech is not supported in this browser.');
      return false;
    }

    const synth = global.speechSynthesis;
    if (synth.speaking) {
      synth.cancel();
    }

    const utterance = new global.SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = 0.96;
    utterance.pitch = 1.0;

    const voices = synth.getVoices ? synth.getVoices() : [];
    const langPrefix = targetLang.toLowerCase().slice(0, 2);
    const matchingVoice =
      voices.find((v) => v.lang && v.lang.toLowerCase() === targetLang.toLowerCase()) ||
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix)) ||
      voices.find((v) => v.lang && v.lang.toLowerCase() === 'hi-in') ||
      voices.find((v) => v.lang && v.lang.toLowerCase() === 'en-in');

    if (matchingVoice) {
      utterance.voice = matchingVoice;
    }

    let settled = false;
    let fallbackTtsTimer = null;
    const finishUtterance = () => {
      if (settled) return;
      settled = true;
      if (fallbackTtsTimer) {
        clearTimeout(fallbackTtsTimer);
        fallbackTtsTimer = null;
      }
      resumeNow();
    };

    utterance.onstart = () => {
      if (onStart) onStart();
    };
    utterance.onend = finishUtterance;
    utterance.onerror = finishUtterance;

    fallbackTtsTimer = setTimeout(finishUtterance, Math.max(2500, text.length * 75));
    if (fallbackTtsTimer && typeof fallbackTtsTimer.unref === 'function') {
      fallbackTtsTimer.unref();
    }

    synth.speak(utterance);
    return true;
  }

  function speakText(text, callbacks) {
    const opts = callbacks || {};
    return speakAndListen(text, opts.lang || 'hi-IN', null, opts);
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
      this.continuous = options && options.continuous !== undefined ? Boolean(options.continuous) : true;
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
        continuous: this.continuous,
        onStart: () => {
          this.listening = true;
          if (this.onStateChange) this.onStateChange(true);
        },
        onInterim: (combined, _acc, _inter, alternatives) => {
          if (this.onResult) {
            this.onResult({ transcript: combined, isFinal: false, alternatives: alternatives || [] });
          }
        },
        onFinal: (fullTranscript, latestFinalChunk, alternatives) => {
          if (this.onResult) {
            this.onResult({
              transcript: fullTranscript,
              latestFinalChunk,
              isFinal: true,
              alternatives: alternatives || []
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
      // Only pause if recognition has actually started; stopping pre-onstart triggers Chrome 'aborted' errors
      if (!isListening) return;
      this._pausedByCaller = true;
      pausedForTts = true;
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
    isMicGranted: () => micGranted,
    isMicPermissionGranted: () => micGranted,
    getCachedPermissionState: () => cachedPermissionState,
    speakAndListen,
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
    1: { step: 1, field: 'ownerName', label: 'Owner Name', prompt: 'Apna naam boliye', enPrompt: 'Speak your name' },
    2: { step: 2, field: 'shopName', label: 'Shop Name', prompt: 'Apni dukaan ka naam boliye', enPrompt: 'Speak your shop name' },
    3: { step: 3, field: 'businessType', label: 'Business Type', prompt: 'Apna kaam chuniye: Sabzi, Kirana, Dairy, ya Mandi', enPrompt: 'Choose business: Vegetable, Kirana, Dairy, or Mandi' },
    4: { step: 4, field: 'pin', label: '4-Digit PIN', prompt: '4 digit PIN boliye', enPrompt: 'Speak your 4 digit PIN' }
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
    const lang = callbacks && callbacks.lang ? callbacks.lang : 'hi-IN';
    const promptText = /^en/i.test(lang) ? (q.enPrompt || q.prompt) : q.prompt;
    return speakAndListen(promptText, lang, () => {
      clearAccumulatedTranscript();
      if (voiceManager) voiceManager.resumeAfterTTS();
      if (callbacks && typeof callbacks.onEnd === 'function') callbacks.onEnd(q);
    }, {
      onStart: callbacks && callbacks.onStart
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
