// Lab contract only. Evaluation changes no state and never reopens a channel.
const isDigest=value=>typeof value==='string' && /^[a-f0-9]{64}$/.test(value);
const isRevision=n=>Number.isSafeInteger(n)&&n>=0;
const reject=reason=>({ok:false,reason});
// expected is the trusted recovery ticket. observed is a fresh fenced coordinator
// read. shadow comes from an isolated worker with no traffic or write authority.
// The returned plan is a *conditional* publish request; the actual store must
// atomically recheck every precondition before accepting it.
export function planActivation(expected,observed,shadow){
 if(!expected||!observed||!shadow)return reject('missing-evidence');
 const {channel,oldEpoch,candidateEpoch,previousOwner,candidateOwner,through,worldHash,revisions}=expected;
 if(typeof channel!=='string'||!/^CH-[1-9][0-9]{0,3}$/.test(channel)||
 !isRevision(oldEpoch)||oldEpoch===0||!isRevision(candidateEpoch)||candidateEpoch!==oldEpoch+1||
 !isRevision(through)||!isDigest(worldHash)||typeof previousOwner!=='string'||!previousOwner||
 typeof candidateOwner!=='string'||!candidateOwner||candidateOwner===previousOwner||
 !(revisions instanceof Map)||!(observed.revisions instanceof Map))
  return reject('invalid-ticket');
 if(observed.channel!==channel||observed.epoch!==oldEpoch||observed.owner!==previousOwner||
 !isRevision(observed.revision)||observed.phase!=='quarantined'||observed.confirmedExitedOwner!==previousOwner)
  return reject('old-owner-not-fenced');
 if(observed.activeTransfers!==0||observed.unsettledReceipts!==0)return reject('unreconciled-mutations');
 if(shadow.channel!==channel||shadow.epoch!==candidateEpoch||shadow.owner!==candidateOwner||
 shadow.phase!=='isolated' || shadow.through!==through||shadow.worldHash!==worldHash)
  return reject('shadow-mismatch');
 if(observed.revisions.size!==revisions.size)return reject('account-revision-drift');
 const accounts=[];
 for(const [id,rev] of revisions){
  if(typeof id!=='string'||!id||!isRevision(rev)||observed.revisions.get(id)!==rev)
   return reject('account-revision-drift');
  accounts.push([id,rev]);
 }
 return {ok:true,request:{
  ifMatch:{channel,epoch:oldEpoch,owner:previousOwner,phase:'quarantined',revision:observed.revision,
   confirmedExitedOwner:previousOwner,activeTransfers:0,unsettledReceipts:0,revisions:accounts},
  next:{epoch:candidateEpoch,owner:candidateOwner,through,worldHash},
 }};
}
