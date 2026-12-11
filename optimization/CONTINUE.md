# Auralis — точка продолжения оптимизации

Ветка optimization/auralis-performance. Не предназначена для запуска или деплоя. Рабочий сервер, main и codex/auralis-stable-alpha не менять. Утверждённое правило: после значительного изменения или перед релизом проверять производительность и функциональную эквивалентность. После успешного этапа сохранять только проверенный исходный diff, тест, короткие цифры и следующий шаг. Не добавлять архивы, ассеты, временные файлы, кэш, большие логи, снимки аккаунтов или секреты.

**Сервер.** Воркеры подтвердили передачу игрока между областями, открытый бой в отряде, отдельные посещения подземелий и штатный PvP, включая реальные сбои. Динамический журнал воспроизвёл снаряд, комбо и длительный яд без пропусков или дублей; асинхронная запись группами прошла два аварийных сценария. Штатный HTTP пока подтверждён только в режиме наблюдения: журнал попыток не является точкой принятия команды. Многоядерный боевой сервер не готов и не выложен.

**Нагрузка.** Компактные полные снимки и числовые ключи коллизий оставлены за выключенными флагами. Стабильность на 100 пока не подтверждена; 200/500/1000 не запускались. Последние сопоставимые цифры и ограничения — в PERF_RESULTS.md. Переносимый генератор со штатным входом прошёл проверку на 10; нужно сравнение на 100 и разбор пауз игрового цикла отдельно от сетевого RTT.

**Клиент.** Земля и буферы прошли пиксельные и ресурсные проверки, в браузерном стенде разбиение фонового построения уменьшило число длинных шагов. В испытанных маршрутах камера не увидела пустых чанков, но снаружи её области чаще понадобилась синхронная подгрузка. Физические Android 30/60 FPS пока не измерены.

**Граница работ по монстрам и боссам.** Старые модели, спрайты и индивидуальные анимации вскоре будут заменены; не тратить на них ресурсы и ничего в них не менять. Оптимизировать универсальные ИИ, движение, цели, коллизии, симуляцию, серверный такт и сетевую синхронизацию, без допущений о текущем наборе арта. Сохранять количество существ, поведение, характеристики, механики, видимый мир и графику. Специфические атаки в тестах — примеры для проверки, не исключения в рабочей архитектуре.

## Восстановление

1. Сначала открыть последний commit этой ветки и этот файл. Локальные версии рабочего сервера не копировать и не запускать.
2. Online тестовая база отличается от дерева игры в Git. Из пользовательского хранилища взять авторизованную проверенную исходную копию (без данных игроков): Auralis_Approved_Test_Source.zip SHA256 360aa12de757a69abbc0da999611b7df9aaedd989d21839b77e49f7dcbe147ff. Для проверки tuple в точности: Auralis_Tuple_Combined_Test_Source.zip SHA256 6b826546ad56c81f2aaa23f45d69699e77d368302c485915bbd9ed05bcf5a713. Архивов в Git нет.
3. patches/ — исходные diff проверенных этапов для спорных мест и точного повторного применения к указанному локальному проекту. Не накладывать их второй раз на готовый checkpoint. worker/ содержит отдельные изменения для специальных синтетических пилотов, некоторые меняют одни и те же функции; не накладывать их вместе как готовый сервер.
4. Следующее: разложить задержки игрового цикла на подготовку областей, навыки и монстров; независимо проверить ротацию durable-журнала и склейку авторизованных событий. Для нагрузки оставить общий барьер: независимые такты прошли восстановление, но проиграли ему по задержкам. Не переносить на рабочий сервер.

## Проверенный запуск восстановления и PvP-контроль

В этой ветке есть resume-checkpoint.sh: он проверяет контрольную сумму архивной исходной копии и каждого файла, требует новый каталог и не запускает сервер.

Для синтетического теста двух активных областей из этого checkpoint используется tests/two-area-pvp.mjs. Задайте AURALIS_PVP_TWO_AREA_TEST=1 и AURALIS_FIXTURE_SOURCE равным пути к изолированному восстановленному исходнику. Команды и имена синтетические; проверочные данные входа создаются заново в памяти. Тест использует временное хранилище, без target в сети. Чужие цели не начислили квитанции. После аварии одного воркера второй закончил бой, обе жертвы сохранились с 0 ОЗ, оба виновника с −2345 PK и ровно одной квитанцией каждый. Это не готовность переносить всё PvP на живые воркеры.


## Совместный тест открытой и личной областей

Из контрольного исходника серверной сборки с уже применёнными spatial-actors.patch и combined-long.patch (Node 24.24/Linux): `AURALIS_WORKER_COMPOSED_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/composed-combat/run.sh`. Скрипт применяет воркерные патчи только к двум временным копиям исходников, генерирует проверочные данные входа и удаляет временный каталог. Один координатор, открытая группа и отдельная личная комната выполняют штатные сценарии; при сбоях до журнала, после его записи и после записи только одного файла учётных записей состояние сравнивается с синхронной реализацией. Это не готовая многоядерная сборка.

## Очередь ударов и отложенные эффекты

Из того же контрольного исходника: `AURALIS_WORKER_AUTHORED_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/authored-combat/run.sh`. Проверены штатные событийный снаряд, три удара, тики яда, расход маны и восстановление после аварии посреди эффекта. Ограничение: повтор проигрывает зафиксированную тестовую последовательность, а холодный старт только из AccountStore теряет активный яд на монстре. Следующая проверка — запись и повтор событий, фактически принятых во время прогона, вместо готового списка.

## Тест времени жизни чанков

