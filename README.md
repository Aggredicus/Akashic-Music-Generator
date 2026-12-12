# Akashic Music Generator

**Explore the universe of possible music through mathematics, harmony, geometry, and meaning.**

Akashic Music Generator is an experimental generative music instrument based on the idea that every finite melody within a defined musical alphabet has a unique mathematical address. Instead of storing an enormous library of songs, the instrument explores that space algorithmically.

> **Play:** [GitHub Pages demo](https://aggredicus.github.io/Akashic-Music-Generator/) (requires Pages to be enabled; deployment not yet verified). Alternatively, download [index.html](index.html) and open it in a modern browser.
>
> Project status: adaptive, fixed-screen performance studio with the Harmonic Atlas, Word Conductor, musical library, Council, Evolution Garden, and local Reference Lab.

## The musical universe

With twelve chromatic pitch classes and sixteen note positions, the initial search space contains exactly:

```text
12^16 = 184,884,258,895,036,416
```

Each melody corresponds to a path through a twelve-way, sixteen-level search tree, or equivalently a point in the discrete toroidal lattice (Z/12Z)^16. Its base-12 address makes it possible to identify and reconstruct a melody without storing the full collection.

A canonical de Bruijn cycle can contain every sixteen-note pitch-class sequence exactly once as a cyclic window. The full set can also be specified by two one-byte parameters (alphabet size and sequence length), provided the decoder and pitch mapping are already defined.

## Instrument vision

The Harmonic Atlas release implements the following:

- **Uniform discovery:** cryptographically sourced random sampling with rejection sampling to avoid modulo bias.
- **Live harmony:** a continuous control that moves between unconstrained chromatic discovery and weighted tonal exploration.
- **Semantic performance:** type descriptive language to modify musical style, mood, and synthesis parameters during playback.
- **Style fusion:** interpolate stylistic vectors and explore combinations of musical characteristics.
- **Geometric analysis:** visualize pitch trajectories and examine circular distances, fifth relationships, recurrence, diversity, and tonal resolution.
- **Addressable melodies:** encode and reconstruct sixteen-note phrases using exact integer arithmetic.
- **Browser synthesis:** generate sound locally with no required external AI service.

The original demonstration composition, *The Garden of the Morning Star*, explores luminous, contemplative, folk-inspired musical ideas.

## Word Conductor — timed conversational performance

Open the **Conductor's journal** and press **New session**. Send a message to cue the next note. The journal records when a message was sent, when it became effective, and when a cue was superseded by another message before the next note. Atlas replies show the resolved style blend, tonal center, tempo and harmony. This is a local semantic control system, not an external chatbot.

Try:

- `A luminous meditation with folk roots; key=D; bpm=88; harmony=80`
- `Calm jazz and celestial ambient textures; key=F#; bpm=104`
- `Epic electronic awakening; harmony=40`

Each session captures the exact seed and quantiles, resolved configuration and synthesis vectors, scheduled note times and realized pitches, and timestamped listener reviews. Export JSON, import it later, replay it, or render a stereo 44.1 kHz PCM WAV offline. Rendering does not depend on the current listener model. The versioned score format is `akashic-conductor-1`; the engine should preserve these semantics or explicitly version future incompatible changes. Session length is capped at three minutes (plus a natural synthesis tail). The score reproduces scheduled audio, not microphone recordings, speaker acoustics, or an abruptly truncated live note. Browser audio implementations can vary.

### Independent listening and recursive QA

The listener can enter an interpretation during the performance and optionally rate sound quality. Blind listener view hides conductor text and the live comparison, but is not a security boundary; for genuinely blind assessment, give a separate listener the audio without the prompt. The fixed nine-concept ontology compares target and interpretation using 75% Hellinger distance plus 25% normalized Euclidean distance between projected style prototypes. Unknown vocabulary abstains rather than falsely reporting a match. Literal echoes are excluded from model training.

A small conditional neural surrogate (25 inputs, 10 tanh hidden units, 9 softmax outputs) predicts listener concept probabilities from realized pitch and synthesis descriptors. A logistic critic learns to distinguish the observed interpretation distribution from the predicted one. Explicit **Train listener model** updates the surrogate using cross-entropy and an adversarial penalty; no automatic learning is applied. Training uses 4–16 notes under the same cue. After three reviews, candidate configurations can be ranked by predicted semantic distance; the proposed cue must be applied manually and should be listened to again. The optional rating is logged, not optimized. This is a preliminary adversarially trained perceptual surrogate, not a GAN that synthesizes audio, and lower training loss is not proof of perceptual quality or generalization.

Model weights can be saved locally, loaded, reset and undone for the last update. Prompts and reviews are not saved with the weights. The exported session does contain the chat and interpretation text. Nothing is transmitted by the app. An agent operating the UI may inspect a read-only score snapshot through `window.atlas.conductor.score()` and transport state through `window.atlas.conductor.state()`; these are not audio-analysis APIs. A model with actual audio perception is needed to generate an independent interpretation.

## Council of Musical Critics — blind A/B quality lab

The Council is an experimental, local-first QA and refinement workflow. It creates two matched sixteen-note auditions using the same target prompt, seed, tonal center, BPM and master volume. Choose a challenger style/harmony or use a proposal from the trained listener surrogate (three samples minimum). The baseline and challenger are randomly assigned to A/B with Web Crypto. The review view hides the mapping until review collection closes.

1. Create a trial from the current Atlas settings or the last conductor cue.
2. Listen to both clips, or export their WAV files and the blind reviewer instructions. Give a separate audio-capable reviewer only those three files, not the full report or prompt. The browser owner can inspect trial state, so blinding is procedural rather than cryptographic.
3. Collect a rating (1–5 or abstain), confidence, independent evidence, stable reviewer ID, role and self-reported source. Paste structured reviewer JSON in the Council or enter observations manually. Duplicate same-reviewer/same-role/same-clip ratings are rejected. Packet import is atomic and trial-bound.
4. Close the review collection and reveal the mapping. A report includes exact scores, reviews, audio measurements and the assessment. Reports are importable; imported audio is re-rendered and measured rather than trusting supplied measurements.
5. Adopt a challenger only when the conservative acceptance gate passes. Adoption changes Atlas settings, not the saved conductor performance. After revealing the result, optionally train the listener surrogate from recognized non-echo emotional interpretations. Save the model explicitly and start a fresh trial for subsequent evaluation.

The six reviewer roles are emotional expression, harmony, rhythm, sound engineering, cultural integrity, and originality. The app does not manufacture role opinions or independently verify reviewer identity, audio perception, or cultural expertise. An external human or genuinely audio-capable AI must provide the observations. A role can abstain. Cultural attribution and originality claims require additional external evidence.

### Multi-objective acceptance policy

For each role, the Council pairs baseline and challenger ratings from the same reviewer ID/source, excluding abstentions and confidence below 3/5. It computes the mean within-role rating difference and then weights the six role means equally. Adoption requires all six roles covered, mean improvement ≥0.25 points, no role regression greater than 0.5 points, recognized paired emotional interpretations with non-increasing ontology distance, and both audio renders passing basic signal checks (finite samples, no clipping, RMS >0.001, absolute DC <0.02).

These thresholds are initial experimental policy, not empirically validated or a statistically powered test of artistic quality. A single reviewer can fill several roles, so coverage is not a guarantee of independence. Audio measurements are from actual rendered PCM: peak, RMS, clipping, DC offset, crest factor, stereo correlation, quiet fraction, zero crossings and duration. They do not measure cultural authenticity or subjective sound quality, and are not standards-compliant integrated loudness or true peak measurements. The user may separately inspect musical score descriptors (scale affinity, pitch diversity, interval histogram in the model).

The training step averages recognized emotional labels per clip before updating the existing adversarial surrogate. The rating gate is not itself a differentiable GAN loss; no code, renderer, or ontology changes automatically. Evaluation precedes training; a trained-on trial is no longer held out. Saved weights and reports are local and user-controlled. A report can be copied or edited externally, so this is not a tamper-proof provenance system. Repeated imported copies can cause repeated training if the operator deliberately reuses them; maintain fresh trial evidence.

The dependency-free test suite includes synthetic policy fixtures and actual Chromium audio generation, WAV export, packet parsing and UI tests. Synthetic critic ratings are testing inputs, never real listening data.

## Evolution Garden — population search and musical genealogy

Plant a garden from the current Atlas configuration and a 32-bit mutation seed. Eight children are generated deterministically from the selected parent, with bounded changes to the two style presets, blend and harmony. The garden preserves prompt, musical seed, key, tempo and master volume so comparisons are matched. Choose any node as a parent and grow a new generation; exploration does not imply approval. The archive supports 65 nodes and 24 full Council reports.

The descriptive Pareto objectives (all maximized) are:

- Target-scale affinity, measured against the **root** tonal mask, rather than each candidate's own scale.
- Melodic pitch-class diversity.
- Novelty: mean distance to the three nearest other nodes in the 25-dimensional bounded musical descriptor space.
- When the listener surrogate has at least three training samples and a recognized target, one minus predicted semantic distance.

Front 1 contains non-dominated candidates; later fronts are obtained by successive removal of previous fronts. These are exploration heuristics, not a validated estimate of beauty, cultural authenticity, or actual listener preference. Novelty is relative to the current garden, not a global music database. Genomes are distinct according to the canonicalized style/blend/harmony representation, but different genomes can produce identical or similar audio. Rankings can change as the population or listener model changes; mutation is independent of the learned model.

Select a child, then launch a blind audition against its recorded parent. The Council remains the only interface for evidence-based adoption. Reveal and archive the matching Council report, then export or import genealogy JSON. Imported evidence is historical, not a trusted approval token; re-render and evaluate fresh evidence before adopting. Genealogy contains all configuration and reviewer text and should be shared only intentionally.

### Quality/security improvements

- Council reports are checked against a fresh deterministic realization of each audition. Forged pitches or synthesis vectors are rejected instead of allowing adoption of settings that differ from the reviewed audio. Historical conductor scores continue to preserve realized notes without this restriction.
- A local model ledger records up to 64 distinct canonical audition pairs and blocks retraining on an identical pair even if the labels or report ID change. The ledger travels with explicitly saved weights; models saved before this release do not contain past pair history. This is a bounded duplicate safeguard, not protection against deliberate storage editing or semantic near-duplicates.
- Literal prompt echoes are excluded from the Council semantic acceptance calculation as well as training. This is not a robust plagiarism or hallucination detector.
- Automated fixtures exercise deterministic mutation, Pareto sorting, malformed genealogies, forged scores, duplicate learning, and the original conductor/Council invariants. Chromium tests exercise actual audition rendering and the exported genealogy.

Next research steps: maintain a larger persistent evidence dataset with held-out seeds and raters; calibrate critic reliability and uncertainty; learn multi-objective fitness from independent evidence rather than relying on proxies; allow explicitly authorized audio-model adapters; evolve rhythm and instrumentation separately under matched trials.

## Learning laboratory — persistent evidence and held-out evaluation

Collect revealed Council reports into a local dataset of up to 64 unique audition pairs. Explicitly save or load it on this device, or import/export versioned JSON. Clear removes the saved dataset as well. Reports contain prompts and reviewer observations: share intentionally. Local storage quotas vary; export JSON if browser persistence fails.

The laboratory deterministically assigns the original 16-note seed address to training or holdout (approximately 80/20). All reports with the same seed address share a partition. Fit creates a fresh adversarial listener surrogate using only training labels. Held-out semantic cross-entropy is reported against a uniform baseline; held-out role-rating MAE is compared with the training mean. A bounded nearest-neighbor predictor estimates each role rating where at least three training examples have ratings. Critic calibration is a shrunk leave-one-reviewer-out peer-agreement measure on training trials, not correctness, authority or an automatic voting weight.

A small learned lexicon estimates word-to-perceived-concept associations from training reviews across at least two seed groups. It can supplement fixed ontology embeddings and recognize previously unknown words. It is not a pretrained general-language embedding model. The learned ranker uses predicted role ratings, semantic alignment, root tonal affinity and population novelty to select promising garden branches for subsequent mutation and blind evaluation. This is surrogate-guided parameter evolution, not evolution of neural network weights or proof of better music.

The holdout partition is fixed and useful for regression monitoring, but repeated inspection can cause adaptive overfitting. Different seeds can also produce similar audio. A future independent test corpus with disjoint reviewers and audio clusters is needed for scientific claims. Synthetic test fixtures are never collected as real listening evidence.

### Actual audio analysis

Analyze a revealed Council trial to compute Hann-windowed 1024-point FFT descriptors from actual rendered stereo audio mixed to mono: power centroid, 85% power rolloff and five frequency-band fractions. At most approximately 96 sampled frames are used for bounded work. These supplement the existing peak, RMS and clipping checks; they are not mastering, perceptual quality, or standardized loudness measures.

### Explicit audio-agent integration

The browser stays offline. Export the blind reviewer packet and its two WAV files into one directory, then optionally invoke a **trusted audio-capable executable you provide**:

```sh
node review-adapter.mjs council-TRIAL-blind.json response.json -- /path/to/trusted-reviewer
```

The executable receives JSON on stdin containing absolute WAV paths, roles and a response schema. It must listen to the clips and return only JSON on stdout. The bridge checks packet/file structure, rejects unexpected filenames and symlinks, validates response schema and duplicate reviews, imposes a timeout and output bound, and refuses to overwrite the response file. Paste the response into Council's external reviewer import. The executable runs with your ordinary OS privileges and can access your files/network; this is **not a sandbox**. Only run software you trust and only transmit audio when authorized. No provider, credentials or actual autonomous audio model is bundled or tested. The integration tests use a clearly identified synthetic process.

### Remaining research limitations

Real independent listening data, calibrated accuracy against qualified human reviewers, model-provider integration, richer rhythm/instrumentation mutation, production-level sound synthesis and large pretrained semantic embeddings remain research and integration work. The browser remains dependency-free and retains the strict script hash CSP. The training and adoption gates are not substitutes for an independent security audit.

## Cultural demo library — 30 original musical studies

Choose a region-grouped track in the **Cultural demo library** dropdown, then press **Play demo**. Each study has two composed sixteen-note motifs, a developed return and a closing phrase, for 64 lead notes. A dedicated offline synthesis arrangement uses distinct pitch collections, note durations, accent groupings, eight additive timbre palettes and several accompaniment patterns. Some studies use illustrative fractional-semitone tuning rather than 12-TET. The original Morning Star remains available separately.

**Export WAV** renders a stereo 44.1 kHz 16-bit PCM recording; **Explore melody in Atlas** transfers four chromatic seed phrases, sets harmony to zero to preserve their pitch classes, and lets you transform them with the Atlas controls. The transfer rounds fractional pitches to the nearest chromatic pitch and uses the ordinary Atlas synthesis and rhythm, so it is not an exact recording of the demo. Dedicated demo playback ends after the arrangement rather than looping. Switching tracks stops the previous one.

| # | Inspiration | Original composition | BPM | Approx. duration |
|---:|---|---|---:|---:|
| 1 | Hindustani classical | Dawn on the Yamuna | 78 | 48 s |
| 2 | Carnatic classical | Lotus Courtyard | 104 | 30 s |
| 3 | Chinese guzheng | Moon over the Reed Lake | 82 | 46 s |
| 4 | Japanese koto | Winter Garden | 70 | 60 s |
| 5 | Korean sanjo | Wind through the Pines | 88 | 43 s |
| 6 | Mongolian long song | Sky without Borders | 60 | 94 s |
| 7 | Javanese gamelan | Bronze Rain | 100 | 29 s |
| 8 | Balinese gamelan | Sparks at Dusk | 138 | 19 s |
| 9 | Vietnamese folk | Lanterns on the River | 84 | 45 s |
| 10 | Arabic maqam | Jasmine Passage | 84 | 44 s |
| 11 | Turkish makam | Copper Lantern | 100 | 35 s |
| 12 | Persian dastgah | Rosewater Twilight | 76 | 56 s |
| 13 | Armenian duduk | Apricot Valley | 66 | 84 s |
| 14 | Mandé kora | Road to the Baobab | 112 | 25 s |
| 15 | Ewe ensemble drumming | Crossing Rhythms | 116 | 19 s |
| 16 | Shona mbira | Rain on the Courtyard | 110 | 20 s |
| 17 | Ghanaian highlife | Market Morning | 118 | 25 s |
| 18 | Moroccan Gnawa | Evening Caravan | 92 | 31 s |
| 19 | Ethiopian azmari | Highland Lantern | 94 | 37 s |
| 20 | Irish traditional reel | Heather on the Hill | 116 | 21 s |
| 21 | Scottish traditional strathspey | Mist on the Moor | 98 | 41 s |
| 22 | Andalusian flamenco | Ember and Cypress | 106 | 26 s |
| 23 | Portuguese fado | Last Light in Alfama | 72 | 62 s |
| 24 | Ashkenazi klezmer | A Lantern for the Road | 112 | 28 s |
| 25 | Greek rebetiko | Harbor After Midnight | 96 | 33 s |
| 26 | Andean huayno | Path above the Clouds | 114 | 25 s |
| 27 | Mexican son jarocho | River of Sunlight | 132 | 19 s |
| 28 | Brazilian choro | Café on the Corner | 126 | 22 s |
| 29 | Argentine tango | The Quiet Platform | 102 | 34 s |
| 30 | Jamaican reggae | Sun through the Palms | 90 | 38 s |

These are newly composed instrumental **studies inspired by particular musical traditions**, not transcriptions, traditional songs, authentic performances or accurate instrument emulations. The rhythmic accents are simplified; modal collections alone do not define raga, maqam, makam or dastgah. Gamelan tuning varies by ensemble; the fractional scales here are illustrative approximations. No traditional recordings, samples, lyrics or restricted ritual material are included.

Educational listening and cultural context: [Carnegie Hall Musical Explorers](https://www.carnegiehall.org/Education/Programs/Musical-Explorers/Digital/Musical-Traditions), [Smithsonian Folkways world recordings](https://folkways.si.edu/world/music), [UNESCO intangible cultural heritage lists](https://ich.unesco.org/en/lists), and [UNESCO Gamelan](https://ich.unesco.org/en/RL/gamelan-01607). These references are starting points for learning from practitioners, not endorsements or validation of the compositions.

The automated model checks verify all 30 distinct melody plans, durations, pitch bounds, scheduling and conversion to Atlas seeds. Browser checks render every complete track and verify finite, non-silent and non-clipped audio, dropdown behavior, transport isolation, and WAV export. They do not establish subjective or cultural quality.

## Public-domain Covers

The Covers dropdown shares the demo player, stop, WAV export and Atlas-transfer controls. Selecting an original demo clears the cover selection.

The first entry, **Ode to Joy** by Ludwig van Beethoven (Ninth Symphony, 1824), includes three original accompaniments: Radiant Chamber (100 BPM), Quiet Plucked Strings (84 BPM) and Bronze Bells (112 BPM). All preserve the same 16-bar, 62-note hymn melody in D major and its dotted rhythms; the arrangements are not the full symphony or copies of recorded performances. The melody's range includes the lower A in the bridge. The cover arrangement engine is separate from the generic demo schedule so that original durations and octave positions remain intact.

Melody reference: [Carnegie Hall, Ode to Joy](https://www.carnegiehall.org/Education/Programs/Link-Up/National-Program/The-Orchestra-Sings/Ode-to-Joy); [Peter Chubb's public-domain hymn edition, Mutopia 528](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=528). The synth accompaniment is newly written. No external audio samples are used. Only public-domain or appropriately licensed works should be added to this catalog.

Atlas transfer preserves the chromatic note sequence (62 notes plus two final-tonic padding notes to fill four sixteen-note phrases), not the original timing or octave. Use dedicated cover playback or export to hear the intact melody.

### The Art of Fugue — Contrapunctus I (BWV 1080)

Select **The Art of Fugue (BWV 1080) — Contrapunctus I - resonant chamber quartet** from Public-domain covers. This is the complete first fugue, not the entire Art of Fugue cycle. It uses all four written voices (soprano, alto, tenor, bass), 78 bars in 2/2, with 898 note attacks after consolidating ties. The score lasts 156 seconds at the selected quarter-note tempo of 120 BPM, plus a brief natural synthesis release. No extra accompaniment or harmonization is added. The final fermata is rendered at its notated duration rather than an invented performance extension.

Score source: [Mutopia 693](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=693), Breitkopf & Härtel 1885, typeset by Pierre-Luc Gauthier (Mutopia-2016/07/21-693, Public Domain). The four original LilyPond voice files and attribution are preserved in [the score source record](scores/bwv1080-contrapunctus-i-source.json). Relative note names, explicit accidentals, durations, rests and ties are converted to integer sixteenth-note onsets, durations and MIDI pitch. The new synthesis arrangement uses four distinct bowed-string-inspired harmonic palettes and independent musical voices, not acoustic instrument recordings. The long-form fugue renderer accumulates a bounded stereo PCM buffer directly instead of scheduling thousands of oscillator nodes. It uses time-varying harmonic envelopes, fixed voice panning, a deterministic stereo delay room, high-pass filtering and optional soft saturation; the shorter demos retain their existing Web Audio synthesis paths.

**Export all MIDI tracks** creates a tempo track plus the four separate voices with General MIDI programs violin, viola, cello and contrabass. **Export instrument MIDI** provides each voice separately. Fugue MIDI uses exact notated note lengths and starts at score time zero; the audio applies a short articulation gate and release. WAV retains the rendered stereo sound. Atlas transfer is intentionally disabled for this work because the existing 16-note search tree is monophonic and cannot preserve all four contrapuntal voices.

## Resonant studio and MIDI export

The default demo/cover **Resonant studio** renderer adds instrument-specific harmonic spectra, independent overtone envelopes, register-aware high-frequency filtering, body resonance EQ, oversampled soft saturation, DC/rumble filtering and moderate bus compression. Classic mode retains the previous synthesis architecture (with corrected pitched-metal spectra and the simplified Bronze Bells arrangement). The former arbitrary inharmonic bell modes are replaced by fundamental-aligned partials and a faint octave-below hum; bell accompaniment is less dense. This is a deliberately pitched bell-like synthesis, not a physically verified bronze bell model. Both other Ode to Joy arrangements retain their melody, timing and accompaniment. Conductor/Council audio remains on the original renderer to preserve historical scores and evidence; the enhanced renderer is initially scoped to demos/covers. Numerical tests check signal integrity, not realism.

**Export all MIDI tracks** generates a Standard MIDI File format 1, with a tempo track and separate named instrument tracks. **Export instrument MIDI** exports the selected part with its tempo track. Both are available for demos/covers and stopped conductor sessions. Melody, octave register, attack velocity approximations, scheduled note lengths, accompaniment and percussion come from the same scheduler as audio playback. The MIDI has 960 ticks per quarter; demo tempo is the arrangement BPM, while conductor exports use a fixed 120 BPM timeline to reproduce absolute scheduled times (the original cue/tempo history remains in score JSON). General MIDI program assignments are suggestions, not the actual synth patch. Fractional semitones use separate MIDI channels per pitch offset, with a ±2-semitone bend range configured by RPN. Repeated overlapping identical notes on a channel are shortened at the next onset; same-onset duplicates are merged to ensure balanced note-on/off events. MIDI does not encode synthesized overtones, saturation, reverb or the exact sound of a WAV. DAWs that ignore RPN or pitch bend may render microtonal parts differently.

## Reference & Transcription Lab

Open [Reference Lab](reference-lab.html) from the Atlas header. Paste a YouTube URL to retain a validated canonical reference and open the official video separately. The lab does not download or analyze YouTube streams. For recordings you have permission to use, choose local audio files (one isolated monophonic part per file), an aligned analysis window, and confirm the permission checkbox. A bounded YIN-like pitch estimator at 8 kHz produces approximate MIDI note events. Choose General MIDI program per part and export individual MIDI files, a format-1 multitrack MIDI, or score JSON with the reference. The fixed 120 BPM MIDI timebase preserves estimated seconds rather than detecting tempo.

The tool is experimental: no source separation, chord recognition, lyric extraction, beat tracking, or automatic reconstruction of a mixed recording. Repeated same-pitch attacks can merge; timing is quantized at 20 ms; pitch estimation can fail with noise and harmonically complex instruments. The local browser decoder handles supported audio formats; input limits are 8 files, 32 MiB each, 64 MiB total, 180 seconds per analysis window and 360 seconds aggregate. Decoding occurs before decoded-duration checks, so these are not a hard memory sandbox. No audio is uploaded, and no external service is contacted automatically. The YouTube reference opens only on user action. The module requires a normal web origin (e.g. GitHub Pages or a local static server), rather than file:// in browsers with module restrictions.

## Mathematical approach

Let p be a sixteen-note melody, h a harmony parameter in [0,1], and s a style vector. A weighted search model can define a probability distribution:

```text
P(p | h, s) = exp(-beta(h) E_s(p)) / Z(h, s)
```

At zero harmony, the model reduces to a uniform distribution when beta(0) = 0. Increasing harmony favors lower-energy melodic paths. For a first-order energy model, dynamic programming can calculate conditional subtree probability masses without enumerating the full search space.

The uniform musical state also has an exact rank-one tensor representation and a single nonzero coefficient under an orthonormal multidimensional Fourier transform. These are compact mathematical representations, not a claim that arbitrary audio recordings can be compressed into two bytes or that quantum hardware is necessary.

## Research roadmap

1. Expand the imported Harmonic Atlas prototype.
2. Enable and verify the GitHub Pages deployment.
3. Expand the automated model/security tests with cross-browser audio and accessibility coverage.
4. Develop composable ontology and topology transforms for melody, rhythm, harmony, timbre, and cultural style.
5. Investigate learned music and language embeddings using appropriately licensed datasets.
6. Explore novel style intersections, explainable genre discovery, and reproducible composition.
7. Extend the pitch-class model to rhythm, polyphony, tuning systems, articulation, and instrumentation.

## Scope and limitations

The initial mathematical universe covers fixed-length pitch-class sequences, not every possible recording, rhythm, chord arrangement, or performance. Semantic mappings in the existing prototype are handcrafted rather than a trained language-to-music model. Random sampling and topology-based weighting are distinct operations; filtering changes the distribution. Cultural style profiles should be grounded in musicological evidence rather than treated as definitive representations of a tradition.

## Getting started

Open `index.html` in a modern browser, press Play, and type into the prompt field while moving the Harmony slider. Use Uniform draw for the exact raw seed; style blending and tonal transformations change its distribution. The original four-phrase Morning Star piece is included as playable synthesis.

Run `node check.mjs` using Node 20+ for model and security checks. Run `node --experimental-websocket check-browser.mjs` for the Chromium integration test (Chromium/Chrome and Node 22 or a compatible Node 20 release required). No runtime or test packages are required. GitHub Actions runs these checks on pull requests and pushes to main. When changing the inline script, update its SHA-256 CSP hash (the test detects a mismatch).

For hosting, enable Settings → Pages → Deploy from a branch → main → /(root). The repository includes a `.nojekyll` marker for static publishing. The app is intentionally network-free and uses a restrictive CSP with a script hash and bounded text inputs; inline styles are permitted for the visualization. Browser audio and live controls were smoke-tested in desktop Chromium at a mobile viewport; actual mobile hardware and other browsers remain unverified. These checks are not a formal security audit.

## Project philosophy

The Akashic name is a metaphor for a generative library of musical possibilities. The project aims to make those possibilities explorable through transparent mathematics, creative performance, and reproducible experimentation.

## Studio workspace

The default Perform workspace combines the live pitch constellation, a 16-note strip, the musical intention field, and a touch/keyboard X–Y pad. Horizontal movement blends styles A/B; vertical movement controls harmonic constraint. During an Atlas performance the sound updates as you move; in a live Conductor session releasing the pad submits a recorded cue at the next note boundary. Use the workspace selector to enter Shape, Conduct, Library, Explore, Council, Garden, or Learn. The persistent transport stays available; changing workspace does not restart audio. Long control sets and journals use the page selector and previous/next buttons instead of a scrolling document. Reference Lab opens separately; it keeps a video reference and analyzes authorized, isolated local audio, never downloads the video.

The standalone `index.html` is generated from `src/atlas-shell.html`, `src/atlas-core.js`, `src/atlas-runtime.js`, `src/studio-deck.js`, `src/studio.js`, and `src/studio.css`. Edit those sources, then run `node build.mjs`. `node build.mjs --check` verifies exact reproducibility and the inline script CSP hash is regenerated by the build. Existing score formats, model math, audio renderers, and MIDI encoders are retained. The Reference Lab shares the deck implementation and remains a separate local-only page.

## Song-first performance studio

Akashic opens in Library & covers. Select a demo or public-domain cover, then press **Play & shape** to enter Perform while the same score plays through the live scheduler. The persistent transport also plays the selected song in Library, Perform and Shape. The Songs button returns to the library, and New seed explicitly switches to the mathematical Atlas.

For a selected song, the X–Y pad blends instrument palettes horizontally and balances the backing vertically, without rewriting the source notes. For Bach the inner voices remain present even at the minimum backing setting. Shape sound provides style A/B, key transposition, tempo and volume; musical intention changes spectral brightness, motion and room character. Wonder, Calm and Dance apply useful starting settings. Changes affect newly scheduled events; they do not retrigger notes that are already sounding. Atlas and conductor sessions retain their own control meanings. The pitch display follows the selected score instead of showing unrelated generated notes.

All 30 demo lead melodies and their rhythmic structure are retained. Diatonic arpeggiated/chordal demos choose backing chords using weighted melodic fit over half-phrases, with cadential preferences. Modal, pentatonic, drone and interlocking studies retain their earlier backing structures. The new song renderer uses cached band-limited harmonic wavetables, per-note amplitude/filter envelopes, stereo panning, delayed vibrato for sustained lead instruments, body-resonance EQ, a deterministic room impulse, oversampled soft saturation and gentle compression. Classic uses the prior oscillator graph. These are synthetic instrumental studies, not verified acoustic performances. The live scheduler and base WAV renderer share the song event list; the long Bach base WAV retains its optimized PCM renderer. Base MIDI and WAV exports represent the source arrangement, not a recording of the live control gestures.

**Audio to cover:** choose an authorized local audio file and Analyze file. A local YIN-like pitch estimate extracts stable dominant melodic notes from the first 60 seconds, estimates a major/minor tonal center, and constructs new bass and chord accompaniment. When ready it opens Perform; Play Song auditions the generated cover, which also appears in the covers selector. No audio is uploaded. The import is temporary, one recording at a time, and capped at 32 MiB, with a decoded-duration limit of ten minutes and eight channels. The uploaded recording is not played back or embedded. The generated melody is approximate, the timeline uses 120 BPM without beat tracking, and the accompaniment is newly invented. Mixed music is not separated into original instruments or faithfully reconstructed. The more detailed Reference Lab remains available for isolated stems. Export the generated cover to save it.

Source module `src/song-engine.js` holds the song event synthesis, harmonization and bounded transcription helpers; `src/atlas-runtime.js` owns live transport, and `src/studio.js` owns song selection and performance integration. The signed standalone HTML is rebuilt with `node build.mjs` and checked by CI.

## Named conductor sessions

In Conduct, enter an optional name and press **Start new**. The persistent transport can start a take and stop it too. Conduct normally, then press **Stop & save**; the three-minute automatic stop also saves. The session selector contains one entry per completed recording, with its name and duration. Starting a new take leaves earlier recordings intact. An unchanged name from a selected recording is replaced with a fresh timestamp-based name; explicit duplicate names receive a numeric suffix. Rename changes the label only. Replay and repeated stop do not make copies. Importing the exact same validated score selects its existing entry; legacy score JSON remains supported. The journal now has its own previous/next controls and shows one compact preview at a time; full cue and review text is retained in the original score JSON.

Sessions persist in this browser's local storage, up to 64 entries and 3.5 million serialized characters (browser quota may be lower). No cloud sync or audio upload. If writing fails, the entry stays in the current tab and the UI warns to export JSON before leaving; unreadable existing data is not overwritten. Export formats and recorded pitches, cues, note timing, MIDI and replay synthesis are unchanged. The saved label is local library metadata, not a change to the score schema. Remove asks for confirmation. Export important sessions before clearing browser data.

## Shared performance dock and recording import

Use **Pad** in the persistent toolbar to open the actual Perform X–Y field in any workspace, with the same fusion and harmony/backing parameters. The dock moves to the side on wider screens and beneath the controls on narrow portrait screens. It stays open as you change workspaces; no extra copy of the control is maintained. The deck repaginates around it. For recorded replay and blind comparison playback the control is locked to preserve the exact audio; the blind listener view hides it. In a live conductor session, releasing the pad records a cue. For selected songs, it shapes the next scheduled events. The Pad button is unavailable on Perform, where the full field is already present.

**Audio to cover** is a dedicated workspace: choose a local audio file or phone screen recording (MP4/MOV/WebM), choose an excerpt and analysis method, generate, then audition the resulting cover. The size limit is 128 MiB, decoded length 10 minutes, at most 8 channels, and 32 million decoded samples. The excerpt is 15, 30 or 60 seconds. Ordinary MP4 files have non-audio track boxes replaced with equal-sized free boxes, preserving media offsets; the browser decodes audio only. Fragmented MP4 and other containers depend on native browser decoding. A video with no MP4 audio track is explicitly rejected. Enable device audio when recording your phone. Supported codecs depend on the browser; if unsupported, convert the recording audio to PCM WAV or MP3. Video pixels are not analyzed, and no file bytes leave your device.

Auto first attempts periodic pitch estimation and falls back to experimental spectral harmonic salience when coverage is low. Explicit Mixed mode is available for layered recordings. Severe stereo downmix cancellation uses the stronger channel. The displayed coverage is the fraction of the excerpt assigned stable pitches, not transcription accuracy. The estimated dominant melody and generated backing are not separated original stems, lyrics or a faithful transcription of an entire song. Cancellation prevents stale results; decoding itself cannot be interrupted until the browser completes the current decode. Failed imports keep the previously selected song intact. The existing advanced Reference Lab is available for isolated stems. Browser checks use generated actual MP4/AAC and WebM/Opus fixtures (FFmpeg required in the test environment), silent video, mixed stereo, malformed files, cancellation, five responsive layouts and actual pointer input.

## Assignable performance axes

Select X and Y independently above the shared pad. Choose instrument/style blend, linked harmony, accompaniment level, dissonance, brightness, motion/articulation, rhythmic articulation, reverb/space, percussion, tempo (45–160 BPM), volume, key, or a word from the current musical intention. Each word ranges from 0× to 2× weight, with 1× neutral. Recognized words reweight the local musical ontology; unfamiliar words explicitly produce deterministic timbral variation, not semantic comprehension. A word removed from the current prompt falls back to a valid axis. Duplicate assignments are disabled. The reset arrow clears extra modulation values; changing an axis alone does not change the music. Axis assignments persist when moving between workspaces in the current tab; selecting a new song resets extra modulation values.

Independent accompaniment controls amplitude, while dissonance changes the Atlas pitch constraint and introduces semitone color tones in backing voices. Selected song lead pitches remain intact (unless key is explicitly transposed); dissonance alters backing pitches relative to the melody. Fixed-score replay and blind auditions remain locked. Song changes affect newly scheduled notes. Conductor gestures are captured as validated optional modulation settings in the existing score cue schema, sampled at note boundaries; the existing 256-cue cap still applies. Older scores without modulation fields retain their prior behavior. Base song exports remain base arrangements, not gesture recordings. These controls address musical-engine parameters and local word weights, not arbitrary programmable DSP or a general language understanding model.

## Polyphonic transcription and optional local neural stem workflow

**Audio to cover now defaults to Polyphonic · detected notes only.** This is a different process from the legacy dominant-melody cover: it uses centered Hann-window analysis (8 kHz input, 2048-sample window, zero-padded 4096 FFT, 20 ms hop), interpolated spectral peaks, harmonic suppression, and pitch persistence. It tracks up to 4, 6 or 8 simultaneous pitches with selectable sensitivity. Output is estimated MIDI 36–96, divided into low, middle and upper register tracks; those are not identified instruments or separated audio stems. Note timings and velocities are retained, and no new chords, bass or other accompaniment are inserted. Save the detected multi-track MIDI or score JSON directly from the import workspace, or Play to reshape the detected notes with the shared pad. Legacy melody + generated backing remains explicitly selectable. Model-based accuracy is not claimed for the browser-only estimator. Weak fundamentals, overlapping harmonics, dense mixes, repeated notes and microtonal ornaments can still be mistranscribed. Coverage is not accuracy.

For higher-quality source-separated transcription on a desktop, use [tools/transcribe_stems.py](tools/transcribe_stems.py). It extracts a requested excerpt locally using FFmpeg (including from phone screen recordings), optionally runs Demucs, then uses Spotify Basic Pitch on the pitched stems. It stores separated WAVs, each model-native MIDI with pitch bends, a provenance record and a portable score JSON. No cloud audio upload. Install Python 3.10 or 3.11 and FFmpeg, then use a virtual environment with compatible versions of PyTorch/Torchaudio, Demucs and Basic Pitch; consult [Demucs](https://github.com/facebookresearch/demucs) and [Basic Pitch](https://github.com/spotify/basic-pitch) for runtime-specific installation. Model weights may require an initial download. Example (CPU, 60 seconds):

```sh
python -m pip install demucs basic-pitch
python tools/transcribe_stems.py recording.mp4 new-output-directory --duration 60 --mode separate
````
Use `--device cuda` only with a compatible CUDA installation; `--mode mix` runs Basic Pitch without source separation. Open **Load neural stem score** in Akashic and choose `new-output-directory/akashic-transcription.json`. Native MIDI files retain pitch bends; the portable bundle currently stores integer pitches and note times. Demucs estimates broad source classes (vocals, bass, other, optionally piano/guitar); its drum stem remains audio-only and the other stem may contain several instruments. Do not treat estimated stems as isolated studio originals. The Python adapter self-test checks bundle conversion, not pretrained model inference. The local inference dependencies and models are optional and are not embedded in GitHub Pages.

### Development benchmark

Using the previously rendered Contrapunctus I WAV and its matching MIDI, a local copy of the browser spectral frame detector was evaluated at 20 ms frame intervals after a fixed 80 ms render-offset alignment selected using the first 30 seconds. Balanced threshold .15 and six-voice cap gave frame-level pitch-set F1 0.9197 on 0–30 s and 0.9145 on 30–60 s (precision 0.8511, recall 0.9881 on the latter). Restricting the same detector to its highest-amplitude pitch gave F1 0.4718 on 30–60 s. This is a synthesized reference and a frame-pitch metric, not note-onset accuracy, instrument-separation accuracy or a general music benchmark. User audio was not committed. CI uses generated mixtures with known pitches and checks exact detected-note playback, validation, MIDI and bundle roundtrip.

## Live Transcription

Open **Live transcription** from the workspace selector. Choose Microphone and Record (permission is requested only then), or Audio / video file, choose a local recording in Settings, and Record. A file is decoded locally and processed during actual playback; optional monitoring plays file audio only. The microphone is never monitored through speakers. The keyboard lights up for confirmed simultaneous pitches, and the scrolling piano roll displays actual estimated note starts and durations using an audio sample clock. Stop finalizes one take (up to 180 seconds). Export MIDI or Save score; Play & shape sends the take to the existing Perform workspace. New recording replaces the previous in-memory take once capture begins; export to retain it. Leaving the workspace stops capture and releases microphone tracks. Nothing is uploaded or saved as raw audio by the capture engine.

The streaming engine uses the same spectral polyphonic detector as the offline import, with a 2048-sample rolling window at 8 kHz, 20 ms hop, four-frame attack persistence and release hysteresis. Analysis lookahead is 128 ms plus persistence and Web Audio callback latency (not a measured end-to-end latency guarantee). Native sample rates are reduced to 8 kHz with a bounded averaging resampler. A main-thread ScriptProcessorNode is used for broad compatibility and to retain the existing strict single-file CSP; it is a deprecated Web Audio API and is not a hard-real-time guarantee. A future AudioWorklet migration is appropriate for heavy workloads. Background throttling, mic acoustics, harmonics, overlapping notes and dense mixes may reduce accuracy. MIDI tracks remain estimated register groups, not isolated instruments; no generated accompaniment. Recording fixes note timestamps rather than quantizing them to a beat. Tests use known simultaneous notes at 16, 44.1 and 48 kHz, plus playback through actual Chromium audio callbacks and file-to-MIDI export. Physical microphone performance still requires a real-device test.

## Instrument Isolation Lab

[Open the laboratory](https://aggredicus.github.io/Akashic-Music-Generator/isolation.html). This standalone local-only page is also linked from Audio to Cover and Live Transcription settings. It analyzes a 10–60 second excerpt of audio or a supported screen capture, downmixed to mono at 16 kHz. Find candidate fingerprints clusters strong harmonic shapes over time. Candidates are unidentified estimates, not verified instruments. Learn a fingerprint from a clean sustained solo note at its known MIDI pitch, or select an explicitly illustrative flute-like/reed-like/bowed-like/plucked-like/brass-like template. Add up to five distinct targets and constrain their pitch ranges.

The separation engine computes a windowed STFT (4096 samples, 512-sample hop), builds a sparse pitch-shifted dictionary of the first twelve relative harmonics for each target, fits nonnegative activations with matching pursuit and iterative coordinate refitting, and allocates the original complex spectrum using soft power masks. Inverse FFT and normalized overlap-add reconstruct estimated audio contributions plus an unassigned residual. The per-template activation tracks are converted to persistent note events; no chords or accompaniment are generated. Audition, export an individual WAV or MIDI, export all detected MIDI tracks, or load the score JSON into the existing studio for live performance. MIDI uses neutral program numbers; reference names identify tracks, not an instrument classification guarantee. Original stereo, high frequencies above 8 kHz, inharmonic/percussive sounds, pitch bends and detailed attack/decay modeling are not retained by this first-stage separator. Shared harmonics, similar timbres and mixed-source candidate templates can cause bleed or wrong labels; one-note reference profiles do not model register-dependent timbre. This is a batch separation lab, not yet a streaming instrument-recognition engine. The residual is not an accuracy score.

Controlled validation: two synthetic harmonic reference tones (A3 and E4) mixed for two seconds yielded one correct note per target. Conventional waveform SDR (10 log10 reference energy/error energy) improved from 1.77 and −1.77 dB in the mixture to 23.24 and 22.10 dB in the separated estimates, with reconstruction RMS error about 8.2e−9 for the sum of both stems and residual. These are matched-template synthetic results, not evidence of comparable performance on real music. Automated fixtures verify correct notes, separation improvement, reconstruction, clustering, cancellation, silence and export; physical/recorded instrument benchmarking remains required. See [score-informed source separation](https://sebewert.github.io/publications_pdf/2014_EwertPardoMuellerPlumbley_ScoreInformedSourceSep_IEEE-SPM_postprint.pdf) and [low-latency timbre models](https://mtg.upf.edu/files/publications/lowlatency.pdf) for scientific background.
