# Path402 Race Verifier — Service Spec

**Status:** Draft v0.1 · 2026-05-04
**Companion:** `MARKET_RACE_SPEC.md`
**Service location:** `apps/race-verifier`

---

## 1. Why this is the load-bearing piece

The Race protocol's claim is "first predicate-valid commit wins." That claim collapses if the verifier is non-deterministic, gameable, or biased. Everything in the protocol (escrow release, collateral slashing, reputation updates) flows from a `VerificationReport`. **The verifier is where the actual trust lives.**

This spec defines:
1. The execution model that makes verification reproducible across nodes.
2. The pinned-artifact model that prevents "the verifier silently changed."
3. The signed report format that lets anyone audit a settlement.
4. The m-of-n agreement model for high-stakes jobs.
5. What it explicitly does *not* try to do.

---

## 2. Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│  Path402 Facilitator                                             │
│   ┌──────────────────────────────────────────────────────────┐   │
│   │ Race Coordinator (per-job state machine)                 │   │
│   │   • watches BSV chain for CommitEnvelope txs             │   │
│   │   • dispatches Reveal payloads to verifier worker pool   │   │
│   │   • applies VerificationReport → settlement              │   │
│   └──────────────────────────────────────────────────────────┘   │
└─────────────────────────────────┬────────────────────────────────┘
                                  │
                                  ▼
┌──────────────────────────────────────────────────────────────────┐
│  Verifier Worker Pool (deterministic, sandboxed)                 │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│  │ FormatGate      │  │ SimilarityGate  │  │ ClassifierGate  │  │
│  │ (ffprobe, mime) │  │ (pinned CLIP)   │  │ (pinned ONNX)   │  │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘  │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐  │
│  │ AttestationGate │  │ WatermarkGate   │  │ HashBindingGate │  │
│  │ (sig + TEE)     │  │ (stega/c2pa)    │  │ (commit binding)│  │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
                                  │
                                  ▼
                    Signed VerificationReport
                    (committed to BSV chain)
```

A worker is a sandboxed container/VM with **no network access** during evaluation. Inputs (reveal output bytes + manifest) come in over a single channel; the signed report is the only thing that comes out. This eliminates the "verifier hits a different oracle" non-determinism class.

---

## 3. Determinism guarantees

The verifier is required to be **bit-reproducible** across nodes for any given `(jobId, RevealEnvelope, manifest)` tuple. This is achieved by:

### 3.1 Pinned artifacts
Every predicate that depends on a model, ruleset, or codec references a **content-addressed artifact**:

```typescript
type PinnedArtifact = {
  name: string;              // human-readable
  version: string;           // semver
  uri: string;               // ipfs://, ord://, https:// (with sri)
  sha256: string;            // mandatory — the actual pin
  format: "onnx" | "tflite" | "ggml" | "wasm" | "binary";
};
```

The verifier refuses to load any artifact whose SHA-256 doesn't match. This makes "we silently swapped the model" impossible without changing the manifest hash.

The Path402 protocol maintains a **canonical artifact registry** (BSV-stamped, append-only) where new model versions are published with announcements. Manifests reference artifacts by `(name, version, sha256)`; the verifier resolves the URI from the registry.

### 3.2 Pinned execution environment
The verifier worker image is itself a pinned artifact:

```
race-verifier:1.0.0  sha256:abc123...
  ├── ffprobe 5.1.4 (deterministic build flags)
  ├── onnxruntime 1.17.0 (CPU-only, deterministic mode)
  ├── stegastamp-decoder 0.4.0
  └── verifier binary (Go, reproducible build)
```

Workers run with:
- Fixed CPU floating-point mode (no AVX-512 fallbacks, no FMA reordering)
- Fixed seed for any non-deterministic operation
- No GPU (GPUs introduce float-order non-determinism that breaks reproducibility)
- `time` syscalls returning the manifest's `chainTs` (no real wallclock)

### 3.3 Predicate execution order
Predicates run in a fixed order defined by the manifest schema. Within each gate, evaluation is deterministic:

1. `format` gate (cheap, fail-fast)
2. `hashBinding` gate (verify `sha256(output || nonce) == outputHash`)
3. `attestation` gate (signature verify, TEE quote verify if present)
4. `watermark` gate
5. `similarity` gate (one pass per reference)
6. `classifier` gate (one pass per classifier)

Any hard failure short-circuits subsequent gates. Soft-gate failures are recorded but don't fail the verification.

---

## 4. Verification API

### 4.1 Request
```typescript
POST /verify
Content-Type: application/json