`tests/terrain-lifetime.cjs` берёт две явно указанные игровые папки через AURALIS_TERRAIN_BASE и AURALIS_TERRAIN_CANDIDATE, существующие ресурсы через AURALIS_ASSET_ROOT, Chromium через AURALIS_CHROMIUM; AURALIS_PLAYWRIGHT_MODULE можно указать, если Playwright не установлен рядом. Стенд открывает только локальную тестовую страницу, не игровой сервер. Рекомендуется сравнивать таким же способом после изменений подгрузки. Утечка всей игры и физический Android этим тестом не исключаются.

## Динамический журнал команд: следующая ступень

`AURALIS_WORKER_DYNAMIC_AUTHORED_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/authored-journal/run.sh`. Этот пилот заменил заранее заполненный список на фактически принятые команды. Следующий допуск: подключить похожий журнал к изолированному реальному сетевому пути, проверять динамику нескольких областей и ротацию/компактизацию, не добавлять fsync на каждый игровой такт без замера. Текущий протокол тестовый, не готов к рабочей нагрузке. Идёт отдельная 180-секундная пара тестов числовых ключей индекса коллизий на 100 игроках; сам кандидат ещё не подтверждён.

## Срезы предварительной подгрузки земли

`patches/client-terrain-prefetch-slices.patch` применять к интегрированному игровому исходнику tuple до прогона; dry-run прямого и обратного применения проверен. `tests/terrain-prefetch.cjs` принимает те же пять переменных, что terrain-lifetime. Патч делит только фоновое построение: базовый растр, детали и регистрация текстуры. Синхронный путь к видимому чанку не меняет порядок рисования. Следующее: проверить маршрут через границу активной области с обычным бюджетом кадров, вход и телепорт, затем на физическом Android.

## Настоящий HTTP-маршрут, наблюдение без авторитета

`AURALIS_HTTP_SHADOW_HARNESS=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/http-combat-shadow/run.sh` (тот же Node/исходник). Патч только внутри временной копии стенда; режим наблюдения не предназначен для подключения к игре. Он пишет ограниченный журнал **попыток**, не принятых результатов; неподтверждённое слово «восстановление» к этому шлюзу не применять. Основной архитектурный допуск: решение о приёме, публикация боевых результатов, fencing эпохи и подтверждение клиенту должны иметь общий протокол устойчивого завершения. Сначала измерить группировку записей и обратное давление; не ставить fsync на каждый вход/кадр в рабочем процессе.

## Числовые ключи индекса коллизий

`patches/collision-packed-keys.patch` к тому же tuple исходнику; флаг AURALIS_COLLISION_PACKED_KEYS по умолчанию выключен. Для микропробы запустить `AURALIS_COLLISION_SOURCE=/path/to/isolated/source node tests/collision-packed.mjs` после применения патча. Первая парная проба 180 с на 100 пройдена без HTTP-ошибок, но с пропусками, поэтому ни стабильность, ни выбор кандидата не объявлены. Обратная пара завершена: p99 улучшился снова, но p95 и число пропусков не улучшились. Не включать кандидат по умолчанию и не переходить к 200 до устойчивой вместимости. `tests/terrain-camera.cjs` с теми же параметрами, что terrain-prefetch, добавляет маршруты камеры и телепорты.

## Нагрузка через штатный вход синтетических аккаунтов

`AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_TEST_SOURCE=/path/to/tuple/source bash tests/http-load-real-login/run.sh 10 10000 dispersed`. Стенд поднимает только временный локальный сервер, создаёт синтетические записи через штатный AccountStore, авторизуется обычным HTTP-входом, не внедряет готовые сессии и удаляет базу после прогона. Пинование по умолчанию: сервер 7, клиент 8; можно задать другие доступные ядра через AURALIS_SERVER_DIAG_CPU и AURALIS_CLIENT_DIAG_CPU. Максимум стенда — 100, до допуска дальше не повышать.

## Сгруппированная запись боевых команд

`AURALIS_GROUP_INPUT_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/group-combat-journal/run.sh`. Этот пилот сравнивает одну и две команды на асинхронную запись с подтверждением после fsync, использует контролируемую очередь и штатную симуляцию. Не подменяет сетевой обработчик и не разрешает включение в работающей игре. Следующее: объединить вход, ротацию с контрольной точкой и отправку ответа; нагрузку измерять отдельно от текущего лидирующего индекса.

## Смена файлов боевого журнала

`AURALIS_GROUP_ROTATION_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/rotating-combat-journal/run.sh`. У пилота три сохранённых сегмента; закрытые сегменты нельзя удалять. Не переносить это как бесконечную ротацию: штатный checkpoint ещё не хранит действующие умения и эффекты. Следующая работа — явная сериализация состояния таймеров или длинный устойчивый replay со строгими правилами контрольной точки, затем общая граница приёма в HTTP/симуляции.

Генератор настоящего входа запускает локальные аккаунты партиями не более 15 раз за 61 с, в соответствии с неизменённым ограничителем игры. Для 100 подготовка занимает около шести минут вне замеряемого интервала. Не выключать и не обходить ограничитель, если сначала видны только 15 успешных входов.

Для раздельных замеров: временно применить `patches/diagnostic-clock-timing.patch`, задать AURALIS_CLOCK_TIMING_TEST=1 и использовать только штатный локальный генератор. Суммарные окна CLOCK_DIAG печатаются раз в секунду, без данных аккаунтов; не коммитить необработанный вывод. Замеры самого инструментария не смешивать с неинструментированным A/B.

## Приоритет после профилирования ста клиентов

100 синтетических клиентов прошли штатный вход, но не критерий плавной работы. Следующий кандидат — только широкая выборка игроков возле монстров во время такта; точное круглое сравнение, порядок, обновление всех подходящих монстров, агро и урон остаются штатными. `patches/monster-activation-candidate.patch` и `AURALIS_MONSTER_TEST_SOURCE=/path/to/isolated/source node tests/monster-activation.mjs`, флаг AURALIS_MONSTER_ACTIVATION_GRID по умолчанию выключен. При 100 со штатным входом кандидат не прошёл: хвост и пропуски выросли, хотя отдельные фазы быстрее. Флаг не включать. Следующая альтернатива — убрать лишние выделения памяти при пересборке индекса сетевых снимков, сохранив порядок и радиус. `tests/clock-stage-summary.py` печатает сводку из локального тестового вывода; не коммитить входной лог. Переход на 200 запрещён до подтверждения стабильных 100.

