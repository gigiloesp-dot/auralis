# Six-class qualification fixture (isolated, not yet qualified)

This is a test extension, not a game update. Retain the old 100-user/180-second loader by default. To reproduce, restore the pinned tuple, apply the storage profile, attribution and optional existing HTTP headers as described in the checkpoint, then apply `patches/six-class-soak-server-diag.patch` to that isolated source. Copy `tests/http-load-real-login` to a new directory and apply `patches/six-class-soak-harness.patch` inside that copy. The harness requires an explicit local flag, fresh ephemeral loopback data and 6–100 clients. Permitted durations are 5–60 seconds for smoke or exactly 30/60 minutes. The real password limiter remains unchanged. Do not edit the copy while running.

Example: `AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_SOAK_TEST=1 AURALIS_LOOP_TAIL_TEST=1 AURALIS_KERNEL_TIMING_TEST=1 AURALIS_TEST_SOURCE=<fixture-source> bash <immutable-harness>/run.sh 12 18000 dispersed`. Raw output stays local. Use `tests/soak-summary.py` for evidence. Activate per-area dispatch/publish timestamps only inside the synthetic test. These are intervals between actual dispatches of the named public area's skill/monster stages, not proof every internal monster or physics step ran. Client age is relative to that dispatch timestamp in the same machine clock, not WAN ping or all render delays.

- Seed uses all six class IDs, class-native level-eligible abilities and several levels across four maps; independent HTTP agents per synthetic client. Combat/movement/saves/chat are ordinary APIs. Save and chat have their own bounded per-client schedules; they do not displace a presence intent.
- Save results use the same receipt applier as game code. The final save is replayed with the same transaction ID to verify no drift; after shutting down the ephemeral server a fresh process opens storage with its normal startup recovery. Compare private aggregate matches over revision/gold/XP/items and position/class. Suppress individual record contents and hashes in Git.
- Confirmed smoke: 12 clients, 18 seconds, all six classes accepted a skill (16 in total), 864 gameplay HTTP 200 without skips, 39 saves and 11 chats on separate schedules. 12/12 replay results and 12/12 reopened records matched. Turn age p99 99 ms from 860 marked replies, 4 without a marker. Measured public area dispatch max gap 121.33 ms after startup, none over 150 ms in those samples. RSS grew during this short smoke (318→405 MiB medians by first/last quartile); **not** a leak conclusion.
- Still required for long acceptance: real party/dungeon/travel/reconnect and representative economy/pickup stress, memory plateau and multiple steady windows, per-area tick/age gates, confirmation on 100 in both crowded and dispersed conditions. The current base covers movement, combat and basic persistence, not all these scenarios. Stage after the short fault investigation; this is neither a 30/60 minute run nor a capacity promise.

## Public-map travel and transport recovery extension

Apply `patches/six-class-travel-reconnect.patch` in the same disposable harness directory **after** `six-class-soak-harness.patch`. Set `AURALIS_SOAK_TRAVEL_TEST=1` in addition to the soak flag and use dispersed mode. The seed discovers one pre-existing safe teleporter crossing out of each of the four regions. Four actors use the normal authenticated travel API, repeat the same transaction, then confirm the new region with a fresh visit. A separate set of four users closes its HTTP agent, sends nothing for 10 s (beyond the nine-second server presence window), and resumes using its existing session and a new connection/visit. Count intentional gaps separately, never erase spontaneous skipped schedules. No enemy/content/travel rules or host changes.

12×28 s local smoke: 4/4 public map crossings committed and visible on the destination; 4/4 replays returned identical results; 4/4 ungraceful 10 s pauses resumed with distinct server presence IDs. 161 intended presence pauses and 12 intended background pauses, logged separately; 1183 actual successful world replies without unintended skipped sends, 55 saves, 14 chats; all six classes accepted a representative skill. 12/12 final save replays and storage reopen checks matched. Marked snapshot age p99 100 ms. This establishes scenario wiring, not 100-player robustness or any long-duration conclusion. Dungeon/party/more representative economy scenarios remain to be covered.

## 30-minute qualification run: 100 local clients and six classes

2026-12-11, 1800.015 s of measured play after normal 100/100 authentications; exact tuple, four public maps with 25 starts each, isolated Linux loopback; server CPUs 4,6, client CPU5. Ordinary entry, independent agents, travel/reconnect and save/chat harness on; no pacing, FIFO, relay, storage or peer-wire candidate. This is not real WAN or Android performance.

