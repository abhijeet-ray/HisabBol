# HisabBol V9 — Grand Finale

HisabBol helps kirana shops record credit and repayments, check stock, and decide what to restock. Its connected workflow starts with a spoken itemized sale, requires an explicit review, and updates the ledger and inventory together. This submission uses fictional records.

## Run locally

On Windows with CPython 3.12, open PowerShell in this folder. The local demo needs neither Docker nor an AI API key.

```powershell
py -3.12 -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements.txt
& .\Start-HisabCore.ps1 -Python (Resolve-Path .\.venv\Scripts\python.exe).Path
```

Open [HisabBol](http://127.0.0.1:8049/) or [the practice workspace](http://127.0.0.1:8049/sandbox/). The launcher binds to loopback in public fictional mode with maintenance disabled. It creates a dedicated SQLite database beside the extracted folder. Press Ctrl+C in the terminal to stop. If port 8049 is busy, supply a free port with `-Port`.

## Two-to-three-minute live demo

1. Open **More → Inventory**. Note the recorded biscuit stock.
2. Tap the microphone and say **“Ramesh ko 5 biscuit packet udhaar diye.”** Review the customer, five packets, ₹75 credit, and both projected balances. Confirm once. The sale and stock update together.
3. Ask **“Aaj kya becha?”** to see the recorded itemized sale. Ask **“What should I restock with a budget of 500 rupees?”** to see estimated spend, remaining budget, and unmet shortages.
4. Ask **“Check physical stock: 17 biscuit packets.”** HisabProof compares the count without changing stock. Ask **“Explain Ramesh's outstanding balance”** to show recorded opening credit and later movements.

Use **Type or dictate** to submit the same commands if the browser speech service is unavailable. Keep tap-to-speak as the demo default. During transaction review, confirm from the card after reading the terms.

## Architecture and safeguards

- FastAPI serves the same-origin browser UI. SQLAlchemy Core and SQLite store monetary amounts as integer paise.
- HisabGuard checks explicit approval, account and stock revisions, credit limits, operation identity, and duplicate confirmation. HisabLoop posts the sale, ledger, stock change and receipt in one transaction.
- HisabPulse reports stored records. HisabPlan and HisabRecover apply deterministic rules to stock thresholds, costs, and collection priorities. What-if simulations and HisabProof are read-only.
- The native browser speech service or keyboard dictation feeds the same command flow. Recognition can require internet, a supported browser, and microphone permission. Typed workflows use the local server.

## Verification and limits

Automated checks use disposable fictional databases. The suite includes 51 Python tests plus JavaScript syntax, rendered Chrome, conversation, and financial concurrency checks. Browser simulations do not measure microphone capture or acoustic accuracy. Inventory sale supports one catalogue product per credit transaction. Stock verification covers one product per turn. Commerce-aware backup and live merchant accounts are outside this fictional preview.

```powershell
& .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
& .\.venv\Scripts\python.exe -B -m unittest discover -s tests -v
& .\.venv\Scripts\python.exe -B tests/baseline_smoke.py --chrome 'C:\Program Files\Google\Chrome\Application\chrome.exe'
```

The smoke script uses Node.js. See [test results](docs/TEST-REPORT.md) and [financial safeguards](docs/HISABGUARD.md).