## Снимок активного яда

`AURALIS_EFFECT_CHECKPOINT_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/effect-checkpoint/run.sh`. Проверен один исходящий яд без проигрывания закрытого префикса, включая восстановление привязки владельца, цели и списка участников урона. Старые сегменты не удалять. Для полного снимка отдельно нужны нативные очереди комбо/снарядов (сейчас содержат функции-замыкания), входящие эффекты, генерации/поведение монстров, присутствие и авторитет области. Стабильность нагрузки этот тест не измеряет.

## Снимок одного летящего выстрела

`AURALIS_PROJECTILE_CHECKPOINT_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/projectile-checkpoint/run.sh`. У одного штатного базового выстрела лучника проверено восстановление привязки и полёта в отдельном воркере без повтора команды. Используется сохранённый результат броска и повторная привязка узкого нативного обработчика; общее восстановление функций умений и долговременная дедупликация завершившегося попадания здесь не проверены. Старые сегменты сохранять.

## Сетевой индекс без объекта на каждую запись

`patches/snapshot-index-offsets.patch` и `AURALIS_SNAPSHOT_TEST_SOURCE=/path/to/isolated/source node tests/snapshot-index-offsets.mjs`. Новый индекс хранит целочисленные смещения в общем массиве акторов, затем восстанавливает прежний порядок выдачи. Не меняет видимый радиус, ИИ, моделей и правила симуляции. Флаг AURALIS_SNAPSHOT_INDEX_OFFSETS выключен по умолчанию. Парный запуск: `AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_TEST_SOURCE=/path/to/isolated/source bash tests/http-load-real-login/pair.sh offset 100 45000`; `base` разворачивает порядок. Оба изолированных сервера сначала штатно авторизуют своих синтетических клиентов, затем меряются по очереди. Повтор из верифицированной исходной копии после сброса завершён: новый индекс ухудшил p95/p99 и пропуски на 100, флаг остаётся выключенным. Следующий шаг — диагностировать синхронные пики в обновлении монстров более узкими счётчиками и ограничить лишнюю работу без изменения порядка такта, поведения и радиуса. Не переходить к 200.

## Снимок отложенных ударов одного комбо

`AURALIS_COMBO_CHECKPOINT_TEST=1 AURALIS_FIXTURE_SOURCE=/path/to/isolated/source sh tests/combo-checkpoint/run.sh`. У одного штатного тройного комбо проверены восстановление двух оставшихся ударов, отсутствие повтора первого удара и расхода маны, и сохранение факта прерывания. Проверка поколения цели выполняется только тестовым ограждением, не добавлена в рабочую механику. Это пример для будущего общего формата событий, не универсальная реализация.

## Проверка радиуса без приближения на границе

`patches/monster-range-disk-candidate.patch`, по умолчанию выключено (AURALIS_SQUARED_MONSTER_DISK). На ограниченных игровых радиусах квадраты используются только вдали от границы; точное сравнение с исходной формулой остаётся у границы, для малых и особых значений. Тесты: `AURALIS_DISK_TEST_SOURCE=/path/to/isolated/source node tests/monster-range-disk.mjs`, `AURALIS_MONSTER_TEST_SOURCE=/path/to/isolated/source node tests/monster-range-battle.mjs`. Патч не привязан к виду монстра, не меняет размеры области, точный радиус, ИИ или данные. Кандидат в отдельном эксперименте, не включать в нагрузочный тест offsets без отдельного контроля.

## Сэмплирование CPU по функциям

Тот же изолированный генератор с `AURALIS_CPU_SAMPLE=1` перед bash tests/http-load-real-login/run.sh запускает только локального тестового потомка и записывает сводку CPU_SUMMARY за измеряемый интервал. Клиенты входят штатно; диагностический интерфейс инспектора не слушает порт. Большой контроль на 100 завершён. Следующее: уменьшить повторное декодирование записей аккаунтов в одном неизменяемом запросе либо построение данных коллизий; сохранять актуальность записи, порядок боевых событий и точные геометрические проверки. Не смешивать профиль с чистым A/B; учитывать стоимость пуска инспектора и GC. Не включать в рабочем сервере.

## Диапазон чанков для проверки проходимости

Кандидат в `patches/walk-bounds-candidate.patch`, только в изолированном tuple исходнике, флаг `AURALIS_WALK_BOUNDS_TEST` выключен по умолчанию. `AURALIS_TEST_SOURCE=/path/to/source node tests/walk-bounds-parity.mjs`: 123 430 сравнений на 4 картах и в 17 подземельях, совпали результаты и контрольный порядок чанк-запросов. Парный тест: `AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_PAIR_CANDIDATE=walk-bounds AURALIS_TEST_SOURCE=/path/to/source bash tests/http-load-real-login/pair.sh base 100 45000`. В отчёте стенда историческое имя offset означает тестируемый кандидат, а не индекс сетевых снимков. Не считать кандидат принятым по микротесту. Собрать чистую пару и сравнить p95/p99, выбросы и пропуски; если улучшение воспроизводимо, провести обратную пару и длительный повтор. До допуска на 100 не запускать 200. Не изменять рабочий сервер.

## Снять лишнее чтение записей вне каравана

