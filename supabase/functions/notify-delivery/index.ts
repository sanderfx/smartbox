import { createClient } from 'npm:@supabase/supabase-js@2';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 if(req.method!=='POST')return reply({error:'Método inválido'},405);
 try{
 const url=Deno.env.get('SUPABASE_URL')!; const auth=req.headers.get('Authorization')||'';
 const user=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}}});
 const {data:u,error:ue}=await user.auth.getUser(); if(ue||!u.user)return reply({error:'Não autenticado'},401);
 const {data:admin}=await user.rpc('is_admin'); if(!admin)return reply({error:'Acesso negado'},403);
 const {id}=await req.json(); if(typeof id!=='string'||!/^[0-9a-f-]{36}$/i.test(id))return reply({error:'ID inválido'},400);
 const token=Deno.env.get('WA_TOKEN'), phone=Deno.env.get('WA_PHONE_ID'), version=Deno.env.get('WA_GRAPH_VERSION');
 if(!token||!phone||!version||!/^v\d+\.\d+$/.test(version)||!/^\d+$/.test(phone))return reply({error:'Configure os secrets WhatsApp'},503);
 const db=createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
 const {data:d,error:de}=await db.from('deliveries').update({notification:'processing'}).eq('id',id).eq('notification','awaiting').eq('status','pending').select().maybeSingle();
 if(de||!d)return reply({error:'Registro não disponível para envio'},409);
 const {data:unit,error:unitError}=await db.from('units').select('phone1,phone2,opt1,opt2').eq('block',d.block).eq('house',d.house).single();
 if(unitError||!unit){await db.from('deliveries').update({notification:'failed'}).eq('id',id);return reply({error:'Unidade indisponível'},500)}
 const normalize=(n:string)=>{const s=n.replace(/\D/g,'');return s.length===10||s.length===11?'55'+s:s};
 const recipients=[...new Set([unit.opt1?unit.phone1:'',unit.opt2?unit.phone2:''].filter(Boolean).map(normalize))];
 let accepted=0;
 for(const to of recipients){try{const r=await fetch(`https://graph.facebook.com/${version}/${phone}/messages`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to,type:'template',template:{name:'smartbox_entrega',language:{code:'pt_BR'},components:[{type:'body',parameters:[d.company,String(d.block),d.house,String(d.quantity)].map(text=>({type:'text',text}))}]}}),signal:AbortSignal.timeout(12000)});if(r.ok)accepted++}catch{/* resultado incerto: não repetir automaticamente */}}
 const notification=!recipients.length?'no_consent':accepted===recipients.length?'accepted':accepted?'partial':'failed';
 const {error:saveError}=await db.from('deliveries').update({notification}).eq('id',id);if(saveError)return reply({error:'Envio processado; status não salvo. Não reenvie sem conferir.'},500);
 return reply({notification,accepted,total:recipients.length});
 }catch{return reply({error:'Falha no processamento. Confira o estado no painel antes de repetir.'},500)}
});
