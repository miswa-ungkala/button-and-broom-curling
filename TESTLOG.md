# TESTLOG — BUTTON & BROOM (best-curling-game-20261228-2125)

Node: `~/workspace/makefun/node22/v22.21.1/bin/node` (v22.21.1).
Requirements checked first: deliverables require `bundle` (not
`recording_ids`), repo_url, commit_sha, LICENSE, main.ts — safe to build.

## Headless match test — `node dev/test-match.mjs` (outside entry/)

Plays whole matches through the real rules code (scripted player vs Mira),
plus unit checks. Final run: **ALL PASS**.

- Draw weight (ice-adapted) rests x=33.89, curls y=0.58 m sideways — PASS
- Guard weight stops in the free-guard zone, x=30.53 — PASS
- Featherweight throw hogged and removed — PASS
- Free guard: protected guard restored, offending stone removed — PASS
- Full match seed 20261229: YOU 3–2 MIRA, 4 ends, 64 throws,
  avg slide 4.01 s, winner decided — PASS
- Determinism: two runs identical, digest `9eebf9d7a9a824f7…` — PASS
- 6 seeded matches (1,2,3,4,5,99) all terminate, incl. extra ends — PASS

## Browser screenshots (real renders, headless Chrome 1280×800)

Served with `node serve.ts`, shot states from `shots.json`
(`?shot=cover|aim|takeout|end&seed=1`), converted PNG→JPEG q84:

- `screenshots/1-cover.jpg` 148,329 B sha256 `68a496e4b9597802…`
- `screenshots/2-aim.jpg` 142,591 B sha256 `0780b8b9b68fdff0…`
- `screenshots/3-takeout.jpg` 143,354 B sha256 `d684984e8ef5020e…`
- `screenshots/4-end.jpg` 154,466 B sha256 `8a824a36d8d58d9a…`

Cover reviewed at 1280, 768 and 300 px wide: title, END 3/4, score 4—4,
hammer, stones pips, ice condition, sheet + house + both teams' stones,
brush trail + sweepers, YOU COUNT 1, shot call, weight/sweep meters,
Mira's intent and objective all readable at 768; score/house/trail/count
readable at 300.

## Dossier — `MAKEFUN_OUTPUT_DIR=dev/out1 node entry/main.ts`

- `dossier.json written (840145 bytes)` — under the 1.5 MiB cap
- Two consecutive runs byte-identical (sha256 `3868c272…` before the final
  screenshot retake; final `964c765cc2da9f63…`)
- All game modules parse and load under Node (`render/shots/input/audio`
  imported headlessly: OK)

## Submit-readiness checklist

- [x] Entrypoint `main.ts` authored in this session (not the starter),
      copies `game/` + `screenshots/`, writes dossier via vendored library
- [x] `vendor/makefun-game.ts` byte-identical to kit starter
      (sha256 `dc67187521b24025…` both)
- [x] README with 3 live make.fun badges + bounty link + referral,
      repo name `button-and-broom-curling` assumed — fix badges if Bos
      names the repo differently
- [x] LICENSE (MIT) at root; `.makefun/owner.json` with payout wallet
- [x] Screenshots: 4 JPEG, 1280×800 (long side ≤1280, short ≥480),
      each ≤256 KiB, first by name is the gameplay cover
- [x] `game/` 52,658 bytes, 10 files, no network references, no assets
- [x] Entry separated from dev (`dev/` holds test + raw PNGs, not shipped)
- [!] BINARY WARNING for Bos: the 4 screenshots are JPEG binaries — push
      via git/browser upload only, never through a file API/connector
      (base64 double-encode corrupts them), then verify they render