После сброса первый длинный вывод утерян, исходник walk-bounds восстановлен по SHA256 и чистая пара заново запущена. Диагностика `patches/account-read-diagnostics.patch` разрешена только временным localhost-стендом (`AURALIS_ACCOUNT_READ_DIAG=1`); публикует только счётчики и номера строк, без содержимого. На 10 все 49 сэмплов повторного разбора в рамках запроса пришлись на `partyCaravanRuntime.inspect → desk.lookup → accounts.slots`. Кандидат `patches/caravan-lookup-candidate.patch` пропускает lookup при заведомом отсутствии сессии каравана в подходящей области. Активный караван всё ещё проходит штатный просмотр аккаунта и регистрации. `AURALIS_TEST_SOURCE=/path/to/source node tests/caravan-lookup-parity.mjs`: 46 ответов и 16 действий совпали, настоящая ветка делает те же 37 обращений к столу, нерелевантная 0 вместо 24. Парный чистый запуск: `AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_PAIR_CANDIDATE=caravan-lookup AURALIS_TEST_SOURCE=/path/to/source bash tests/http-load-real-login/pair.sh base 100 45000`. Кандидат по умолчанию выключен; перед длительными запусками требовать подтверждённое улучшение на 100. Данные и журнал сохраняются штатно.

## Допуск каравана: первая чистая пара на 100 завершена

После сброса синтетические данные заново созданы; обе группы по 100 вошли штатно. Очередь измерения: сначала контроль, затем кандидат. У каравана ниже p95/p99/максимум и пропуски; ноль HTTP-ошибок, но 264 пропуска и пик 1,49 с означают, что стабильные 100 ещё не подтверждены. Следующий шаг: чистая обратная пара (аргумент `offset` запускает кандидата первым) с `100 180000` и выключенной диагностикой; при возможности отдельно сгруппированный сценарий на одном участке. Финальный вывод и коммит сохранять **в том же запуске**, поскольку переход между запусками обнуляет облачную рабочую папку. Не менять файлы запуска, пока их читает уже запущенный bash; для параллельной подготовки делать отдельную копию. Длинный замер геометрии без валидного итога, кандидат оставлен выключенным. Не считать эти результаты задержкой через интернет.

## Проверки полного каравана и холодного входа

`AURALIS_TEST_SOURCE=/path/to/source node tests/caravan-live-parity.mjs`: после применения caravan-lookup-candidate.patch проверяет штатный стол и сервис в обоих маршрутах по заранее заданным состояниям и часам, не использует рабочие данные. `AURALIS_TEST_SOURCE=/path/to/source node tests/prewarm-authority-parity.mjs`: штатное ленивое построение, последовательная и воркерная подготовка сравниваются по всем 9778 актёрам; отдельно проверены семь искусственно сохранённых таймеров мировых боссов. Ничего не меняется в игровом контенте.
`AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_TEST_SOURCE=/path/to/source AURALIS_SERVER_DIAG_CPU=1,2 AURALIS_CLIENT_DIAG_CPU=3 bash tests/http-load-real-login/cold-prewarm.sh` (только изолированный fixture): cold A/B/B/B/B/A, 4 клиента, по одному первому presence на карту. В этой среде последовательная предзагрузка оставляла более быстрый первый вход, но увеличивала время до начала прослушивания. Не включать на рабочем компьютере без разрешения и измерения RAM; тест не связан с цензом стабильности 100. Очередной длительный парный тест каравана запускается без предзагрузки и без CPU-инструмента.

## Длительный обратный тест: кандидат не принят

Две половины по 180 с и 100 штатных виртуальных клиентов завершены в одном облачном запуске. В обратном порядке выигрыш подтверждён только по медиане, но p95, p99, максимум и пропуски хуже. Флаг AURALIS_CARAVAN_LOOKUP_TEST остаётся выключенным. К следующему этапу использовать штатный вариант, настройку предзагрузки тоже не включать в чистой базе. Не переходить к 200. Для локализации редких пиков: AURALIS_LOOP_TAIL_TEST=1 AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_TEST_SOURCE=/path/to/source bash tests/http-load-real-login/run.sh 100 90000 dispersed; затем python3 tests/http-load-real-login/server-loop-summary.py path/to/local-log. Изолированная диагностическая нагрузка, не чистый A/B. Сравнить большие паузы цикла, сборку мусора и общую временную шкалу клиентских пропусков. Совпадение окон не доказывает конкретную их причину. Логи только локально; в Git только короткая сводка.

## Сравнение временных окон задержек

После проверки шкалы запустить отдельно диагностический build: `patches/diagnostic-clock-timing.patch` и `patches/diagnostic-tail-spans.patch` к чистой восстановленной копии. Флаги только для локального синтетического теста: AURALIS_LOOP_TAIL_TEST=1 AURALIS_CLOCK_TIMING_TEST=1 AURALIS_TAIL_SPANS_TEST=1 AURALIS_SYNTHETIC_HTTP_LOAD=1. `tests/http-load-real-login/server-phase-summary.py` сравнивает секундные окна цикла с максимальными фазами симуляции, промахами кэша чанков, синхронной записью аккаунта и формированием JSON. Совпадение по времени — зацепка, не доказанная причина. Снимать диагностический профиль отдельно от чистых замеров, рабочую сборку не менять. Никогда не загружать сырые трассы или данные аккаунтов.

## Очередь первого входа: следующий измеряемый шаг

