(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  var scriptEl =
    document.currentScript ||
    document.querySelector('script[data-chatbot-id]');
  if (!scriptEl) return;

  var chatbotId = (scriptEl.getAttribute('data-chatbot-id') || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,80}$/.test(chatbotId)) return;

  if (document.getElementById('devans-iq-widget-host-' + chatbotId)) return;

  var DEFAULT_API_BASE = 'https://gvewdlfwjamriqtwumvi.supabase.co/functions/v1';
  var rawApiBase = (scriptEl.getAttribute('data-api-base') || '').trim();
  var apiBase = (safeUrl(rawApiBase) || DEFAULT_API_BASE).replace(/\/+$/, '');

  var storageKey = 'devans_iq_vid_' + chatbotId;
  var visitorId = '';
  try {
    visitorId = window.sessionStorage.getItem(storageKey) || '';
    if (!visitorId) {
      visitorId = 'v_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
      window.sessionStorage.setItem(storageKey, visitorId);
    }
  } catch {
    visitorId = 'v_' + Math.random().toString(36).slice(2, 12);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    if (!url) return null;
    try {
      var u = new URL(url);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
    } catch {
      return null;
    }
  }

  function safeColor(val, fallback) {
    if (typeof val !== 'string') return fallback;
    var s = val.trim();
    if (/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(s)) return s;
    if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/.test(s)) return s;
    return fallback;
  }

  function fontStack(fontName) {
    if (fontName === 'Georgia') return 'Georgia, serif';
    if (fontName === 'JetBrains Mono') return 'ui-monospace, SFMono-Regular, Menlo, monospace';
    if (fontName === 'System UI') return 'system-ui, -apple-system, sans-serif';
    return 'Inter, system-ui, -apple-system, sans-serif';
  }

  function initWidget(config) {
    var a = config.appearance || {};
    var customBrandingAllowed = config.customBranding === true;
    var showBranding = !customBrandingAllowed || a.showBranding !== false;
    var suggested = Array.isArray(config.suggestedQuestions) ? config.suggestedQuestions : [];

    var primary = safeColor(a.primaryColor, '#7C5CFC');
    var secondary = safeColor(a.secondaryColor, '#22D3EE');
    var surface = safeColor(a.surfaceColor, '#111827');
    var textCol = safeColor(a.textColor, '#F8FAFC');
    var isLight =
      surface.toLowerCase() === '#ffffff' || surface.toLowerCase() === '#fff';
    var mutedCol = isLight ? '#475569' : '#94A3B8';
    var borderCol = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(248,250,252,0.12)';
    var bubbleBg = isLight ? 'rgba(15,23,42,0.06)' : 'rgba(255,255,255,0.07)';
    var posSide = a.position === 'left' ? 'left' : 'right';
    var radiusPx = a.borderRadius === 'sharp' ? '8px' : a.borderRadius === 'pill' ? '24px' : '16px';
    var widthPx = a.widgetSize === 'compact' ? '330px' : a.widgetSize === 'large' ? '410px' : '368px';

    var host = document.createElement('div');
    host.id = 'devans-iq-widget-host-' + chatbotId;
    host.style.position = 'fixed';
    host.style.bottom = '20px';
    host.style[posSide] = '20px';
    host.style.zIndex = '2147483000';
    document.body.appendChild(host);

    var shadow = host.attachShadow({ mode: 'open' });

    var style = document.createElement('style');
    style.textContent =
      '*,*::before,*::after{box-sizing:border-box;font-family:' +
      fontStack(a.fontFamily) +
      ';}' +
      '.wrap{display:flex;flex-direction:column;align-items:' +
      (posSide === 'left' ? 'flex-start' : 'flex-end') +
      ';gap:12px;}' +
      '.panel{width:min(' +
      widthPx +
      ',calc(100vw - 24px));height:min(540px,calc(100vh - 104px));background:' +
      surface +
      ';color:' +
      textCol +
      ';border:1px solid ' +
      borderCol +
      ';border-radius:' +
      radiusPx +
      ';box-shadow:0 20px 50px rgba(0,0,0,0.45);display:none;flex-direction:column;overflow:hidden;opacity:0;transform:translateY(8px);transition:opacity .18s ease,transform .18s ease;}' +
      '.panel.open{display:flex;opacity:1;transform:translateY(0);}' +
      '.hdr{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;color:#fff;background:linear-gradient(135deg,' +
      primary +
      ',' +
      secondary +
      ');}' +
      '.hdr-left{display:flex;align-items:center;gap:10px;min-width:0;}' +
      '.avatar{width:32px;height:32px;border-radius:999px;object-fit:cover;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.22);color:#fff;flex-shrink:0;font-weight:700;font-size:13px;}' +
      '.title{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.sub{font-size:11px;opacity:.85;}' +
      '.brand-link{color:inherit;text-decoration:none;}' +
      '.brand-link:hover{text-decoration:underline;}' +
      '.close-btn{background:transparent;border:none;color:#fff;cursor:pointer;padding:4px 6px;border-radius:6px;font-size:18px;line-height:1;}' +
      '.close-btn:hover{background:rgba(0,0,0,0.16);}' +
      '.feed{flex:1;overflow-y:auto;padding:14px;display:flex;flex-direction:column;gap:10px;font-size:13px;line-height:1.5;}' +
      '.row{display:flex;flex-direction:column;max-width:85%;}' +
      '.row.user{align-self:flex-end;align-items:flex-end;}' +
      '.row.bot{align-self:flex-start;align-items:flex-start;}' +
      '.bubble{padding:9px 12px;border-radius:12px;white-space:pre-wrap;word-break:break-word;}' +
      '.row.user .bubble{background:' +
      primary +
      ';color:#fff;border-bottom-right-radius:4px;}' +
      '.row.bot .bubble{background:' +
      bubbleBg +
      ';color:' +
      textCol +
      ';border-bottom-left-radius:4px;}' +
      '.cites{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;}' +
      '.cite{font-size:10px;color:' +
      mutedCol +
      ';border:1px solid ' +
      borderCol +
      ';border-radius:6px;padding:2px 6px;text-decoration:none;}' +
      '.suggestions{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px;}' +
      '.sug-btn{background:transparent;border:1px solid ' +
      secondary +
      ';color:' +
      (isLight ? primary : secondary) +
      ';border-radius:999px;padding:5px 10px;font-size:11px;cursor:pointer;text-align:left;}' +
      '.sug-btn:hover{opacity:.82;}' +
      '.err-box{border:1px solid rgba(239,68,68,.4);background:rgba(239,68,68,.12);color:#fca5a5;border-radius:10px;padding:8px 10px;font-size:12px;display:flex;align-items:center;justify-content:space-between;gap:8px;}' +
      '.retry-btn{background:transparent;border:1px solid currentColor;color:inherit;border-radius:6px;padding:3px 8px;font-size:11px;cursor:pointer;}' +
      '.form{display:flex;align-items:center;gap:8px;padding:10px 12px;border-top:1px solid ' +
      borderCol +
      ';}' +
      '.input{flex:1;background:transparent;border:none;outline:none;color:' +
      textCol +
      ';font-size:13px;}' +
      '.input::placeholder{color:' +
      mutedCol +
      ';}' +
      '.send-btn{background:' +
      primary +
      ';color:#fff;border:none;border-radius:8px;width:32px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;}' +
      '.send-btn:disabled{opacity:.5;cursor:not-allowed;}' +
      '.launcher{display:flex;align-items:center;gap:8px;background:' +
      primary +
      ';color:#fff;border:none;border-radius:999px;padding:' +
      (a.launcherStyle === 'icon' ? '13px' : '11px 18px') +
      ';font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 10px 28px rgba(0,0,0,0.35);transition:transform .15s ease;}' +
      '.launcher:hover{transform:scale(1.03);}' +
      '@media (max-width:480px){.panel{height:min(520px,calc(100vh - 96px));}}';

    var avatarHtml =
      a.avatarType === 'custom' && safeUrl(a.customAvatarUrl)
        ? '<img class="avatar" src="' + escapeHtml(safeUrl(a.customAvatarUrl)) + '" alt="Avatar" />'
        : '<div class="avatar" aria-hidden="true">' + escapeHtml((a.headerTitle || 'A').charAt(0).toUpperCase()) + '</div>';

    var wrap = document.createElement('div');
    wrap.className = 'wrap';
    wrap.innerHTML =
      '<section class="panel" role="dialog" aria-label="' +
      escapeHtml(a.headerTitle || 'AI Assistant') +
      '">' +
      '  <header class="hdr">' +
      '    <div class="hdr-left">' +
      avatarHtml +
      '      <div style="min-width:0">' +
      '        <div class="title">' +
      escapeHtml(a.headerTitle || 'AI Assistant') +
      '</div>' +
      '        <div class="sub">' +
      (showBranding
        ? '<a class="brand-link" href="https://devans-iq.netlify.app/?utm_source=widget&amp;utm_medium=powered_by" target="_blank" rel="noopener noreferrer">Powered by DEVANS IQ</a>'
        : 'Online') +
      '</div>' +
      '      </div>' +
      '    </div>' +
      '    <button type="button" class="close-btn" aria-label="Close chat">&times;</button>' +
      '  </header>' +
      '  <div class="feed" aria-live="polite"></div>' +
      '  <form class="form">' +
      '    <input class="input" type="text" maxlength="2000" placeholder="' +
      escapeHtml(a.inputPlaceholder || 'Type your message...') +
      '" aria-label="Message input" />' +
      '    <button type="submit" class="send-btn" aria-label="Send message">&#10148;</button>' +
      '  </form>' +
      '</section>' +
      '<button type="button" class="launcher" aria-label="Open chat widget">' +
      '  <span aria-hidden="true">&#128172;</span>' +
      (a.launcherStyle === 'icon' ? '' : '<span>' + escapeHtml(a.launcherLabel || 'Chat with us') + '</span>') +
      '</button>';

    shadow.appendChild(style);
    shadow.appendChild(wrap);

    var panel = wrap.querySelector('.panel');
    var feed = wrap.querySelector('.feed');
    var form = wrap.querySelector('.form');
    var input = wrap.querySelector('.input');
    var sendBtn = wrap.querySelector('.send-btn');
    var closeBtn = wrap.querySelector('.close-btn');
    var launcher = wrap.querySelector('.launcher');

    var isOpen = false;
    var openedOnce = false;
    var conversationId = null;
    var history = [];
    var busy = false;
    var lastFailedText = null;

    function addBubble(role, text, citations) {
      var row = document.createElement('div');
      row.className = 'row ' + (role === 'user' ? 'user' : 'bot');
      var bubble = document.createElement('div');
      bubble.className = 'bubble';
      bubble.textContent = text;
      row.appendChild(bubble);

      var citesDiv = document.createElement('div');
      citesDiv.className = 'cites';
      if (Array.isArray(citations) && citations.length > 0) {
        citations.forEach(function (c) {
          var validHref = safeUrl(c.url);
          var el = document.createElement(validHref ? 'a' : 'span');
          el.className = 'cite';
          el.textContent = c.title || 'Source';
          if (validHref) {
            el.setAttribute('href', validHref);
            el.setAttribute('target', '_blank');
            el.setAttribute('rel', 'noopener noreferrer');
          }
          citesDiv.appendChild(el);
        });
        row.appendChild(citesDiv);
      }
      feed.appendChild(row);
      feed.scrollTop = feed.scrollHeight;
      return { bubble: bubble, row: row, citesDiv: citesDiv };
    }

    addBubble('bot', a.welcomeMessage || 'Hi there! How can I help you today?');

    var sugWrap = null;
    if (a.showSuggestedQuestions !== false && suggested.length > 0) {
      sugWrap = document.createElement('div');
      sugWrap.className = 'suggestions';
      suggested.forEach(function (item) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'sug-btn';
        btn.textContent = item.question;
        btn.addEventListener('click', function () {
          sendMessage(item.question);
        });
        sugWrap.appendChild(btn);
      });
      feed.appendChild(sugWrap);
    }

    function toggleOpen(nextState) {
      isOpen = typeof nextState === 'boolean' ? nextState : !isOpen;
      if (isOpen) {
        panel.classList.add('open');
        input.focus();
        if (!openedOnce) {
          openedOnce = true;
          fetch(apiBase + '/widget-config', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chatbotId: chatbotId, event: 'chat_opened', visitorId: visitorId }),
          }).catch(function () {});
        }
      } else {
        panel.classList.remove('open');
      }
    }

    launcher.addEventListener('click', function () { toggleOpen(); });
    closeBtn.addEventListener('click', function () { toggleOpen(false); });
    shadow.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) toggleOpen(false);
    });

    function showError(msg, retryText) {
      lastFailedText = retryText;
      var box = document.createElement('div');
      box.className = 'err-box';
      var span = document.createElement('span');
      span.textContent = msg;
      box.appendChild(span);
      if (retryText) {
        var rbtn = document.createElement('button');
        rbtn.type = 'button';
        rbtn.className = 'retry-btn';
        rbtn.textContent = 'Retry';
        rbtn.addEventListener('click', function () {
          box.remove();
          sendMessage(lastFailedText, true);
        });
        box.appendChild(rbtn);
      }
      feed.appendChild(box);
      feed.scrollTop = feed.scrollHeight;
    }

    async function sendMessage(text, isRetry) {
      var trimmed = (text || '').trim();
      if (!trimmed || busy) return;

      if (sugWrap && sugWrap.parentNode) {
        sugWrap.remove();
        sugWrap = null;
      }

      if (!isRetry) {
        addBubble('user', trimmed);
      }
      input.value = '';
      busy = true;
      sendBtn.disabled = true;

      var botNode = addBubble('bot', '...');
      var streamedText = '';
      var latestCitations = [];

      try {
        var res = await fetch(apiBase + '/widget-chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chatbotId: chatbotId,
            message: trimmed,
            conversationId: conversationId,
            visitorId: visitorId,
            history: history.slice(-8),
          }),
        });

        if (!res.ok || !res.body) {
          var errData = await res.json().catch(function () { return {}; });
          botNode.row.remove();
          showError(errData.error || 'Unable to reach assistant.', trimmed);
          busy = false;
          sendBtn.disabled = false;
          return;
        }

        var reader = res.body.getReader();
        var decoder = new TextDecoder();
        var buf = '';

        while (true) {
          var step = await reader.read();
          if (step.done) break;
          buf += decoder.decode(step.value, { stream: true });
          var lines = buf.split('\n');
          buf = lines.pop() || '';

          for (var i = 0; i < lines.length; i++) {
            var line = lines[i].trim();
            if (line.indexOf('data:') !== 0) continue;
            try {
              var evt = JSON.parse(line.slice(5).trim());
              if (evt.type === 'citations' && Array.isArray(evt.citations)) {
                latestCitations = evt.citations;
              } else if (evt.type === 'delta' && evt.text) {
                streamedText += evt.text;
                botNode.bubble.textContent = streamedText;
                feed.scrollTop = feed.scrollHeight;
              } else if (evt.type === 'done') {
                if (evt.conversationId) conversationId = evt.conversationId;
                if (latestCitations.length > 0) {
                  latestCitations.forEach(function (c) {
                    var validHref = safeUrl(c.url);
                    var el = document.createElement(validHref ? 'a' : 'span');
                    el.className = 'cite';
                    el.textContent = c.title || 'Source';
                    if (validHref) {
                      el.setAttribute('href', validHref);
                      el.setAttribute('target', '_blank');
                      el.setAttribute('rel', 'noopener noreferrer');
                    }
                    botNode.citesDiv.appendChild(el);
                  });
                  botNode.row.appendChild(botNode.citesDiv);
                }
              } else if (evt.type === 'error') {
                botNode.row.remove();
                showError(evt.error || 'Response error.', trimmed);
                streamedText = '';
              }
            } catch {}
          }
        }

        if (streamedText) {
          history.push({ role: 'user', content: trimmed });
          history.push({ role: 'assistant', content: streamedText });
        }
      } catch {
        botNode.row.remove();
        showError('Network error while contacting assistant.', trimmed);
      } finally {
        busy = false;
        sendBtn.disabled = false;
      }
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      sendMessage(input.value, false);
    });
  }

  fetch(apiBase + '/widget-config?chatbotId=' + encodeURIComponent(chatbotId))
    .then(function (r) {
      if (!r.ok) return null;
      return r.json();
    })
    .then(function (cfg) {
      if (cfg && cfg.appearance) initWidget(cfg);
    })
    .catch(function () {});
})();