- **719,540 successful world replies / 719,835 scheduled active polls**; 295 missed sends waiting on each player's outstanding request, separately **164 intentional** world-poll suspensions around transitions/disconnects. There were 290 misses in the first 3 s, 5 in seconds 3–10, then **715,848/715,848** scheduled active polls served from 10 s onward without skips or replies over 250 ms. Whole-run completed p95 19.96 ms, p99 36.64 ms, worst 2662.68 ms. These timings don't identify a shared hardware or public-network limit.
- 4/4 public-map transfers arrived and exact requests replayed identically; 4/4 ten-second losses recovered with fresh presence IDs. 35,952 saves and 9,988 chats both 100% successful on independent schedules (9 intentional background suspensions). All 100 final save replays matched and 100 stored records matched after the separate process reopened storage, including selected character data, progress, equipment/inventory and revision. Not a power-loss test.
- All six classes accepted skills: warrior 195, archer 102, mage 182, paladin 143, assassin 206, cannoneer 136; 7880 ordinary strikes accepted. Also 95,954 inactive strikes; the run proves the behaviors occurred and networking kept up in this scenario, but not that all characters fought continuously. Add per-window battle/active-hero counts in subsequent test coverage; do not silently count inactive attempts as real combat.
- Marked area-turn snapshot age p99 108 ms/max 478 ms (32 unmarked replies). Public-area dispatch target here is ~100 ms, not an asserted 20–30 Hz simulation. Measured aggregate had 465 intervals over 150 ms across four areas; area max 368 ms incl startup and 346 ms in the final window. Some simulation gaps remain despite smooth HTTP throughput. RSS startup quarter median 637.41 MiB and final quarter median 646.30 MiB, peak 650.16 MiB; no sustained memory rise across the five-minute windows on this run, not proof of no leak elsewhere.

| Minutes | RSS median MiB | Max sampled public-area dispatch gap, ms | Skips in complete 1 s buckets |
|---|---:|---:|---:|
| 0–5 | 636.54 | 368 | 182 |
| 5–10 | 647.91 | 336 | 0 |
| 10–15 | 648.66 | 248 | 0 |
| 15–20 | 648.66 | 220 | 0 |
| 20–25 | 650.16 | 217 | 0 |
| 25–30 | 646.30 | 347 | 0 |

The first clipped second contains 113 more skips (the exact stage total is 295); the fixed-window table excludes clipped boundary buckets. This supported continuing to the 60-minute repeat on the same baseline with separate startup vs steady bins and combat coverage; it did not authorize release, change tick policy, or prove 100-user WAN/crowded/dungeon/party/economy stability.

## 60-minute six-class run: world polling and persistence passed, sustained combat not qualified

2026-12-11, 3600.011 seconds of measured gameplay after ordinary authentication, 100 synthetic users across four maps, CPU 4,6 server / 5 client. Same ordinary-entry tuple, independent agents and travel/reconnect workload as the 30-minute test. Change to harness only: count accepted/inactive combos and skills by class in each five-minute window; no new gameplay actions, flags or delays. No live changes.

- **1,439,498 HTTP 200 / 1,439,836 scheduled active world polls**, 338 skipped, all in first 3 s, plus 164 separate intentional transition/disconnect suspensions. After 3 s: **1,438,636 of 1,438,636** scheduled active polls served without misses or responses over 250 ms. Whole-stage p95 19.59 ms, p99 34.48 ms, max 2467.44 ms, not WAN ping. Response body bytes ~17.78 GB / hour in this dispersed fixture (headers/transport excluded).
- 4/4 public transfers and replayed transaction responses matched, 4/4 intentional 10 s outages resumed with fresh presence IDs. 71,952 independent saves and 19,988 chats, all HTTP 200, nine deliberate background suspensions separate. 100/100 save replays matched and 100/100 records matched after the separate process reopened storage (selected progress/XP, gold, inventory, position, class and revision). No evidence about host crash, disk durability or production backups from this workload.
- Marked area-turn snapshot age p99 105 ms (20 unmarked), max 679 ms. Across the four areas there were 666 dispatch gaps over 150 ms, max 351 ms across the run, up to 327 ms in the second half. Dispatch is the existing roughly 100 ms area cadence, not every internal monster or physics tick. RSS quarter medians 635.18→659.55 MiB, peak 659.55 MiB, last 25 minutes flat in this run; not a universal leak claim.
- Six classes all accepted skills early; across the hour 964 skills and 11,766 ordinary strikes accepted. Crucially, after minute 35 no skills were accepted in any five-minute window, archers had no accepted basic strike after minute 20, and 197,106 strikes total were rejected as inactive. The harness doesn't model routine recovery/potion replenishment and repeated movement back into viable encounters. The counts don't prove which field predicate explains each rejection. This run establishes sustained polling and tested persistence/transfer, **not sustained combat at full intended pressure**.

