# TASK: Add bank provider routing with HDFC as primary and BoB as fallback

## Goal
Modify the finance/banking integration so that:
1) **HDFC** is the **primary** provider for all supported operations.
2) If HDFC does **not** support an operation (or returns a deterministic "not supported" code), **fallback** seamlessly to **Bank of Baroda (BoB)**.
3) The application can **explicitly route** a single transaction to HDFC or BoB (override flag), while retaining the global HDFC-first policy.
4) Routing must be **idempotent**, **auditable**, and **observable**.

## Scope (Implement now)
- Payment initiation (NEFT/RTGS/IMPS)
- Collections via virtual/virtual-like accounts
- Account statement fetch (for BRS)
- Tax challan initiation placeholders (detect support, route if unsupported)

## Non-Goals (stubs/placeholders OK)
- Full e-Invoice/e-Way Bill flows (just mark as not-supported for HDFC if that’s our current reality)
- UI wiring (just expose unified endpoints)
- Sandbox secrets (use env vars and mocks in tests)

## Architecture
Introduce a **strategy/adapter** pattern with a **router**:

```

/services/banking/
bank.types.ts         # Shared types for operations + errors
bank.capabilities.ts  # Capability matrix per provider
bank.router.ts        # Routing logic: HDFC primary, BoB fallback, overrides
providers/
hdfc.adapter.ts     # HDFC-specific API client
bob.adapter.ts      # BoB-specific API client
webhooks/
unified.webhook.ts  # Normalize provider webhooks to one schema

````

## Interfaces (TypeScript)
Create shared types that both adapters implement:

```ts
export type BankOperation =
  | "PAYMENT_NEFT"
  | "PAYMENT_RTGS"
  | "PAYMENT_IMPS"
  | "COLLECTION_CREATE_VIRTUAL_ACCOUNT"
  | "STATEMENT_FETCH"
  | "TAX_CHALLAN_CREATE"; // may be unsupported

export interface BankRequestMeta {
  idempotencyKey: string;      // same across fallback attempts
  forceProvider?: "HDFC" | "BOB";
  timeoutMs?: number;
}

export interface PaymentInitiationReq {
  amount: number;
  currency: "INR";
  beneficiary: { name: string; account: string; ifsc?: string; virtual?: boolean };
  purpose?: string;
  metadata?: Record<string, any>;
  meta: BankRequestMeta;
}

export interface BankTxnResult {
  provider: "HDFC" | "BOB";
  providerRef: string;
  status: "PENDING" | "SUCCESS" | "FAILED" | "UNKNOWN";
  raw?: any;
}

export class NotSupportedError extends Error { code = "NOT_SUPPORTED"; }
export class IdempotencyConflictError extends Error { code = "IDEMPOTENCY_CONFLICT"; }
````

## Capability Matrix

Define support per provider and keep it data-driven:

```ts
export const CAPABILITIES = {
  HDFC: new Set<BankOperation>([
    "PAYMENT_NEFT","PAYMENT_RTGS","PAYMENT_IMPS",
    "COLLECTION_CREATE_VIRTUAL_ACCOUNT",
    "STATEMENT_FETCH",
    // "TAX_CHALLAN_CREATE" // omit if unsupported
  ]),
  BOB: new Set<BankOperation>([
    "PAYMENT_NEFT","PAYMENT_RTGS","PAYMENT_IMPS",
    "COLLECTION_CREATE_VIRTUAL_ACCOUNT",
    "STATEMENT_FETCH",
    "TAX_CHALLAN_CREATE"
  ])
};
```

## Provider Adapters (sketch)

Each adapter exposes the same methods and throws `NotSupportedError` when it doesn’t do a thing.

```ts
export interface BankingProvider {
  name: "HDFC" | "BOB";
  supports(op: BankOperation): boolean;
  initiatePayment(req: PaymentInitiationReq): Promise<BankTxnResult>;
  createVirtualAccount(payload: any): Promise<BankTxnResult>;
  fetchStatement(params: any): Promise<BankTxnResult>;
  createTaxChallan(params: any): Promise<BankTxnResult>;
}
```

* `providers/hdfc.adapter.ts`: implement using HDFC endpoints, map responses to `BankTxnResult`. If an op isn’t supported, **throw `new NotSupportedError(...)`**.
* `providers/bob.adapter.ts`: same, but supports more ops (e.g., tax challan).

## Router Logic

Implement `route(op, payload)`:

