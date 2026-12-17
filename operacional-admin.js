import {connected,session,login,logout,isAdmin,units,saveUnit,deliveries,pickup,esc,db} from './data.js';const $=id=>document.getElementById(id);let all=[];$('blocks').innerHTML=Array.from({length:8},(_,i)=>`<option value="${i+1}">Bloco ${i+1}</option>`).join('');$('mode').textContent=connected?'Supabase conectado — registro operacional; fechadura física ainda não integrada.':'Painel bloqueado: configure o Supabase em config.js.';
async function start(){try{if(!connected||!await session()||!await isAdmin()){$('login').hidden=false;$('dashboard').hidden=true;return}$('login').hidden=true;$('dashboard').hidden=false;$('logout').hidden=!connected;await refreshHours();await refresh();await refreshKeyStatus()}catch(e){$('mode').textContent=e.message}}
$('loginForm').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target);try{await login(f.get('email'),f.get('password'));if(!await isAdmin()){await logout();throw Error('Usuário sem autorização administrativa.')}await start()}catch(e){$('loginError').textContent=e.message}};$('logout').onclick=async()=>{await logout();$('dashboard').hidden=true;$('loginForm').reset();await start()};
$('unitForm').onsubmit=async e=>{e.preventDefault();let f=Object.fromEntries(new FormData(e.target));let u={block:+f.block,house:f.house.trim(),name1:f.name1.trim(),phone1:f.phone1.replace(/\D/g,''),name2:f.name2.trim(),phone2:f.phone2.replace(/\D/g,''),opt1:!!f.opt1,opt2:!!f.opt2};try{if(!u.house||!u.name1||!/^\d{10,15}$/.test(u.phone1)||Boolean(u.name2)!==Boolean(u.phone2)||(u.phone2&&!/^\d{10,15}$/.test(u.phone2)))throw Error('Preencha os nomes e telefones válidos. O segundo morador é opcional, mas exige ambos os campos.');await saveUnit(u);$('saveStatus').textContent='Unidade salva.';e.target.reset();await refresh()}catch(e){$('saveStatus').textContent=e.message}};
async function refresh(){all=await units();let ds=await deliveries();let today=new Date().toLocaleDateString('pt-BR');$('stats').innerHTML=[['Blocos',8],['Unidades',all.length],['Pacotes hoje',ds.filter(d=>new Date(d.created_at).toLocaleDateString('pt-BR')===today).reduce((a,d)=>a+d.quantity,0)],['Pendentes',ds.filter(d=>d.status==='pending').reduce((a,d)=>a+d.quantity,0)]].map(([a,b])=>`<div class="stat"><strong>${b}</strong>${a}</div>`).join('');$('units').innerHTML=all.map((u,i)=>`<tr><td>${u.block}</td><td>${esc(u.house)}</td><td>${esc(u.name1)}${u.name2?' / '+esc(u.name2):''}</td><td><button data-edit="${i}">Editar</button></td></tr>`).join('');document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{let u=all[+b.dataset.edit];for(let k of ['block','house','name1','phone1','name2','phone2'])$('unitForm').elements[k].value=u[k]??'';$('unitForm').elements.opt1.checked=!!u.opt1;$('unitForm').elements.opt2.checked=!!u.opt2;$('unitForm').scrollIntoView({behavior:'smooth'})});$('deliveries').innerHTML=ds.map((d,i)=>`<tr><td>${new Date(d.created_at).toLocaleString('pt-BR')}</td><td>${d.block} / ${esc(d.house)}</td><td>${esc(d.company)}</td><td>${esc(d.courier)}<br><small>${esc(d.doc_type||'Documento antigo')} ••••${esc(d.doc)}</small></td><td>${d.quantity}</td><td>${d.status==='collected'?'Retirado':d.verification_status==='declared'?'Aguardando confirmação física':d.verification_status==='confirmed'?'Recebido confirmado':'Pendente (legado)'}</td><td>${d.status==='pending'?(d.verification_status==='declared'?`<button data-confirm="${i}">Confirmar recebimento físico</button>`:`<button data-pick="${i}">Registrar retirada</button>`):'—'}</td></tr>`).join('');document.querySelectorAll('[data-pick]').forEach(b=>b.onclick=async()=>{try{await pickup(ds[+b.dataset.pick].id);await refresh()}catch(e){$('deliveryStatus').textContent=e.message}});document.querySelectorAll('[data-confirm]').forEach(b=>b.onclick=async()=>{if(!confirm('Confirma que o pacote foi recebido fisicamente?'))return;b.disabled=true;try{const r=await (await db()).rpc('smartbox_confirm_delivery',{p_id:ds[+b.dataset.confirm].id});if(r.error||!r.data)throw Error(r.error?.message||'Registro não confirmado.');await refresh()}catch(e){$('deliveryStatus').textContent=e.message;b.disabled=false}});$('notifications').innerHTML=ds.slice(0,20).map(d=>`<p>📦 Bloco ${d.block}, casa ${esc(d.house)} — ${d.quantity} pacote(s) de ${esc(d.company)}. Destinatários cadastrados: ${all.find(u=>u.block===d.block&&u.house===d.house)?.name2?2:1}. Status: ${esc(d.notification)}.</p>`).join('')||'<p>Nenhum registro.</p>'}async function init(){try{await start()}catch(e){$('dashboard').hidden=true;$('loginError').textContent=e.message}}async function refreshKeyStatus(){
 const form=$('keyModeForm'),select=form.elements.requireKey,button=form.querySelector('button');
 select.disabled=true;button.disabled=true;
 try{
  const cl=await db();
  const [mode,r]=await Promise.all([cl.from('delivery_hours').select('require_key').eq('singleton',true).single(),cl.rpc('smartbox_key_status')]);
  if(mode.error||typeof mode.data?.require_key!=='boolean')throw Error('Configuração indisponível.');
  const required=mode.data.require_key;
  select.value=String(required);
  $('keyModeStatus').textContent=required?'Senha obrigatória.':'Recebimento sem senha ativado.';
  $('keyState').textContent=r.error?'Não foi possível verificar a chave.':r.data?'Chave cadastrada — '+(required?'exigência ativa.':'guardada, mas não exigida.'):(required?'Nenhuma chave cadastrada. Salve uma chave abaixo ou desative a exigência.':'Nenhuma chave cadastrada. Ela não é exigida no momento.');
  select.disabled=false;button.disabled=false;
 }catch(e){$('keyModeStatus').textContent='Não foi possível carregar a configuração.';$('keyState').textContent='Não foi possível verificar a chave.';}
}
$('keyModeForm').onsubmit=async e=>{
 e.preventDefault();const form=e.target,select=form.elements.requireKey,button=form.querySelector('button');
 const required=select.value==='true';
 if(!required&&!confirm('Desativar a senha? Qualquer pessoa com acesso ao portal poderá solicitar registros. A confirmação física continuará necessária.'))return;
 select.disabled=true;button.disabled=true;
 try{
  const r=await (await db()).from('delivery_hours').update({require_key:required}).eq('singleton',true).select('require_key').single();
  if(r.error||r.data?.require_key!==required)throw Error(r.error?.message||'Alteração não confirmada.');
  await refreshKeyStatus();
  $('keyModeStatus').textContent=required?'Configuração salva: senha obrigatória.':'Configuração salva: recebimento sem senha.';
 }catch(e){$('keyModeStatus').textContent='Não foi possível salvar: '+e.message;select.disabled=false;button.disabled=false;}
};
$('sharedKeyForm').onsubmit=async e=>{
 e.preventDefault();const form=e.target,key=form.elements.key.value;
 if(!/^[!-~]{1,64}$/.test(key)){ $('codeResult').textContent='Informe uma chave de até 64 caracteres ASCII, sem espaços.';return; }
 if(key!==form.elements.confirmKey.value){$('codeResult').textContent='As chaves não coincidem.';return;}
 if(!confirm('Salvar esta chave? Ela substituirá a anterior para todas as casas e desativará os códigos antigos.'))return;
 const button=form.querySelector('button');button.disabled=true;
 try{const r=await (await db()).rpc('smartbox_set_key',{p_key:key});if(r.error)throw Error(r.error.message);form.reset();$('codeResult').textContent='Chave cadastrada. Não será exibida novamente.';await refreshKeyStatus()}catch(e){$('codeResult').textContent=e.message}finally{button.disabled=false}
};async function refreshHours(){
 const form=$('hoursForm'),button=form.querySelector('button');
 button.disabled=true;
 try {
  const r=await (await db()).from('delivery_hours').select('opens_at,closes_at').eq('singleton',true).single();
  if(r.error||!r.data)throw Error(r.error?.message||'Horário não encontrado.');
  form.elements.opens.value=r.data.opens_at.slice(0,5);form.elements.closes.value=r.data.closes_at.slice(0,5);
  $('hoursStatus').textContent='Horário atual: '+form.elements.opens.value+' até '+form.elements.closes.value+' (Brasília).';
  button.disabled=false;
 }catch(e){$('hoursStatus').textContent='Não foi possível carregar o horário. Atualize o painel.';}
}
$('hoursForm').onsubmit=async e=>{
 e.preventDefault();const form=e.target,button=form.querySelector('button');
 const opens=form.elements.opens.value,closes=form.elements.closes.value;
 if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(opens)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(closes)||opens>=closes){$('hoursStatus').textContent='Escolha um horário de encerramento posterior ao início, no mesmo dia.';return;}
 button.disabled=true;
 try{
  const r=await (await db()).from('delivery_hours').update({opens_at:opens,closes_at:closes}).eq('singleton',true).select('opens_at,closes_at').single();
  if(r.error||!r.data)throw Error(r.error?.message||'Alteração não confirmada.');
  form.elements.opens.value=r.data.opens_at.slice(0,5);form.elements.closes.value=r.data.closes_at.slice(0,5);
  $('hoursStatus').textContent='Horário salvo: '+form.elements.opens.value+' até '+form.elements.closes.value+' (Brasília).';
 }catch(e){$('hoursStatus').textContent='Não foi possível salvar o horário. '+e.message;}
 finally{button.disabled=false;}
};
$('refresh').onclick=()=>Promise.all([refresh(),refreshHours(),refreshKeyStatus()]).catch(e=>$('mode').textContent=e.message);init();
