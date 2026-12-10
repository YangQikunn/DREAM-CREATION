/*!
 * FLUX UI v1.0.0
 * FLUX 游戏统一界面组件与接入辅助，配合 flux-ui.css 使用：
 *   <script src="flux-ui/flux-ui.js"></script>   （放在游戏脚本之前）
 *
 * window.FluxUI
 *   sdk()                               获取 FluxSDK；不在平台中运行时返回本地调试替身（standalone）
 *   theme                               设计令牌颜色，供 Canvas 绘制使用
 *   modeInfo(mode) / bindModeBadge(el, sdk)
 *   renderPending(el, text?) / renderResult(el, result)
 *   show(el) / hide(el)
 *   fitCanvas(canvas, onResize?)        画布铺满容器并适配高分屏
 *   createLoop({ update, render })      requestAnimationFrame 游戏循环（单帧步长上限 50ms，可暂停）
 *   keyboard(preventCodes?)             键盘按下状态，并阻止方向键 / 空格滚动页面
 *   onHidden(cb)                        页面切到后台时回调（用于自动暂停）
 *   sfx(name) / setMuted(bool) / isMuted()
 *   floatText(container, x, y, text, variant?) / toast(container, text, variant?)
 *   countdown(container, from?)         3-2-1 开局倒计时，返回 Promise
 *   formatScore(n) / formatTime(sec)
 *   draw.background / draw.grid / draw.glowCircle / draw.brandGradient / draw.text
 */
