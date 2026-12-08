#!/usr/bin/env node

// Usage: node scripts/use-newer-data.ts <tracked file> <downloaded file>
// Copies the downloaded story data over the tracked file when it is newer.

import { copyFile, readFile } from "node:fs/promises"
import { argv } from "node:process"
import { parse } from "@std/jsonc"

const generatedAt = async (path: string) => {
  const text = await readFile(path, "utf8").catch(() => "{}")
  return (parse(text) as { generatedAt?: string }).generatedAt ?? ""
}

const [tracked, cached] = argv.slice(2)
if ((await generatedAt(cached)) > (await generatedAt(tracked))) {
  await copyFile(cached, tracked)
}
console.log(`Using story data from ${await generatedAt(tracked)}`)
