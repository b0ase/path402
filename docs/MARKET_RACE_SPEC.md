# Path402 Market Race — Spec & Manifest Schema

**Status:** Draft v0.1 · 2026-05-04
**Lane:** `path402.com/market/race`
**Companion specs:** `PROTOCOL_SPEC.md`, `OPENCLAW_AGENT_SPEC.md`, `CONTENT_SERVING_SPEC.md`

---

## 1. What this is

A **competitive escrow auction** for compute jobs (video render, image gen, voice synth, code gen, anything expensive to produce and cheap to verify against a spec).

**The mechanic in one paragraph:**
A buyer posts a signed manifest that defines (a) what they want, (b) how to *cryptographically verify* that what they got matches what they asked for, (c) whether they reserve the right to *review* valid candidates, and (d) the escrow they're locking. Producers race. The protocol filters submissions through deterministic predicates first; depending on manifest mode, the first valid commit either auto-settles or enters a bounded buyer-review queue. Losers eat their compute cost. This is intentional — the waste *is* the security model.

**The two-layer design:**

1. **Predicate gate (deterministic, automatic).** Filters spam, format errors, similarity floors, watermark theft, and attestation fraud. Producers know these rules up-front. No human can override.
2. **Acceptance (optional, bounded).** When the buyer reserves review rights, valid candidates enter a bounded queue. The buyer can accept or pass on each within a per-candidate window, up to a pre-committed candidate budget. After budget is exhausted, the next valid commit auto-settles. The buyer cannot ghost — review rights are paid for in escrow and time-limited.

**Why both:** the predicate gate replaces purely subjective verification (no judgment fatigue, no spam tolerance). The bounded acceptance layer respects the reality that *taste matters and the commissioner has to be able to say "yes, this one"*. Bounding it (budget + window + producer rebates) prevents the buyer-ghosting failure mode that pure "user picks" would reintroduce.

---

## 2. Why this design

| Failure mode | How Race handles it |
|---|---|
| Buyer ghosts after delivery | Bounded — review window per candidate is finite; review budget is finite; after exhaustion the next valid commit auto-settles |
| Buyer rejects every candidate forever | Impossible — `maxCandidates` is a hard cap. After cap is reached, next valid commit auto-wins regardless of buyer action |
| Race-to-the-bottom on quality | Predicate gate sets floor; in `review` mode, buyer can pass on spec-conformant junk (with rebate to producer); spec gets tighter over iterations |
| Producer steals another producer's output | Commit-reveal: outputs are committed by hash before reveal |
| Producer commits then never delivers | Optional collateral, slashed on commit-then-no-reveal |
| All producers fail predicate gate | Escrow refunds buyer at `deliveryDeadline` |
| Spec impossible to satisfy | Same as above — escrow refunds, buyer learns |
| Censorship of valid output | Public commit log (BSV chain) — facilitator can't hide a valid commit |
| Buyer in `review` mode never logs in | After `reviewWindowSec` elapses on the candidate, candidate auto-promotes to "passed" status; if `maxCandidates` then exhausted, next valid auto-wins |

---

## 3. Manifest schema

