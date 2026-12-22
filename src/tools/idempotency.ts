import { randomUUID } from "node:crypto";

import type { MethodOptions } from "shipmail";

type IdempotentArgs = {
  readonly idempotency_key?: string | undefined;
};

export function stripIdempotencyKey<T extends IdempotentArgs>(args: T): Omit<T, "idempotency_key"> {
  const { idempotency_key: _ignored, ...rest } = args;
  return rest;
}

export function mutationOptions(args?: IdempotentArgs): MethodOptions {
  return {
    idempotencyKey: args?.idempotency_key ?? `mcp_${randomUUID().replace(/-/g, "")}`,
  };
}
