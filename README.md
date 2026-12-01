# Spirance builder

A static site for building a **spirance**: a set of instructions that lets an AI model teach in the spirit of a particular book or course. Live at <https://spirance.fedoruk.ca>.

© 2026 Fedoruk Publishing · Benjamin D. Fedoruk

## What it does

1. **Material**: title, audience, prerequisites, and pasted or loaded text (.txt, .md, .tex).
2. **Design**: seven adjustable dials (who asks, goal framing, disclosure, error policy, path adherence, voice, boundaries) and three fixed axes (modality, memory, verification).
3. **Interview**: eleven questions on the material and the teaching, plus your own.
4. **Compile**: a two-layer `<core>` / `<subject>` spirance, editable, with copy and download (.md, .txt) and one-step restore.
5. **Test** (optional): chat with the spirance, run a simulated student (five personas), check the conversation against the dials, and revise the spirance from a correction.

Steps 1 to 4 run entirely in the browser. Step 5 calls the Anthropic API directly from the browser with the visitor's own API key (sent only to `api.anthropic.com`, kept in session storage unless they choose to remember it).

Work is saved in the browser's local storage. **Save project** / **Open project** move it between devices as a JSON file.

## Files

```
index.html        page
css/style.css     Fedoruk brand styling
js/data.js        dials, interview questions, personas, Induction example
js/compile.js     state → spirance text (no network)
js/app.js         interface, storage, API calls
assets/favicon.svg
CNAME             spirance.fedoruk.ca
.nojekyll
```

## Deploying on GitHub Pages

1. Repository **Settings → Pages**: Source **Deploy from a branch**, branch `main`, folder `/ (root)`.
2. The `CNAME` file sets the custom domain to `spirance.fedoruk.ca`.
3. At the DNS host for `fedoruk.ca`, add a record: `CNAME` · host `spirance` · value `fedorukben.github.io.`
4. Once the certificate is issued, tick **Enforce HTTPS**.

## Editing

- Dial wording, interview questions and personas live in `js/data.js`.
- The structure of the compiled spirance lives in `js/compile.js`.
- Default test model: `claude-sonnet-5-5` (editable on the page).
