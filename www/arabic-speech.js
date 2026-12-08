(function () {
  var activeRequest = 0;
  var cancelVoiceSearch = null;

  function selectArabicVoice() {
    if (!window.speechSynthesis || typeof window.speechSynthesis.getVoices !== 'function') return null;
    var voices = window.speechSynthesis.getVoices().filter(function (voice) {
      return /^ar(?:[-_]|$)/i.test(voice.lang);
    });
    var maleNames = /male|ذكر|hamed|hamid|naayf|nayeef|sami|omar|hamdan|majed|rashid|khalid|نايف|سامي|عمر|حامد|ماجد|راشد|خالد/i;
    var iraqiVoices = voices.filter(function (voice) {
      return /^ar[-_]IQ$/i.test(voice.lang);
    });
    var regionalVoices = voices.filter(function (voice) {
      return /^ar[-_](SA|EG|JO|LB|AE|KW)$/i.test(voice.lang);
    });
    return iraqiVoices.find(function (voice) { return maleNames.test(voice.name); })
      || regionalVoices.find(function (voice) { return maleNames.test(voice.name); })
      || voices.find(function (voice) { return maleNames.test(voice.name); })
      || iraqiVoices[0]
      || regionalVoices[0]
      || voices[0]
      || null;
  }

  function cancel() {
    activeRequest += 1;
    if (cancelVoiceSearch) {
      var cancelPending = cancelVoiceSearch;
      cancelVoiceSearch = null;
      cancelPending();
    }
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  }

  function speak(text, handlers) {
    handlers = handlers || {};
    cancel();
    var requestId = activeRequest;
    var synthesis = window.speechSynthesis;

    function reportError(code, error) {
      if (requestId === activeRequest && typeof handlers.onError === 'function') {
        handlers.onError(code, error);
      }
    }

    if (!synthesis || typeof window.SpeechSynthesisUtterance !== 'function'
      || typeof synthesis.getVoices !== 'function') {
      reportError('speech-unsupported');
      return;
    }
    if (typeof text !== 'string' || !text.trim()) {
      reportError('text-empty');
      return;
    }

    var finished = false;
    var pollTimer;
    var timeoutTimer;
    var voicesChangedHandler;

    function cleanupVoiceSearch() {
      if (finished) return;
      finished = true;
      window.clearInterval(pollTimer);
      window.clearTimeout(timeoutTimer);
      if (voicesChangedHandler && typeof synthesis.removeEventListener === 'function') {
        synthesis.removeEventListener('voiceschanged', voicesChangedHandler);
      }
      if (cancelVoiceSearch === cleanupVoiceSearch) cancelVoiceSearch = null;
    }

    function startSpeaking(voice) {
      cleanupVoiceSearch();
      if (requestId !== activeRequest) return;
      if (!voice) {
        reportError('arabic-voice-unavailable');
        return;
      }

      try {
        var utterance = new window.SpeechSynthesisUtterance(text.trim());
        utterance.voice = voice;
        utterance.lang = voice.lang.replace(/_/g, '-');
        utterance.pitch = 0.78;
        utterance.rate = 0.88;
        utterance.volume = 1;
        utterance.onstart = function () {
          if (requestId === activeRequest && typeof handlers.onStart === 'function') handlers.onStart();
        };
        utterance.onend = function () {
          if (requestId === activeRequest && typeof handlers.onEnd === 'function') handlers.onEnd();
        };
        utterance.onerror = function (event) {
          if (requestId !== activeRequest || event.error === 'canceled' || event.error === 'interrupted') return;
          reportError('speech-error', event);
        };
        synthesis.speak(utterance);
      } catch (error) {
        reportError('speech-error', error);
      }
    }

    function findArabicVoice() {
      if (requestId !== activeRequest) {
        cleanupVoiceSearch();
        return;
      }
      var voice = selectArabicVoice();
      if (voice) startSpeaking(voice);
    }

    cancelVoiceSearch = cleanupVoiceSearch;
    if (typeof synthesis.addEventListener === 'function') {
      voicesChangedHandler = findArabicVoice;
      synthesis.addEventListener('voiceschanged', voicesChangedHandler);
    }
    pollTimer = window.setInterval(findArabicVoice, 150);
    timeoutTimer = window.setTimeout(function () {
      if (requestId === activeRequest) startSpeaking(selectArabicVoice());
    }, 4000);
    findArabicVoice();
  }

  window.UnionArabicSpeech = { speak: speak, cancel: cancel };
}());