Два штатных теста на 100 показали сосредоточение пропусков в первых 2–3 секундах одновременного входа. На других секундах остаются хвосты; сохранять отличия между входом и устойчивой нагрузкой. Цикл/GC и три синхронные операции по отдельности не объясняют запросы порядка 2 с. Узкий следующий тест — разложение HTTP: к проверенной чистой копии добавить только `patches/diagnostic-http-path.patch`, затем `AURALIS_SYNTHETIC_HTTP_LOAD=1 AURALIS_LOOP_TAIL_TEST=1 AURALIS_HTTP_PATH_TEST=1 AURALIS_TEST_SOURCE=/path/to/source bash tests/http-load-real-login/run.sh 100 90000 dispersed`. Отчёт `tests/http-load-real-login/http-path-summary.py`. Две метки только в локальном диагностическом ответе: вход в серверный callback и подготовка заголовков; они не открывают новый порт или обработчик. Следить за ожиданием клиентского сокета, промежутком до callback (включает планирование, не чистый сетевой RTT), обработчиком, возвратом заголовков, чтением тела и декодированием. Не переносить это на интернет, не сохранять сырые логи или заголовки тестовых запросов. Пока не менять симуляцию, записи или частоту обновлений; выбрать узкую правку после измерения. 200 не запускать.

## Диагностическое разнесение первой волны

В синтетическом генераторе AURALIS_JOIN_WAVE_MS=2000 разносит только первые игровые запросы 100 уже штатно вошедших персонажей на две секунды вместо обычных 250 мс; последующий интервал каждого клиента остаётся 250 мс. Это тест формы нагрузки, не игровой патч и не обход лимита входа. У волны разного размера разное число запланированных обновлений в самом начале: сравнивать доли, первые окна и отдельно время после 10 с. Не выдавать это за улучшение серверной мощности. Обе нагрузки запускать последовательно на одинаковых ядрах.

## Интервал до обработчика: метки TCP

100-клиентский замер показывает очередь до серверного callback, а не долгое выполнение самых медленных запросов в нём. Двухсекундная форма входной волны полезна как эксперимент, но не удаляет саму паузу и не правит игру. Для разделения транспорта и обработки выполнить новый локальный замер с патчами `diagnostic-http-path.patch` и затем `diagnostic-tcp-accept.patch`. С теми же AURALIS_HTTP_PATH_TEST=1 и AURALIS_LOOP_TAIL_TEST=1 отчёт показывает повторно использованные соединения, передачу тела запроса операционной системе (это не гарантия доставки), TCP connect и приём новой связи сервером. Если большая задержка возникает на reused после ранней передачи, новый handshake не объясняет её. Сравнить с задержкой цикла и не делать вывод о причине без отдельного контроля. К 200 не переходить.

## Счётчики среды для следующего диагностического замера

