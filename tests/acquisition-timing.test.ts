import {test} from "node:test";
import assert from "node:assert/strict";
import {attemptTiming} from "../lib/acquisition-timing";
const job={stage:"photo-printing-evidence-v1",attempts:1,createdAt:new Date(0),availableAt:new Date(300)};
const times={claimStart:2000,claimMs:50,handlerMs:600,publishMs:20,admissionMs:125};
const output={printingNative:{milliseconds:572,candidates:[{secret:"never log"}]}};
test("split queue delay from admission and nested native work",()=>{
  const row=attemptTiming(job,"COMPLETE",output,times)!;
  assert.equal(row.eligibleWaitMs,1700);
  assert.equal(row.nativeMs,572);
  assert.equal(row.handlerMs,600);
  assert.equal(row.claimMs+row.handlerMs+row.publishMs,670);
  assert.equal(row.faces,1);
  assert.doesNotMatch(JSON.stringify(row),/never log/);
});
test("no historical inference or elapsed retries counted twice",()=>{
  const reused=attemptTiming(job,"COMPLETE",{...output,printingExecution:{reused:true}},times)!;
  assert.equal(reused.nativeMs,null);
  for(const result of ["PENDING","FAILED","STALE_LEASE","SUPERSEDED"] as const){
    const row=attemptTiming({...job,attempts:2},result,undefined,times)!;
    assert.equal(row.result,result);
    assert.equal(row.eligibleWaitMs,null);
    assert.equal(row.nativeMs,null);
  }
  assert.equal(attemptTiming({...job,stage:"photo-catalog-reconciliation-v1"},"COMPLETE",
    {native:{milliseconds:122}},times)!.nativeMs,null);
  assert.equal(attemptTiming({...job,stage:"untrusted"},"COMPLETE",{},times),undefined);
});
