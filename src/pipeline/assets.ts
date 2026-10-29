// 素材のハッシュ（キャッシュ付き）とステージング。
import { copyFileSync, existsSync, linkSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, sha256File } from "../spec/load";

const MS_DIR = join(ROOT, ".ms");
const HASH_CACHE = join(MS_DIR, "hash-cache.json");

let cache: Record<string, { size: number; mtimeMs: number; sha256: string }> | null = null;

/** path+size+mtime が変わっていなければ前回のハッシュを再利用する。 */
export async function hashFile(path: string): Promise<string> {
  if (!existsSync(path)) throw new Error(`素材ファイルがありません: ${path}`);
  cache ??= existsSync(HASH_CACHE) ? JSON.parse(readFileSync(HASH_CACHE, "utf8")) : {};
  const st = statSync(path);
  const hit = cache![path];
  if (hit && hit.size === st.size && hit.mtimeMs === st.mtimeMs) return hit.sha256;
  const sha256 = await sha256File(path);
  cache![path] = { size: st.size, mtimeMs: st.mtimeMs, sha256 };
  mkdirSync(MS_DIR, { recursive: true });
  writeFileSync(HASH_CACHE, JSON.stringify(cache, null, 1));
  return sha256;
}

/** 同一ボリュームならハードリンク（容量ゼロ・一瞬）、ダメならコピー。 */
function place(src: string, dest: string) {
  if (existsSync(dest)) return;
  try {
    linkSync(src, dest);
  } catch {
    copyFileSync(src, dest);
  }
}

/** assets（論理名→実パス。ディレクトリ可）を publicDir に並べる。 */
export function stage(assets: Record<string, string>, publicDir: string) {
  mkdirSync(publicDir, { recursive: true });
  for (const [name, src] of Object.entries(assets)) {
    if (statSync(src).isDirectory()) {
      mkdirSync(join(publicDir, name), { recursive: true });
      for (const f of readdirSync(src)) place(join(src, f), join(publicDir, name, f));
    } else {
      place(src, join(publicDir, name));
    }
  }
}

export { MS_DIR };
