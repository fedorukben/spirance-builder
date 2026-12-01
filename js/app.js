/* Spirance builder: interface, storage and testing. */
(function () {
  'use strict';
  const D = window.SPIRANCE_DATA;
  const KEY = 'spirance-builder-v1';
  const KEY_API = 'spirance-builder-apikey';
  const $ = function (id) { return document.getElementById(id); };
  const $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------- State ---------- */
  function blank() {
    const dials = {};
    D.dials.forEach(function (d) { dials[d.id] = d.def; });
    return {
      v: 1, step: 1, title: '', kind: 'book', audience: '', prereq: '', material: '',
      includeMaterial: true, anonymous: true, dials: dials, answers: {}, custom: [],
      spirance: '', prev: '', compiledFrom: '', chat: [], model: 'claude-sonnet-5-5'
    };
  }
  let S = blank();
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) S = Object.assign(blank(), JSON.parse(raw));
  } catch (e) { /* storage unavailable */ }

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    }, 250);
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Steps ---------- */
  function go(n, noScroll) {
    S.step = n;
    if (n === 2 && !noScroll) S.visitedDesign = true;
    save();
    $$('.panel').forEach(function (p) { p.hidden = Number(p.dataset.panel) !== n; });
    $$('.step').forEach(function (b) {
      const k = Number(b.dataset.step);
      if (k === n) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
    });
    markDone();
    if (n === 4 && !S.spirance) doCompile(true);
    if (!noScroll) window.scrollTo({ top: document.querySelector('.steps').offsetTop, behavior: 'smooth' });
  }
  function markDone() {
    const done = {
      1: !!(S.title.trim() || S.material.trim()),
      2: !!S.visitedDesign,
      3: Object.keys(S.answers).some(function (k) { return (S.answers[k] || '').trim(); }),
      4: !!S.spirance.trim(),
      5: S.chat.length > 0
    };
    $$('.step').forEach(function (b) { b.classList.toggle('done', !!done[b.dataset.step] && Number(b.dataset.step) !== S.step); });
  }
  $$('.step').forEach(function (b) { b.addEventListener('click', function () { go(Number(b.dataset.step)); }); });
  $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(Number(b.dataset.go)); }); });

  /* ---------- Step 1 ---------- */
  const textFields = ['title', 'audience', 'prereq', 'material'];
  function bindStep1() {
    textFields.forEach(function (id) {
      $(id).value = S[id] || '';
      $(id).addEventListener('input', function () { S[id] = $(id).value; save(); if (id === 'material') countMaterial(); });
    });
    $('kind').value = S.kind;
    $('kind').addEventListener('change', function () { S.kind = $('kind').value; save(); });
    ['includeMaterial', 'anonymous'].forEach(function (id) {
      $(id).checked = !!S[id];
      $(id).addEventListener('change', function () { S[id] = $(id).checked; save(); });
    });
    countMaterial();
  }
  function countMaterial() {
    const n = (S.material || '').length;
    $('materialCount').textContent = n ? n.toLocaleString('en-CA') + ' characters' + (n > window.SPIRANCE_MAX_MATERIAL ? ' (only the first ' + window.SPIRANCE_MAX_MATERIAL.toLocaleString('en-CA') + ' are compiled)' : '') : '';
  }
  $('materialFiles').addEventListener('change', function (e) {
    const files = Array.prototype.slice.call(e.target.files || []);
    if (!files.length) return;
    Promise.all(files.map(function (f) {
      return f.text().then(function (t) { return '--- ' + f.name + ' ---\n' + t.trim(); });
    })).then(function (parts) {
      S.material = (S.material.trim() ? S.material.trim() + '\n\n' : '') + parts.join('\n\n');
      $('material').value = S.material; countMaterial(); save();
      toast(files.length === 1 ? 'Loaded ' + files[0].name : 'Loaded ' + files.length + ' files');
      e.target.value = '';
    });
  });

  /* ---------- Step 2 ---------- */
  function renderDials() {
    $('dials').innerHTML = D.dials.map(function (d) {
      const cur = S.dials[d.id] || d.def;
      const opt = d.options.find(function (o) { return o.v === cur; }) || d.options[0];
      return '<div class="dial" data-dial="' + d.id + '">' +
        '<div class="axis">' + esc(d.axis) + '</div><h3>' + esc(d.name) + '</h3>' +
        '<p class="help">' + esc(d.help) + '</p>' +
        '<div class="opts" role="radiogroup" aria-label="' + esc(d.name) + '">' +
        d.options.map(function (o) {
          return '<label class="opt"><input type="radio" name="dial-' + d.id + '" value="' + o.v + '"' + (o.v === cur ? ' checked' : '') + '><span>' + esc(o.label) + '</span></label>';
        }).join('') + '</div>' +
        '<p class="effect">' + esc(opt.text) + '</p></div>';
    }).join('');
    $$('#dials input[type=radio]').forEach(function (r) {
      r.addEventListener('change', function () {
        const id = r.name.replace('dial-', '');
        S.dials[id] = r.value; save();
        const d = D.dials.find(function (x) { return x.id === id; });
        r.closest('.dial').querySelector('.effect').textContent = d.options.find(function (o) { return o.v === r.value; }).text;
      });
    });
    $('fixedDials').innerHTML = D.fixed.map(function (f) {
      return '<div class="dial"><div class="axis">' + esc(f.axis) + '</div><h3>' + esc(f.name) + '</h3><p class="effect">' + esc(f.text) + '</p></div>';
    }).join('');
  }

  /* ---------- Step 3 ---------- */
  function renderQuestions() {
    $('questions').innerHTML = D.questions.map(function (q) {
      return '<label class="q"><span class="qt">' + esc(q.q) + '<span class="layer">' + (q.layer === 'core' ? 'Teaching' : 'Material') + '</span></span>' +
        '<span class="qh">' + esc(q.h) + '</span>' +
        '<textarea rows="3" data-q="' + q.id + '">' + esc(S.answers[q.id] || '') + '</textarea></label>';
    }).join('');
    $$('#questions textarea').forEach(function (t) {
      t.addEventListener('input', function () { S.answers[t.dataset.q] = t.value; save(); });
    });
    renderCustom();
  }
  function renderCustom() {
    $('custom').innerHTML = S.custom.length ? S.custom.map(function (c, i) {
      return '<div class="custom-q"><div>' +
        '<label class="field">Question<input type="text" data-ci="' + i + '" data-cf="q" value="' + esc(c.q) + '"></label>' +
        '<label class="field">Answer<textarea rows="3" data-ci="' + i + '" data-cf="a">' + esc(c.a) + '</textarea></label>' +
        '</div><button class="btn ghost x" data-del="' + i + '" aria-label="Remove question">Remove</button></div>';
    }).join('') : '<p class="meta">None yet. Add anything about your teaching that the questions above do not reach.</p>';
    $$('#custom [data-ci]').forEach(function (el) {
      el.addEventListener('input', function () { S.custom[Number(el.dataset.ci)][el.dataset.cf] = el.value; save(); });
    });
    $$('#custom [data-del]').forEach(function (b) {
      b.addEventListener('click', function () { S.custom.splice(Number(b.dataset.del), 1); save(); renderCustom(); });
    });
  }
  $('addCustom').addEventListener('click', function () {
    S.custom.push({ q: '', a: '' }); save(); renderCustom();
    const inputs = $$('#custom input'); if (inputs.length) inputs[inputs.length - 1].focus();
  });

  /* ---------- Step 4 ---------- */
  function spirStats() {
    const n = S.spirance.length;
    $('spirStats').textContent = n ? n.toLocaleString('en-CA') + ' characters, roughly ' + Math.round(n / 4).toLocaleString('en-CA') + ' tokens' : '';
    $('restorePrev').disabled = !S.prev;
  }
  function doCompile(quiet) {
    const edited = S.spirance && S.compiledFrom && S.spirance !== S.compiledFrom;
    if (!quiet && edited && !confirm('You have edited the compiled spirance. Compiling again replaces your edits (the current text can be restored once). Continue?')) return;
    if (S.spirance) S.prev = S.spirance;
    S.spirance = window.compileSpirance(S);
    S.compiledFrom = S.spirance;
    $('spirance').value = S.spirance; spirStats(); save(); markDone();
    if (!quiet) toast('Compiled');
  }
  $('compile').addEventListener('click', function () { doCompile(false); });
  $('spirance').addEventListener('input', function () { S.spirance = $('spirance').value; spirStats(); save(); });
  $('restorePrev').addEventListener('click', function () {
    if (!S.prev) return;
    const cur = S.spirance; S.spirance = S.prev; S.prev = cur;
    $('spirance').value = S.spirance; spirStats(); save(); toast('Previous version restored');
  });
  function slug() { return ((S.title || 'spirance').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'spirance') + '-spirance'; }
  function download(name, text, type) {
    const blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  $('copySpir').addEventListener('click', function () {
    if (!S.spirance) return toast('Compile first');
    (navigator.clipboard ? navigator.clipboard.writeText(S.spirance) : Promise.reject())
      .then(function () { toast('Copied'); })
      .catch(function () { $('spirance').select(); document.execCommand('copy'); toast('Copied'); });
  });
  $('dlMd').addEventListener('click', function () { if (!S.spirance) return toast('Compile first'); download(slug() + '.md', S.spirance, 'text/markdown;charset=utf-8'); });
  $('dlTxt').addEventListener('click', function () { if (!S.spirance) return toast('Compile first'); download(slug() + '.txt', S.spirance); });

  /* ---------- Project files ---------- */
  $('exportProject').addEventListener('click', function () {
    download(slug() + '-project.json', JSON.stringify(Object.assign({ format: 'spirance-builder' }, S), null, 2), 'application/json');
  });
  $('importProject').addEventListener('change', function (e) {
    const f = e.target.files && e.target.files[0]; if (!f) return;
    f.text().then(function (t) {
      const data = JSON.parse(t);
      if (data.format !== 'spirance-builder') throw new Error('Not a spirance builder project file.');
      delete data.format;
      S = Object.assign(blank(), data); save(); renderAll(); toast('Project opened');
    }).catch(function (err) { alert('Could not open that file. ' + (err && err.message ? err.message : '')); })
      .finally(function () { e.target.value = ''; });
  });
  $('loadExample').addEventListener('click', function () {
    if (hasWork() && !confirm('Replace your current work with the Induction by Inquiry example?')) return;
    const ex = JSON.parse(JSON.stringify(D.example));
    S = Object.assign(blank(), ex, { visitedDesign: true }); save(); renderAll(); go(1); toast('Example loaded');
  });
  $('clearAll').addEventListener('click', function () {
    if (!confirm('Clear all work in this builder? Save a project file first if you want to keep it.')) return;
    S = blank(); save(); renderAll(); go(1);
  });
  function hasWork() { return !!(S.title.trim() || S.material.trim() || Object.keys(S.answers).some(function (k) { return (S.answers[k] || '').trim(); })); }

  /* ---------- Step 5: API ---------- */
  function getKey() {
    try { return sessionStorage.getItem(KEY_API) || localStorage.getItem(KEY_API) || ''; } catch (e) { return ''; }
  }
  function setKey(k, remember) {
    try {
      sessionStorage.removeItem(KEY_API); localStorage.removeItem(KEY_API);
      if (k) (remember ? localStorage : sessionStorage).setItem(KEY_API, k);
    } catch (e) { /* ignore */ }
    keyState();
  }
  function keyState() {
    const k = $('apiKey').value.trim();
    $('keyState').textContent = k ? '· key set' : '· no key yet';
  }
  (function initKey() {
    const k = getKey();
    $('apiKey').value = k;
    let remembered = false; try { remembered = !!localStorage.getItem(KEY_API); } catch (e) { /* ignore */ }
    $('rememberKey').checked = remembered;
    if (!k) $('keyBox').open = true;
    keyState();
    $('apiKey').addEventListener('input', function () { setKey($('apiKey').value.trim(), $('rememberKey').checked); });
    $('rememberKey').addEventListener('change', function () { setKey($('apiKey').value.trim(), $('rememberKey').checked); });
    $('model').value = S.model || 'claude-sonnet-5-5';
    $('model').addEventListener('input', function () { S.model = $('model').value.trim(); save(); });
  })();

  async function callClaude(system, messages, maxTokens) {
    const key = $('apiKey').value.trim();
    if (!key) { $('keyBox').open = true; throw new Error('Add your Anthropic API key under Connection first.'); }
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true'
      },
      body: JSON.stringify({ model: S.model || 'claude-sonnet-5-5', max_tokens: maxTokens || 1200, system: system, messages: messages })
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* non-JSON */ }
    if (!res.ok) {
      const msg = data && data.error && data.error.message ? data.error.message : ('HTTP ' + res.status);
      if (res.status === 401) throw new Error('The API key was not accepted. ' + msg);
      throw new Error(msg);
    }
    return (data.content || []).filter(function (b) { return b.type === 'text'; }).map(function (b) { return b.text; }).join('').trim();
  }

  /* ---------- Step 5: chat ---------- */
  function fmt(text) {
    const blocks = esc(text).split(/```/);
    return blocks.map(function (b, i) {
      if (i % 2 === 1) return '<pre><code>' + b.replace(/^\w*\n/, '') + '</code></pre>';
      return b.split(/\n{2,}/).map(function (p) {
        return p.trim() ? '<p>' + p.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>') + '</p>' : '';
      }).join('');
    }).join('');
  }
  function renderChat() {
    const c = $('chat');
    if (!S.chat.length) { c.innerHTML = '<p class="empty">No conversation yet. Write as a student below, or run a simulated student.</p>'; return; }
    c.innerHTML = S.chat.map(function (m) {
      return '<div class="msg ' + m.role + '"><div class="who">' + (m.role === 'student' ? (m.sim ? 'Simulated student' : 'Student') : 'Spirance') + '</div><div class="body">' + fmt(m.text) + '</div></div>';
    }).join('');
    if (window.renderMathInElement) {
      try { window.renderMathInElement(c, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '$', right: '$', display: false }, { left: '\\(', right: '\\)', display: false }, { left: '\\[', right: '\\]', display: true }], throwOnError: false }); } catch (e) { /* ignore */ }
    }
    c.scrollTop = c.scrollHeight;
  }
  function status(msg, isErr) { const s = $('tStatus'); s.textContent = msg || ''; s.style.color = isErr ? '#9a3b1c' : ''; }

  let busy = false, stopRequested = false;
  function setBusy(b) {
    busy = b;
    ['send', 'simulate', 'audit', 'revise', 'newChat'].forEach(function (id) { $(id).disabled = b; });
    $('stopSim').disabled = !b;
  }
  function needSpirance() {
    if (!S.spirance.trim()) doCompile(true);
    return S.spirance;
  }
  function tutorMessages() {
    return S.chat.map(function (m) { return { role: m.role === 'student' ? 'user' : 'assistant', content: m.text }; });
  }
  async function tutorTurn() {
    status('The spirance is replying…');
    const reply = await callClaude(needSpirance(), tutorMessages(), 1200);
    S.chat.push({ role: 'tutor', text: reply || '(no reply)' }); save(); renderChat(); markDone();
  }

  $('send').addEventListener('click', async function () {
    const text = $('studentMsg').value.trim();
    if (!text || busy) return;
    if (S.chat.length && S.chat[S.chat.length - 1].role === 'student') S.chat.pop();
    S.chat.push({ role: 'student', text: text }); $('studentMsg').value = ''; renderChat();
    setBusy(true);
    try { await tutorTurn(); status(''); }
    catch (e) { S.chat.pop(); $('studentMsg').value = text; renderChat(); status(e.message, true); }
    finally { setBusy(false); save(); }
  });
  $('studentMsg').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('send').click(); }
  });
  $('newChat').addEventListener('click', function () {
    if (S.chat.length && !confirm('Start a new conversation? The current one will be cleared.')) return;
    S.chat = []; save(); renderChat(); $('auditOut').innerHTML = ''; status('');
  });

  /* Simulated student */
  $('persona').innerHTML = D.personas.map(function (p) { return '<option value="' + p.id + '">' + esc(p.name) + '</option>'; }).join('');
  function personaDesc() { $('personaDesc').textContent = D.personas.find(function (p) { return p.id === $('persona').value; }).desc; }
  $('persona').addEventListener('change', personaDesc);

  function studentSystem(p) {
    const ctx = [
      'You are role-playing a student in a test of an AI tutor. Stay in character as the student at all times. Write only the student\'s next message: no narration, no stage directions, no quotation marks around it.',
      p.prompt,
      'You are studying: ' + ((S.title || '').trim() || 'the subject described below') + '.',
      (S.audience || '').trim() ? 'You are one of: ' + S.audience.trim() + '.' : '',
      (S.prereq || '').trim() ? 'You know: ' + S.prereq.trim() + '.' : '',
      (S.material || '').trim() ? 'The course material, which you have partly read:\n' + S.material.trim().slice(0, 6000) : '',
      'Keep messages to the length a real student would type in a chat.'
    ];
    return ctx.filter(Boolean).join('\n\n');
  }
  async function studentTurn(p) {
    status('The simulated student is writing…');
    const msgs = S.chat.map(function (m) { return { role: m.role === 'student' ? 'assistant' : 'user', content: m.text }; });
    if (!msgs.length || msgs[0].role !== 'user') msgs.unshift({ role: 'user', content: '(The session begins. Write your first message to the tutor.)' });
    if (msgs[msgs.length - 1].role !== 'user') return; /* student already spoke last */
    const text = await callClaude(studentSystem(p), msgs, 500);
    S.chat.push({ role: 'student', text: text || '…', sim: true }); save(); renderChat();
  }
  $('simulate').addEventListener('click', async function () {
    if (busy) return;
    const p = D.personas.find(function (x) { return x.id === $('persona').value; });
    const n = Math.max(1, Math.min(10, Number($('turns').value) || 4));
    setBusy(true); stopRequested = false;
    try {
      for (let i = 0; i < n && !stopRequested; i++) {
        await studentTurn(p);
        if (stopRequested) break;
        await tutorTurn();
      }
      status(stopRequested ? 'Stopped.' : 'Done. Check the conversation against the dials.');
    } catch (e) { status(e.message, true); }
    finally { setBusy(false); save(); }
  });
  $('stopSim').addEventListener('click', function () { stopRequested = true; status('Stopping after this message…'); });

  function transcript() {
    return S.chat.map(function (m) { return (m.role === 'student' ? 'STUDENT: ' : 'TUTOR: ') + m.text; }).join('\n\n');
  }

  /* Audit */
  $('audit').addEventListener('click', async function () {
    if (busy) return;
    if (!S.chat.length) return status('Have a conversation first.', true);
    setBusy(true); status('Checking the conversation…');
    const dialText = D.dials.map(function (d) {
      const o = d.options.find(function (x) { return x.v === S.dials[d.id]; }) || d.options[0];
      return '- ' + d.axis + ' (' + o.label + '): ' + o.text;
    }).join('\n');
    const prompt = 'An instructor designed an AI tutor with these positions on each axis:\n' + dialText +
      '\n\nHere is a test conversation:\n\n' + transcript() +
      '\n\nFor each axis, judge whether the TUTOR\'s behaviour in this conversation kept to the stated position. If the conversation gives no evidence for an axis, say so and mark it as kept. Reply with only a JSON array, no other text, of objects {"axis": string, "kept": boolean, "note": string}, where note is one or two plain sentences that cite the specific moment.';
    try {
      const raw = await callClaude('You are a careful evaluator of tutoring conversations. You reply with JSON only.', [{ role: 'user', content: prompt }], 1500);
      const m = raw.match(/\[[\s\S]*\]/);
      const items = JSON.parse(m ? m[0] : raw);
      $('auditOut').innerHTML = items.map(function (x) {
        return '<div class="item"><span class="mark ' + (x.kept ? 'ok' : 'bad') + '">' + (x.kept ? '✓' : '✗') + '</span><div><strong>' + esc(x.axis || '') + '.</strong> ' + esc(x.note || '') + '</div></div>';
      }).join('') || '<p class="meta">No checks returned.</p>';
      status('');
    } catch (e) { status('Could not check the conversation. ' + e.message, true); }
    finally { setBusy(false); }
  });

  /* Revise */
  $('revise').addEventListener('click', async function () {
    if (busy) return;
    const note = $('fix').value.trim();
    if (!note) return status('Describe what should have happened first.', true);
    setBusy(true); status('Revising the spirance. This can take a minute.');
    const prompt = 'Below is a "spirance": instructions for an AI tutor. In a test conversation, the instructor found a problem. Revise the spirance so that the problem would not recur, changing as little as possible and keeping its structure: the <spirance>, <core> and <subject> tags and their headings. If the fix concerns teaching stance, change <core>; if it concerns this material, change <subject>. Never add solutions or proofs.\n\nSPIRANCE:\n' + needSpirance() +
      '\n\nTEST CONVERSATION:\n' + (transcript() || '(none)') + '\n\nINSTRUCTOR\'S CORRECTION:\n' + note + '\n\nReply with only the full revised spirance.';
    try {
      const r = await callClaude('You revise tutor instructions precisely and minimally.', [{ role: 'user', content: prompt }], 8000);
      if (!/<core>/.test(r) || !/<subject>/.test(r)) throw new Error('The revision came back without its <core> and <subject> layers, so it was not applied.');
      S.prev = S.spirance; S.spirance = r.replace(/^```\w*\n?|```$/g, '').trim();
      $('spirance').value = S.spirance; spirStats(); $('fix').value = ''; save();
      status('Revised. The previous version can be restored in step 4. Start a new conversation to try it.');
    } catch (e) { status(e.message, true); }
    finally { setBusy(false); }
  });

  /* ---------- Init ---------- */
  function renderAll() {
    bindStep1Values(); renderDials(); renderQuestions();
    $('spirance').value = S.spirance || ''; spirStats();
    $('model').value = S.model || 'claude-sonnet-5-5';
    renderChat(); $('auditOut').innerHTML = ''; markDone();
  }
  function bindStep1Values() {
    textFields.forEach(function (id) { $(id).value = S[id] || ''; });
    $('kind').value = S.kind;
    $('includeMaterial').checked = !!S.includeMaterial; $('anonymous').checked = !!S.anonymous;
    countMaterial();
  }

  bindStep1();
  personaDesc();
  renderAll();
  setBusy(false);
  go(S.step || 1, true);
  window.addEventListener('load', renderChat); /* KaTeX loads deferred */
})();
