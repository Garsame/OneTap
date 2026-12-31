# OneTap

An interactive 3D explorer of a proposed payment bridge between mobile wallets, shown first with **EVC Plus ↔ ZAAD**.

**This is a concept demonstration.** It moves no real money, calls no bank or wallet, asks for no credentials and is not connected to any network. Every transaction and balance is simulated in the browser.

## Run it on Windows

You need [Node.js](https://nodejs.org) 22.12 or newer (the LTS installer is fine). Download the code (*Code > Download ZIP* on GitHub, then unzip it), open PowerShell in the project folder and run:

```powershell
npm install
npm run dev
```

Open the address it prints, normally http://localhost:5173. Press Ctrl+C to stop.

If PowerShell says running scripts is disabled, use `npm.cmd install` and `npm.cmd run dev`.

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server with live reload |
| `npm test` | Simulation engine and business model tests |
| `npm run build` | Type-checks and builds the production site into `dist` |
| `npm run preview` | Serves the production build locally |

`dist` is a static site. It can be hosted anywhere and needs no server rules, because routes use the URL hash.

Every push to the default branch is tested, built and published to GitHub Pages by `.github/workflows/pages.yml`.

## Sections

| Section | What it does |
| --- | --- |
| Overview | Simulated totals, recent activity, liquidity, infrastructure strip |
| Watch the Film | A 2 minute 38 second 3D film with voices and captions: five people, seven wallets, four transfers. Below it, what is real and what is proposed |
| 3D Infrastructure | Rotate, zoom, pan, click any of 15 components, hide layers, seven-stop guided tour, ten-step classroom lesson with two phones |
| Transaction Simulator | Both directions, fee, optional FX, 15 scenarios, retry and timeout rules, step-by-step playback, seven separate states, audit timeline, recovery choices, history |
| API Architecture | Six proposed modules with inputs, outputs, errors and a request trace |
| Banking Network | 13 institutions with what is known and not known, filtered by evidence |
| Liquidity & Settlement | Batch transfers, two drawers, netting, rebalancing, waiting payouts |
| Business Architecture Lab | Five operating models in 3D, twelve aspects of each, editable comparison and ranking |
| Build Our Own Infrastructure | Six designs. Switch components off and see whether a transfer still works |
| Failure & Risk Lab | 35 failures, alone or together, with cause, money state, impact and responses |
| What If? | Ten planning questions with architecture, agreements, risks and editable finances |
| Business Model | Separate assumptions for each operating model, costs, break-even, cash and liquidity |
| Regulation & Research | Five legal roles, two jurisdictions, open questions you can track, sources |
| Documentation | Ten topics with expandable technical detail |

## Test each new feature

0. **The film.** Open *Watch the Film* and press play. Click the bar to choose any of the 11 scenes, or use the space bar and the arrow keys. The loudspeaker button, or M, turns the sound off. *Full screen* is for a projector. Add `?t=60` to the address to open it paused at 60 seconds.
1. **Step-by-step lesson.** Open 3D Infrastructure and click *Show step by step*. Use *Next step*, the arrow keys, or *Auto*. *Full screen* is for a projector. The button at the top left swaps the direction.
2. **Business Architecture Lab.** Click B, Own bank. The 3D model rebuilds with a bank and eight departments. Open the four tabs under it. Scroll to the comparison, click *Long-term growth* and watch the order change. Change any cell or importance slider, then *Restore judgements*.
3. **Build Our Own Infrastructure.** Choose *Several partner banks*, then switch *Salaam Somali Bank* off. The money route moves to the second bank. Do the same with *One partner bank*: the transfer stops.
4. **Failure & Risk Lab.** Under Transaction failures switch on *Source debit succeeds but destination payout fails* and press Run. Watch retries and the reversal, then open the audit timeline. Add *Reversal fails* and run again: recovery buttons appear. Under *Transfer and recovery rules*, set the retry limit to 0 or choose *Stop and wait for a person*.
5. **What If?** Choose *What if ZAAD refuses to integrate?* Change a number in the financial panel, then press *Simulate the failure*.
6. **Transaction Simulator.** Choose *Retry limit reached, then reversal*. Change the retry limit and timeout and run. The seven states and the audit timeline are under the result. The original nine scenarios are still in the list.
7. **Business Model.** Choose *Own bank*. Open *Cash to open*: capital is tagged as a published figure. In the other models it is unknown until you enter one. Each model keeps its own numbers.
8. **Regulation & Research.** Mark a question as asked or answered and add a note. Reload the page: it is still there.

## The film

It follows this story: Axmed opens the app and chooses eDahab, confirms with his fingerprint, a USSD message travels, the money moves, and Hodan receives it. Then come the seven wallets, three more transfers (EVC Plus to ZAAD, ZAAD to SAHAL, eDahab to Premier Wallet) and everyone together.

- Every transfer in the film is a **proposed** connection. None works through OneTap today.
- The wallet signs, buildings and phone screens are our own drawings, not the companies' logos or real app screens.
- Names, amounts, captions and scene lengths are in `src/film/data.ts`. Change them there and the film follows.
- The voices are computer-made with [Kokoro](https://github.com/thewh1teagle/kokoro-onnx) (Apache 2.0). A narrator tells the story, and Axmed, Hodan and Cabdi say their own lines. The recording is one file, `src/assets/voice/english.mp3`, that runs on the same clock as the film.
- After changing a caption, record again with `python tools/voice/narrate.py` (what it needs is written at the top of that file). It stops with a message if a line is too long for its place. `npm test` also fails if captions and voices differ.
- The people are built from [MakeHuman / MPFB](https://github.com/makehumancommunity/mpfb2) assets (public domain, CC0), taken from the [HumanForge](https://github.com/abdulrehman043/humanforge) collection. `tools/people` holds the script that made them. You only need it to change how someone looks: set `HUMANFORGE` to that collection's `assets/human/` folder, then run `npm install` and `node run.mjs` there.

## Visual rules

- **Orange thin lines, small envelopes:** information (API messages).
- **Teal thick lines, discs:** funds and liquidity.
- **Solid / long dashes / dots:** confirmed in research / proposed / unverified.

Messages cross the raised deck. Money stays on the ground level, between wallets and regulated partners. No teal line ever enters the OneTap deck.

## Structure

```
src/
  simulation/
    engine/             types, plan (what happens), resilient (failures and retries), world (effect on balances), run, tests
    scenarios/          scenario list and seeded demo history
    transaction-state/  allowed status changes, the ten stages, the seven separate states
  three/
    scene/ nodes/ connections/ camera/ fallback/
  features/             one folder per section
  components/           layout and shared UI
  store/                Zustand: simulator, laboratory, finances, comparison, research notes, interface state
  data/                 architectures (the 3D designs), failures, models, what-if, regulation, nodes, connections, modules, institutions, tour, documentation
  hooks/ utils/ styles/
```

### How the simulation works

- `planTransfer` and `planRecovery` are pure functions. The same request against the same state always gives the same list of events.
- Each event carries its own effects. `applyEvent` applies them and refuses any status change not listed in `transaction-state/machine.ts`.
- Money is held in whole cents. Tests check that partner capital never changes and no balance goes negative, including across 400 mixed transfers.
- Collection and payout are tracked separately. A timeout leaves the payout unknown until the destination is asked.
- The laboratory runs on its own copy of the balances, so breaking things there never changes the simulator's history.
- Idempotency keys are stored. A repeated request returns the original result; a reused key with different details is refused.
- State is saved in the browser's local storage. "Reset demo data" on the simulator page restores the starting history.

## What is simulated and what is unverified

**Simulated:** all transactions, balances, fees, messages, settlement and rebalancing. Business model inputs are invented, apart from the 10,000 × $0.20 example and the $7 million bank capital figure, which comes from a 2022 Central Bank of Somalia regulation and has to be confirmed. Comparison ratings are judgements.

**Confirmed in Research 110 (not independently checked with the institutions):** EVC Plus and Salaam Somali Bank, eDahab and Dahabshiil Bank, MyCash and Amal Bank, eBesa and IBS Bank, SIPS connecting banks in Somalia, a separate payment system in Somaliland, separate regulators for EVC Plus and ZAAD.

**The lesson's dial codes** come from the operators' own websites: `*712*` for EVC Plus (hormuud.com) and `*880*number*amount#` for ZAAD dollars (telesom.com). Hormuud's page does not spell out what follows `*712*`, so number and amount in that order are an assumption. Using either code to reach the other wallet is a proposal. Phone numbers, balances and messages are invented.

**Unverified:** any OneTap access to EVC Plus or ZAAD, ZAAD's banking partner, any link between SIPS and Somaliland's system, any settlement route between the two sides, bank developer APIs (none identified), the eDahab API (needs official confirmation), licensing.

Research 110 recommends starting inside Somalia with EVC Plus, eDahab, MyCash and eBesa, and adding ZAAD later. The application states this and does not suggest that EVC Plus to ZAAD is ready to launch.
