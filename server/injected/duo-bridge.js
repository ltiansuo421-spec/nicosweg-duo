/**
 * NicoDuo Live Bridge Script injected into real DW Learn German pages.
 * Works identically inside:
 *  1) Local Web Wrapper Proxy (window.parent.postMessage)
 *  2) Native Android WebView (window.NicoDuoAndroid JavascriptInterface)
 */
(function () {
  if (window.__NICODUO_BRIDGE_INSTALLED__) return;
  window.__NICODUO_BRIDGE_INSTALLED__ = true;

  var sessionXp = 0;
  var lastPath = '';
  var lastTitle = '';
  var lastRewardAt = 0;
  var syncTimer = null;
  var currentLang =
    window.__NICODUO_LANG__ === 'zh' ||
    (!window.__NICODUO_LANG__ && (navigator.language || '').toLowerCase().indexOf('zh') === 0)
      ? 'zh'
      : 'en';

  var BRIDGE_COPY = {
    zh: {
      defaultPill: 'DW 真课',
      exercisePill: '多邻国做题模式',
      lessonPill: '多邻国看课模式',
      sitePill: 'DW 真站套壳',
      xpToast: function (amount) {
        return '🔥 +' + amount + ' XP · DW 真题进度已同步连胜！';
      },
    },
    en: {
      defaultPill: 'DW Lesson',
      exercisePill: 'Duo Exercise Mode',
      lessonPill: 'Duo Lesson Mode',
      sitePill: 'DW Live Wrapper',
      xpToast: function (amount) {
        return '🔥 +' + amount + ' XP · DW progress synced to streak!';
      },
    },
  };

  function getCopy() {
    return BRIDGE_COPY[currentLang] || BRIDGE_COPY.en;
  }

  function sendToHost(payload) {
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(payload, '*');
      }
    } catch (_) {}

    try {
      if (window.NicoDuoAndroid && typeof window.NicoDuoAndroid.onWebEvent === 'function') {
        window.NicoDuoAndroid.onWebEvent(JSON.stringify(payload));
      }
    } catch (_) {}
  }

  function ensureProgressBar() {
    var bar = document.getElementById('nicoduo-progress-bar');
    if (!bar && document.body) {
      bar = document.createElement('div');
      bar.id = 'nicoduo-progress-bar';
      bar.innerHTML =
        '<span class="nd-pill" id="nd-mode-pill">' + getCopy().defaultPill + '</span>' +
        '<div class="nd-track"><div class="nd-fill" id="nd-progress-fill"></div></div>' +
        '<span class="nd-xp-badge" id="nd-xp-badge">+0 XP</span>';
      document.body.insertBefore(bar, document.body.firstChild);
    }
    return bar;
  }

  function showXpToast(text) {
    if (!document.body) return;
    var toast = document.getElementById('nicoduo-xp-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'nicoduo-xp-toast';
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () {
      toast.classList.remove('show');
    }, 1900);
  }

  function detectExerciseProgress() {
    var path = window.location.pathname || '';
    var isExercise = /\/e-\d+/.test(path);
    var isLesson = /\/l-\d+/.test(path);
    var isCourse = /\/c-\d+/.test(path);

    var pill = document.getElementById('nd-mode-pill');
    var fill = document.getElementById('nd-progress-fill');
    var xpBadge = document.getElementById('nd-xp-badge');

    var exLinks = Array.from(document.querySelectorAll('a[href*="/e-"]'));
    var uniqueEx = [];
    exLinks.forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (uniqueEx.indexOf(href) === -1) uniqueEx.push(href);
    });

    var pct = 22;
    var mainEl = document.querySelector('main');
    var stepMatch = isExercise && mainEl ? (mainEl.textContent || '').match(/\b(\d{1,2})\s*\/\s*(\d{1,2})\b/) : null;
    if (stepMatch) {
      var cur = parseInt(stepMatch[1], 10);
      var tot = parseInt(stepMatch[2], 10);
      if (tot > 0 && cur > 0 && cur <= tot) {
        pct = Math.max(10, Math.round((cur / tot) * 100));
      }
    } else if (isExercise && uniqueEx.length > 1) {
      var idx = uniqueEx.findIndex(function (u) {
        return path.indexOf(u) !== -1 || u.indexOf(path) !== -1;
      });
      pct = idx >= 0 ? Math.max(15, Math.round(((idx + 1) / uniqueEx.length) * 100)) : 55;
    } else if (isExercise) {
      pct = 62;
    } else if (isLesson) {
      pct = 30;
    } else if (isCourse) {
      pct = 18;
    }

    var copy = getCopy();
    var nextPillText = isExercise
      ? copy.exercisePill
      : isLesson
        ? copy.lessonPill
        : copy.sitePill;
    var nextWidth = pct + '%';
    var nextXpText = '+' + sessionXp + ' XP';

    // Dirty-check before mutating DOM to guarantee zero observer feedback loops
    if (pill && pill.textContent !== nextPillText) {
      pill.textContent = nextPillText;
    }
    if (fill && fill.style.width !== nextWidth) {
      fill.style.width = nextWidth;
    }
    if (xpBadge && xpBadge.textContent !== nextXpText) {
      xpBadge.textContent = nextXpText;
    }

    var firstExerciseLink = document.querySelector('main a[href*="/e-"]');
    if (firstExerciseLink && !firstExerciseLink.classList.contains('nicoduo-primary-cta')) {
      firstExerciseLink.classList.add('nicoduo-primary-cta');
    }

    return {
      isExercise: isExercise,
      isLesson: isLesson,
      isCourse: isCourse,
      progressPct: pct,
    };
  }

  function reportRoute(force) {
    ensureProgressBar();
    var info = detectExerciseProgress();
    var path = window.location.pathname + window.location.search;
    var heading = document.querySelector('main h1');
    var title = (heading && heading.textContent ? heading.textContent.trim() : '') || document.title || 'DW Learn German';

    if (!force && path === lastPath && title === lastTitle) return;
    lastPath = path;
    lastTitle = title;

    sendToHost({
      type: 'NICODUO_ROUTE',
      path: path,
      title: title,
      isExercise: info.isExercise,
      isLesson: info.isLesson,
      isCourse: info.isCourse,
      progressPct: info.progressPct,
    });
  }

  function scheduleSync() {
    if (syncTimer) return;
    syncTimer = setTimeout(function () {
      syncTimer = null;
      reportRoute(false);
    }, 280);
  }

  function awardExerciseXp(reason, amount) {
    var now = Date.now();
    if (now - lastRewardAt < 2500) return;
    lastRewardAt = now;
    sessionXp += amount;

    var xpBadge = document.getElementById('nd-xp-badge');
    if (xpBadge) xpBadge.textContent = '+' + sessionXp + ' XP';

    showXpToast(getCopy().xpToast(amount));

    var heading = document.querySelector('main h1');
    sendToHost({
      type: 'NICODUO_EXERCISE_XP',
      reason: reason,
      xp: amount,
      path: window.location.pathname,
      title: (heading && heading.textContent ? heading.textContent.trim() : '') || document.title,
    });
  }

  document.addEventListener(
    'click',
    function (ev) {
      var target = ev.target && ev.target.closest ? ev.target.closest('button, a') : null;
      if (!target) return;

      var testId = target.getAttribute('data-testid') || '';
      var text = (target.textContent || '').trim().toLowerCase();
      var isExercisePage = /\/e-\d+/.test(window.location.pathname);

      if (testId === 'nextExerciseButton') {
        awardExerciseXp('next_exercise', 15);
        return;
      }

      if (
        isExercisePage &&
        (text.indexOf('check') !== -1 ||
          text.indexOf('prüfen') !== -1 ||
          text.indexOf('submit') !== -1 ||
          text.indexOf('weiter') !== -1 ||
          text.indexOf('next') !== -1 ||
          text.indexOf('lösen') !== -1)
      ) {
        awardExerciseXp('check_exercise', 10);
      }
    },
    true,
  );

  window.addEventListener('message', function (ev) {
    var data = ev && ev.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'NICODUO_TOGGLE_SKIN') {
      if (data.enabled) {
        document.documentElement.classList.add('nicoduo-skin-on');
      } else {
        document.documentElement.classList.remove('nicoduo-skin-on');
      }
    } else if (data.type === 'NICODUO_SET_LOCALE') {
      currentLang = data.locale === 'zh' ? 'zh' : 'en';
      detectExerciseProgress();
    } else if (data.type === 'NICODUO_HISTORY_BACK') {
      window.history.back();
    } else if (data.type === 'NICODUO_HISTORY_FORWARD') {
      window.history.forward();
    }
  });

  ['pushState', 'replaceState'].forEach(function (fnName) {
    var orig = history[fnName];
    history[fnName] = function () {
      var res = orig.apply(this, arguments);
      scheduleSync();
      return res;
    };
  });
  window.addEventListener('popstate', scheduleSync);

  var observer = new MutationObserver(function (mutations) {
    // Ignore mutations inside our own progress bar / toast
    var external = mutations.some(function (m) {
      var el = m.target && m.target.nodeType === 1 ? m.target : m.target && m.target.parentElement;
      if (!el || !el.closest) return true;
      return !el.closest('#nicoduo-progress-bar') && !el.closest('#nicoduo-xp-toast');
    });
    if (external) scheduleSync();
  });

  function init() {
    reportRoute(true);
    var root = document.querySelector('main') || document.body;
    if (root) {
      observer.observe(root, { childList: true, subtree: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
