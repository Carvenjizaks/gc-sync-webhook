// Isolated receiver. The only transport is to the receipt ledger in the FF test project.
const cases = [
  {
    "name": "FF-NL",
    "tagId": "6b34e2b9035ecad960db84e0",
    "email": "ffqa.newsletter.7b2834d@example.invalid",
    "firstName": "FF Test",
    "lastName": "Newsletter"
  },
  {
    "name": "FF-TT4Men",
    "tagId": "6b34e2d5c70ed2fbae0e6803",
    "email": "ffqa.tabletalk.7b2834d@example.invalid",
    "firstName": "FF Test",
    "lastName": "Table Talk"
  },
  {
    "name": "FF-MGM",
    "tagId": "6b34e2e9035ecad960db8503",
    "email": "ffqa.marriage.7b2834d@example.invalid",
    "firstName": "FF Test",
    "lastName": "Marriage"
  }
]
const rpc = 'https://fmhgfwpofqmgidxvkape.supabase.co/rest/v1/rpc/ff_receive_7b2834d'
const fields = new Set(['tagId','tag','email','firstName','lastName'])
function result(status, outcome) {
  return Response.json({outcome, preview:true, live:false}, {
    status, headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}
  })
}
export async function receive(request, env=process.env, send=fetch) {
  if (env.VERCEL_ENV !== 'preview' ||
    !['preview/foundation-workspace-20261228','preview/ff-registration-7b2834d'].includes(env.VERCEL_GIT_COMMIT_REF) ||
    env.FF_ADMIN_REVIEW_ONLY !== 'true' || env.FF_DISABLE_EXTERNAL_SENDS !== 'true' ||
    !env.FF_TEST_PUBLISHABLE || env.FF_TEST_ACCESS?.length !== 64) return result(403,'disabled')
  const h=request.headers
  if(request.method!=='POST' || h.has('next-action') || h.get('sec-fetch-site')!=='same-origin' ||
    h.get('origin')!=='https://'+h.get('host') || h.get('x-ff-review')!=='workspace' ||
    h.get('content-type')!=='application/json') return result(403,'denied')
  const revision=Number(h.get('x-ff-revision'))
  if(!Number.isSafeInteger(revision)||revision<1) return result(400,'revision required')
  const raw=await request.text()
  if(raw.length>1024) return result(413,'oversize')
  let body
  try { body=JSON.parse(raw) } catch {return result(400,'malformed')}
  if(!body || Array.isArray(body) || typeof body.email!=='string' ||
    Object.keys(body).some(k=>!fields.has(k))) return result(400,'invalid')
  const c=cases.find(x=>x.email===body.email.trim().toLowerCase())
  if(!c || c.tagId!==body.tagId || (body.tag!==undefined && c.name!==body.tag) ||
    (body.firstName!==undefined&&body.firstName!==c.firstName) ||
    (body.lastName!==undefined&&body.lastName!==c.lastName)) return result(422,'excluded')
  try {
    const r=await send(rpc,{method:'POST',cache:'no-store',redirect:'error',
      headers:{apikey:env.FF_TEST_PUBLISHABLE,'x-ff-workspace':env.FF_TEST_ACCESS,'Content-Type':'application/json'},
      body:JSON.stringify({p_tag:c.tagId,p_revision:revision}),signal:AbortSignal.timeout(8000)})
    if(!r.ok) return result(503,'ledger unavailable')
    const outcome=await r.json()
    if(outcome==='accepted') return result(201,outcome)
    if(outcome==='duplicate') return result(200,outcome)
    if(outcome==='stale'||outcome==='excluded') return result(409,outcome)
    return result(503,'unconfirmed')
  } catch {return result(503,'unconfirmed')}
}
