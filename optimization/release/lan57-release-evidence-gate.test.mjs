import test from 'node:test';
import assert from 'node:assert/strict';
import {RELEASE_TESTS,POST_TESTS,reviewBeforeBackup,reviewBeforeInstall,reviewBeforeOpening} from './lan57-release-evidence-gate.mjs';
const candidate={commit:'a'.repeat(40),manifestSha256:'b'.repeat(64),gitCheckpointVerified:true,finalArtifactVerified:true,
 containsLabChanges:false,quarantineMode:'preserve',graphicsChanged:false};
const identity={commit:candidate.commit,manifestSha256:candidate.manifestSha256};
const ts=(ids,at)=>Object.fromEntries(ids.map(id=>[id,{...identity,id,checkedAt:at,result:'pass',scope:'integrated',evidence:'fixture independent proof'}]));
const ready=()=>({candidate:{...candidate},tests:ts(RELEASE_TESTS,10),requiredBacklog:{independentlyChecked:true,openCount:0,evidence:'fixture verified list'},
 installAuthorization:'after-all-required-checks',
 live:{installCutSha256:'c'.repeat(64),reviewedAt:15,activePlayers:0,unsettledOperations:0,resourceHeadroomVerified:true,quarantineEnabled:true},
 backup:{...identity,installCutSha256:'c'.repeat(64),capturedAt:11,restoreCheckedAt:13,externalVerifiedAt:14,
  fullServer:true,allGameData:true,localHashVerified:true,encryptedExternalHashVerified:true,isolatedRestoreVerified:true,rollbackBootVerified:true,evidence:'fixture sealed copy'},
 post:{...identity,activeReleaseVerified:true,ingressClosed:true,quarantineEnabled:true,appliedAt:16,criticalError:false,tests:ts(POST_TESTS,17)}});
test('Refuse preliminary, mismatched and laboratory outcomes even with installation permission',()=>{
 const r=ready();r.requiredBacklog.openCount=1;r.candidate.containsLabChanges=true;
 r.tests.channels.scope='lab';r.tests.compatibility.manifestSha256='f'.repeat(64);
 assert.deepEqual(reviewBeforeInstall(r,20).reasons,['lab-content-not-ruled-out','required-tasks-still-open-or-unverified','test:compatibility','test:channels']);
});
test('Rendering changes require physical Android and never waive quarantine',()=>{
 const r=ready();r.candidate.graphicsChanged=true;r.candidate.quarantineMode='off';
 r.tests['physical-android']=ts(['physical-android'],10)['physical-android'];r.tests['physical-android'].deviceClass='software-chromium';
 assert.deepEqual(reviewBeforeBackup(r,20).reasons,['quarantine-must-stay','test:physical-android']);
 r.candidate.quarantineMode='preserve';r.tests['physical-android'].deviceClass='physical-android';
 assert.equal(reviewBeforeBackup(r,20).ok,true);
});
test('Reject stale backups, mismatched live save cut and ongoing transactions',()=>{
 const r=ready();r.backup.capturedAt=9;r.backup.installCutSha256='d'.repeat(64);r.live.unsettledOperations=1;
 assert.deepEqual(reviewBeforeInstall(r,20).reasons,['live-cut-not-cleared','backup-or-rollback-not-verified-for-this-cut']);
});
test('Fresh full sealed backup, restore and rollback proof allow progression in a synthetic record',()=>{
 assert.deepEqual(reviewBeforeInstall(ready(),20),{ok:true,reasons:[]});
 const r=ready();r.backup.isolatedRestoreVerified=false;assert.equal(reviewBeforeInstall(r,20).ok,false);
});
test('Keep closed on missing post evidence; critical issues require safe rollback without erasing progress',()=>{
 const r=ready();delete r.post.tests.authentication;
 assert.deepEqual(reviewBeforeOpening(r,20),{ok:false,reasons:['post-test:authentication'],keepClosed:true,rollbackRequired:false});
 r.post.criticalError=true;
 assert.deepEqual(reviewBeforeOpening(r,20),
  {ok:false,reasons:['critical-error'],keepClosed:true,rollbackRequired:true,rollbackRule:'preserve-and-reconcile-current-progress-before-restoring-earlier-data'});
 const n=ready();
 assert.deepEqual(reviewBeforeOpening(n,20),{ok:true,reasons:[],keepClosed:false,rollbackRequired:false});
});

test('A critical result is tied to the verified active build, not a stale test report',()=>{
 const r=ready();r.post.criticalError=true;r.backup.installCutSha256='f'.repeat(64);
 assert.equal(reviewBeforeOpening(r,20).rollbackRequired,true);
 r.post.commit='f'.repeat(40);
 assert.equal(reviewBeforeOpening(r,20).rollbackRequired,false);
 assert.equal(reviewBeforeOpening(r,20).keepClosed,true);
});
