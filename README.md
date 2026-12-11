# Akashic Music Generator

**Explore the universe of possible music through mathematics, harmony, geometry, and meaning.**

Akashic Music Generator is an experimental generative music instrument based on the idea that every finite melody within a defined musical alphabet has a unique mathematical address. Instead of storing an enormous library of songs, the instrument explores that space algorithmically.

> **Play:** [GitHub Pages demo](https://aggredicus.github.io/Akashic-Music-Generator/) (requires Pages to be enabled; deployment not yet verified). Alternatively, download [index.html](index.html) and open it in a modern browser.
>
> Project status: Harmonic Atlas v1.0, standalone browser release.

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

Run `node check.mjs` using Node 20+ for model and security checks. No runtime or test packages are required. GitHub Actions runs these checks on pull requests and pushes to main. When changing the inline script, update its SHA-256 CSP hash (the test detects a mismatch).

For hosting, enable Settings → Pages → Deploy from a branch → main → /(root). The repository includes a `.nojekyll` marker for static publishing. The app is intentionally network-free and uses a restrictive CSP with a script hash and bounded text inputs; inline styles are permitted for the visualization. Browser audio and live controls were smoke-tested in desktop Chromium at a mobile viewport; actual mobile hardware and other browsers remain unverified. These checks are not a formal security audit.

## Project philosophy

The Akashic name is a metaphor for a generative library of musical possibilities. The project aims to make those possibilities explorable through transparent mathematics, creative performance, and reproducible experimentation.
