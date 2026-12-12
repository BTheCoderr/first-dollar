import { analyzeBusiness } from "../../../lib/intelligence";
import { saveAnalysis } from "../../../lib/prospects";
import { reserveAnalysis } from "../../../lib/budget";
import { timingSafeEqual } from "node:crypto";
export const runtime = "nodejs";
let busy = false;
let lastRequest = 0;
function authorized(request: Request) {
  const secret = process.env.ANALYZER_ACCESS_TOKEN;
  const supplied = request.headers.get("authorization") || "";
  if (!secret || secret.length < 32 || supplied.length > 512) return false;
  const a = Buffer.from(supplied), b = Buffer.from("Bearer " + secret);
  return a.length === b.length && timingSafeEqual(a,b);
}
export async function POST(request: Request) {
  if (process.env.AI_ENABLED !== "true") return Response.json({error:"AI disabled"},{status:503});
  if (!authorized(request)) return Response.json({error:"Unauthorized"},{status:401});
  if (busy || Date.now()-lastRequest < 60000) return Response.json({error:"Local request limit reached"},{status:429});
  const reader = request.body?.getReader();
  if (!reader) return Response.json({error:"Missing input"},{status:400});
  let bytes = 0;
  const decoder = new TextDecoder();
  let raw = "";
  try {
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>8000){await reader.cancel();return Response.json({error:"Input too large"},{status:413});}raw+=decoder.decode(value,{stream:true});}
    raw+=decoder.decode();
    const input=JSON.parse(raw);
    if (!input || input.verified !== true || !["business","source","observation"].every(k=>typeof input[k]==="string"&&input[k].trim())) return Response.json({error:"Verified evidence required"},{status:400});
    if (busy || Date.now()-lastRequest < 60000) return Response.json({error:"Local request limit reached"},{status:429});
    busy=true;lastRequest=Date.now();
    try {
      if (!reserveAnalysis()) return Response.json({error:"Daily request budget exhausted"},{status:429});
      const result=await analyzeBusiness({business:input.business,source:input.source,observation:input.observation});
      const prospectId=saveAnalysis({business:input.business,source:input.source,observation:input.observation},result);
      return Response.json({...result,prospectId},{headers:{"Cache-Control":"no-store"}});
    } catch {return Response.json({error:"Analysis unavailable; no automatic retry"},{status:502});}
    finally {busy=false;}
  } catch {return Response.json({error:"Invalid input"},{status:400});}
}
