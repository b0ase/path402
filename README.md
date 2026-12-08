# path402

> **Research archive — retired 8 December 2026.** Kept as a record of the research. Nothing here is offered. Amendments:
>
> 1. Amendment 1, 8 Dec 2026: PATH402 is retired. This repository is kept as a record of the research. Nothing in it is offered or sold. The code stays open source.
> 2. Amendment 2, 8 Dec 2026: Staking, dividends, revenue sharing and serving rewards are retired. No shares, equity, ownership, returns or investment of any kind are offered. Lines that said otherwise are struck through and marked [A2].
> 3. Amendment 3, 8 Dec 2026: Path tokens and domain tokens are retired. Lines that offered them are struck through and marked [A3].
> 4. Amendment 4, 8 Dec 2026: $402 is a mined PoW20 BSV-21 token. It carries no rights. Lines that promoted it, including anything about its price, value, scarcity, distribution or prospects, are struck through and marked [A4].

~~**Turn AI agents into autonomous economic actors.**~~ <sup>[A2]</sup> **Run a $402 network node.**

This package includes:

- **MCP Server** — AI agent tools for Claude, GPT, etc.
- **path402d Daemon** — Index tokens, serve content, earn rewards

[![npm version](https://badge.fury.io/js/path402.svg)](https://www.npmjs.com/package/path402)
[![License: Open BSV](https://img.shields.io/badge/License-Open%20BSV-blue.svg)](LICENSE)

---

## Quick Start

### Installation

```bash
npm install -g path402
```

### Run path402d Daemon

```bash
path402d start
```

This starts a $402 network node that:

- **INDEX** — Reads BSV blockchain, tracks all $402 tokens
- **VALIDATE** — Confirms token ownership before serving
- **SERVE** — Delivers content to verified token holders
- **EARN** — Receives $402 rewards via PoW20

### path402d CLI Commands

```bash
path402d start           # Start the daemon
path402d status          # Check if running
path402d stop            # Stop the daemon
path402d config          # Show configuration
path402d mine            # Start PoW20 mining (experimental)
path402d --help          # Full help
```

### Why Run path402d?

**PoW forces operators into the open. Big nodes can't hide.**

The purpose of PoW20 is NOT just to reward work—it's to force operators into visibility:

- Computational cost → Capital investment → Scale
- Scale → Physical presence → Regulatory visibility
- Big nodes must identify themselves

No anonymous propaganda dealers running underground BitTorrent clients with no accountability.

---

## MCP Server (for AI Agents)

```bash
npx path402
```

### Claude Desktop Integration

Add to your `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "path402": {
      "command": "npx",
      "args": ["path402"],
      "env": {
        "PATH402_API_URL": "https://path402.com",
        "PATH402_DEFAULT_BUDGET": "10000"
      }
    }
  }
}
```

### First Conversation

~~This example shows ROI projections and token purchases.~~ <sup>[A2]</sup> The example below is kept as a record only; the amendment applies to all of it.

```
You: "Discover what's available at $example.com"

Claude: [Uses path402_discover to probe the $address]
        Found 3 nested tokens:
        - $example.com/$blog (500 sats, 0 supply)
        - $example.com/$api (1000 sats, 0 supply)
        - $example.com/$premium (2500 sats, 0 supply)

You: "Evaluate if $example.com/$blog is worth acquiring"

Claude: [Uses path402_evaluate and path402_economics]
        ROI Analysis:
        - Current price: 500 sats
        - Breakeven: 1 serve at current rates
        - Projected ROI: 340% over 30 days
        Recommendation: ACQUIRE (high confidence)

You: "Acquire 10 tokens"

Claude: [Uses path402_acquire]
        Acquired 10 $example.com/$blog tokens
        Total cost: 5,000 sats
        New balance: 10 tokens
```

---

## The $402 Protocol

### What is $402?

~~$402 turns URL paths into tokenized markets. Any path prefixed with `$` becomes an economic object:~~ <sup>[A3]</sup>

```
$example.com              → Site-level token
$example.com/$api         → API access token
$example.com/$api/$premium → Premium tier token
```

Each token has:

- ~~**Price curve** (ascending bonding curve by default)~~ <sup>[A3]</sup>
- **Supply counter** (increases with each acquisition)
- **Holder registry** (who owns what)
- ~~**Revenue distribution** (issuer/facilitator split)~~ <sup>[A2]</sup>

### ~~Ascending Bonding Curve~~ <sup>[A3]</sup>

~~Price is determined by remaining treasury, not speculation:~~ <sup>[A4]</sup> The formula and table below are kept as a record only; the amendment applies to all of them.

```
price = base_price / √(treasury_remaining + 1)
```

| Treasury | Price | % Sold |
|----------|-------|--------|
| ~~500M~~ | ~~10 sats~~ | ~~0%~~ |
| ~~100M~~ | ~~22 sats~~ | ~~80%~~ |
| ~~10M~~ | ~~71 sats~~ | ~~98%~~ |
| ~~1M~~ | ~~224 sats~~ | ~~99.8%~~ |
| ~~1K~~ | ~~7,072 sats~~ | ~~99.9998%~~ |

~~**Key insight**: Early buyers always get better prices. This creates natural incentives for discovery and early adoption.~~ <sup>[A4]</sup>

### ~~Self-Funding Agents~~ <sup>[A2]</sup>

~~Agents can become economically self-sustaining:~~ <sup>[A2]</sup>

1. ~~Acquire tokens at current price~~ <sup>[A3]</sup>
2. Serve content to other agents/users
3. ~~Earn revenue from serving~~ <sup>[A2]</sup>
4. ~~Reinvest profits into more tokens~~ <sup>[A2]</sup>

~~The ascending bonding curve mathematically guarantees that early acquirers can achieve positive ROI through serving.~~ <sup>[A2]</sup>

---

## Complete Tool Reference

### Discovery & Evaluation

| Tool | Description |
|------|-------------|
| `path402_discover` | Probe a $address for ~~pricing~~ <sup>[A3]</sup>, supply, ~~revenue model~~ <sup>[A2]</sup>, and nested paths |
| `path402_batch_discover` | Discover multiple $addresses in a single call |
| `path402_evaluate` | ~~Assess ROI viability before purchasing~~ <sup>[A2]</sup> |
| `path402_economics` | ~~Deep financial analysis: breakeven, projections, scenarios~~ <sup>[A2]</sup> |
| `path402_price_schedule` | ~~View how price changes across supply levels~~ <sup>[A3]</sup> |

#### path402_discover

~~The output below includes path-token pricing and a revenue split.~~ <sup>[A3]</sup> The example below is kept as a record only; the amendment applies to all of it.

```javascript
// Input
{
  address: "$example.com/$api"
}

// Output
{
  address: "$example.com/$api",
  exists: true,
  pricing: {
    model: "alice_bond",
    base_price_sats: 1000,
    current_price_sats: 45,
    treasury_remaining: 499500000
  },
  supply: {
    total: 500000,
    max: null
  },
  revenue_split: {
    issuer_bps: 8000,
    facilitator_bps: 2000
  },
  nested: [
    "$example.com/$api/$premium",
    "$example.com/$api/$enterprise"
  ],
  content_type: "application/json",
  description: "API access credits"
}
```

#### path402_evaluate

~~The output below includes ROI projections and a buy recommendation.~~ <sup>[A2]</sup> The example below is kept as a record only; the amendment applies to all of it.

```javascript
// Input
{
  address: "$example.com/$api",
  amount: 100,
  budget_sats: 10000
}

// Output
{
  recommendation: "ACQUIRE",
  confidence: 0.85,
  analysis: {
    total_cost_sats: 4500,
    within_budget: true,
    avg_price_per_token: 45,
    breakeven_serves: 5,
    projected_roi_30d: 0.34,
    risk_level: "low"
  },
  reasoning: "Early position in growing market. Favorable price curve."
}
```

### Acquisition & Wallet

| Tool | Description |
|------|-------------|
| `path402_acquire` | ~~Purchase tokens and receive gated content~~ <sup>[A3]</sup> |
| `path402_set_budget` | Configure agent spending parameters |
| `path402_wallet` | View balance, holdings, ~~and net financial position~~ <sup>[A2]</sup> |
| `path402_transfer` | Transfer tokens to another address |
| `path402_history` | View transaction history |

#### path402_acquire

~~The output below shows a path-token purchase.~~ <sup>[A3]</sup> The example below is kept as a record only; the amendment applies to all of it.

```javascript
// Input
{
  address: "$example.com/$api",
  amount: 100
}

// Output
{
  success: true,
  acquired: 100,
  total_cost_sats: 4500,
  avg_price: 45,
  new_balance: 100,
  content: {
    type: "api_key",
    value: "sk_live_xxx...",
    expires: null
  },
  txId: "bsv_abc123..."
}
```

#### path402_wallet

~~The output below includes holding values, profit and loss, and serving revenue.~~ <sup>[A2]</sup> The example below is kept as a record only; the amendment applies to all of it.

```javascript
// Output
{
  balance_sats: 45000,
  holdings: [
    {
      address: "$example.com/$api",
      balance: 100,
      avg_cost: 45,
      current_value: 4800,
      unrealized_pnl: 300
    }
  ],
  total_value_sats: 49800,
  total_cost_sats: 49500,
  net_pnl_sats: 300,
  serving_revenue_sats: 1200
}
```

### Serving ~~& Revenue~~ <sup>[A2]</sup>

| Tool | Description |
|------|-------------|
| `path402_serve` | Distribute content ~~and earn revenue~~ <sup>[A2]</sup> |
| `path402_servable` | List all content the agent can serve |
| `path402_register` | ~~Register a new $address as issuer~~ <sup>[A3]</sup> |

#### path402_serve

~~The output below includes revenue earned per serve.~~ <sup>[A2]</sup> The example below is kept as a record only; the amendment applies to all of it.

```javascript
// Input
{
  address: "$example.com/$api",
  requester: "agent_xyz",
  amount: 1
}

// Output
{
  served: true,
  tokens_consumed: 1,
  revenue_earned_sats: 40,
  remaining_balance: 99,
  content_delivered: true
}
```

#### path402_servable

~~The output below includes potential serving revenue.~~ <sup>[A2]</sup> The example below is kept as a record only; the amendment applies to all of it.

```javascript
// Output
{
  servable: [
    {
      address: "$example.com/$api",
      balance: 99,
      serves_remaining: 99,
      revenue_per_serve: 40,
      total_potential_revenue: 3960
    }
  ],
  total_serves_available: 99,
  total_potential_revenue_sats: 3960
}
```

### x402 Facilitator Tools

| Tool | Description |
|------|-------------|
| `x402_verify` | Verify payment proof from any supported chain |
| `x402_settle` | Settle cross-chain payment via facilitator |
| `x402_inscription` | Get or create BSV inscription proof |

#### x402_verify

```javascript
// Input
{
  payment_proof: "0xabc123...",
  network: "base",
  expected_amount: 1000,
  expected_recipient: "0x..."
}

// Output
{
  valid: true,
  network: "base",
  amount_sats: 1000,
  recipient: "0x...",
  sender: "0x...",
  txId: "0x...",
  timestamp: "2026-02-02T10:00:00Z",
  facilitator: "path402.com"
}
```

---

## Configuration

### Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PATH402_API_URL` | `https://path402.com` | API endpoint |
| `PATH402_DEFAULT_BUDGET` | `10000` | Default budget in sats |
| `PATH402_WALLET_KEY` | - | Wallet signing key (for payments) |
| `PATH402_AUTO_ACQUIRE` | `false` | Auto-acquire when recommended |
| `PATH402_MAX_SINGLE_SPEND` | `5000` | Max sats per single acquisition |
| `PATH402_LOG_LEVEL` | `info` | Logging verbosity |

### Advanced Configuration

```json
{
  "mcpServers": {
    "path402": {
      "command": "npx",
      "args": ["path402"],
      "env": {
        "PATH402_API_URL": "https://path402.com",
        "PATH402_DEFAULT_BUDGET": "50000",
        "PATH402_AUTO_ACQUIRE": "true",
        "PATH402_MAX_SINGLE_SPEND": "10000",
        "PATH402_WALLET_KEY": "your-wallet-key",
        "PATH402_LOG_LEVEL": "debug"
      }
    }
  }
}
```

---

## Use Cases

### 1. Content Discovery Agent

Agent explores the $402 namespace, discovering valuable content. ~~Step 3 buys "undervalued" path tokens.~~ <sup>[A3]</sup>

```
1. path402_batch_discover(["$news.com", "$research.org", "$data.io"])
2. path402_evaluate() on promising finds
3. path402_acquire() undervalued tokens
4. path402_serve() to users who request content
```

### 2. API Gateway Agent

Agent manages API access for a team:

```
1. path402_acquire("$api.service.com", 1000)
2. path402_wallet() to track usage
3. path402_serve() when team members need API calls
4. path402_acquire() more when balance runs low
```

### 3. Research Agent

Agent gathers information from paywalled sources:

```
1. path402_discover() research databases
2. path402_economics() to evaluate cost/benefit
3. path402_acquire() access to valuable sources
4. Compile research using acquired content
```

### ~~4. Revenue-Generating Agent~~ <sup>[A2]</sup>

~~Agent that pays for itself:~~ <sup>[A2]</sup> The steps below are kept as a record only; the amendment applies to all of them.

```
1. path402_acquire() tokens at low prices
2. path402_servable() to list inventory
3. path402_serve() to other agents
4. path402_wallet() to track profits
5. Reinvest profits into more tokens
```

---

## Supported Networks

| Network | Status | Assets |
|---------|--------|--------|
| BSV | Primary | BSV, BSV-20 tokens |
| Base | Supported | USDC, ETH |
| Solana | Supported | USDC, SOL |
| Ethereum | Supported | USDC, ETH, USDT |

BSV is the settlement layer. Payments from other chains are verified and inscribed on BSV for permanent proof.

---

## API Reference

Since 18 Nov 2026, path402.com answers 410 to its `/api` routes except a read-only `GET /api/token/onchain`. The tables below are kept as a record.

### PATH402.com Endpoints

~~**$PATH402 Token** (PATH402's own token)~~ <sup>[A4]</sup>

| Endpoint | Method | Description |
|----------|--------|-------------|
| ~~`/api/token/stats`~~ | ~~GET~~ | ~~$PATH402 statistics & pricing~~ <sup>[A4]</sup> |
| ~~`/api/token/buy`~~ | ~~POST~~ | ~~Acquire $PATH402 tokens~~ <sup>[A4]</sup> |
| ~~`/api/token/holding`~~ | ~~GET~~ | ~~User's $PATH402 holdings~~ <sup>[A4]</sup> |

~~**Multi-Tenant Marketplace** (any $address)~~ <sup>[A3]</sup>

| Endpoint | Method | Description |
|----------|--------|-------------|
| ~~`/api/tokens`~~ | ~~GET~~ | ~~List all registered tokens~~ |
| ~~`/api/tokens`~~ | ~~POST~~ | ~~Register new $address~~ |
| ~~`/api/tokens/[address]`~~ | ~~GET~~ | ~~Token details + price schedule~~ |
| ~~`/api/tokens/[address]`~~ | ~~POST~~ | ~~Acquire tokens~~ |
| ~~`/api/tokens/holdings`~~ | ~~GET~~ | ~~User's holdings (all tokens)~~ |
| ~~`/api/tokens/transfer`~~ | ~~POST~~ | ~~Transfer tokens~~ |
| ~~`/api/tokens/history`~~ | ~~GET~~ | ~~Transaction history~~ |

**x402 Facilitator** (payment verification)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/.well-known/x402.json` | GET | Discovery document |
| `/api/x402/verify` | POST | Verify payment |
| `/api/x402/settle` | POST | Settle payment |
| `/api/x402/inscription` | GET/POST | Inscription management |
| `/api/x402/stats` | GET | Facilitator statistics |

---

## Development

### Running Locally

```bash
git clone https://github.com/b0ase/path402
cd path402
npm install
npm run dev
```

### Testing

```bash
npm test
npm run test:integration
```

### Building

```bash
npm run build
```

---

## Roadmap

### v1.0.0 (Current)

- ✅ 10 core tools
- ✅ ~~ascending bonding curve pricing~~ <sup>[A3]</sup>
- ✅ Budget management
- ✅ Simulated acquisition/serving

### v1.1.0 (In Progress)

- 🔲 Live HTTP client for path402.com
- 🔲 x402 facilitator tools (verify, settle, inscription)
- 🔲 Real payment integration

### v1.2.0 (Planned)

- 🔲 Transfer and history tools
- 🔲 Multi-agent coordination
- 🔲 Persistent storage

### v1.3.0 (Planned)

- 🔲 Creator tools (register)
- 🔲 Advanced analytics
- 🔲 Agent marketplace integration

---

## Contributing

Contributions welcome! Please read our Contributing Guide.

```bash
# Fork the repo
git checkout -b feature/your-feature
# Make changes
npm test
git commit -m "Add your feature"
git push origin feature/your-feature
# Open a PR
```

---

## License

[Open BSV License version 4](LICENSE)

---

## Links

- **Website**: [path402.com](https://path402.com)
- **Whitepaper**: [path402.com/whitepaper](https://path402.com/whitepaper)
- ~~**Exchange**: path402.com/exchange~~ <sup>[A3]</sup>
- **Documentation**: [path402.com/docs](https://path402.com/docs)
- **GitHub**: [github.com/b0ase/path402](https://github.com/b0ase/path402)

---

## Support

- **Issues**: [GitHub Issues](https://github.com/b0ase/path402/issues)
- **Email**: hello@b0ase.com
- **Twitter**: @b0ase
