import { receive } from '../lib/ff-preview-webhook.mjs'
export default async function handler(req,res) {
  const headers = new Headers()
  for (const name of ['host','origin','content-type','sec-fetch-site','next-action','x-ff-review','x-ff-revision']) {
    if(typeof req.headers[name]==='string') headers.set(name,req.headers[name])
  }
  const request = new Request('https://preview.invalid/api/sync',{
    headers,method:req.method,body:req.method==='POST'?JSON.stringify(req.body):undefined
  })
  const response = await receive(request)
  res.setHeader('Cache-Control','private, no-store')
  return res.status(response.status).json(await response.json())
}
