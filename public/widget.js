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

  function formatInlineHtml(escaped) {
    return escaped
      .replace(/`([^`\n]+)`/g, '<code class="md-code">$1</code>')
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*\n]+)\*/g, '<em>$1</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, function (_m, label, url) {
        var valid = safeUrl(url.replace(/&amp;/g, '&'));
        if (!valid) return label;
        return '<a class="md-link" href="' + escapeHtml(valid) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>';
      });
  }

  function isTableRow(line) {
    var t = line.trim();
    return t.indexOf('|') === 0 && t.lastIndexOf('|') === t.length - 1 && t.length > 2;
  }

  function isTableDivider(line) {
    return /^\|(?:\s*:?-+:?\s*\|)+$/.test(line.trim());
  }

  function splitCells(line) {
    return line.trim().slice(1, -1).split('|').map(function (c) { return c.trim(); });
  }

  function formatBotHtml(rawText) {
    var normalized = String(rawText || '').replace(/<br\s*\/?>/gi, '\n').replace(/\r\n?/g, '\n');
    var lines = normalized.split('\n');
    var out = [];
    var i = 0;

    while (i < lines.length) {
      var trimmed = lines[i].trim();
      if (!trimmed) { i++; continue; }

      if (isTableRow(trimmed) && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
        var headers = splitCells(trimmed);
        i += 2;
        var rows = [];
        while (i < lines.length && isTableRow(lines[i])) {
          rows.push(splitCells(lines[i]));
          i++;
        }
        var tbl = '<div class="md-tbl-wrap"><table class="md-tbl"><thead><tr>';
        for (var h = 0; h < headers.length; h++) {
          tbl += '<th>' + formatInlineHtml(escapeHtml(headers[h])) + '</th>';
        }
        tbl += '</tr></thead><tbody>';
        for (var r = 0; r < rows.length; r++) {
          tbl += '<tr>';
          for (var c = 0; c < headers.length; c++) {
            tbl += '<td>' + formatInlineHtml(escapeHtml(rows[r][c] || '')) + '</td>';
          }
          tbl += '</tr>';
        }
        tbl += '</tbody></table></div>';
        out.push(tbl);
        continue;
      }

      var hMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
      if (hMatch) {
        out.push('<div class="md-h">' + formatInlineHtml(escapeHtml(hMatch[1])) + '</div>');
        i++;
        continue;
      }

      if (/^[-*\u2022]\s+/.test(trimmed)) {
        var ul = '<ul class="md-list">';
        while (i < lines.length && /^\s*[-*\u2022]\s+/.test(lines[i])) {
          ul += '<li>' + formatInlineHtml(escapeHtml(lines[i].replace(/^\s*[-*\u2022]\s+/, '').trim())) + '</li>';
          i++;
        }
        ul += '</ul>';
        out.push(ul);
        continue;
      }

      if (/^\d+\.\s+/.test(trimmed)) {
        var ol = '<ol class="md-list">';
        while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
          ol += '<li>' + formatInlineHtml(escapeHtml(lines[i].replace(/^\s*\d+\.\s+/, '').trim())) + '</li>';
          i++;
        }
        ol += '</ol>';
        out.push(ol);
        continue;
      }

      var para = [];
      while (i < lines.length) {
        var cur = lines[i].trim();
        if (!cur || /^#{1,4}\s+/.test(cur) || /^[-*\u2022]\s+/.test(cur) || /^\d+\.\s+/.test(cur) || isTableRow(cur)) break;
        para.push(formatInlineHtml(escapeHtml(cur)));
        i++;
      }
      out.push('<p class="md-p">' + para.join('<br />') + '</p>');
    }

    return out.join('');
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
    function mountHost() {
      document.body.appendChild(host);
    }
    if (document.body) {
      mountHost();
    } else {
      document.addEventListener('DOMContentLoaded', mountHost, { once: true });
    }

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
      '.hdr{display:flex;align-items:center;justify-content:space-between;padding:13px 15px;color:#fff;background:linear-gradient(135deg,' +
      primary +
      ',' +
      secondary +
      ');box-shadow:0 4px 16px rgba(0,0,0,0.16);}' +
      '.hdr-left{display:flex;align-items:center;gap:10px;min-width:0;}' +
      '.avatar{width:34px;height:34px;border-radius:999px;object-fit:cover;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.24);border:1px solid rgba(255,255,255,0.22);color:#fff;flex-shrink:0;font-weight:700;font-size:13px;}' +
      '.title{font-size:14px;font-weight:600;letter-spacing:-0.01em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}' +
      '.sub{display:flex;align-items:center;gap:5px;font-size:11px;opacity:.9;margin-top:1px;}' +
      '.status-dot{width:6px;height:6px;border-radius:999px;background:#34d399;box-shadow:0 0 6px rgba(52,211,153,0.8);display:inline-block;}' +
      '.close-btn{background:rgba(255,255,255,0.12);border:none;color:#fff;cursor:pointer;width:28px;height:28px;display:flex;align-items:center;justify-content:center;border-radius:8px;font-size:18px;line-height:1;transition:background .15s ease;}' +
      '.close-btn:hover{background:rgba(0,0,0,0.24);}' +
      '.feed{flex:1;overflow-y:auto;padding:15px 14px;display:flex;flex-direction:column;gap:11px;font-size:13px;line-height:1.5;}' +
      '.feed::-webkit-scrollbar{width:5px;}' +
      '.feed::-webkit-scrollbar-thumb{background:' + borderCol + ';border-radius:999px;}' +
      '.row{display:flex;flex-direction:column;max-width:85%;}' +
      '.row.user{align-self:flex-end;align-items:flex-end;}' +
      '.row.bot{align-self:flex-start;align-items:flex-start;}' +
      '.bubble{padding:9px 12px;border-radius:12px;white-space:pre-wrap;word-break:break-word;}' +
      '.row.bot .bubble.md{white-space:normal;}' +
      '.md-p{margin:0 0 7px 0;line-height:1.5;}' +
      '.md-p:last-child,.md-list:last-child,.md-tbl-wrap:last-child,.md-h:last-child{margin-bottom:0;}' +
      '.md-h{font-weight:600;font-size:13px;margin:2px 0 6px 0;}' +
      '.md-list{margin:0 0 7px 0;padding-left:18px;line-height:1.5;}' +
      '.md-list li{margin:3px 0;}' +
      '.md-code{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:12px;background:rgba(0,0,0,0.22);padding:1px 4px;border-radius:4px;}' +
      '.md-link{color:inherit;text-decoration:underline;text-underline-offset:2px;}' +
      '.md-tbl-wrap{overflow-x:auto;margin:4px 0 7px 0;border:1px solid ' + borderCol + ';border-radius:8px;}' +
      '.md-tbl{width:100%;border-collapse:collapse;font-size:12px;text-align:left;}' +
      '.md-tbl th,.md-tbl td{padding:5px 8px;border-bottom:1px solid ' + borderCol + ';vertical-align:top;}' +
      '.md-tbl th{font-weight:600;background:rgba(0,0,0,0.16);}' +
      '.md-tbl tr:last-child td{border-bottom:none;}' +
      '.row.user .bubble{background:' +
      primary +
      ';color:#fff;border-bottom-right-radius:4px;box-shadow:0 4px 12px rgba(0,0,0,0.18);}' +
      '.row.bot .bubble{background:' +
      bubbleBg +
      ';color:' +
      textCol +
      ';border:1px solid ' +
      borderCol +
      ';border-bottom-left-radius:4px;}' +
      '.typing{display:inline-flex;align-items:center;gap:4px;padding:3px 2px;}' +
      '.typing i{width:5px;height:5px;border-radius:999px;background:currentColor;opacity:.45;animation:diqPulse 1.1s infinite ease-in-out;}' +
      '.typing i:nth-child(2){animation-delay:.18s;}' +
      '.typing i:nth-child(3){animation-delay:.36s;}' +
      '@keyframes diqPulse{0%,80%,100%{opacity:.35;transform:scale(.85);}40%{opacity:1;transform:scale(1.1);}}' +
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
      ';background:' +
      (isLight ? 'rgba(15,23,42,0.02)' : 'rgba(255,255,255,0.02)') +
      ';}' +
      '.input{flex:1;background:transparent;border:none;outline:none;color:' +
      textCol +
      ';font-size:13px;padding:4px 2px;}' +
      '.input::placeholder{color:' +
      mutedCol +
      ';}' +
      '.send-btn{background:' +
      primary +
      ';color:#fff;border:none;border-radius:9px;width:34px;height:34px;display:flex;align-items:center;justify-content:center;cursor:pointer;flex-shrink:0;transition:transform .12s ease,opacity .15s ease;}' +
      '.send-btn:hover:not(:disabled){transform:translateY(-1px);}' +
      '.send-btn:disabled{opacity:.5;cursor:not-allowed;}' +
      '.brand-footer{border-top:1px solid ' +
      borderCol +
      ';background:' +
      (isLight ? 'rgba(15,23,42,0.03)' : 'rgba(0,0,0,0.24)') +
      ';padding:7px 12px;text-align:center;font-size:11px;color:' +
      mutedCol +
      ';letter-spacing:0.01em;}' +
      '.brand-link{color:' +
      (isLight ? primary : secondary) +
      ';font-weight:600;text-decoration:none;transition:opacity .15s ease;}' +
      '.brand-link:hover{text-decoration:underline;opacity:.9;}' +
      '.launcher{display:flex;align-items:center;gap:8px;background:linear-gradient(135deg,' +
      primary +
      ',' +
      secondary +
      ');color:#fff;border:1px solid rgba(255,255,255,0.18);border-radius:999px;padding:' +
      (a.launcherStyle === 'icon' ? '13px' : '11px 18px') +
      ';font-size:13px;font-weight:600;cursor:pointer;box-shadow:0 12px 30px rgba(0,0,0,0.38);transition:transform .16s ease,box-shadow .16s ease;}' +
      '.launcher:hover{transform:translateY(-1px) scale(1.03);box-shadow:0 16px 34px rgba(0,0,0,0.45);}' +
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
      '        <div class="sub"><span class="status-dot" aria-hidden="true"></span><span>Online</span></div>' +
      '      </div>' +
      '    </div>' +
      '    <button type="button" class="close-btn" aria-label="Close chat">&times;</button>' +
      '  </header>' +
      '  <div class="feed" aria-live="polite"></div>' +
      '  <form class="form">' +
      '    <input class="input" type="text" maxlength="2000" placeholder="' +
      escapeHtml(a.inputPlaceholder || 'Type your message...') +
      '" aria-label="Message input" />' +
      '    <button type="submit" class="send-btn" aria-label="Send message"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="m22 2-7 20-4-9-9-4Z"/></svg></button>' +
      '  </form>' +
      (showBranding
        ? '  <footer class="brand-footer">Powered by <a class="brand-link" href="https://devans-iq.netlify.app/?utm_source=widget&amp;utm_medium=powered_by" target="_blank" rel="noopener noreferrer">DEVANS IQ</a></footer>'
        : '') +
      '</section>' +
      '<button type="button" class="launcher" aria-label="' +
      escapeHtml(a.launcherStyle === 'icon' ? (a.headerTitle || 'Open chat') : (a.launcherLabel || 'Chat with us')) +
      '">' +
      '  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' +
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
      if (role === 'user') {
        bubble.textContent = text;
      } else {
        bubble.classList.add('md');
        bubble.innerHTML = text
          ? formatBotHtml(text)
          : '<span class="typing" aria-label="Thinking"><i></i><i></i><i></i></span>';
      }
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

      var botNode = addBubble('bot', '');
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
                botNode.bubble.innerHTML = formatBotHtml(streamedText);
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
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (err) {
          if (typeof console !== 'undefined' && console.warn) {
            console.warn('[DEVANS IQ Widget]', r.status, (err && err.error) || 'Widget failed to load.');
          }
          return null;
        });
      }
      return r.json();
    })
    .then(function (cfg) {
      if (cfg && cfg.appearance) initWidget(cfg);
    })
    .catch(function (err) {
      if (typeof console !== 'undefined' && console.warn) {
        console.warn('[DEVANS IQ Widget] Network error:', err);
      }
    });
})();
