import { z } from "zod/v4";

// Module constants, not inline literals: the hosted server registers every tool on each request,
// and a new schema object misses the JSON Schema caches.
export const emptyInputSchema = z.object({});
export const strictEmptyInputSchema = z.object({}).strict();
