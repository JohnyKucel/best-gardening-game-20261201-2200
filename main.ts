import { buildDossier } from "./vendor/makefun-game.ts";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const DOSSIER_MAX = 1572864;

function fail(message: string): never {
  throw new Error(message);
}

function main(): void {
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  if (!outDir.startsWith("/")) fail("MAKEFUN_OUTPUT_DIR must be an absolute path");
  const root = join(fileURLToPath(import.meta.url), "..");
  const gameSrc = join(root, "game");
  const shotsSrc = join(root, "screenshots");
  if (!existsSync(gameSrc)) fail("game/ directory missing in repository root");
  if (!existsSync(shotsSrc)) fail("screenshots/ directory missing in repository root");

  rmSync(outDir, { recursive: true, force: true });
  mkdirSync(join(outDir, "game"), { recursive: true });
  mkdirSync(join(outDir, "screenshots"), { recursive: true });

  cpSync(gameSrc, join(outDir, "game"), { recursive: true });
  cpSync(shotsSrc, join(outDir, "screenshots"), { recursive: true });

  const dossier = buildDossier(outDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  if (dossier.length > DOSSIER_MAX) {
    fail(`dossier.json is ${dossier.length} bytes, over the 1572864 byte cap`);
  }
  writeFileSync(join(outDir, "dossier.json"), dossier);

  const written = readFileSync(join(outDir, "dossier.json"));
  if (!written.equals(dossier)) fail("dossier.json on disk differs from buildDossier output");
  const parsed = JSON.parse(written.toString("utf8")) as { schema?: unknown };
  if (parsed.schema !== "makefun/dossier/v1") fail("dossier.json schema is not makefun/dossier/v1");

  const shotNames = readdirSync(join(outDir, "screenshots")).sort();
  if (shotNames.length < 3 || shotNames.length > 4) fail(`expected 3-4 screenshots, found ${shotNames.length}`);
  const gameIndex = readFileSync(join(outDir, "game", "index.html"), "utf8");
  if (!gameIndex.includes("game.js")) fail("game/index.html does not load game.js");
  console.log(`wrote ${outDir}: ${shotNames.length} screenshots, dossier ${dossier.length} bytes`);
}

main();