| Minutes | Accepted basic | Accepted skills | Inactive basic | Median RSS MiB | Max sampled area dispatch gap ms |
|---|---:|---:|---:|---:|---:|
| 0–5 | 2478 | 659 | 14340 | 630.05 | 351 |
| 5–10 | 1366 | 134 | 15919 | 635.18 | 299 |
| 10–15 | 1107 | 77 | 16290 | 645.18 | 215 |
| 15–20 | 1122 | 36 | 16289 | 646.93 | 256 |
| 20–25 | 930 | 37 | 16481 | 646.93 | 243 |
| 25–30 | 797 | 15 | 16678 | 646.93 | 229 |
| 30–35 | 806 | 6 | 16692 | 646.93 | 327 |
| 35–40 | 628 | 0 | 16886 | 659.55 | 233 |
| 40–45 | 638 | 0 | 16883 | 659.55 | 193 |
| 45–50 | 620 | 0 | 16878 | 659.55 | 254 |
| 50–55 | 637 | 0 | 16885 | 659.55 | 183 |
| 55–60 | 637 | 0 | 16885 | 659.55 | 203 |

Next: improve only the synthetic player routine to maintain realistic legal active combat (server-authorized HP/MP recovery, valid targets, ordinary respawn plus routes and per-class coverage). Prove the improved fixture in small sustained tests before another 100-player load. Independently focus any subsequent A/B on verified active-area dispatch bottlenecks. No release package or authority to update live; don't repeat rejected entrance pacing.

## Целевая проверка устойчивого боя (12 игроков × 6 минут)

В предыдущем часе было 4 621 отказ навыка `mana` и 45 001 `safe`. В `fieldSkillRuntime.mjs` последнее возвращается и при безопасной зоне, и при нулевом ОЗ. При `inactive` у обычной атаки есть и другие причины, поэтому не считаем все отказы смертями. Старый клиент стенда не восполнял ману и не возвращался в бой после смерти; это объясняет, почему стабильный опрос не подтверждал устойчивого боя.

Изменён только синтетический клиент: конечный запас обычных зелий, обычная экипировка допустимого уровня, ресурсы из штатных квитанций и ответов сервера, зелья через обычную команду и штатный кулдаун, возрождение через обычное путешествие. Маршрут обратно считается по существующим коллизиям и проходится малыми шагами; цель проверяется по живому снимку. Нет бессмертия, привилегий, движения напрямую через координаты сервера, искусственного ускорения и изменений игрового баланса. Повтор первого принятого запроса каждого вида зелий на аккаунт сверяет ответ и однократное списание.

12 синтетических клиентов, по 2 каждого класса, 4 карты, обычный вход, облачный loopback, тот же исходный сервер. 360,001 с. 17 119 ответов HTTP 200, без пропусков и ответов дольше 250 мс; p95 7,11, p99 13,33, максимум 128,25 мс. Это задержка локального запроса. Подтверждения попаданий дедуплицированы по ID; счётчик показывает попадания от обычных атак и навыков суммарно, не приписывает каждое попадание конкретному навыку.

| Минута | Обычные атаки приняты | Навыки приняты | Подтверждения попаданий |
|---|---:|---:|---:|
| 1 | 298 | 84 | 413 |
| 2 | 366 | 95 | 473 |
| 3 | 401 | 100 | 515 |
| 4 | 417 | 102 | 531 |
| 5 | 410 | 103 | 522 |
| 6 | 383 | 82 | 486 |

Каждую минуту все 6 классов выполнили принятые навыки, обычные атаки и попадания. К финальной минуте навык приняли у обоих представителей четырёх классов, у одного из двух паладинов и у одного из двух ассасинов. Восемь штатных возрождений и восемь подтверждённых возвратов в бой; 70 применений зелий ОЗ и 12 маны, 15 повторов успешного запроса на зелье совпали. 4/4 переходов и повторов транзакций, 4/4 восстановлений связи с новым ID присутствия. 852 фоновых сохранения, 235 сообщений с HTTP 200; 12/12 сохранений, включая ОЗ/ману/зелья, совпали при открытии хранилища повторно. 12 задержек диспетчеризации областей дольше 150 мс, максимум 179,05 мс, возраст снимка p99 101 мс.

Для повтора применить `patches/sustained-six-class.patch` к отдельной копии генератора **после** `soak-combat-window-diagnostics.patch`. На этой копии использовать обычные изолирующие флаги, дополнительно `AURALIS_SOAK_SUSTAIN_TEST=1`; `run.sh 12 360000 dispersed`. Скрипт `tests/check-sustained-coverage.py <локальный-лог> 6` проверяет поминутное покрытие, положительные маршруты восстановления, сохранения и сеть. Часовой прогон не повторяли по указанию владельца; результат на 12 нельзя экстраполировать на 100 активных бойцов.

Для отдельной репетиции восстановления поверх этого применить `patches/soak-synthetic-restore.patch` и добавить `AURALIS_SOAK_SUSTAIN_RESTORE=1`. Контроль 12 × 12 с: отдельная копия файлов 12/12 совпала по размеру и SHA-256, процесс штатно открыл восстановленную копию, 12/12 сохранений совпали. Это не проверка зашифрованного архива рабочего сервера.