1. If `forceProvider` is set, use that provider only; do **not** fallback.
2. Else attempt **HDFC** first if `supports(op)`. On `NotSupportedError`, try **BoB**. On transient errors, do **not** double-send without idempotency guard.
3. Persist a **bank\_txn** record before sending, including `idempotencyKey`, `op`, chosen provider, and **"decision=PRIMARY"** or **"decision=FALLBACK"**.
4. Update the record with `providerRef`, final status, and raw response snip.

Pseudocode:

```ts
export async function routeBankOp(op: BankOperation, payload: any, meta: BankRequestMeta): Promise<BankTxnResult> {
  const idk = meta.idempotencyKey;
  // 1) Guard: if a txn with same idempotencyKey+op exists, return its result
  const prior = await bankTxnRepo.findByOpAndIdk(op, idk);
  if (prior) return prior.toResult();

  const tryProvider = async (p: BankingProvider, decision: "PRIMARY"|"FALLBACK") => {
    if (!p.supports(op)) throw new NotSupportedError(`${p.name} doesn't support ${op}`);
    await bankTxnRepo.insert({ op, idk, provider: p.name, decision, status: "PENDING" });
    const res = await callProvider(p, op, payload);
    await bankTxnRepo.updateOutcome(idk, op, res);
    return res;
  };

  if (meta.forceProvider) {
    const p = provider(meta.forceProvider);
    return tryProvider(p, "PRIMARY");
  }

  // HDFC primary
  try {
    const h = provider("HDFC");
    return await tryProvider(h, "PRIMARY");
  } catch (e) {
    if (e instanceof NotSupportedError) {
      const b = provider("BOB");
      return await tryProvider(b, "FALLBACK");
    }
    throw e; // transient/unknown errors bubble up; client can retry with same idempotencyKey
  }
}
```

## Webhooks (Normalization)

Create `/webhooks/bank` to accept both providers:

* Verify signatures per provider.
* Normalize payload into `{ provider, providerRef, status, events[], amounts[], accountRefs[] }`.
* Update `bank_txn` status accordingly.
* Emit domain events: `PAYMENT_SETTLED`, `COLLECTION_RECEIVED`, etc.

## Persistence (SQL migration)

Add a minimal table to log decisions & ensure idempotency:

```sql
CREATE TABLE bank_txn (
  id SERIAL PRIMARY KEY,
  op TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  provider TEXT NOT NULL CHECK (provider IN ('HDFC','BOB')),
  decision TEXT NOT NULL CHECK (decision IN ('PRIMARY','FALLBACK')),
  provider_ref TEXT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  payload_json JSONB,
  response_json JSONB,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(op, idempotency_key)  -- idempotency guard
);
```

## Config & Secrets (12-factor)

Use env vars with safe defaults:

```
BANK_PRIMARY=HDFC
HDFC_BASE_URL=...
HDFC_CLIENT_ID=...
HDFC_CLIENT_SECRET=...
BOB_BASE_URL=...
BOB_CLIENT_ID=...
BOB_CLIENT_SECRET=...
BANK_HTTP_TIMEOUT_MS=20000
```

## Error Mapping

* Map provider-specific errors to a unified set: `AUTH_ERROR`, `VALIDATION_ERROR`, `NOT_SUPPORTED`, `RATE_LIMITED`, `TIMEOUT`, `UNKNOWN`.
* Only fallback on **NOT\_SUPPORTED** from HDFC (not on auth/validation/insufficient funds).

## Telemetry & Auditing

* Log `{correlationId, op, idempotencyKey, provider, decision, durationMs, status, errorCode?}`.
* Add counters/gauges: `bank_primary_success_total`, `bank_fallback_used_total`, `bank_fallback_success_total`, `bank_txn_inflight`.
* Dashboard panel: fallback rate over time; alert if fallback spikes.

## Tests (write now)

* Unit tests mocking adapters:

  * HDFC supports op → used, BoB never called.
  * HDFC NotSupportedError → BoB used and succeeds.
  * forceProvider=BOB → uses BoB only.
  * Idempotency: second call returns first result without re-sending.
  * Webhook normalization updates status.
* Integration test (if sandbox creds): happy path payment + webhook.

## Acceptance Criteria

* Code compiles; new router exported as `routeBankOp`.
* All new tests pass.
* Can toggle support via `CAPABILITIES` or env (simulate HDFC unsupported to see fallback).
* Idempotency works; no duplicate bank calls for same `idempotencyKey`.
* Audit trail shows which provider was chosen and why.

```

---

If you want, I can also generate the actual **starter files** (`bank.router.ts`, `bank.capabilities.ts`, `hdfc.adapter.ts`, `bob.adapter.ts`, minimal tests, and a migration SQL) ready to drop into your repo.
::contentReference[oaicite:0]{index=0}
```
