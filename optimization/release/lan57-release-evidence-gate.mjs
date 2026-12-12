// Read-only checklist evaluator. Never calls a host, a connector or Git.
// The input must be assembled from independently verified evidence, not from
// candidate-supplied test claims. No production installer or backup runner.
const hex=(v,n)=>typeof v==='string'&&v.length===n&&/^[a-f0-9]+$/.test(v);
const time=n=>Number.isSafeInteger(n)&&n>0;
const note=s=>typeof s==='string'&&s.trim().length>0;
export const RELEASE_TESTS=Object.freeze([
 'compatibility','stability','performance','data-integrity','channels','gameplay',
 'authentication','save-and-reload','rollback-with-post-upgrade-progress',
]);
export const POST_TESTS=Object.freeze(['channels','gameplay','authentication','save-and-reload','resource-headroom']);
const identity=(s,c)=>s?.commit===c.commit&&s?.manifestSha256===c.manifestSha256;
const completed=(e,c,id,now)=>identity(e,c)&&e.id===id&&e.result==='pass'&&e.scope==='integrated'&&
 time(e.checkedAt)&&e.checkedAt<=now&&note(e.evidence);
const classify=(reasons)=>({ok:reasons.length===0,reasons});

export function reviewBeforeBackup(r,now){
 const reasons=[];
 if(!time(now))return classify(['invalid-review-time']);
 const c=r?.candidate;
 if(!c||!hex(c.commit,40)||!hex(c.manifestSha256,64)||c.gitCheckpointVerified!==true||c.finalArtifactVerified!==true)
  return classify(['unverified-final-artifact']);
 if(c.containsLabChanges!==false)reasons.push('lab-content-not-ruled-out');
 if(c.quarantineMode!=='preserve')reasons.push('quarantine-must-stay');
 if(typeof c.graphicsChanged!=='boolean')reasons.push('unknown-graphics-scope');
 if(!r.requiredBacklog||r.requiredBacklog.independentlyChecked!==true||r.requiredBacklog.openCount!==0||!note(r.requiredBacklog.evidence))
  reasons.push('required-tasks-still-open-or-unverified');
 const tests=r.tests??{};
 for(const id of RELEASE_TESTS)if(!completed(tests[id],c,id,now))reasons.push('test:'+id);
 if(c.graphicsChanged&&(!completed(tests['physical-android'],c,'physical-android',now)||tests['physical-android'].deviceClass!=='physical-android'))
  reasons.push('test:physical-android');
 return classify(reasons);
}

export function reviewBeforeInstall(r,now){
 const gate=reviewBeforeBackup(r,now);
 if(!gate.ok)return gate;
 const reasons=[];
 const c=r.candidate, b=r.backup,live=r.live;
 if(r.installAuthorization!=='after-all-required-checks')reasons.push('conditional-authorization-not-recorded');
 // reviewedAt belongs to this uninterrupted cut, not any old production manifest.
 if(!live||!hex(live.installCutSha256,64)||!time(live.reviewedAt)||live.reviewedAt>now||
  live.activePlayers!==0||live.unsettledOperations!==0||live.resourceHeadroomVerified!==true||live.quarantineEnabled!==true)
  reasons.push('live-cut-not-cleared');
 const lastTestAt=Math.max(...RELEASE_TESTS.map(k=>r.tests[k].checkedAt),c.graphicsChanged?r.tests['physical-android'].checkedAt:0);
 if(!identity(b,c)||!live||b.installCutSha256!==live.installCutSha256||
  !time(b.capturedAt)||!time(b.restoreCheckedAt)||!time(b.externalVerifiedAt)||
  b.capturedAt<lastTestAt||b.restoreCheckedAt<b.capturedAt||b.externalVerifiedAt<b.capturedAt||
  live.reviewedAt<Math.max(b.restoreCheckedAt,b.externalVerifiedAt)||b.fullServer!==true||
  b.allGameData!==true||b.localHashVerified!==true||b.encryptedExternalHashVerified!==true||
  b.isolatedRestoreVerified!==true||b.rollbackBootVerified!==true||!note(b.evidence))
  reasons.push('backup-or-rollback-not-verified-for-this-cut');
 return classify(reasons);
}

export function reviewBeforeOpening(r,now){
 const c=r?.candidate,post=r?.post;
 const current=!!c&&hex(c.commit,40)&&hex(c.manifestSha256,64)&&identity(post,c)&&
  post.activeReleaseVerified===true&&time(post.appliedAt)&&post.appliedAt<=now;
 // A fault on the independently verified active build requires a rollback
 // decision even when stale preflight evidence would also keep ingress closed.
 if(current&&post.criticalError===true)return {ok:false,reasons:['critical-error'],keepClosed:true,rollbackRequired:true,
  rollbackRule:'preserve-and-reconcile-current-progress-before-restoring-earlier-data'};
 const ready=reviewBeforeInstall(r,now);
 if(!ready.ok)return {...ready,keepClosed:true,rollbackRequired:false};
 if(!current||post.ingressClosed!==true||post.quarantineEnabled!==true||post.appliedAt<r.live.reviewedAt)
  return {ok:false,reasons:['post-install-cut-not-verified'],keepClosed:true,rollbackRequired:false};
 const reasons=[];
 if(post.criticalError!==false)reasons.push('critical-status-unknown');
 for(const id of POST_TESTS)if(!completed(post.tests?.[id],c,id,now)||post.tests[id].checkedAt<post.appliedAt)
  reasons.push('post-test:'+id);
 return {...classify(reasons),keepClosed:reasons.length!==0,rollbackRequired:false};
}
