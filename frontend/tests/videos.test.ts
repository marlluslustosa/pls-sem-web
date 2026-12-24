import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { help } from '../src/help/content.ts'

it('todo tema da ajuda tem lugar em videos.json, nos dois idiomas', () => {
  const videos = JSON.parse(readFileSync(new URL('../public/videos.json', import.meta.url), 'utf8'))
  expect(Object.keys(videos).sort()).toEqual(Object.keys(help).sort())
  for (const v of Object.values(videos as Record<string, Record<string, unknown>>)) for (const l of ['pt', 'en']) expect(v[l]).toEqual({ title: expect.any(String), url: expect.any(String), duration: expect.any(String) })
})