{
  manifest: RaceManifest;          // signed
  reveal: RevealEnvelope;          // signed
  outputBytes: string;             // base64, ≤ manifest.spec.format.maxBytes
                                   //   OR uri-only with sha256 for large outputs
  outputUri?: string;              // alternative to inline bytes
  artifactRegistry: string;        // BSV tx pinning the registry head
}
```

### 4.2 Response
```typescript
type VerificationReport = {
  reportVersion: "race-verifier/v1";
  jobId: string;
  producerPubkey: string;
  outputSha256: string;
  verifierPubkey: string;
  verifierVersion: string;          // pinned image hash
  artifactRegistryRoot: string;     // for audit reproduction
  startedAt: string;                // ISO8601
  completedAt: string;
  predicates: Array<{
    gate: string;                   // "format", "similarity", etc.
    name: string;                   // specific predicate name
    pass: boolean;
    score?: number;                 // raw value (e.g., cosine sim)
    threshold?: number;             // from manifest
    operator?: "lt" | "gt" | "eq";
    durationMs: number;
    error?: string;                 // populated only on internal failure
  }>;
  decision: "predicate-valid" | "fail" | "internal-error";
  failureGate?: string;             // first gate that failed
  signature: string;                // verifier signs canonical(report sans signature)
};
```

The report is **public** and **stamped to the BSV chain** alongside the settlement transaction. Anyone can:
1. Pull the manifest, reveal, and output.
2. Run a fresh verifier (their own pinned image, same registry root).
3. Compare reports byte-for-byte.

If reports diverge, that's a protocol-level dispute (escalates to the m-of-n model below or to `UKIPO-DISPUTE-RESOLUTION-ORACLE`).

---

## 5. Predicate gates — implementation notes

### 5.1 Format gate
- Run `ffprobe -v error -show_streams -show_format -of json` on output.
- Parse, compare to `manifest.spec.format.*`.
- Verify mime via libmagic + extension cross-check.
- Bound check `outputBytes ≤ maxBytes`.
- **No model dependency. Fully deterministic. Fast (sub-second on typical video).**

### 5.2 Hash-binding gate
- Compute `sha256(output_bytes || revealNonce)`, compare to `commit.outputHash`.
- Compute `sha256(output_bytes)`, compare to `reveal.outputSha256`.
- Both must match. This binds the produced output to the producer's commitment.

### 5.3 Attestation gate
- Verify producer signature on reveal: `verify(reveal.sig, canonical(reveal sans sig), producer.pubkey)`.
- If `manifest.spec.attestations.teeRequired`: parse and verify TEE quote per platform (SGX, SEV-SNP, NVIDIA confidential compute).
- Verify reveal's claimed `modelClass` is in `manifest.spec.attestations.modelClass`.

### 5.4 Watermark gate
- Per `manifest.spec.quality.provenanceWatermark.scheme`:
  - `c2pa`: parse C2PA manifest from output, verify it chains to producer pubkey.
  - `stegastamp` / `trustmark`: run pinned decoder, extract embedded payload, verify it encodes `(jobId, producerPubkey)`.
- Soft-fail if `required: false`; hard-fail if `required: true`.

### 5.5 Similarity gate
- For each `manifest.spec.quality.similarity[i]`:
  - Resolve `referenceIdx` → `manifest.request.references[idx]`.
  - Compute embedding of output using pinned model `similarity.model` (must match reference's model).
  - Compute cosine similarity to reference embedding.
  - Pass if `≥ threshold`.
- For multi-frame video: compute embedding of N evenly-spaced frames, average. N is fixed in verifier (default: 8). Documented in verifier version.

### 5.6 Classifier gate
- For each `manifest.spec.quality.classifiers[i]`:
  - Resolve `modelUri` against artifact registry.
  - Run output through model. Apply `operator` and `threshold`.
  - `hard` gate failure → fail verification. `soft` → recorded only.

---

## 6. m-of-n agreement (high-value jobs)

For jobs above a threshold (configurable; default: escrow > 100k sats), the manifest can require **n independent verifiers**, each running the same pinned artifacts but operated by different parties.

The Coordinator dispatches to all n. Each returns a signed `VerificationReport`. The Coordinator settles only if **m of n agree on `decision`**. Disagreement triggers:

1. Re-run on a fresh worker pool.
2. If still divergent, escalate to dispute oracle (per `UKIPO-DISPUTE-RESOLUTION-ORACLE` — this is where that patent claim does real work).
3. Slashing of any verifier whose decision is later proven wrong (verifier reputation tracked via `UKIPO-STAKE-TO-INDEX-OVERLAY-NETWORK`).

This is how the protocol decentralizes verification over time without requiring it on day one.

---

## 7. Performance budget

Per-commit verification must complete fast enough to not become the bottleneck:

| Gate | Target p99 | Notes |
|---|---|---|
| Format | 200 ms | ffprobe is fast |
| Hash-binding | 500 ms | streamed SHA-256 |
| Attestation | 100 ms | sig verify is microseconds; TEE adds ~50ms |
| Watermark | 1–3 s | depends on scheme; stegastamp decode ~1s for 1080p |
| Similarity | 2–5 s | CLIP encode of 8 frames + cosine |
| Classifier | 2–5 s per classifier | bounded by model size |
| **Total** | **10–15 s** | for typical 60s 1080p video |

For large outputs (8K, long-form), workers chunk and process in parallel; report aggregates per-chunk results.

If a single verification exceeds `manifest.timing.revealWindowSec / 2`, the worker aborts with `decision: "internal-error"`. The Coordinator retries on a fresh worker; persistent failure invalidates the commit (producer's collateral *not* slashed — it's a verifier issue).

---

## 8. What the verifier does NOT do

Explicitly out of scope:

- **Subjective quality scoring.** "Is this a good action scene?" has no gate. That's why `acceptance.review` exists.
- **Style judgment.** "Does this look like Tarantino?" cannot be a hard predicate. Buyer can pin a reference embedding for similarity, but that's all.
- **Truthiness.** "Is the model class actually Wan 2.1 and not a smaller model lying?" Without TEE attestation, this is unverifiable. The protocol records the producer's signed claim and lets reputation handle long-run honesty.
- **Originality / IP infringement.** Out of scope at the protocol layer. Application-layer concern.
- **Network-side checks** (does this pass YouTube's content ID?). External and non-deterministic.

---

## 9. Failure modes and responses

| Scenario | Verifier behavior | Coordinator action |
|---|---|---|
| Output bytes corrupted | Hash-binding fails | Invalidate commit, slash collateral, advance |
| Predicate model unreachable | `internal-error` | Retry on different worker; if persistent, escalate |
| Verifier and manifest reference different artifact registry roots | Refuse to start verification | Reject reveal; producer must wait for sync |
| Producer's TEE quote fails verification | Attestation gate hard-fails | Invalidate commit, slash, advance |
| Output is structurally valid but classifier hard-gate (e.g., NSFW filter for SFW job) fails | Predicate fails | Invalidate, advance |
| Two verifiers in m-of-n disagree | Both reports public | Re-run; if persistent, dispute oracle |

---

## 10. Open questions

1. **Float determinism on ARM vs x86.** ONNX runtime claims determinism but cross-architecture reproducibility is fragile. Path forward: pin to specific architecture in verifier image (e.g., `linux/amd64` only), or run all gates as wasm.

2. **Large output handling.** A 4K 5-minute video is 4+ GB. Streaming hash-binding works; streaming CLIP doesn't. Need chunked-frame protocol or accept verifier latency for large jobs.

3. **Adversarial classifier inputs.** A producer could craft outputs that evade pinned classifiers (adversarial perturbation). For low-risk gates this is acceptable; for safety-critical gates (e.g., CSAM filter, real-person likeness) m-of-n with diverse classifier families is required.

4. **TEE attestation availability.** Most current GPU clouds don't offer attested confidential compute on consumer GPUs. Until this matures, `teeRequired: true` will be rare. Until then, model-class claims are reputation-based.

5. **Verifier reputation bootstrap.** Day-one Path402 runs one verifier (the facilitator's). Trust comes from: pinned artifacts, public reports, anyone-can-rerun. The decentralization story (m-of-n with independent operators) is a v2 milestone.

---

## 11. Implementation plan

**Phase 1 (MVP, ship-able):**
- Single Coordinator + verifier pool.
- Predicates: format, hash-binding, attestation (signature only), similarity (CLIP-ViT-L/14 pinned), classifier (one pinned NSFW model).
- Public reports stamped to BSV but no automated re-verification.
- Manual artifact registry (markdown table, BSV-stamped).

**Phase 2:**
- Watermark gate (C2PA + stegastamp).
- TEE attestation parsing.
- Anyone-can-rerun tooling (`race-verifier --replay <jobId>`).
- Programmatic artifact registry on overlay network.

**Phase 3:**
- m-of-n with independent operators.
- Dispute oracle integration.
- Verifier reputation tracking and staking.

Phase 1 is the load-bearing minimum. Skip Phase 2 hardening only at peril.
