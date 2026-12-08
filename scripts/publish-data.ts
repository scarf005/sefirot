#!/usr/bin/env node

import { execFile, spawn } from "node:child_process"
import { mkdir, mkdtemp, readFile } from "node:fs/promises"
import { homedir } from "node:os"
import { promisify } from "node:util"
import { parse } from "@std/jsonc"

const TAG_PREFIX = "data-"
const ASSET = "blue-archive-story-order.jsonc"
// A blocked or partial crawl must not replace good data.
const MIN_ITEM_RATIO = 0.9

type StoryData = { generatedAt: string; items: unknown[] }

const exec = promisify(execFile)

const run = async (cmd: string, args: string[]) => {
  try {
    return (await exec(cmd, args)).stdout
  } catch (error) {
    const { stderr } = error as { stderr: string }
    throw new Error(`${cmd} ${args.join(" ")}\n${stderr}`, { cause: error })
  }
}

const crawl = (output: string) =>
  new Promise<number | null>((resolve, reject) =>
    spawn(process.execPath, ["scripts/crawl-data.ts", "--output", output], {
      stdio: "inherit",
    })
      .on("error", reject)
      .on("close", resolve),
  )

const read = async (path: string) =>
  parse(await readFile(path, "utf8")) as StoryData

const comparable = ({ items }: StoryData) => JSON.stringify(items)

const latestRelease = async () => {
  const releases: { tagName: string }[] = JSON.parse(
    await run("gh", ["release", "list", "--json", "tagName", "--limit", "50"]),
  )
  return releases
    .map((release) => release.tagName)
    .filter((tag) => tag.startsWith(TAG_PREFIX))
    .sort()
    .at(-1)
}

const publish = async (dir: string) => {
  const output = `${dir}/${ASSET}`
  if ((await crawl(output)) !== 0) throw new Error("Crawl failed")
  const fresh = await read(output)

  const tag = await latestRelease()
  if (tag) {
    await run("gh", [
      "release",
      "download",
      tag,
      "--pattern",
      ASSET,
      "--dir",
      `${dir}/previous`,
    ])
    const previous = await read(`${dir}/previous/${ASSET}`)
    if (fresh.items.length < previous.items.length * MIN_ITEM_RATIO) {
      throw new Error(
        `Crawled ${fresh.items.length} stories, ${tag} has ${previous.items.length}; not publishing`,
      )
    }
    if (comparable(fresh) === comparable(previous)) {
      console.log(`Unchanged since ${tag}`)
      return
    }
  }

  const next = `${TAG_PREFIX}${fresh.generatedAt.slice(0, 10)}`
  await run("gh", [
    "release",
    "create",
    next,
    output,
    "--title",
    `Story data ${fresh.generatedAt.slice(0, 10)}`,
    "--notes",
    `${fresh.items.length} stories crawled from namu.wiki`,
    "--latest=false",
  ])
  console.log(`Published ${next} (${fresh.items.length} stories)`)
}

const main = async () => {
  // gio trash cannot handle /tmp, so keep scratch space in the XDG cache.
  const cache = `${process.env.XDG_CACHE_HOME ?? `${homedir()}/.cache`}/sefirot`
  await mkdir(cache, { recursive: true })
  const dir = await mkdtemp(`${cache}/publish-`)
  try {
    await publish(dir)
  } finally {
    await run("gio", ["trash", dir])
  }
}

if (import.meta.main) await main()
