import {db,connected} from './data.js';
const $=id=>document.getElementById(id);
let pending=false;
function clearToken(){ $('benchToken').value='';$('benchTokenArea').hidden=true; }
function showConnection(text,state){$('benchConnection').textContent=text;$('benchConnection').dataset.state=state;}
function clearReadings(){for(const id of ['benchDoor','benchRed','benchGreen','benchRssi'])$(id).textContent='—';}
async function refreshBench(){
 if(!connected||$('dashboard').hidden||pending)return;
 pending=true;
 try{
  const r=await (await db()).from('smartbox_bench_status').select('last_seen,front_open,led_red,led_green,rssi').eq('singleton',true).single();
  if($('dashboard').hidden)return;
  if(r.error||!r.data)throw Error('Dados indisponíveis.');
  const d=r.data;
  if(!d.last_seen){showConnection('Aguardando conexão','waiting');clearReadings();$('benchLast').textContent='Nenhuma leitura recebida.';return;}
  const t=new Date(d.last_seen),age=Date.now()-t.getTime(),online=age>=-10000&&age<90000;
  showConnection(online?'Online':'Sem comunicação recente',online?'online':'offline');
  $('benchLast').textContent='Última leitura: '+t.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'});
  if(!online){clearReadings();return;}
  $('benchDoor').textContent=d.front_open===null?'Não conectado':d.front_open?'Aberta':'Fechada';
  $('benchRed').textContent=d.led_red===null?'Não conectado':d.led_red?'Aceso':'Apagado';
  $('benchGreen').textContent=d.led_green===null?'Não conectado':d.led_green?'Aceso':'Apagado';
  $('benchRssi').textContent=d.rssi+' dBm';
 }catch{showConnection('Consulta indisponível','offline');clearReadings();$('benchLast').textContent='Não foi possível consultar a placa.';}
 finally{pending=false;}
}
$('benchTokenButton').onclick=async()=>{
 if(!confirm('Gerar uma nova credencial? A anterior perderá o acesso à telemetria.'))return;
 clearToken();$('benchTokenButton').disabled=true;
 try{
  const r=await (await db()).rpc('smartbox_rotate_bench_token');
  if(r.error||typeof r.data!=='string'||! /^[0-9a-f]{64}$/.test(r.data))throw Error('Não foi possível gerar a credencial.');
  if($('dashboard').hidden)return;
  $('benchToken').value=r.data;$('benchTokenArea').hidden=false;
  $('benchTokenStatus').textContent='Credencial criada. Copie para a configuração local do ESP32.';
  await refreshBench();
 }catch(e){$('benchTokenStatus').textContent=e.message;}
 finally{$('benchTokenButton').disabled=false;}
};
$('benchCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('benchToken').value);$('benchTokenStatus').textContent='Credencial copiada. Guarde-a somente no dispositivo.';}catch{$('benchToken').type='text';$('benchToken').select();$('benchTokenStatus').textContent='Copie manualmente e depois limpe o campo.';}};
$('benchHide').onclick=()=>{clearToken();$('benchToken').type='password';$('benchTokenStatus').textContent='Credencial removida da tela.';};
new MutationObserver(()=>{if($('dashboard').hidden){clearToken();$('benchToken').type='password';clearReadings();}else refreshBench();}).observe($('dashboard'),{attributes:true,attributeFilter:['hidden']});
setInterval(refreshBench,15000);refreshBench();
