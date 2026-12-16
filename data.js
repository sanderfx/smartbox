import {CONFIG} from './config.js';
export const connected=CONFIG.mode==='supabase';
export const companies=['Shopee','Mercado Livre','Magalu','Correios','Amazon','Outros'];
let client;
export async function db(){if(!connected)return null;if(!CONFIG.url||!CONFIG.key)throw Error('Configure config.js primeiro.');if(!client){const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');client=createClient(CONFIG.url,CONFIG.key);}return client;}
const storage='smartbox-demo-v1';
function read(){try{return JSON.parse(localStorage.getItem(storage))||{units:[],deliveries:[]}}catch{return {units:[],deliveries:[]}}}
function write(x){localStorage.setItem(storage,JSON.stringify(x))}
function check(r){if(r.error)throw Error(r.error.message);return r.data}
export async function session(){return connected?check(await (await db()).auth.getSession()).session:null}
export async function login(email,password){if(!connected)throw Error("Configure o Supabase para acessar o painel.");return check(await (await db()).auth.signInWithPassword({email,password}))}
export async function logout(){if(connected)check(await (await db()).auth.signOut())}
export async function units(){return connected?check(await (await db()).from('units').select('*').order('block').order('house')):read().units}
export async function saveUnit(u){if(connected)return check(await (await db()).from('units').upsert(u,{onConflict:'block,house'}));let x=read();let i=x.units.findIndex(v=>v.block===u.block&&v.house===u.house);if(i<0)x.units.push({...u,id:crypto.randomUUID()});else x.units[i]={...x.units[i],...u};write(x)}
export async function deliveries(){return connected?check(await (await db()).from('deliveries').select('*').order('created_at',{ascending:false})):read().deliveries.slice().reverse()}
export async function register(d){if(connected)return check(await (await db()).rpc('register_with_shared_key',{p_key:d.code,p_name:d.courier,p_doc:d.doc,p_doc_type:d.docType,p_company:d.company,p_block:d.block,p_house:d.house,p_quantity:d.quantity}));let x=read();let u=x.units.find(v=>v.block===d.block&&v.house===d.house);if(!u)throw Error('Unidade não cadastrada no simulador. Cadastre no painel administrativo deste navegador.');let id=crypto.randomUUID();x.deliveries.push({...d,doc_type:d.docType,id,created_at:new Date().toISOString(),status:'pending',notification:'simulated'});write(x);return id}
export async function pickup(id){if(connected)return check(await (await db()).from('deliveries').update({status:'collected'}).eq('id',id));let x=read();let d=x.deliveries.find(v=>v.id===id);if(d)d.status='collected';write(x)}
export async function isAdmin(){return connected?check(await (await db()).rpc('is_admin')):false}
export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export async function setSharedKey(key){return check(await (await db()).rpc('set_shared_delivery_key',{p_key:key}))}
export async function notify(id){return check(await (await db()).functions.invoke("notify-delivery",{body:{id}}))}