```typescript
// path402-market-race/v1
interface RaceManifest {
  version: "race/v1";

  // Content-addressed identity. jobId = sha256(canonical(manifest without buyerSignature))
  jobId: string;

  buyer: {
    address: string;            // BSV/BAP address
    pubkey: string;             // secp256k1 pubkey hex
    nonce: string;              // anti-replay; 16-byte hex
  };

  // ─── WHAT'S BEING REQUESTED ───────────────────────────────────────────
  request: {
    kind: "video" | "image" | "audio" | "text" | "code" | string;
    prompt: string;             // human-readable description
    references?: Array<{
      type: "image" | "audio" | "text" | "embedding";
      uri: string;              // ipfs://, https://, ord://
      sha256?: string;          // pin reference content
      embedding?: {             // for similarity predicates
        model: string;          // e.g., "openai/clip-vit-large"
        vector: string;         // base64 of fp16 vector
      };
    }>;
    // Domain-specific payload. For video: scene breakdown, shotlist, script.
    // For code: tests that must pass. For text: structured prompt.
    payload?: Record<string, unknown>;
  };

  // ─── THE TARGET (verification predicates) ─────────────────────────────
  // Every predicate here is deterministic. A verifier service runs the chain
  // against the producer's output. ALL hard predicates must pass.
  spec: {
    // Hard format gates — fail fast, ffprobe/file-magic style.
    format: {
      mime: string[];                         // allowed mime types
      maxBytes: number;
      // Video/audio specific
      duration?: { minSec: number; maxSec: number };
      // Video/image specific
      width?: { min: number; max?: number };
      height?: { min: number; max?: number };
      fps?: { min: number; max?: number };
      videoCodec?: string[];                  // e.g., ["h264","h265","av1"]
      audioCodec?: string[];
      bitrateKbps?: { min?: number; max?: number };
    };

    // Quality predicates — verifier runs these against output.
    // Each has a threshold; output must meet ALL listed.
    quality?: {
      // Perceptual similarity to a reference embedding.
      // Forces output to "look like" what the buyer described.
      similarity?: Array<{
        referenceIdx: number;                 // index into request.references
        model: string;                        // must match reference.embedding.model
        threshold: number;                    // cosine similarity ≥ threshold
        weight?: number;                      // when multiple, weighted sum
      }>;

      // Classifier gates. Output must score within bounds for each.
      classifiers?: Array<{
        name: string;                         // e.g., "watermark-detector-v1", "nsfw-class"
        version: string;
        modelUri: string;                     // pinned model artifact
        operator: "lt" | "gt" | "eq";
        threshold: number;
        gate: "hard" | "soft";                // hard fails the predicate; soft is informational
      }>;

      // Hash-binding: output must contain a steganographic watermark
      // tied to the producer's pubkey + jobId. Prevents output reuse across jobs.
      provenanceWatermark?: {
        scheme: "stegastamp" | "trustmark" | "c2pa" | "none";
        required: boolean;
      };
    };

    // What the producer must attest to (signed claim, not necessarily verifiable).
    // Reputation system tracks whether attestations later turn out to be lies.
    attestations: {
      modelClass?: string[];                  // e.g., ["wan-2.1","hunyuan-v1+"]
      teeRequired?: boolean;                  // require TEE attestation envelope
      noPostHocEditing?: boolean;             // single-pass generation only
      humanInTheLoop?: boolean;               // explicit allowed/disallowed
    };
  };

  // ─── ACCEPTANCE (commissioner review rights) ──────────────────────────
  // Defines whether the buyer reserves the right to review valid candidates,
  // and the bounded rules under which they may pass on candidates.
  acceptance: {
    mode: "auto" | "review";

    // Only meaningful when mode === "review":
    review?: {
      // How long buyer has to accept/pass on each valid candidate.
      // After this window without explicit action, candidate is treated
      // as "passed" (counted toward maxCandidates) and queue advances.
      reviewWindowSec: number;

      // Hard cap on candidates the buyer may pass on. After this many
      // valid candidates have been passed (or auto-passed via timeout),
      // the next valid commit AUTO-SETTLES regardless of buyer action.
      maxCandidates: number;

      // Concurrent vs sequential review:
      //   "concurrent" — all valid candidates appear in buyer feed live;
      //                  any accept ends the race immediately.
      //   "sequential" — candidates surface one at a time in commit order;
      //                  buyer must act (or window expires) before next.
      ordering: "concurrent" | "sequential";

      // Mid-race signal: buyer can call off the race after acceptance,
      // freezing further commits. Default true for concurrent, false for sequential.
      cancelOnAccept?: boolean;
    };
  };

  // ─── ESCROW ───────────────────────────────────────────────────────────
  escrow: {
    asset: "BSV" | "USDC" | "x402" | string;
    amount: string;                           // big-int string in base units
    locktx: string;                           // tx that locked the escrow
    facilitator: {
      pubkey: string;                         // x402 facilitator authorized to settle
      url: string;                            // facilitator service endpoint
    };
  };

  // ─── PARTICIPATION RULES ──────────────────────────────────────────────
  participation: {
    collateral?: {                            // anti-spam stake
      asset: string;
      amount: string;                         // forfeited on commit-without-reveal
    };
    minReputation?: number;                   // floor on producer reputation score
    maxRacers?: number;                       // optional cap (first N to commit-intent)
    allowlist?: string[];                     // optional pubkey whitelist
    blocklist?: string[];                     // banned producer pubkeys
  };

  // ─── TIMING ───────────────────────────────────────────────────────────
  timing: {
    intentOpensAt: string;                    // ISO8601 — racing opens
    deliveryDeadline: string;                 // hard cutoff
    revealWindowSec: number;                  // time to reveal after committing hash
  };

  // ─── SETTLEMENT ───────────────────────────────────────────────────────
  settlement: {
    winnerBps: number;                        // basis points to winner (e.g., 9500)
    facilitatorBps: number;                   // protocol fee (e.g., 200)
    runnerUpBps?: number;                     // optional 2nd-place share (e.g., 200)

    // Rebate to producers who delivered a valid reveal but were not selected.
    // In `auto` mode this is optional consolation. In `review` mode this is
    // the load-bearing fairness mechanism: producers whose work was viewed
    // and passed-on get paid because their option was actually exercised
    // (the buyer looked, ate the option, and declined).
    delivererRebateBps?: number;

    // Premium baked into the escrow that compensates producers for the
    // option-cost imposed by review mode. Only meaningful when
    // acceptance.mode === "review". Distributed pro-rata across all
    // valid revealing producers within the race.
    reviewPremiumBps?: number;

    // Bps must sum to ≤ 10000.
  };

  buyerSignature: string;                     // BRC-77 over canonical(manifest) sans this field
}
```

