#!/usr/bin/env node
// A Pages project rooted at `web` looks for `web/functions`. A project rooted
// at the repository root uses the canonical `functions/`. This copies the
// canonical tree into `web/` at build time so either root setting deploys the
// same relay.
import { cpSync, existsSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const source = join(root, 'functions')
const target = join(root, 'web', 'functions')
if (!existsSync(source)) {
  console.error('copy-functions: functions/ is missing')
  process.exit(1)
}
rmSync(target, { recursive: true, force: true })
cpSync(source, target, { recursive: true })
console.log(`copy-functions: ${source} -> ${target}`)
