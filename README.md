# BugPad

A token launchpad for **GIWA Sepolia (chain ID 91342)** built on the **Ammora TypeScript SDK** (`@ammora-protocol/sdk@0.4.4`).

It implements the full launchpad flow from the Ammora docs (`https://docs.ammora.org/#launchpad-builder`):

- **Wallet connection** — connect an injected wallet and switch/add GIWA Sepolia.
- **Token creation** — register a launch **Config** (the on-chain policy) and launch a token + bonding curve under it.
- **Bonding-curve buys and sells** — quote, plan and execute against the ALC curve.
- **Graduation view** — read curve state, progress to target, and run the separate migration.

Every action is **preview-first**: the app shows the configured market, the transaction plan and the expected fees *before* it asks the wallet for a signature. Nothing is sent until you press **Confirm**.

## Requirements

- Node 20+ (Node 22/24 recommended, matching the Ammora examples).
- A browser wallet (e.g. MetaMask) with GIWA Sepolia test ETH.

## Local setup

```bash
npm install
cp .env.example .env      # optional: adjust RPC, preferred fee, defaults
npm run dev               # http://localhost:5173
```

Other scripts:

```bash
npm run typecheck         # tsc --noEmit
npm run build             # typecheck + vite build -> dist/
npm run preview           # serve the production build
npm test                  # vitest (fee-preset fallback)
```

## Configuration

`.env` (all optional; sensible defaults are built in):

| Variable | Default | Meaning |
| --- | --- | --- |
| `VITE_GIWA_RPC_URL` | catalog RPC | GIWA Sepolia RPC endpoint |
| `VITE_GIWA_CHAIN_ID` | `91342` | Chain id (do not change) |
| `VITE_PREFERRED_OWNER_FEE_PERCENT` | `1.5` | Preferred launch-curve trading fee |
| `VITE_DEFAULT_TOTAL_SUPPLY` | `1000000000` | Default token supply |
| `VITE_DEFAULT_TOKEN_DECIMALS` | `9` | Default token decimals (6–9) |
| `VITE_DEFAULT_MIGRATION_QUOTE_WETH` | `5` | Default graduation target (WETH) |

## Fees — approved configuration and supported presets

The launch-curve trading fee is `cliffFeeBps` in the Ammora V4 Config. The SDK's own `assertAmmoraV4Config` (the `AMMORA_FEE_V1` policy) is the authority on what the approved launch configuration accepts:

- `cliffFeeBps` must be an integer from **25 to 9900 bps** (0.25%–99%).
- A decaying schedule must end at ≥ 25 bps.
- `AMMORA_CURVE_FEE_WARNING_BPS` (1100 bps = 11%) is the level above which the SDK warns a curve fee is unusually high.

The docs do not publish a named fee-preset list, so this launchpad offers a discrete set of in-range presets (`src/lib/fees.ts`):

| Preset | Fee |
| --- | --- |
| Low | 1.00% |
| Standard | 1.50% |
| High | 2.00% |
| Aggressive | 5.00% |

**Preferred fee handling.** The operator's preferred fee (`VITE_PREFERRED_OWNER_FEE_PERCENT`, default **1.5%**) is used only when it matches a supported preset. If it does not, the app shows the supported presets and requires the operator to choose one — it never silently substitutes an unsupported value. The preferred 1.5% **is** supported (the Standard preset).

## Testnet walkthrough (GIWA Sepolia)

1. **Fund the wallet.** Get test ETH from the GIWA faucet: <https://faucet.giwa.io/>. The app switches to (or adds) chain 91342 on connect.
2. **Register the launch policy.** *Create token* tab → pick a supported fee preset → fill supply, decimals, start/end price, graduation target and creator share → **Preview policy**. Review the plan, derived reserves and fee split, then **Confirm & sign createConfig**. Note the **Config ID**.
3. **Launch a token.** In the same tab, enter the Config ID, name, symbol and metadata URI → **Preview launch** → **Confirm & sign launch**. The receipt gives the **token** and **curve** addresses.
4. **Buy / Sell.** *Buy / Sell* tab → paste the curve address → choose direction and amount (raw units) → **Preview trade**. The plan shows expected output, minimum received (slippage) and the fee. **Confirm & sign trade** — an ERC-20 approval is requested first only if the allowance is short.
5. **Graduate.** *Graduation* tab → paste the curve → **Read curve state**. At status **2 (Ready to migrate)**, **Preview migration** → **Confirm & sign migration** once. The receipt gives the canonical pool.

### What stays preview-only

- No transaction is sent and no signature is requested until you press a **Confirm** button.
- Quotes are read at a **confirmed block** and are snapshots, not execution guarantees. The wallet simulates and enforces the minimum output at signing time.
- The app never holds a private key; all writes go through the connected wallet.

## Project layout

```
src/
  main.ts            UI shell and the four flows (create / trade / graduate / setup)
  styles.css         styling
  lib/
    catalog.ts       pinned GIWA Sepolia deployment catalog + chain definition
    fees.ts          approved fee range, supported presets, preferred-fee fallback
    config.ts        build + validate an Ammora V4 Config and curve segments
    curve.ts         read-only curve / config / fee-policy reads
    plan.ts          unsigned transaction planners (quote + plan + fees)
    actions.ts       write actions (only called from a Confirm handler)
    wallet.ts        wallet connect + chain switch/add
    format.ts        display helpers
test/
  fees.test.ts       fee-preset fallback unit tests
```

## Notes

- The Ammora docs currently describe **SDK 0.4.3**; this project pins **0.4.4** as requested. The APIs used here (`buildCreateAmmoraV4Config`, `buildCreateAmmoraV4Launch`, `AmmoraV4LaunchCurveClient`, `parseAmmoraV4*Receipt`, `previewAmmora*FeeDistribution`) are present and unchanged in 0.4.4.
- The deployment catalog is the SDK's pinned `giwaSepoliaAutoRouteDeployment` (V4, `auto-route` generation). Config IDs and addresses are generation-specific — do not mix generations.

## Website, theme and live feed

- Landing header, dark blue theme, and a live trade feed beside every tab.
- The feed polls the RPC every 8s for launches and swaps from the last ~20,000 blocks, on every curve of the pinned factory (not only tokens created here). Older tokens do not appear.
- Deploy: import into Vercel or Netlify with build command `npm run build` and output directory `dist`.