---

## 4. Lifecycle (commit-reveal race)

The race uses a **two-phase commit-reveal** to prevent output theft and to give the chain an objective ordering.

### Phase 0 — Manifest publication
- Buyer signs `RaceManifest`, locks escrow, posts manifest to facilitator.
- Manifest is broadcast via Path402 OpenClaw discovery (`PROTOCOL_SPEC.md` §6).
- `jobId = sha256(canonical(manifest sans signature))`.

### Phase 1 — Intent (optional, gates collateral)
- Producer reviews manifest, decides to race.
- If `participation.collateral` is set: producer locks collateral and signs `IntentEnvelope`. Otherwise this phase is skipped.

```typescript
interface IntentEnvelope {
  jobId: string;
  producer: { pubkey: string; address: string };
  collateralLocktx?: string;
  ts: string;
  sig: string;                                 // over (jobId, pubkey, ts, locktx)
}
```

### Phase 2 — Commit
- Producer renders. When complete, producer computes `outputHash = sha256(output || revealNonce)`.
- Producer signs `CommitEnvelope` and submits to facilitator + BSV public log.

```typescript
interface CommitEnvelope {
  jobId: string;
  producer: { pubkey: string };
  outputHash: string;                          // sha256(output || revealNonce)
  outputBytes: number;                         // for early-fail format check
  ts: string;                                  // producer-claimed
  chainTs: string;                             // BSV tx timestamp (authoritative)
  sig: string;
}
```

**The `chainTs` is the authoritative ordering.** Producers compete to get their commit on-chain first. (For low-value jobs, facilitator-signed receipt may substitute; this is a per-job choice exposed in `escrow.facilitator`.)

### Phase 3 — Reveal
- Within `timing.revealWindowSec` of their commit, producer publishes the output (IPFS/Arweave/Path402 blob) and signs `RevealEnvelope`.

```typescript
interface RevealEnvelope {
  jobId: string;
  producer: { pubkey: string };
  outputUri: string;
  outputSha256: string;                        // raw hash, no nonce
  revealNonce: string;
  attestations: {
    modelClass?: string;
    teeQuote?: string;                         // attestation envelope, optional
    [k: string]: unknown;
  };
  sig: string;
}
```

Producer who commits and never reveals within window: **collateral slashed**, commit invalidated, race continues to next commit.

### Phase 4 — Predicate verification
The facilitator processes commits **in `chainTs` order**. For each:

1. Fetch reveal. If missing past `revealWindowSec` → invalidate, slash, next.
2. Verify `sha256(output || revealNonce) == outputHash`. If not → invalidate (producer lied), slash, next.
3. Run hard format predicates. Any fail → invalidate, slash, next.
4. Run quality predicates (similarity, classifiers, watermark). Any hard-fail → invalidate, slash, next.
5. Verify attestations are well-formed (signature, TEE quote if required).

