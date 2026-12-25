# Simulated medical reports (FR-SEED-03)

These PNG files are written-report simulations for testing the AI report explanation flow in the prototype. They are not real patient data.

| File | Intended test |
|---|---|
| `lab-normal-report.png` | Lab report with all values within range |
| `lab-abnormal-report.png` | Lab report with values above range (WBC, fasting glucose) |
| `chest-xray-report.png` | Written chest X-ray report (text only, no numeric ranges) |
| `blurred-report.png` | Poor-quality image to test the "unreadable image, ask for a clearer one" branch |

The prototype explanation engine (`assets/js/ai-report-engine.js`) chooses a template from the uploaded file name and size:
- `normal` / `طبيعي` → normal lab template
- `anemia` / `low` / `نقص` → low hemoglobin template
- `sugar` / `glucose` / `سكري` → high fasting glucose template
- `x-ray` / `chest` / `knee` / `radiology` → written radiology template
- file name containing `blur`, `unclear`, `poor`, `bad` (or size < 15 KB) → unreadable-image branch
- otherwise → mixed lab template

All readable files here are intentionally larger than 15 KB, and `blurred-report.png` contains `blurred` in its name.
