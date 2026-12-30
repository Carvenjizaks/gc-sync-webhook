import test from 'node:test'
import assert from 'node:assert/strict'
import {receive} from '../lib/ff-preview-webhook.mjs'
const cases=[{"name":"FF-NL","tagId":"6b34e2b9035ecad960db84e0","email":"ffqa.newsletter.7b2834d@example.invalid","firstName":"FF Test","lastName":"Newsletter"},{"name":"FF-TT4Men","tagId":"6b34e2d5c70ed2fbae0e6803","email":"ffqa.tabletalk.7b2834d@example.invalid","firstName":"FF Test","lastName":"Table Talk"},{"name":"FF-MGM","tagId":"6b34e2e9035ecad960db8503","email":"ffqa.marriage.7b2834d@example.invalid","firstName":"FF Test","lastName":"Marriage"}]
const env={VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_REF:'preview/ff-registration-7b2834d',FF_TEST_PUBLISHABLE:'demo',
 FF_TEST_ACCESS:'a'.repeat(64),FF_ADMIN_REVIEW_ONLY:'true',FF_DISABLE_EXTERNAL_SENDS:'true'}
const headers={'sec-fetch-site':'same-origin',origin:'https://qa.invalid',host:'qa.invalid','x-ff-review':'workspace',
 'content-type':'application/json','x-ff-revision':'15'}
const req=(body,more={})=>new Request('https://qa.invalid/api/sync',{method:'POST',headers:{...headers,...more},body:JSON.stringify(body)})
test('only approved pairs reach the test ledger and repeat posts succeed without reprocessing',async()=>{
 const seen=new Set()
 let requests=0
 const ledger=async (url,opt)=>{
   requests++
   assert.equal(url,'https://fmhgfwpofqmgidxvkape.supabase.co/rest/v1/rpc/ff_receive_7b2834d')
   const {p_tag,p_revision}=JSON.parse(opt.body)
   assert.equal(p_revision,15)
   const exists=seen.has(p_tag)
   seen.add(p_tag)
   return Response.json(exists?'duplicate':'accepted')
 }
 for(const [i,c] of cases.entries()){
   const b={email:c.email,tagId:c.tagId,tag:c.name,firstName:c.firstName,lastName:c.lastName}
   for(const override of [{VERCEL_ENV:'production'},{FF_DISABLE_EXTERNAL_SENDS:'false'},{FF_ADMIN_REVIEW_ONLY:'false'},
     {VERCEL_GIT_COMMIT_REF:'main'},{FF_TEST_ACCESS:''}]){
     assert.equal((await receive(req(b),{...env,...override},ledger)).status,403)
   }
   for(const bad of [{...b,tagId:cases[(i+1)%3].tagId},{...b,tag:'MGM'},{...b,email:''},{...b,contacts:[b]},
     {...b,tagId:null},{...b,lastName:'wrong'},[b],null]){
     assert.ok([400,422].includes((await receive(req(bad),env,ledger)).status))
   }
   assert.equal((await receive(req(b,{origin:'https://other.invalid'}),env,ledger)).status,403)
   const pair=await Promise.all([b,{email:b.email.toUpperCase(),tagId:b.tagId}].map(value=>receive(req(value),env,ledger)))
   assert.deepEqual(pair.map(x=>x.status).sort(),[200,201])
   for(const status of ['stale','excluded']) assert.equal((await receive(req(b),env,async()=>Response.json(status))).status,409)
   assert.equal((await receive(req(b),env,async()=>{throw Error()})).status,503)
 }
 assert.equal(seen.size,3)
 assert.equal(requests,6)
})