A commit that passes all of the above is **predicate-valid**. What happens next depends on `acceptance.mode`:

- `auto` → predicate-valid commit immediately wins, jump to Phase 6 (Settlement).
- `review` → predicate-valid commit enters the buyer's review queue (Phase 5).

### Phase 5 — Buyer acceptance (`review` mode only)
Predicate-valid commits surface to the buyer per `acceptance.review.ordering`:

- **`concurrent`**: all predicate-valid candidates appear in a live feed. Buyer can `accept` any one at any time; first `accept` ends the race. Producers can see (via the public log) that a candidate was accepted and stop wasting compute on losing renders.
- **`sequential`**: candidates surface one at a time in chain order. Buyer must `accept` or `pass` (or wait for `reviewWindowSec` to expire, which auto-passes) before the next candidate is visible.

Per-candidate buyer actions:
- **`accept`** → that candidate wins, jump to Phase 6.
- **`pass`** → candidate counted toward `maxCandidates` budget; producer collects rebate (if `delivererRebateBps` set) and their share of `reviewPremiumBps`.
- **`reviewWindowSec` expires with no buyer action** → treated as `pass`.

**Termination conditions for review mode:**
- Buyer accepts a candidate → that candidate wins.
- `maxCandidates` exhausted (passed or auto-passed) → the **next predicate-valid commit auto-wins**, regardless of buyer action. Buyer's review rights are spent.
- `deliveryDeadline` passes with no winner → escrow refunds buyer (minus facilitator fee) and `reviewPremiumBps` is distributed pro-rata to producers who delivered valid reveals.

### Phase 6 — Settlement
- Facilitator releases escrow per `settlement` bps allocation.
- **Winner** (pubkey from winning `CommitEnvelope`): receives `winnerBps`. Payment to address registered in their reputation record.
- **Runner-up** (if configured): second predicate-valid commit. Receives `runnerUpBps`.
- **Producers who delivered valid reveals but weren't selected**: receive their pro-rata share of `delivererRebateBps`.
- **Producers who delivered valid reveals in `review` mode**: additionally receive their pro-rata share of `reviewPremiumBps` (option-cost compensation).
- **Producers who committed but didn't reveal in window**: collateral burned or distributed per manifest (default: pro-rata to valid revealers).
- **Facilitator**: receives `facilitatorBps`.

### Phase 7 — Timeout / refund
If `deliveryDeadline` passes with no winner determined:
- Escrow refunds buyer minus facilitator no-show fee.
- `reviewPremiumBps` (if any) distributed pro-rata to producers who delivered valid reveals.
- All locked collateral returns to producers.
- Job marked `expired`. Buyer learns to tighten or loosen spec / acceptance budget.

---

## 5. Verification engine

A spec-defined predicate chain is only as good as its evaluator. Path402 ships a reference verifier (`apps/race-verifier`) that:

- Pulls reveal output to a sandboxed worker.
- Runs format checks via `ffprobe` / file-magic / mime detection.
- Runs similarity via pinned CLIP or domain-appropriate embedding model.
- Runs classifiers as ONNX models pinned by `modelUri` (deterministic across verifier nodes).
- Outputs a signed `VerificationReport` with pass/fail for each predicate.

The verifier is **deterministic and reproducible**: any third party can re-run verification and get the same result. Verification reports are public; if the facilitator settles incorrectly, anyone can prove it.

For higher-trust deployments, multiple independent verifiers can run in parallel and the facilitator requires `m-of-n` agreement (this is where `UKIPO-DISPUTE-RESOLUTION-ORACLE` patent claims slot in).

---

## 6. Anti-patterns / open questions

These are deliberate gaps to surface before implementation:

1. **Adversarial CLIP gaming.** A producer could optimize directly against the buyer's pinned embedding to score high without producing what the buyer "really" wanted. Mitigation: buyers should pin multiple references and require similarity to all; consider rotating embedding models per-job; consider perceptual hash diversity requirements.

2. **Reveal-window griefing.** Adversary commits early with garbage to force the verifier to chew through invalidations before reaching honest commits. Mitigation: collateral should be ≥ verifier work-cost per commit; reputation system should escalate collateral for repeat invalidators.

