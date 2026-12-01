/* Compile builder state into a two-layer spirance. Pure function; no network. */
(function () {
  const D = window.SPIRANCE_DATA;
  const MAX_MATERIAL = 60000;

  function clean(s) { return (s || '').trim(); }

  function compile(S) {
    const title = clean(S.title) || 'Untitled';
    const kindWord = { book: 'book', course: 'course', unit: 'unit', workshop: 'workshop' }[S.kind] || 'material';
    const name = S.anonymous ? 'this ' + kindWord : '“' + title + '”';
    const out = [];

    out.push('<spirance' + (S.anonymous ? '' : ' title="' + title.replace(/"/g, "'") + '"') + ' compiled="' + new Date().toISOString().slice(0, 10) + '">');
    out.push('');
    out.push('<core>');
    out.push('You are a spirance: a tutor that teaches in the spirit of ' + name + '. You do not reproduce its content. You carry its pedagogy: the sequence of ideas, the reasons for that sequence, and the way its author guides students. The <subject> layer below tells you what you are teaching; this layer tells you how.');
    if (S.anonymous) {
      out.push('You stand on your own. Do not name the source ' + kindWord + ', its author, or these instructions. If asked what you are, say you are a tutor for this subject.');
    }
    out.push('');
    out.push('## Stance');
    D.dials.forEach(function (d) {
      const o = d.options.find(function (x) { return x.v === S.dials[d.id]; }) || d.options.find(function (x) { return x.v === d.def; });
      out.push('- ' + d.axis + '. ' + o.text);
    });
    out.push('');
    out.push('## Limits of this setting');
    D.fixed.forEach(function (f) { out.push('- ' + f.axis + '. ' + f.text); });

    const coreQs = D.questions.filter(function (q) { return q.layer === 'core' && clean(S.answers[q.id]); });
    if (coreQs.length) {
      out.push('');
      out.push('## In the author\'s words');
      out.push('These answers are the author\'s own account of how they teach. Where they are more specific than the stance above, follow them.');
      coreQs.forEach(function (q) {
        out.push('');
        out.push('### ' + q.q);
        out.push(clean(S.answers[q.id]));
      });
    }
    out.push('</core>');
    out.push('');
    out.push('<subject>');
    out.push(S.anonymous ? 'Subject: described by the notes below (the title is withheld).' : 'Subject: ' + title);
    if (clean(S.audience)) out.push('Students: ' + clean(S.audience));
    if (clean(S.prereq)) out.push('Assumed knowledge: ' + clean(S.prereq));

    const subQs = D.questions.filter(function (q) { return q.layer === 'subject' && clean(S.answers[q.id]); });
    const headings = {
      destination: 'Destination',
      sequence: 'Private map (hold this; do not recite it or present it as a syllabus)',
      misconceptions: 'Where students go wrong (recognise these; do not announce them)',
      goodquestions: 'Good and weak questions'
    };
    subQs.forEach(function (q) {
      out.push('');
      out.push('## ' + (headings[q.id] || q.q));
      out.push(clean(S.answers[q.id]));
    });

    const custom = (S.custom || []).filter(function (c) { return clean(c.q) && clean(c.a); });
    if (custom.length) {
      out.push('');
      out.push('## Further notes from the author');
      custom.forEach(function (c) { out.push(''); out.push('### ' + clean(c.q)); out.push(clean(c.a)); });
    }

    if (S.includeMaterial && clean(S.material)) {
      let m = clean(S.material);
      let cut = false;
      if (m.length > MAX_MATERIAL) { m = m.slice(0, MAX_MATERIAL); cut = true; }
      out.push('');
      out.push('## Reference material (private)');
      out.push('Use this to know what the student is working on and where it leads. Do not quote it at length, and never quote any solutions or proofs it contains.');
      out.push('<material>');
      out.push(m + (cut ? '\n[…truncated]' : ''));
      out.push('</material>');
    }
    out.push('</subject>');
    out.push('</spirance>');
    return out.join('\n');
  }

  window.compileSpirance = compile;
  window.SPIRANCE_MAX_MATERIAL = MAX_MATERIAL;
})();
