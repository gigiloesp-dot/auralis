// Auralis incident history. Node.js 20+. Read-only observer; no game restart or account access.
// Run separately on the Windows host: node auralis-incident-journal.mjs
// Use --once for an installation check, --history to print recent JSON lines, --self-test for synthetic tests.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
const exec = promisify(execFile);
const local = 'http://127.0.0.1:8787/';
const rawPrivate = process.env.AURALIS_DIAG_PRIVATE_URL || '';
let privateUrl = null;
if (rawPrivate) {
  const u = new URL(rawPrivate);
  if (u.protocol !== 'https:' || !u.hostname.endsWith('.ts.net') || u.username || u.password || u.search || u.hash || u.pathname !== '/' || u.port) throw Error('Invalid private game URL');
  privateUrl = u.href;
}
const dir = path.join(process.env.LOCALAPPDATA || os.homedir(), 'AuralisDiagnostics', 'History');
const DAY = 864e5, RETAIN = 30, INTERVAL = 30000;
const filename = /^events-(\d{4}-\d{2}-\d{2})\.jsonl$/;
const win = process.platform === 'win32';
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function stamp(time = Date.now()) { return new Date(time).toISOString(); }
function browserState(a,b) {
  if (!a.ok) return b.ok ? 'local_failed_private_responding' : 'local_failed';
  if (b.error === 'not_configured') return 'local_responding_private_not_configured';
  if (!b.ok) return 'private_failed_from_host';
  return 'both_responding_from_host';
}
async function probe(url, timeout = 3500) {
  const started = performance.now();
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeout), redirect: 'manual', cache: 'no-store' });
    const length = Number(response.headers.get('content-length'));
    // Full read for the normal HTML entry; cap to keep low impact if endpoint changes.
    let bytes = 0;
    for await (const chunk of response.body || []) {
      bytes += chunk.length;
      if (bytes > 1_000_000) return {ok:false, status:response.status, error:'body_limit', ms:Math.round(performance.now()-started)};
    }
    const short = length > 0 && !response.headers.get('content-encoding') && bytes !== length;
    return {ok:response.status === 200 && bytes > 0 && !short, status:response.status, ms:Math.round(performance.now()-started)};
  } catch(e) {
    const code = e?.cause?.code || e?.name;
    return {ok:false, error: ['TimeoutError','AbortError','ECONNREFUSED','ECONNRESET','ENOTFOUND','ETIMEDOUT','UND_ERR_SOCKET','ERR_TLS_CERT_ALTNAME_INVALID','CERT_HAS_EXPIRED'].includes(code) ? code : 'request_failed', ms:Math.round(performance.now()-started)};
  }
}
async function recentFiles() {
  const names = await fs.readdir(dir).catch(e => { if (e.code === 'ENOENT') return []; throw e; });
  return names.filter(n => filename.test(n)).sort();
}
async function append(row) {
  const name = 'events-' + row.observedAt.slice(0,10) + '.jsonl';
  await fs.appendFile(path.join(dir,name), JSON.stringify(row) + '\n','utf8');
}
async function prune(now = Date.now()) {
  const cutoff = stamp(now - (RETAIN-1)*DAY).slice(0,10);
  for (const n of await recentFiles()) if (filename.exec(n)[1] < cutoff)
    await fs.unlink(path.join(dir,n));
}
function decode(s) { try { return JSON.parse(s); } catch { return null; } }
async function rows(days=8) {
  const all = [];
  for (const n of (await recentFiles()).slice(-days)) {
    const data = await fs.readFile(path.join(dir,n),'utf8');
    for (const line of data.split('\n')) { const r = decode(line); if(r) all.push(r); }
  }
  return all;
}
// Only whitelisted IDs and providers. Never collect Event.Message, command lines or environment variables.
const ps = String.raw`
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$issues = @()
$events = @()
$since = (Get-Date).AddDays(-7)
function Read-SelectedEvents($log,$ids) {
  try {
    Get-WinEvent -FilterHashtable @{LogName=$log; Id=$ids; StartTime=$since} -MaxEvents 512 -ErrorAction Stop
  } catch {
    if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') { throw }
  }
}
if ($env:AURALIS_DIAG_EVENTS -eq '1') {
  try {
    foreach ($ev in (Read-SelectedEvents 'System' @(1,12,13,19,20,41,42,107,1001,1074,2004,6005,6006,6008))) {
      $p = $ev.ProviderName; $id = $ev.Id
      $tag = switch -Regex ($p) {
        '^Microsoft-Windows-Kernel-Power$' { if ($id -in @(41,42,107)) {'power'}; break }
        '^Microsoft-Windows-Power-Troubleshooter$' { if ($id -eq 1) {'resume'}; break }
        '^Microsoft-Windows-Kernel-General$' { if ($id -in @(12,13)) {'boot_shutdown'}; break }
        '^Microsoft-Windows-WindowsUpdateClient$' { if ($id -in @(19,20)) {'update'}; break }
        '^Microsoft-Windows-Resource-Exhaustion-Detector$' { if ($id -eq 2004) {'memory_pressure'}; break }
        '^Microsoft-Windows-WER-SystemErrorReporting$' { if ($id -eq 1001) {'system_crash'}; break }
        '^User32$' { if ($id -eq 1074) {'planned_shutdown'}; break }
        '^EventLog$' { if ($id -in @(6005,6006,6008)) {'eventlog'}; break }
      }
      if ($tag) { $events += @{class=$tag; id=$id; record=$ev.RecordId; time=$ev.TimeCreated.ToUniversalTime().ToString('o')} }
    }
  } catch { $issues += 'windows_system_events_unavailable' }
  try {
    if (-not (Get-WinEvent -ListLog 'Microsoft-Windows-TaskScheduler/Operational').IsEnabled) { $issues += 'scheduler_history_disabled' }
    else {
      foreach ($ev in (Read-SelectedEvents 'Microsoft-Windows-TaskScheduler/Operational' @(100,101,102,111,129,200,201,203))) {
        [xml]$xml = $ev.ToXml()
        $fields = @{}
        foreach ($d in $xml.Event.EventData.Data) { if ($d.Name) { $fields[[string]$d.Name] = [string]$d.'#text' } }
        if ($fields['TaskName'] -ne '\Auralis LAN') { continue }
        $entry = @{class='auralis_task'; id=$ev.Id; record=$ev.RecordId; time=$ev.TimeCreated.ToUniversalTime().ToString('o')}
        if ($fields['ResultCode'] -match '^\d{1,10}$|^0x[0-9a-fA-F]{1,8}$') { $entry.code=$fields['ResultCode'] }
        $events += $entry
      }
    }
  } catch { $issues += 'scheduler_events_unavailable' }
}
$proc = $null
try {
  $ids = @(Get-NetTCPConnection -LocalPort 8787 -State Listen -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique)
  if ($ids.Count -eq 1) {
    $p = Get-Process -Id $ids[0]
    $proc = @{pid=$p.Id; started=$p.StartTime.ToUniversalTime().ToString('o'); rssMiB=[math]::Round($p.WorkingSet64/1MB); processCPUSeconds=[math]::Round($p.CPU,2)}
  }
} catch { $issues += 'listener_metadata_unavailable' }
$taskState = $null
try { $taskState = [string](Get-ScheduledTask -TaskPath '\' -TaskName 'Auralis LAN').State }
catch { $issues += 'auralis_task_state_unavailable' }
$tailscaleService = $null
try { $tailscaleService = [string](Get-Service -Name 'Tailscale').Status }
catch { $issues += 'tailscale_service_state_unavailable' }
$diskFreeMiB = $null
try { $diskFreeMiB = [math]::Round(([System.IO.DriveInfo]::new([System.IO.Path]::GetPathRoot($env:LOCALAPPDATA))).AvailableFreeSpace/1MB) }
catch { $issues += 'disk_space_unavailable' }
@{listener=$proc;taskState=$taskState;freeDiskMiB=$diskFreeMiB;tailscaleService=$tailscaleService;events=$events;diagnostics=$issues} | ConvertTo-Json -Depth 4 -Compress
`;
async function host(full) {
  if(!win) return {diagnostics:['not_windows']};
  const exe = path.join(process.env.SystemRoot || 'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
  try {
    const result = await exec(exe, ['-NoProfile','-NonInteractive','-EncodedCommand', Buffer.from(ps,'utf16le').toString('base64')], {
      windowsHide:true, timeout:16000, maxBuffer:512*1024,
      env:{...process.env,AURALIS_DIAG_EVENTS:full?'1':'0'}
    });
    const obj = decode(result.stdout.trim());
    return obj && typeof obj === 'object' ? obj : {diagnostics:['windows_metadata_invalid']};
  } catch { return {diagnostics:['windows_metadata_unavailable']}; }
}
async function selftest() {
  const test = createServer((req,res) => {
    if(req.url==='/ok') return res.end('Auralis');
    if(req.url==='/bad') { res.statusCode=502; return res.end('x'); }
    if(req.url==='/redirect') {res.writeHead(302,{Location:'/ok'}); return res.end();}
    if(req.url==='/empty') return res.end('');
    if(req.url==='/bigger') return res.end('x'.repeat(1_100_000));
  });
  await new Promise(resolve=>test.listen(0,'127.0.0.1',resolve));
  const root='http://127.0.0.1:'+test.address().port;
  try {
    assert.equal((await probe(root+'/ok')).ok,true);
    assert.equal((await probe(root+'/bad')).status,502);
    assert.equal((await probe(root+'/redirect')).ok,false);
    assert.equal((await probe(root+'/empty')).ok,false);
    assert.equal((await probe(root+'/bigger')).error,'body_limit');
    assert.equal((await probe(root+'/wait',100)).ok,false);
    assert.equal(browserState({ok:true},{ok:false}),'private_failed_from_host');
    assert.equal(browserState({ok:false},{ok:true}),'local_failed_private_responding');
    assert.equal(decode('{"cut"'),null);
    assert.ok(filename.test('events-2026-12-10.jsonl'));
    assert.equal(filename.test('anything.txt'),false);
  } finally { test.closeAllConnections(); await new Promise(resolve=>test.close(resolve)); }
  console.log('11 synthetic checks passed (no Auralis requests, no journal writes).');
}
async function run(once) {
  await fs.mkdir(dir,{recursive:true});
  const old = await rows(); let last = old.findLast(r=>r.type==='sample');
  const seen = new Set(old.filter(r=>r.type==='windows_event').map(r=>[r.class,r.record,r.time].join(':')));
  await prune();
  await append({type:'collector_start', observedAt:stamp(), once});
  let lastWin=0, lastFull=0;
  while(true) {
    const now = Date.now(), observedAt = stamp(now);
    const [a,b] = await Promise.all([probe(local),privateUrl ? probe(privateUrl) : {ok:false,error:'not_configured'}]);
    const status = browserState(a,b);
    const gap = last ? now-Date.parse(last.observedAt) : 0;
    const row = {type:'sample', observedAt, status, local:a, privateFromHost:b, freeRamMiB:Math.round(os.freemem()/1048576)};
    if(last && last.status!==status) row.previousStatus=last.status;
    if(gap>INTERVAL*3) row.observationGapSeconds=Math.round(gap/1000);
    await append(row); last=row;
    if(once || now-lastWin>=120000 || row.previousStatus) {
      const full = once || now-lastFull>=600000;
      const h=await host(full);
      const {events=[], ...summary}=h;
      await append({type:'host',observedAt:stamp(),...summary});
      for (const e of events) {
        const key=[e.class,e.record,e.time].join(':');
        if(!seen.has(key)) { await append({type:'windows_event',observedAt:stamp(),...e}); seen.add(key); }
      }
      lastWin=now;
      if(full) { lastFull=now; await prune(); }
    }
    if(once) { console.log(JSON.stringify(row)); return; }
    await delay(Math.max(1000,now+INTERVAL-Date.now()));
  }
}

function esc(value) { return String(value ?? '').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'); }
async function report() {
  const values = await rows(RETAIN);
  const eventTime = r => Date.parse(r.time||r.observedAt) || 0;
  values.sort((a,b)=>eventTime(b)-eventTime(a));
  const htmlRows = values.map(r => {
    const {time,observedAt,type,...rest}=r;
    const cls= type==='sample' && (r.previousStatus || !r.local?.ok || (r.privateFromHost && !r.privateFromHost.ok && r.privateFromHost.error!=='not_configured')) ? 'warn' : '';
    return '<tr class="'+cls+'"><td>'+esc(time||observedAt)+'</td><td>'+esc(type)+'</td><td><code>'+esc(JSON.stringify(rest))+'</code></td></tr>';
  }).join('\n');
  await fs.mkdir(dir,{recursive:true});
  const file=path.join(dir,'Auralis-incident-history.html');
  await fs.writeFile(file,'<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Журнал Auralis</title><style>body{background:#151823;color:#f2f4fa;font:16px system-ui;margin:2rem}table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:.45rem;border-bottom:1px solid #444}code{overflow-wrap:anywhere}.warn{background:#482a25}td:nth-child(1){min-width:12rem}</style><h1>Журнал Auralis · 30 дней</h1><p>Время UTC. Проверка privateFromHost выполнена с хоста, а не с телефона. Отсутствие записей — не доказательство отсутствия сбоев.</p><table><thead><tr><th>Время</th><th>Событие</th><th>Данные</th></tr></thead><tbody>'+htmlRows+'</tbody></table></html>','utf8');
  console.log(file);
}

try {
  const args=process.argv.slice(2);
  if(args.length>1 || (args[0] && !['--once','--history','--report','--self-test'].includes(args[0]))) throw Error('usage');
  if(args[0]==='--self-test') await selftest();
  else if(args[0]==='--report') await report();
  else if(args[0]==='--history') for(const row of await rows(RETAIN)) console.log(JSON.stringify(row));
  else await run(args[0]==='--once');
} catch(e) {
  console.error('Auralis diagnostics stopped:', ['EACCES','EPERM','ENOSPC','EBUSY'].includes(e?.code) ? e.code : 'collector_error');
  process.exitCode=1;
}
