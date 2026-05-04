# bMovies × Path402 Race — Wiring Plan

**Status:** Draft v0.1 · 2026-05-04
**Upstream specs:** `/Volumes/2026/Projects/path402/docs/MARKET_RACE_SPEC.md`, `RACE_VERIFIER_SPEC.md`
**Existing scaffolding:** `migrations/010_external_bids.sql`, `bct_external_bids` table family

---

## 1. The good news

Migration 010 already added the right schema bones for external bidding: `bct_agents.is_external`, `bct_bids.is_external`, BRC-77 `signature` column, and `bct_reputation_attestations`. None of it is wired to the UI yet (`/api/mcp/studios/[id]/route.ts:115` confirms `bids_awaiting = 0` is hardcoded), which is *good* — there's no committed shape we'd be rewriting. The wiring plan replaces that scaffolding with Path402 Race envelopes directly.

## 2. Concept mapping

| bMovies concept | Path402 Race concept | Notes |
|---|---|---|
| `bct_offers` row (a commission/film tier purchase) | `RaceManifest` | Manifest is signed and content-addressed; `offers.id` becomes the human-readable handle, `jobId` becomes the cryptographic one |
| Studio | Producer (`producer.pubkey`) | Studios are *just* Path402 producers with bMovies-specific profile metadata |
| `bct_bids` (internal AI swarm) | Internal-only — does not touch Race protocol | Internal swarm continues for `auto`-tier offers where buyer doesn't want external race |
| `bct_external_bids` (planned) | `IntentEnvelope` + `CommitEnvelope` + `RevealEnvelope` | Replace single-row "bid" with three-phase envelope storage |
| `bct_reputation_attestations` | Producer reputation record (Path402-wide) | bMovies' rep attestations port up to Path402 protocol layer; reputation is portable across verticals |
| Funnel "PRODUCE" step | Manifest publication + race | "PRODUCE" UI maps to "post a Race manifest" |
| Tier choice (Pilot/Episode/etc) | Determines escrow size + acceptance mode defaults | Pilot tier → review mode w/ low maxCandidates; Episode tier → review mode w/ high; bot tier → auto mode |

## 3. Schema delta

### 3.1 Tables to add

```sql
-- Path402 Race manifest (one per offer that opens a race)
CREATE TABLE bct_race_manifests (
  job_id            TEXT PRIMARY KEY,           -- sha256 from manifest
  offer_id          UUID NOT NULL REFERENCES bct_offers(id),
  buyer_pubkey      TEXT NOT NULL,
  buyer_signature   TEXT NOT NULL,
  manifest_json     JSONB NOT NULL,             -- full RaceManifest
  manifest_locktx   TEXT NOT NULL,              -- BSV tx publishing the manifest
  escrow_locktx     TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'open',
                                                -- open | reviewing | settled | expired | cancelled
  winner_pubkey     TEXT,
  settlement_tx     TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  delivery_deadline TIMESTAMPTZ NOT NULL
);
CREATE INDEX ON bct_race_manifests (offer_id);
CREATE INDEX ON bct_race_manifests (status, delivery_deadline);

-- Per-producer participation in a race (Phase 1 envelope)
CREATE TABLE bct_race_intents (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id            TEXT NOT NULL REFERENCES bct_race_manifests(job_id),
  producer_pubkey   TEXT NOT NULL,
  collateral_locktx TEXT,
  intent_ts         TIMESTAMPTZ NOT NULL,
  signature         TEXT NOT NULL,
  UNIQUE (job_id, producer_pubkey)
);

-- Phase 2 envelope (commit hash, on-chain timestamped)
CREATE TABLE bct_race_commits (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id            TEXT NOT NULL REFERENCES bct_race_manifests(job_id),
  producer_pubkey   TEXT NOT NULL,
  output_hash       TEXT NOT NULL,              -- sha256(output || nonce)
  output_bytes      BIGINT NOT NULL,
  chain_ts          TIMESTAMPTZ NOT NULL,       -- BSV tx timestamp
  commit_tx         TEXT NOT NULL,              -- BSV tx hash
  signature         TEXT NOT NULL,
  status            TEXT NOT NULL DEFAULT 'pending',
                                                -- pending | revealed | invalid | passed | won
  invalidation_reason TEXT,
  UNIQUE (job_id, output_hash)
);
CREATE INDEX ON bct_race_commits (job_id, chain_ts);

-- Phase 3 envelope (reveal output)
CREATE TABLE bct_race_reveals (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commit_id         UUID NOT NULL REFERENCES bct_race_commits(id),
  output_uri        TEXT NOT NULL,
  output_sha256     TEXT NOT NULL,
  reveal_nonce      TEXT NOT NULL,
  attestations_json JSONB,
  reveal_ts         TIMESTAMPTZ NOT NULL DEFAULT now(),
  signature         TEXT NOT NULL,
  UNIQUE (commit_id)
);

-- Verification reports (one per commit verified)
CREATE TABLE bct_race_verifications (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commit_id         UUID NOT NULL REFERENCES bct_race_commits(id),
  verifier_pubkey   TEXT NOT NULL,
  decision          TEXT NOT NULL,              -- predicate-valid | fail | internal-error
  failure_gate      TEXT,
  report_json       JSONB NOT NULL,
  report_tx         TEXT,                       -- BSV tx with signed report
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (commit_id, verifier_pubkey)
);

-- Buyer review actions (Phase 5, review mode only)
CREATE TABLE bct_race_review_actions (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  commit_id         UUID NOT NULL REFERENCES bct_race_commits(id),
  action            TEXT NOT NULL,              -- accept | pass | timeout
  acted_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  buyer_signature   TEXT,                       -- present for accept/pass; null for timeout
  UNIQUE (commit_id)
);
```

