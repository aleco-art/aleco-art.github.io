# Transaction anomaly detection through temporal graph analysis

[Español](README.md)

**Trama** is an interactive academic case about Nácar Pagos, a fictional payment platform. All accounts, names, balances and transfers are **synthetic**. Each new session generates a different flow of connections, amounts, timings and patterns. Alerts are calculated from the transfers entering that simulation.

## Business question

Which transfers should be reviewed when individual amounts do not explain how money moves between accounts? How many additional flags recover injected patterns, and how many flag ordinary activity in the experiment?

The implementation compares three deterministic, interpretable methods: the original amount rule, the original temporal graph and a contextual graph. The contextual method checks cycles at two time scales with comparable amounts and short-window collection/distribution with comparable aggregate flows. Its default scales are 20 and 60 minutes. There is no trained machine-learning model or calibrated fraud probability. The two original methods remain available as baselines.

## Interaction

Start the transfers, pause, step forward or seek through the sequence. Selecting an alert reveals the triggering criteria and its evidence. **Reproducir evidencia** replays its original steps without adding transactions or changing balances. Camera following is optional; pausing freezes movement, and seeking clears outdated motion. Changing method, sensitivity or time window re-evaluates only the displayed prefix. Synthetic labels are used separately to assess errors. Download transfers, alerts, the report or the current network from the application.

The network and playback controls come first. **Siguiente alerta** seeks to the first subsequent operation that completes a new alert under the current configuration, then pauses. Repeated context connections are grouped by directed account pair while retaining their transaction IDs, count and total amount. Selected evidence remains individually numbered. **Solo evidencia** filters the drawing without changing observed data, balances or exports. The inspector leads with a short explanation; complete criteria remain available in an expandable section.

**Nueva simulación** prepares another random flow. Pause/resume preserves the current session. A visible seed can reproduce the same session for investigation. **Caso de referencia** separately retains the original academic sequence. Rewinding a session replays that session; creating a new one generates new data.

The interface is in Spanish. It supports keyboard use, mobile layouts and reduced motion. The built `dist/index.html` works offline without an account, API keys or external services.

## Data and evaluation

The session generator lives in `web/stochastic.mjs`; `docs/stochastic_sessions.md` documents its assumptions. The reference generator and detector remain in `web/engine.mjs`, with reference seed `20261113`. The browser selects a new seed for each random session. USD amounts are integer cents. Transfers move balances within a closed network and conserve total money exactly.

Evaluation labels are kept separately in `truth`. Detection does not read these labels, episode annotations, names or graph coordinates. Alerts are calculated by the same engine used in the reproducible analysis.

The evaluation unit is a transfer. A transfer is flagged once if it appears in any alert's evidence. TP/FP/FN/TN compare that flag with membership in an injected synthetic pattern. Precision is `TP/(TP+FP)` and recall is `TP/(TP+FN)`. Undefined denominators produce null values. All methods use the same observed prefix. Retrospectively attributing evidence at alert time does not imply each earlier transfer was detected on arrival.

See `outputs/analysis/report.synthetic.json` for calculated results and `docs/methodology.md` for rules and units. `dist/informe.synthetic.html` is the readable report; `dist/comparacion.synthetic.svg` is the exportable figure. Generated transfers and alert evidence are in `outputs/data/`.

Those static files describe the reference scenario, not the random session currently open in the browser. The demo’s CSV/JSON/SVG controls export that current session and its seed. Random generation does not read evaluation labels to choose alerts or reject sessions with unfavorable results. There is no fixed alert sequence or guaranteed detection rate, autonomous learning or connection to a financial institution.

The reference dataset and labels remain unchanged from the first version. Contextual parameters were registered in `docs/contextual_preregistration.json` before implementation; its state records that historical moment. An independently generated battery of 64 synthetic cases includes ordinary counterexamples and observably identical sequences with opposing labels. This checks mechanisms and limitations, rather than providing statistical or banking validation. Results are preserved even where the new method performs worse. High/medium priority is an ordinal review order, not a probability of fraud.

## Reproduction

Requirements: Node.js 22+ and Python 3.11+. Verified development environment: Node.js 24 and Python 3.11. Build dependency `esbuild@0.28.2` is pinned in `package-lock.json`; browser execution has no runtime dependencies.

```sh
npm ci
npm run reproduce
npm run preview
```

Open `http://127.0.0.1:5358`, or open `dist/index.html` directly. The reproduction command tests the engine and regenerates synthetic data, analysis, the standalone interface and download archives.

`python build.py --portfolio` prepares public assets in the neighboring local portfolio; it does not deploy to Vercel. Browser QA is separate and requires Python Playwright and Chrome; use `tests/browser_qa.py --help`. Browser receipts are stored under `outputs/qa-*` and are not source data.

## Limitations and assumptions

Injected labels describe experimental patterns, not proven financial crime. The payment distribution and relationships were constructed to explain the algorithms. Synthetic precision and recall are not evidence of production effectiveness, real prevalence, regulatory adequacy or commercial savings.

The detector is not trained on a historical period. This is a descriptive comparison over synthetic sequences and sensitivities. Short windows can miss slow chains; long windows can link ordinary movements. Requiring similar amounts can miss a strange sequence with substantially changing amounts. Ordinary commerce can be indistinguishable from an injected pattern when only these transfers are observed. False positives remain part of the findings.

Balances omit fees, FX, reversals and interbank settlement. No real accounts are blocked and no payments are executed. An alert indicates a reason for review, not a determination of wrongdoing.

## References

[IBM AMLSim](https://github.com/IBM/AMLSim) is a conceptual reference for synthetic transaction networks. Trama uses its own generator, not an IBM dataset. The [Stripe Dashboard](https://docs.stripe.com/dashboard/basics) is a visual reference; this project has its own interface and no Stripe integration.