К флагам AURALIS_LOOP_TAIL_TEST=1 и AURALIS_HTTP_PATH_TEST=1 можно добавить AURALIS_KERNEL_TIMING_TEST=1 только в эфемерном Linux-стенде. Раз в секунду выводятся разности счётчиков главного потока (фактическая работа и ожидание runnable-потока) и выбранные общие счётчики TCP сетевого пространства. Недоступные поля отсутствуют, а не считаются нулями. Эти значения не привязаны к отдельному сокету и не доказывают причину ожидания; точные значения и семантика см. в [документации Linux о планировщике](https://docs.kernel.org/6.6/scheduler/sched-stats.html) и [счётчиках TCP](https://docs.kernel.org/networking/snmp_counter.html). Никогда не загружать сырые трассы.

## Сравнение доступных ядер и проверка уже открытых соединений

Обычная нагрузка 100 × 90 с подтверждает задержку в серверном callback принятия новых TCP-сокетов. Второй по порядку проход с AURALIS_SERVER_DIAG_CPU=4,6 вместо 4, клиент оставался на 5, дал меньше пропусков и меньшие хвосты, но не стабильность; порядок и результат надо перепроверять. Это расширение affinity тестового процесса, а не многоядерный игровой цикл, не каналы и не изменение конфигурации Windows.

Следующий узкий контроль: включить AURALIS_PREOPEN_HTTP_TEST=1 вместе с HTTP_PATH/LOOP_TAIL/KERNEL_TIMING во временном режиме на 100 штатных клиентах. Опция заранее создаёт в локальном HTTP-агенте свободные сокеты через read-only проверку тех же уже авторизованных синтетических сессий; вход в мир и ход боя не подменяются. Сравнить с той же нагрузкой без предварительных сокетов, желательно в обратном порядке (сначала preopen), на одном разрешённом серверном ядре, только по отдельности. Если тот же хвост останется на reused, переносить работу на серверные такты/планировщик; если исчезнет, отдельно искать совместимую с реальной архитектурой правку, не включать диагностический preopen в рабочей версии. Пробу без игры можно повторить AURALIS_LOCAL_TRANSPORT_TEST=1 AURALIS_TOY_SERVER_CPU=4 taskset -c 5 node tests/http-load-real-login/local-transport-control.cjs, но она не подтверждает вместимость игры. Не переходить к 200.

## Отделение приёма соединений от игрового процесса

Чистое сравнение preopen/normal, 100 × 90 с, на одном разрешённом серверном ядре подтвердило, что заранее готовые соединения уменьшили редкий стартовый хвост, но не удалили все задержки. Это диагностический контроль, не функция игры. Следующий ограниченный эксперимент: тестовый локальный relay принимает фронтовые соединения отдельно, заранее открывает upstream-пул только штатными анонимными /api/session с ожидаемым 401, и передаёт обычный HTTP в игровой процесс. Код вызывается лишь AURALIS_HTTP_RELAY_TEST=1 в эфемерном run.sh, слушает 127.0.0.1:0, фиксированный локальный upstream, не доверяет подложным данным прокси или внешней авторизации. Не деплоить.

Для проверки 100×90 использовать обе диагностические правки до TCP, как выше; флаги AURALIS_HTTP_PATH_TEST=1 AURALIS_LOOP_TAIL_TEST=1 AURALIS_KERNEL_TIMING_TEST=1. Сравнить последовательно (сначала relay) при равном суммарном бюджете CPU: сервер4+relay6, затем контроль сервер4,6 без relay; клиент5 в обоих, одинаковая 250 мс волна. Для обеих половин выключить клиентское AURALIS_PREOPEN_HTTP_TEST. Следить отдельными счётчиками за фронтовыми и backend-сокетами; relayBackendReused относится к backend, а стандартное reused — к фронту. Если дополнительно оцениваешь совместный RAM или CPU, учитывать оба процесса. Цель не каналы; стабильность 100 и переход на 200 пока не подтверждены.

## Продолжение после проверки отдельного приёма

Отдельный relay отклонён: меньше стартовый максимум, но p99 выше и появляются пропуски после 10 с; сохранена контрольная утилита только для изоляции причин. Индекс с инкрементальным обновлением и повторное использование кортежей тоже не принимать по микротестам. Не включать эти варианты в игровой запуск. Следующая рабочая проверка: прямой сервер на двух разрешённых ядрах, 100 сложенных в одной области штатных синтетических клиентов, с разметкой фаз такта и по возможности сохранений/сборки мусора. Это отдельная проверка скученной боевой нагрузки, а не сопоставимый A/B с распределённым удачным прогоном. Проверять, что есть реальные обычные удары, навыки и сохранения, прежде чем оценивать фазу. Затем выбери одно измеряемое узкое место циклов, по-прежнему не меняя правила. Каналы и переход на 200 пока не начинаем.

## Внешние архитектуры и два независимых кандидата

[SERVER_ARCHITECTURE_REVIEW.md](SERVER_ARCHITECTURE_REVIEW.md) сравнивает TrinityCore, AzerothCore, Colyseus и Nakama с нашим исходником. Чужой код не переносился. Следующие две проверки независимы, патчи не смешивать при A/B:

- `patches/field-target-selection-once.patch`: AURALIS_EXACT_TARGET_ONCE_TEST=1 только в изоляции. Прежняя точная формула расстояния, условие обнаружения, порядок и приоритет угрозы. Микротест на 100 кандидатах сокращает вычисления 298→100, но общий такт и сетевой хвост пока не доказали выигрыш. `AURALIS_MONSTER_TEST_SOURCE=/path/to/source node tests/closest-target-parity.mjs`, затем `tests/closest-target-cost.mjs`. Флаг выключен.
- `patches/join-preparation-lane.patch`: оригинальная ограниченная FIFO подготовка первого presence после авторизации, не копия Nakama/Colyseus. Флаг AURALIS_JOIN_PREP_TEST=1 доступен только на эпизодическом loopback-стенде. `AURALIS_TEST_SOURCE=/path/to/source node tests/join-preparation-lane-parity.mjs`. Для новой волны сравнить задержку уже играющих с задержкой входящих, отдельно учесть очередь и ошибки. После пропуска из очереди игровые операции, правила и запись те же; никаких обещаний до A/B. Ретрай при полном резерве требует отдельной проверки перед внедрением.

## Кучный бой: первый полный проход без пропусков

Штатный исходник с диагностикой, прямой сервер на двух доступных логических ядрах, один лесной участок: 100×90 с, 36 000 ответов без ошибок/пропусков и подтверждённые атаки, навыки и сохранения. Это один локальный сеанс, не доказательство стабильности. Важно, что клиентам уходило около 1,54 ГБ тел JSON за 90 с без подсчёта TCP/TLS; примерно 137 Мбит/с суммарно на этой синтетической нагрузке, не замер исходящего домашнего интернета. После проверки очереди приоритет — исходно безопасная маркировка изменений при мутации в теневом режиме, не старое глубокое сравнение или кэш кортежей.

`AURALIS_LATE_JOIN_WAVE_TEST=1` — тестовая отдельная метрика: часть уже вошедших в аккаунты клиентов входит **в мир** спустя 15 секунд, не повторяя авторизацию. В paired run на 100 это 75 уже играющих/25 входящих. Очередь сравнивать в двух отдельных процессах с AURALIS_JOIN_PREP_TEST=0/1 на одинаковых ядрах, а не с исходным 100×90 другого сценария. Обязательно сравнивать задержку живущих в мире и новичков отдельно, боевую активность, ошибки и отказ по очереди. Нагрузка на 10 подтверждает счётчики, не выигрыш. Эти флаги не включать в рабочем запуске.

## Теневая разметка истории движения при мутации

`patches/peer-motion-shadow.patch` к чистому проверенному тестовому исходнику. AURALIS_PEER_MOTION_SHADOW_TEST=1 работает только во временном loopback-стенде. Локальный `AURALIS_TEST_SOURCE=/path/to/source node tests/peer-motion-compact-parity.mjs`: потеря/переупорядочение, граница четырёх записей, удаление из уже определённой сервером видимости, возраст и коррекция часов. Модуль читает не новую видимость, а точный существующий список получателей, записывает при `rememberPose`, держит четыре строки, отправляемый протокол не меняет. Компактная теневая модель: индексы ссылаются на неизменённый список видимых игроков того же ответа, время отсчитывается от одного timestamp пакета; база зависит от подтверждённого состояния наблюдателя. Не применяется к боевым или экономическим сообщениям. AURALIS_PEER_MOTION_SHADOW_SAMPLE=8 выбирает целых наблюдателей, не прореживает ответы отобранного наблюдателя. Байтам всего HTTP-ответа Auralis это не равно: оценивается только замещаемая часть движения.

## После прогона поздней волны и теневой сверки

Очередь дала лучший p99 в одном порядке, но новичкам типичная задержка немного выросла; до принятия сделать чистую обратную пару без параллельной авторизации сторонней пробы. Переполнение/ретрай отдельно проверять перед любой эксплуатацией.

Движение: 200 011 точных сверок при штатном серверном трафике, 43,2% экономии только в оценке раздела истории движения. Следующий ограниченный шаг — собственный опциональный кодек **только в изолированных тестах**: оставить список видимости и полный откат; старым клиентам прежняя форма. Брать уже отмеченные в rememberPose образцы, не копировать состояние сервера или снова не сравнивать его глубоко. На отправителе хранить лишь последнее предложенное подтверждение и ID последних образцов у видимых акторов, как ограничение существующего `peerAppearanceWire`; при неподтверждённой/чужой сессии, смене посещения, пробеле или переполнении — полный снимок без пропажи акторов. На получателе четыре исходных образца и восстановление прежнего возраста. Проверить shape, совместимость с appearance, вход/выход/телепорт, задержанную/пропавшую доставку, отсутствие новых боевых данных и точное состояние. Потом чистый A/B байтов **всего** ответа, CPU, RSS и пропусков. Рабочий протокол не менять.

### 2026-12-11 continuation — reverse entrance pair, actual motion wire, Codex cross-check
- Do not revisit the architecture memo, relay or old caravan experiments. Reverse queue pair saved in PERF_RESULTS; narrower entrance-wave p99 benefit repeated (16.69→12.69 residents, 14.32→10.01 newcomers), but whole-stage p99 21.54→23.20 ms. Queue remains disabled; doesn't address pre-callback delay.
- Actual motion wire candidate `patches/peer-motion-wire.patch` is separate from the shadow patch. Both modify presence; don't stack. Apply to a fresh verified tuple (see restore above) and run `node optimization/tests/peer-motion-{wire,presence}-parity.mjs <source>` as two separate commands. Real mixed ten-client HTTP experiment passed coexistence, recovery 15/15, but all body bytes/CPU/tails did not improve. Keep off. Next compare a lower-overhead format or density gating by deterministic replay before another pair; measure full request+response bodies and elapsed/CPU. Do not equate history-only shadow estimates with actual bandwidth.
- `CODEX_AUDIT_FOLLOWUP.md` records verified audit findings and benchmark limits. `node optimization/tests/account-cache-audit.mjs <source>` reproduces unnecessary cross-account reread and correct freshness using synthetic records. Next measure aggregate cache-hit parse time and invalidations that cause unrelated rereads, plus phases of synchronous persistence, under isolated real HTTP workloads. Do not replace JSON.parse with shared mutable records or defer transaction acknowledgements. Plan a 30→60 min diversified 100-client qualification harness after repeat stability; do not jump to 200 or channels. No production changes.

### Account/cache instrumentation checkpoint
`STORAGE_PROFILE.md` records the successful 10-client smoke and isolated durable tmpfs/ext4 comparisons. No optimization enabled. Apply only `patches/account-storage-profile.patch` to verified tuple; run recovery/unit tests before fixture. The instrumented clustered 100×90 run completed (36,000/36,000; no skips). See STORAGE_PROFILE.md for measured hot costs; keep no optimization enabled. Keep raw logs private. Do not equate ext4 synthetic transactions to Windows disk; differentiate scoped hits and outside-scope parses before targeting a read path.

Prioritize identifying which callers repeat scoped parses or parse out of scope, then verify the same measurements in dispersed areas before accepting a targeted read-path change. 68 rereads, all same-account, so do not prioritize per-account generation changes without representative evidence. No durable writes in the CPU/HTTP scenario; the ext4 durable exercise was separate.

### Dispersed attribution and scoped caravan-read proof
`STORAGE_PROFILE.md` records 10-player attribution and a separately gated scoped read proof. 10-player A/B removed redundant cache parses but whole-stage p99/CPU did not improve; stay OFF. Read proof depends on the storage profile and attribution patch (source patch order explicit). Finish the measured dispersed 100 baseline before making another larger test or selecting a bottleneck; no gameplay or live changes.

### Dispersed 100 gate and channel requirements (owner update)
- Dispersed 100×90 completed client phase: 307 skips, 296 in first 3 s, 11 after 10 s. Not stable. Server diagnostic export failed because a running shell's launcher changed. Clone a private copy of the complete harness per run and don't edit it. Repeat dispersed using time-correlation instrumentation and preserve aggregate export. The 15×35 attribution is valid and confirms the caravan lookup hotspot; don't enable either rejected performance candidate. Develop bounded mixed-six-class 30/60-minute qualification harness for after the short-run fixes. See `CHANNELS_REQUIREMENTS.md` for current owner constraints; architecture preparation after stable 100 only, no channel installation or storage migration without separate authorization.

### Ready entrance and six-class test checkpoints
- `SIX_CLASS_FIXTURE.md` records tested mixed fixture, independent save/chat, authoritative replay/storage check and per-area intervals. Patches are isolated, only smoke tested; 30/60 mins and broader scenarios are still pending.
- `MANAGED_ENTRY_PLAN.md` addresses latest owner requirements: compare real initial snapshots and impact on residents with a 4–6 s spread; only bar+percentage, 100% only after true readiness and a 1–2 s checked stabilization window. 12-client smoke and pure state-controller pass; no improvement demonstrated at that size, no real UI/game integration. Next 100-player pair with a genuine 75+25 late wave, no old FIFO, immutable harness copies, same short measured phases. No production changes.

Full dispersed 100 trace completed with 175 startup-only misses, then 34,800/34,800 schedule slots served. See STORAGE_PROFILE.md for timing caveats and 100-player attribution. Next run 75 residents + 25 newcomers, burst vs a 4500 ms entry spread, and assess first snapshots/established users. No prior FIFO/caching candidate enabled. Build/test client-readiness handshake separately and keep the pure stabilization contract intact. Six-class long qualification still pending, channels/storage migration deferred.

### Readiness browser/HTTP lab fixture and deployment follow-through
`LAB_ENTRY_FIXTURE.md` records verified cold-world preflight, read-only snapshot continuity and percent-only Chromium fixture. This is a separate prototype, not integrated in Auralis or the A/B server. Only integrate into a test build if the comparison proves effective; no real service updates. Latest owner instructions require extended 30/60-minute six-class qualification (combat, movement, transitions, network, RAM, persistence), only then consolidate positive changes into a releasable build and baseline vs final report. Prepare data backup, verify a restore and write deployment/rollback order in GitHub without personal data, secrets or bulk resources. Real deployment requires separate approval. Track unresolved distributed-process/channel design and storage migration separately; no implementation without approval.

100-player 75+25 burst-first A/B saved in MANAGED_ENTRY_PLAN.md: resident p99 improved during the late wave; no skips in that wave, initial wave still missed. Reverse order on the same isolated fixture required to verify efficacy; then (only if confirmed) wire gate/UI into the test build and verify 100 startup + both 30/60-minute six-class qualifications before a release package. No production changes.

### Expanded 6-class isolation coverage
12×28s mixed travel/reconnect smoke passed; apply six-class-travel-reconnect.patch after the bounded soak harness, set both local flags. See SIX_CLASS_FIXTURE.md for exact evidence and counts of deliberately paused vs dropped traffic. Next qualifying 100×30min and 100×60min retain old control mode plus journey checks. Actual Phaser entry integration points reviewed in LAB_ENTRY_FIXTURE.md but no game files changed while the reverse performance gate is pending.

Reverse-order 75+25 A/B COMPLIED with baseline and is saved. Fixed pacing did not repeat resident benefit; do not integrate. Next execute the actual 100-user 30-minute ordinary-entry six-class qualification with isolated travel/reconnect harness (four authored transfers, four real 10s pauses, independent saves/chat, persistence replay/reopen). Preserve 5-minute sections and aggregate only. Follow with 60-minute repeat if 30 meets coverage/correctness/stability gate; if a regression appears, fix that narrow issue or distinguish fixture vs server, then retest. No release/deployment/channels/storage migration authorized.

### 100-player, 30-minute six-class qualification completed
[See SIX_CLASS_FIXTURE.md] for counters and five-minute windows. All 295 skips in first 10s; no later skips/over-250ms among 715,848 actual polls. All native cross-map travel, transport loss recovery and persistence replay/reopen gates passed. Measured area dispatch gaps still up to 346 ms late and 95,954 basic attacks were refused as inactive; this is not proof of uninterrupted healthy combat or live deployment readiness. Next do the real 100×60 on the same baseline from an immutable copy, augment only diagnostic coverage for accepted combat/active actors over time as safe, no heavy tracing and no unverified game changes. Do not retry the rejected fixed entry policy. Do not deploy or build a final package until gates are verified.

### 100-player hour completed; separate network success from combat coverage
Read SIX_CLASS_FIXTURE.md. Hour ordinary-entry across four maps: 338 first-three-second misses, then 1,438,636/1,438,636 with no skips; travel/reconnect/save consistency passed, late dispatch up to 327 ms. All six accepted skills early, but none after minute 35; many inactive basic attempts. The five-minute combat instrumentation is in patches/soak-combat-window-diagnostics.patch and stacks after six-class-travel-reconnect in an immutable harness copy. Do not equate steady polls with full active fights. Next implement a realistic sustained combat test actor in isolation, using legitimate recovery/respawn/ordinary movement and approved stats only, assert healthy active-per-class coverage through a small 5–10-minute smoke, then run meaningful scale comparisons. Independently audit dominant slow active-area stages before touching the game. Do not deploy, migrate storage, integrate fixed entry pacing, or label any package release-ready from these data.

### Целевой бой и подготовка пакета: завершено в изоляции

Шестиминутная проверка прошла на 12 клиентах всех шести классов: навыки и попадания в каждую минуту, штатные зелья и 8/8 возвратов после возрождения, 17 119 ответов без пропусков. Подробности и точный воспроизводимый патч: SIX_CLASS_FIXTURE.md. 12/12 файлов синтетической копии и записей сверены после восстановления в отдельном каталоге. Час не повторяли по указанию владельца. Существующий часовой прогон на 100 подтверждает сеть/сохранения, но не полный активный бой.

Итоговый отчёт, исходная сборка компактных снимков (без неподтверждённых кандидатов) и план резервирования/отката: release/REPORT.md и release/RUNBOOK.md. Из исходного архивного контроля проверено побайтное воспроизведение источника кандидата; полная сборка актуального клиента с ресурсами и проверка Android/PWA до внедрения ещё нужны. Рабочий сервер не обновлять, никаких новых длительных прогонов без объективной необходимости. Если владелец согласует внедрение, прежде всего сверить точную рабочую версию/ассеты на копии и проверить восстановление актуального закрытого архива, затем согласовать окно. Каналы, многопроцессная архитектура и миграция отдельно.

### Рабочая проверка совместимости: установка остановлена

[Сводка проверки Windows](release/ONLINE_PREFLIGHT_2026-12-11.md): рабочий LAN57 не совпадает с тестовым LAN57, четыре изменяемых файла отличаются даже после нормализации LF/CRLF. Не форсировать патч и не заменять сервер тестовой сборкой. Следующая точка: изолированная адаптация только компактного формата к рабочей ревизии, короткие тесты совместимости, затем полный зашифрованный бэкап и отдельная проверка восстановления. Рабочий сервер не тронут.

### Рабочая LAN57 обновлена только компактными снимками

[Фактическая установка, резервирование и откат](release/LAN57_PRODUCTION_ROLLOUT.md). Прежняя несовместимость устранена узким переносом на актуальную ревизию, без замены боевой логики. Короткий A/B: −8,54% размера ответа при том же числе строк. Локальная и удалённая резервная копия проверены, приватный HTTPS обслуживает новый клиент, рабочие сохранения не изменились. Следующий шаг только ручная проверка владельцем. Каналы, миграция и многопроцессный режим не внедрены.
