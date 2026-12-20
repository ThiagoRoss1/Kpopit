import fs from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'
import { loadNotice, loadPost } from '../src/utils/markdown.ts'

// content/blog/*.md?post and content/notices/*.md?notice → the rendered file as a module: marked runs
// here at build time and never ships to the browser. A picture on a site path must exist in public/.
export function markdownPosts(): Plugin {
  let imageOrigin: string | undefined
  let publicDir = ''
  return {
    name: 'kpopit-markdown-posts',
    configResolved(config) {
      imageOrigin = config.env.VITE_IMAGE_BUCKET_URL || undefined
      publicDir = config.publicDir
    },
    load(id) {
      const [file, query] = id.split('?')
      if ((query !== 'post' && query !== 'notice') || !file.endsWith('.md')) return
      this.addWatchFile(file)
      const load = query === 'post' ? loadPost : loadNotice
      const entry = load(file, fs.readFileSync(file, 'utf8'), { imageOrigin })
      const { image } = entry
      // A cdn: image without a bucket URL (tests) stays a bucket path; only site images must exist.
      if (image?.startsWith('/') && !image.startsWith('/images/') && !fs.existsSync(path.join(publicDir, image))) {
        this.error(`${path.basename(file)}: image ${image} is not in public/`)
      }
      return `export default ${JSON.stringify(entry)}`
    },
  }
}