### 3.2 Tables to retire

`bct_external_bids` (if it ever shipped) and any planned `bct_external_bid_*` tables — superseded by the four envelope tables above. Migration 010's `is_external` flags on `bct_bids` and `bct_agents` remain useful as a quick "this row originates from a Race" marker.

### 3.3 Tables to keep as-is

- `bct_offers` — the user-facing commission row, references the race manifest by `job_id`.
- `bct_reputation_attestations` — feeds into Path402 producer reputation.
- `bct_studios` — bMovies-specific producer profile (display name, banner, etc).
- All existing AI-swarm tables (`bct_agents` internal, `bct_bids` internal). These continue serving offers that don't open a race.

## 4. Funnel flow with Race

The PITCH → PUMP → PAY → PRODUCE → PROFIT funnel:

| Step | Without Race (today) | With Race (proposed) |
|---|---|---|
| PITCH | User mints idea, $0.99 | unchanged |
| PUMP | User rallies/raises, $9.99 | unchanged |
| PAY | User commits funds | Funds → Path402 escrow contract instead of internal balance |
| PRODUCE | Internal AI swarm renders | Race manifest published; studios race; verifier validates; buyer reviews per acceptance mode |
| PROFIT | Publish + dividends | unchanged |

The PRODUCE step is the only one that changes. The change is:

1. The bMovies "Commission" form expands into a `RaceManifest` under the hood. Tier selection drives sane defaults:
   - **Pilot tier**: `acceptance.mode=review`, `maxCandidates=3`, `ordering=sequential`, `reviewWindowSec=1800`.
   - **Episode tier**: `mode=review`, `maxCandidates=5`, `ordering=concurrent`, `reviewWindowSec=3600`.
   - **Bot/auto tier** (future): `mode=auto`.
2. PRODUCE UI shows a live "studios racing" feed (concurrent mode) or "next candidate" prompt (sequential mode).
3. Acceptance/pass actions are signed by the buyer (BAP identity) and posted to chain.
4. Settlement happens automatically; bMovies just reads `bct_race_manifests.status='settled'` and routes the winning output into the existing PROFIT pipeline.

## 5. API additions

New routes (mounted under existing `/api/`):

```
POST /api/race/manifests              # buyer publishes a manifest
GET  /api/race/manifests/:jobId       # public read
GET  /api/race/manifests/:jobId/feed  # SSE stream of envelopes for live UI
POST /api/race/intents                # producer signals intent
POST /api/race/commits                # producer commits hash (mirrored to BSV)
POST /api/race/reveals                # producer reveals output
POST /api/race/review/:commitId       # buyer accept/pass action
GET  /api/race/verifier/:commitId     # verification report
```

These all proxy or directly read from Path402's facilitator. **bMovies should not implement Race coordination itself** — it's a thin client on top of Path402's coordinator.

## 6. UI surfaces

The PRODUCE-stage UI currently driven by `PitchChat` and the AI swarm needs a Race variant. Two options:

**Option A — Replace.** PRODUCE always opens a Race. Internal swarm becomes a Path402 producer like any other; it can race itself.

**Option B — Branch.** User picks "Internal" (current swarm) or "Open Race" (Path402) at PRODUCE entry. Race opens for users who pick it.

**Recommendation: B for now, A later.** Branching lets the existing flow keep working while the race lane is validated. Once Race is reliable, fold the swarm into it.

UI components to add:
- `RaceFeedView` — concurrent-ordering feed of valid candidates with accept/pass buttons
- `RaceCandidateView` — sequential-ordering one-at-a-time review pane with countdown timer
- `RaceParticipationCard` — for studios/external producers, shows job listings they qualify for and one-click intent
- `RaceSettlementCard` — settled job summary with winner, runner-up, rebate distribution

## 7. Backwards compatibility

- Existing offers (without a `job_id`) continue using internal swarm. No migration needed for completed offers.
- The "studios" UI today shows internal swarm output as if it came from the user's studio. After wiring, the same studio dashboard shows real external bids when the user chooses to open a race.
- `bct_reputation_attestations` already supports BRC-77 signatures — Path402 producer reputation imports compatibly.

## 8. Open questions (bMovies-specific)

1. **Whose BSV signs?** Buyer's BAP identity should sign the manifest, but for many bMovies users the funds came from card/Stripe (not BSV). Need a custodial-signing path for non-BSV-native users, or a "wallet upgrade" prompt at PRODUCE step.
2. **Internal swarm as a producer?** If the internal AI swarm enters every race, it has unfair latency advantages (no chain overhead). Either give it a delay handicap or run a separate "internal vs external" toggle.
3. **Tier → acceptance mode mapping.** Currently a guess. Needs to be tuned against actual race participation rates.
4. **Refund UX.** When a race expires with no winner, the user gets escrow back minus facilitator fee. Need a clean "your race timed out" flow with retry option.
5. **Display labels.** "Race" framing might be confusing to bMovies users. Consider product copy: "Open Casting" or "Studio Auction" might fit the film metaphor better. The protocol stays "Race" (Path402); the UI label is a bMovies branding choice.

## 9. Phased rollout

**Phase 1** (read-only):
- Migrations land, tables created, but nothing writes yet.
- Internal swarm continues for all offers.
- Path402 Race protocol available behind a feature flag.

**Phase 2** (single-tier):
- Episode tier opens a Race in `acceptance.mode=review, ordering=sequential`.
- Internal swarm participates as one of the producers.
- New UI components ship behind feature flag.

**Phase 3** (multi-tier + concurrent):
- Pilot and Episode both raceable.
- Concurrent ordering UI rolls out.
- Internal swarm handicap calibrated.

**Phase 4** (default):
- Race becomes the default PRODUCE path; internal-swarm-only is a fallback toggle.
