#!/usr/bin/env node
// どのディレクトリからでも `ms` で呼べる入口（npm link 済みの場合）。
import { register } from "tsx/esm/api";

register();
await import(new URL("../src/cli/ms.ts", import.meta.url).href);