3. **Verifier centralization.** The first version has one facilitator-run verifier. This is a trust assumption. Path forward: BRC-style verifier overlay network (`UKIPO-STAKE-TO-INDEX-OVERLAY-NETWORK`).

4. **Subjective "good" content.** The predicate gate cannot capture taste — that's why `acceptance.review` exists. The protocol's stance: predicates filter spam and floor quality; the bounded review queue gives the commissioner a real (but bounded) say. *Above* the protocol, bMovies adds a social curation layer (vote, tip, share) on top of whichever output won. Three layers: predicates (machine), acceptance (commissioner), curation (audience).

5. **Calibrating review budget.** What's the right `maxCandidates` for a 60-second action scene? Too low and producers won't bid (low chance of being seen). Too high and the buyer can effectively ghost. Open question: should `maxCandidates` scale with escrow size? (e.g., budget caps at `floor(escrow / minProducerCostPerRender)`). Empirical tuning needed.

6. **Concurrent vs sequential review.** Concurrent surfaces every valid candidate live, which is great UX but creates a coordination problem — a producer who commits second sees the first being reviewed and may bail rather than burn more compute. This is *desirable* (less waste) but means producers need real-time visibility into review state. Sequential is easier to reason about but slower and feels more like waiting for delivery. Default: concurrent for high-value jobs (>1k sat escrow), sequential for low-value automation.

5. **Large outputs.** Multi-GB videos are awkward to commit-reveal on-chain. For now, `outputUri` points to addressable storage (IPFS/Arweave/Path402 blob); commit hash binds the content. Future: chunked Merkle commitments.

6. **Model attestation honesty.** `attestations.modelClass` is just a signed claim. A producer can claim Wan 2.1 and actually use a smaller model. Detection requires either TEE attestation (heavy) or post-hoc forensic classifiers (probabilistic). Reputation accumulates lies over time.

7. **Front-running on intent.** Without intent collateral, a producer could watch others' intent envelopes and copy their approach. Mitigation: intent envelopes are optional for buyers; for sensitive jobs, buyers can require intent + collateral.

---

## 7. Why this lives in Path402, not bMovies

The Race manifest is a **protocol primitive**. It is content-domain-agnostic:

- bMovies consumes Race for film tier production (`bct_external_bids` migration 010 wires here).
- NPGX consumes Race for character content generation.
- A future code-bounty product consumes Race with `request.kind = "code"` and `payload` containing test specs.
- A future music vertical consumes Race with audio similarity predicates.

Each vertical is a thin product layer over the same primitive. Verification predicates are domain-specific; the manifest, lifecycle, and settlement are not.

---

## 8. Mode selection guide

| Job type | `acceptance.mode` | `maxCandidates` | `ordering` | Why |
|---|---|---|---|---|
| Bot agent ordering thumbnails at scale | `auto` | n/a | n/a | Spec is tight, taste doesn't matter, throughput matters |
| Bulk B-roll for stock footage | `auto` | n/a | n/a | Volume-driven; first-valid is fine |
| bMovies user commissioning a 60s action scene | `review` | 3–5 | concurrent | Taste matters; buyer wants to see options live |
| NPGX user commissioning a character clip | `review` | 2–3 | sequential | Taste matters but small budget; simpler UX |
| High-value branded ad | `review` | 5–10 | concurrent | Premium pays for premium review rights |
| Code generation against passing tests | `auto` | n/a | n/a | Tests *are* the spec; first-valid wins |

The protocol enforces the rules; the application layer (bMovies, NPGX, etc.) presents sane defaults to its users. A bMovies user filling out a "Commission" form picks "Quick" or "Curated" and the form expands the right manifest under the hood.

---

## 9. Next artifacts

- [ ] `RaceManifest` JSON Schema (draft-07) for cross-language validation
- [ ] Reference verifier service spec (`apps/race-verifier`)
- [ ] OpenClaw agent profile extension for Race producers (extends `openclaw-agent-2.0.schema.json`)
- [ ] BRC submission for the manifest format (Race becomes a public BSV standard)
- [ ] bMovies wiring plan: map `bct_external_bids` schema → `IntentEnvelope` / `CommitEnvelope` / `RevealEnvelope`
- [ ] Patent claim draft: "Method for competitive escrow settlement of compute jobs using buyer-defined cryptographic specification as completion target"