(function () {
  'use strict';

  var VERSION = '1.0.0';

  // ---------------------------------------------------------------------------
  // DOM 工具
  // ---------------------------------------------------------------------------
  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function show(node) {
    if (node) node.classList.remove('is-hidden');
  }

  function hide(node) {
    if (node) node.classList.add('is-hidden');
  }

  // ---------------------------------------------------------------------------
  // 设计令牌（从 CSS 变量读取，保证 Canvas 与 DOM 配色一致）
  // ---------------------------------------------------------------------------
  function readTheme() {
    var style = getComputedStyle(document.documentElement);
    function v(name, fallback) {
      var value = style.getPropertyValue(name);
      return (value && value.trim()) || fallback;
    }
    return {
      bg: v('--flux-bg', '#05060d'),
      bgRaised: v('--flux-bg-raised', '#0a0c17'),
      surface: v('--flux-surface', 'rgba(14, 17, 32, 0.92)'),
      border: v('--flux-border', 'rgba(255, 255, 255, 0.08)'),
      text: v('--flux-text', '#e2e8f0'),
      textStrong: v('--flux-text-strong', '#f8fafc'),
      textMuted: v('--flux-text-muted', '#94a3b8'),
      textSubtle: v('--flux-text-subtle', '#64748b'),
      cyan: v('--flux-cyan', '#22d3ee'),
      violet: v('--flux-violet', '#a78bfa'),
      fuchsia: v('--flux-fuchsia', '#e879f9'),
      success: v('--flux-success', '#34d399'),
      warning: v('--flux-warning', '#fbbf24'),
      danger: v('--flux-danger', '#fb7185'),
      info: v('--flux-info', '#38bdf8'),
      fontSans: v('--flux-font-sans', '"Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif'),
      fontMono: v('--flux-font-mono', 'ui-monospace, Menlo, Consolas, monospace'),
    };
  }

  var theme = readTheme();

  // ---------------------------------------------------------------------------
  // FluxSDK 获取：平台中由平台注入；本地直接打开时返回与平台 standalone 模式行为一致的替身
  // ---------------------------------------------------------------------------
  var standaloneSdk = null;

  function createStandaloneSdk() {
    var score = 0;
    var listeners = { ready: [], score: [], result: [] };
    var info = { mode: 'standalone', user: null };

    function emit(name, payload) {
      listeners[name].slice().forEach(function (cb) {
        try {
          cb(payload);
        } catch (err) {
          console.error('[FluxUI] listener error', err);
        }
      });
    }

    function toInt(value) {
      var n = Number(value);
      return isFinite(n) ? Math.round(n) : null;
    }

    return {
      __standalone: true,
      version: 'standalone',
      ready: function () {
        return Promise.resolve(info);
      },
      startRound: function () {
        score = 0;
        emit('score', score);
        return Promise.resolve();
      },
      addScore: function (delta) {
        var d = toInt(delta);
        if (d) {
          score += d;
          emit('score', score);
        }
        return score;
      },
      setScore: function (total) {
        var n = toInt(total);
        if (n !== null) {
          score = n;
          emit('score', score);
        }
        return score;
      },
      getScore: function () {
        return score;
      },
      submitScore: function (finalScore) {
        var f = toInt(finalScore);
        var result = { status: 'standalone', score: f === null ? score : f, message: '本地调试模式，成绩未上报' };
        score = 0;
        emit('result', result);
        return Promise.resolve(result);
      },
      getMode: function () {
        return 'standalone';
      },
      getUser: function () {
        return null;
      },
      on: function (name, cb) {
        if (!listeners[name] || typeof cb !== 'function') return;
        listeners[name].push(cb);
        if (name === 'ready') cb(info);
      },
      off: function (name, cb) {
        if (!listeners[name]) return;
        listeners[name] = listeners[name].filter(function (fn) {
          return fn !== cb;
        });
      },
    };
  }

  function sdk() {
    if (window.FluxSDK) return window.FluxSDK;
    if (!standaloneSdk) {
      standaloneSdk = createStandaloneSdk();
      console.info('[FluxUI] 未检测到 FluxSDK，使用本地调试替身（成绩不会上报）');
    }
    return standaloneSdk;
  }

  // ---------------------------------------------------------------------------
  // 运行模式与成绩结果
  // ---------------------------------------------------------------------------
  var MODES = {
    connecting: { label: '连接平台中…', hint: '正在与 FLUX 平台建立连接' },
    ranked: { label: '排行榜模式', hint: '本局成绩将计入排行榜' },
    preview: { label: '试玩模式', hint: '成绩会完整校验，但不计入排行榜' },
    guest: { label: '游客模式', hint: '登录后成绩可计入排行榜' },
    standalone: { label: '本地调试', hint: '未连接平台，成绩不会上报' },
  };

  function modeInfo(mode) {
    var info = MODES[mode] || MODES.standalone;
    return { mode: mode, label: info.label, hint: info.hint, className: 'flux-badge--' + (MODES[mode] ? mode : 'standalone') };
  }

  function bindModeBadge(badge, client) {
    function apply(mode) {
      var info = modeInfo(mode);
      badge.className = 'flux-badge ' + info.className;
      badge.textContent = info.label;
      badge.title = info.hint;
    }
    apply(client.getMode());
    client.on('ready', function (ready) {
      apply(ready.mode);
    });
  }

  var RESULT_TITLES = {
    recorded: '成绩已记录',
    preview: '试玩校验通过',
    rejected: '成绩未通过校验',
    guest: '游客模式',
    standalone: '本地调试',
    error: '成绩上报失败',
  };

  function renderPending(box, text) {
    box.className = 'flux-result flux-result--pending';
    box.replaceChildren(el('div', 'flux-result__title', text || '成绩上报中…'));
  }

  function renderResult(box, result) {
    var status = (result && result.status) || 'error';
    var best = status === 'recorded' && result.isNewBest;
    box.className = 'flux-result flux-result--' + status + (best ? ' flux-result--best' : '');
    var children = [
      el('div', 'flux-result__title', best ? '新纪录！' : RESULT_TITLES[status] || '本局结束'),
      el('div', 'flux-result__message', (result && result.message) || ''),
    ];
    if (status === 'recorded' && result.rank) {
      children.push(el('div', 'flux-result__meta', '个人最佳 ' + formatScore(result.best) + ' · 第 ' + result.rank + ' 名'));
    } else if (status === 'rejected' && result.reason) {
      children.push(el('div', 'flux-result__meta', '原因代码：' + result.reason));
    }
    box.replaceChildren.apply(box, children);
  }

  // ---------------------------------------------------------------------------
  // 画布适配与游戏循环
  // ---------------------------------------------------------------------------
  function fitCanvas(canvas, onResize, maxDpr) {
    var ctx = canvas.getContext('2d');
    var view = { ctx: ctx, width: 1, height: 1, dpr: 1 };
    function apply() {
      var rect = canvas.getBoundingClientRect();
      var dpr = Math.min(window.devicePixelRatio || 1, maxDpr || 2);
      view.width = Math.max(1, rect.width);
      view.height = Math.max(1, rect.height);
      view.dpr = dpr;
      canvas.width = Math.round(view.width * dpr);
      canvas.height = Math.round(view.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (onResize) onResize(view);
    }
    if (window.ResizeObserver) new ResizeObserver(apply).observe(canvas);
    else window.addEventListener('resize', apply);
    apply();
    return view;
  }

  /**
   * 单帧步长上限 50ms：页面卡顿或从后台切回时不会「补跑」游戏时间，
   * 游戏内时间始终不快于真实时间——这是按游戏机制推导 scoreRules 的前提。
   */
  function createLoop(options) {
    var maxStep = options.maxStep || 0.05;
    var raf = 0;
    var last = 0;
    var running = false;
    var paused = false;
    var loop = {
      time: 0,
      get running() {
        return running;
      },
      get paused() {
        return paused;
      },
      start: function () {
        if (running) return;
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      },
      stop: function () {
        running = false;
        cancelAnimationFrame(raf);
      },
      pause: function () {
        paused = true;
      },
      resume: function () {
        paused = false;
        last = performance.now();
      },
      reset: function () {
        loop.time = 0;
      },
    };
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(Math.max(0, (now - last) / 1000), maxStep);
      last = now;
      if (!paused && options.update) {
        loop.time += dt;
        options.update(dt, loop.time);
      }
      if (options.render) options.render(loop.time);
    }
    return loop;
  }

  var DEFAULT_PREVENT = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'];

  function keyboard(preventCodes) {
    var down = new Set();
    var prevent = new Set(preventCodes || DEFAULT_PREVENT);
    window.addEventListener('keydown', function (e) {
      if (prevent.has(e.code)) e.preventDefault();
      down.add(e.code);
    });
    window.addEventListener('keyup', function (e) {
      down.delete(e.code);
    });
    window.addEventListener('blur', function () {
      down.clear();
    });
    return {
      isDown: function () {
        for (var i = 0; i < arguments.length; i++) if (down.has(arguments[i])) return true;
        return false;
      },
      clear: function () {
        down.clear();
      },
    };
  }

  function onHidden(cb) {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) cb();
    });
    window.addEventListener('blur', cb);
  }

  // ---------------------------------------------------------------------------
  // 统一音效（Web Audio 合成，无需音频文件）
  // ---------------------------------------------------------------------------
  var SFX = {
    click: [{ type: 'square', from: 660, to: 660, dur: 0.05, vol: 0.05 }],
    start: [{ type: 'triangle', from: 440, to: 880, dur: 0.18, vol: 0.12 }],
    score: [{ type: 'triangle', from: 880, to: 1320, dur: 0.08, vol: 0.1 }],
    bonus: [
      { type: 'triangle', from: 660, to: 1320, dur: 0.12, vol: 0.12 },
      { type: 'triangle', from: 990, to: 1760, dur: 0.14, vol: 0.1, delay: 0.08 },
    ],
    penalty: [{ type: 'sawtooth', from: 240, to: 110, dur: 0.2, vol: 0.07 }],
    hit: [{ type: 'square', from: 180, to: 50, dur: 0.28, vol: 0.1 }],
    over: [
      { type: 'triangle', from: 523, to: 330, dur: 0.2, vol: 0.12 },
      { type: 'triangle', from: 392, to: 196, dur: 0.32, vol: 0.12, delay: 0.16 },
    ],
    record: [
      { type: 'triangle', from: 523, to: 523, dur: 0.1, vol: 0.1 },
      { type: 'triangle', from: 659, to: 659, dur: 0.1, vol: 0.1, delay: 0.1 },
      { type: 'triangle', from: 784, to: 784, dur: 0.1, vol: 0.1, delay: 0.2 },
      { type: 'triangle', from: 1047, to: 1047, dur: 0.24, vol: 0.12, delay: 0.3 },
    ],
  };

  var audio = null;
  var master = null;
  var muted = false;

  function ensureAudio() {
    if (!audio) {
      var AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      audio = new AudioCtx();
      master = audio.createGain();
      master.gain.value = 0.6;
      master.connect(audio.destination);
    }
    if (audio.state === 'suspended') audio.resume();
    return audio;
  }

  ['pointerdown', 'keydown', 'touchend'].forEach(function (type) {
    window.addEventListener(
      type,
      function () {
        if (audio && audio.state === 'suspended') audio.resume();
      },
      true,
    );
  });

  function sfx(name) {
    var preset = SFX[name];
    if (muted || !preset) return;
    var ctx = ensureAudio();
    if (!ctx) return;
    var now = ctx.currentTime;
    preset.forEach(function (tone) {
      var start = now + (tone.delay || 0);
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = tone.type;
      osc.frequency.setValueAtTime(tone.from, start);
      if (tone.to !== tone.from) osc.frequency.exponentialRampToValueAtTime(tone.to, start + tone.dur);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(tone.vol, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + tone.dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + tone.dur + 0.03);
    });
  }

  // ---------------------------------------------------------------------------
  // 飘字、提示条与倒计时
  // ---------------------------------------------------------------------------
  function floatText(container, x, y, text, variant) {
    var node = el('span', 'flux-float' + (variant ? ' flux-float--' + variant : ''), text);
    node.style.left = x + 'px';
    node.style.top = y + 'px';
    container.appendChild(node);
    var remove = function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    };
    node.addEventListener('animationend', remove);
    setTimeout(remove, 1500);
  }

  function toast(container, text, variant) {
    var node = el('div', 'flux-toast' + (variant ? ' flux-toast--' + variant : ''), text);
    container.appendChild(node);
    setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
    }, 2600);
  }

  function countdown(container, from) {
    var steps = [];
    for (var i = from || 3; i > 0; i--) steps.push(String(i));
    steps.push('开始');
    var wrap = el('div', 'flux-countdown');
    container.appendChild(wrap);
    return new Promise(function (resolve) {
      var index = 0;
      function next() {
        if (index >= steps.length) {
          if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
          resolve();
          return;
        }
        var last = index === steps.length - 1;
        wrap.replaceChildren(el('span', 'flux-countdown__num', steps[index]));
        sfx(last ? 'start' : 'click');
        index += 1;
        setTimeout(next, last ? 450 : 600);
      }
      next();
    });
  }

  // ---------------------------------------------------------------------------
  // 格式化
  // ---------------------------------------------------------------------------
  function formatScore(n) {
    return Math.round(Number(n) || 0).toLocaleString('en-US');
  }

  function formatTime(sec) {
    var s = Math.max(0, Number(sec) || 0);
    if (s < 60) return s.toFixed(1) + 's';
    var m = Math.floor(s / 60);
    var rest = Math.floor(s % 60);
    return m + ':' + (rest < 10 ? '0' : '') + rest;
  }

  // ---------------------------------------------------------------------------
  // Canvas 绘制辅助（霓虹风格）
  // ---------------------------------------------------------------------------
  var draw = {
    background: function (ctx, w, h, offsetY) {
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, w, h);
      var glowA = ctx.createRadialGradient(w * 0.1, -h * 0.1, 0, w * 0.1, -h * 0.1, Math.max(w, h) * 0.7);
      glowA.addColorStop(0, 'rgba(34, 211, 238, 0.10)');
      glowA.addColorStop(1, 'rgba(34, 211, 238, 0)');
      ctx.fillStyle = glowA;
      ctx.fillRect(0, 0, w, h);
      var glowB = ctx.createRadialGradient(w * 0.9, -h * 0.2, 0, w * 0.9, -h * 0.2, Math.max(w, h) * 0.6);
      glowB.addColorStop(0, 'rgba(232, 121, 249, 0.10)');
      glowB.addColorStop(1, 'rgba(232, 121, 249, 0)');
      ctx.fillStyle = glowB;
      ctx.fillRect(0, 0, w, h);
      draw.grid(ctx, w, h, 40, 'rgba(148, 163, 184, 0.06)', offsetY || 0);
    },
    grid: function (ctx, w, h, size, color, offsetY) {
      var step = size || 40;
      var oy = ((offsetY || 0) % step + step) % step;
      ctx.save();
      ctx.strokeStyle = color || 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var x = 0.5; x <= w; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (var y = oy + 0.5; y <= h; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();
      ctx.restore();
    },
    glowCircle: function (ctx, x, y, r, color, blur) {
      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = blur === undefined ? 18 : blur;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
    brandGradient: function (ctx, x0, y0, x1, y1) {
      var g = ctx.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, theme.cyan);
      g.addColorStop(0.5, theme.violet);
      g.addColorStop(1, theme.fuchsia);
      return g;
    },
    text: function (ctx, text, x, y, opts) {
      var o = opts || {};
      ctx.save();
      ctx.font = (o.weight || 700) + ' ' + (o.size || 16) + 'px ' + (o.mono ? theme.fontMono : theme.fontSans);
      ctx.textAlign = o.align || 'center';
      ctx.textBaseline = o.baseline || 'middle';
      ctx.fillStyle = o.color || theme.text;
      if (o.glow) {
        ctx.shadowColor = o.color || theme.cyan;
        ctx.shadowBlur = o.glow;
      }
      ctx.fillText(String(text), x, y);
      ctx.restore();
    },
  };

  window.FluxUI = {
    version: VERSION,
    theme: theme,
    refreshTheme: function () {
      theme = readTheme();
      window.FluxUI.theme = theme;
      return theme;
    },
    sdk: sdk,
    modeInfo: modeInfo,
    bindModeBadge: bindModeBadge,
    renderPending: renderPending,
    renderResult: renderResult,
    show: show,
    hide: hide,
    fitCanvas: fitCanvas,
    createLoop: createLoop,
    keyboard: keyboard,
    onHidden: onHidden,
    sfx: sfx,
    setMuted: function (value) {
      muted = !!value;
    },
    isMuted: function () {
      return muted;
    },
    floatText: floatText,
    toast: toast,
    countdown: countdown,
    formatScore: formatScore,
    formatTime: formatTime,
    draw: draw,
  };
})();
