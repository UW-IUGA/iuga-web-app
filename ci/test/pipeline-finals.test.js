// The production pipeline opens the finals sale on a default build, for the approved window.
//
// Run: node --test ci/test/*.test.js

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const prod = readFileSync(path.join(__dirname, '..', '..', 'prod.jenkinsfile'), 'utf8')

test('a default production build opens finals checkout until Dec 10 at noon Pacific', () => {
    assert.match(prod, /booleanParam\(name: 'OPEN_FINALS_CHECKOUT', defaultValue: true,/)
    assert.match(prod, /def prodFinalsOpensAt = '2026-12-04T00:00:00-08:00'/)
    assert.match(prod, /def prodFinalsClosesAt = '2026-12-10T12:00:00-08:00'/)
    assert.match(prod, /SHOP_FINALS_OPENS_AT = "\$\{params\.SHOP_FINALS_OPENS_AT \?: prodFinalsOpensAt\}"/)
    assert.match(prod, /SHOP_FINALS_CLOSES_AT = "\$\{params\.SHOP_FINALS_CLOSES_AT \?: prodFinalsClosesAt\}"/)
})

test('production checkout stays closed only when an operator unchecks it', () => {
    assert.match(prod, /shopManualCheckout: params\.OPEN_FINALS_CHECKOUT != false/)
})
