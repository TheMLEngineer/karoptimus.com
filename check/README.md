# karoptimus.com/check

A static site without a framework, a build server or a package from others. Nothing here loads a file from another server, and each page forbids itself every connection (`connect-src 'none'`), so the browser check can't send its result anywhere.

Look at it on your own computer, from the folder above this one:

```bash
python3 -m http.server -d web 8080
```

On Windows the program is called `python`. Then open <http://localhost:8080>. WebGPU and the copy buttons need either `localhost` or HTTPS.

| File | What it is |
| --- | --- |
| `index.html` | the whole product page: the 30-second check, what it's for, how it works, the evidence, and the app |
| `privacy.html` | the privacy policy, made from `docs/PRIVACY.md` |
| `sample-report.html` | a real report from an RTX 4090 laptop, the same file as in `docs/` |
| `KarOptimus-flow-chart.png` | the flow chart, the same file as in `spec/` |
| `_headers`, `vercel.json` | rules for hosts that let a site set its headers |

It's made for `https://karoptimus.com/check/`. Every link inside is relative, so the same files work in any folder. How to put it online: [docs/DEPLOY_WEB.md](../docs/DEPLOY_WEB.md).

## The check

| Test | In the browser | Without WebGPU |
| --- | --- | --- |
| GPU-01 | products of whole numbers in FP32 on the card, each checked with 20 random sums | `NOT_CHECKED:NO_ADAPTER` |
| VRAM-04 | copies inside the card, up to 256 MiB. A browser hides the card's name, so there is no rated speed: the second run is compared with the first | `NOT_CHECKED:NO_ADAPTER` |
| CPU-02 | exact products on up to 8 cores | the same |
| RAM-01 | 256 MiB written and compared, also upside down | the same |
| AI-01 | made-up weights read once for each word, forecast from two smaller sizes. No language model runs | on the processor |
| COOL-01 | 10 s of full work against the next 10 s | on the processor |

The processor's work is WebAssembly with SIMD. Where a browser doesn't allow that, plain JavaScript does the same, slower and with the same bits.

`?nogpu` leaves the graphics card out, `?plain` leaves WebAssembly out, and `?short` makes the heat run 2 s long for the tests.

## What is made from other files

`js/generated.js` holds the marks, the reasons, the models, the shaders and the WebAssembly, `privacy.html` the text of the policy, and `index.html` the drawing with one field for each test. After a change of one of their sources:

```bash
python tools/build_web.py
```

`tests/test_web.py` fails if somebody forgets it. The same file compares the judge of this site with the one of the app on 400 made-up runs, in a real browser.
