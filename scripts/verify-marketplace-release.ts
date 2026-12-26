#!/usr/bin/env bun

import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const SERVER_NAME = "io.github.shipmail-to/shipmail-mcp";
const REGISTRY_URL =
  "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.github.shipmail-to%2Fshipmail-mcp&limit=100";
const SERVER_CARD_URL = "https://shipmail.to/.well-known/mcp/server-card.json";
const MAX_ATTEMPTS = 30;
const RETRY_DELAY_MS = 10_000;

type RegistryResponse = {
  servers?: Array<{
    server?: { name?: string; version?: string };
    _meta?: {
      "io.modelcontextprotocol.registry/official"?: {
        status?: string;
        isLatest?: boolean;
      };
    };
  }>;
};

type ServerCardResponse = {
  tools?: unknown[];
  resources?: unknown[];
  prompts?: unknown[];
};

const packageMetadata = JSON.parse(
  await readFile(resolve(import.meta.dir, "..", "package.json"), "utf8"),
) as { version: string };

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": "shipmail-mcp-release-verifier/1.0",
    },
  });
  if (!response.ok) {
    throw new Error(`${url} returned ${response.status}`);
  }
  return (await response.json()) as T;
}

async function verifyRegistry(): Promise<void> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const registry = await fetchJson<RegistryResponse>(REGISTRY_URL);
      const release = registry.servers?.find(
        ({ server }) =>
          server?.name === SERVER_NAME &&
          server.version === packageMetadata.version,
      );
      const metadata =
        release?._meta?.["io.modelcontextprotocol.registry/official"];

      if (
        !release ||
        metadata?.status !== "active" ||
        metadata.isLatest !== true
      ) {
        throw new Error(
          `MCP Registry does not report ${SERVER_NAME}@${packageMetadata.version} as the latest active release.`,
        );
      }
      return;
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) {
        await Bun.sleep(RETRY_DELAY_MS);
      }
    }
  }

  throw lastError;
}

async function verifyServerCard(): Promise<void> {
  const serverCard = await fetchJson<ServerCardResponse>(SERVER_CARD_URL);
  if ((serverCard.tools?.length ?? 0) < 100) {
    throw new Error(
      `Shipmail's public server card exposes only ${serverCard.tools?.length ?? 0} tools.`,
    );
  }
  if ((serverCard.resources?.length ?? 0) < 1) {
    throw new Error("Shipmail's public server card exposes no resources.");
  }
  if ((serverCard.prompts?.length ?? 0) < 1) {
    throw new Error("Shipmail's public server card exposes no prompts.");
  }
}

await Promise.all([verifyRegistry(), verifyServerCard()]);
console.log(
  `Verified ${SERVER_NAME}@${packageMetadata.version} in the MCP Registry and Shipmail's public server card.`,
);
