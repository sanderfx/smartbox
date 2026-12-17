import {companies,db,esc,connected} from './data.js';
(function portal(){
 const $=id=>document.getElementById(id);
 let updatingHours=false,requireKey=true;
 function syncKeyField(){const field=$("keyField"),code=$("code"),desc=$("confirmDesc");if(!field||!code||!desc)return;field.style.display=requireKey?"":"none";code.required=requireKey;code.disabled=busy||!requireKey;if(!requireKey)code.value="";desc.textContent=requireKey?"Confira o destino e solicite a chave de entrega ao morador.":"Confira o destino e a quantidade de pacotes.";}

 async function loadHours(){
  const label=$("deliveryHours");if(!label||updatingHours)return;
  updatingHours=true;
  try{
   if(!connected)throw Error("Offline");
   const r=await (await db()).from("delivery_hours").select("opens_at,closes_at,require_key").eq("singleton",true).single();
   if(r.error||!r.data)throw Error("Horário indisponível");
   const format=t=>t.slice(0,5).replace(":","h");
   label.textContent=format(r.data.opens_at)+" — "+format(r.data.closes_at);
   if(typeof r.data.require_key==="boolean"){requireKey=r.data.require_key;syncKeyField();}
  }catch{label.textContent="Horário indisponível";}
  finally{updatingHours=false;}
 }
 loadHours();setInterval(loadHours,30000);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)loadHours()});
 const fresh=()=>({courier:"",doc:"",docType:"CPF",company:"",block:0,house:"",quantity:1});
 let step=0,busy=false,st=fresh();
 const steps=["Identificação","Transportadora","Destino","Confirmação"];
 const marks=["S","ML","M","C","A","•••"];
 function render(focus=false){
  $("progress").innerHTML=step<=3?`<div class="step-top"><span>${steps[step]}</span><span>Etapa ${step+1} de 4</span></div><div class="progress" aria-label="Etapa ${step+1} de 4">${steps.map((_,i)=>`<span class="${i===step?"active":i<step?"done":""}"></span>`).join("")}</div>`:"";
  let h="";
  if(step===0)h=`<h1>Olá, entregador!</h1><p>Identifique-se para registrar a encomenda.</p><form id="form"><label class="field">Seu nome<input name="courier" autocomplete="name" placeholder="Nome do entregador" required minlength="2" maxlength="100" value="${esc(st.courier)}"></label><label class="field">Tipo de documento<select name="docType"><option value="CPF" ${st.docType==="CPF"?"selected":""}>CPF</option><option value="RG" ${st.docType==="RG"?"selected":""}>RG</option></select></label><label class="field"><span id="docLabel">${st.docType==="CPF"?"CPF completo":"RG completo"}</span><input name="doc" required maxlength="20" autocomplete="off" ${st.docType==="CPF"?'inputmode="numeric"':'autocapitalize="characters"'} placeholder="${st.docType==="CPF"?"Digite os 11 números":"Digite o número completo"}"><span class="help">Por privacidade, somente os quatro últimos caracteres serão enviados ao registro.</span></label><button class="primary" type="submit">Continuar</button></form>`;
  if(step===1)h=`<h1>Qual é a transportadora?</h1><p>Escolha a empresa responsável pela entrega.</p><div class="choices">${companies.map((c,i)=>`<button type="button" class="company brand-${i}" data-company="${i}"><span aria-hidden="true" class="company-mark">${marks[i]||"•"}</span><span>${esc(c)}</span></button>`).join("")}</div>`;
  if(step===2)h=`<h1>Destino da entrega</h1><p>Selecione o bloco e informe o número da casa.</p><h2>Bloco</h2><div class="blocks">${Array.from({length:8},(_,i)=>`<button type="button" class="block ${st.block===i+1?"selected":""}" aria-pressed="${st.block===i+1}" data-block="${i+1}">Bloco ${i+1}</button>`).join("")}</div><form id="form"><label class="field">Número da casa<input name="house" required maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="Ex.: 12" value="${esc(st.house)}"></label><button class="primary" type="submit">Confirmar destino</button></form>`;
  if(step===3)h=`<h1>Confirme a entrega</h1><p id="confirmDesc">Confira o destino e solicite a chave de entrega ao morador.</p><div class="summary"><dl><div><dt>Destino</dt><dd>Bloco ${st.block} · Casa ${esc(st.house)}</dd></div><div><dt>Transportadora</dt><dd>${esc(st.company)}</dd></div><div class="wide-detail"><dt>Entregador</dt><dd>${esc(st.courier)} · ${esc(st.docType)} ••••${esc(st.doc)}</dd></div></dl></div><div class="counter-wrap"><span>Quantidade de pacotes</span><div class="counter"><button type="button" id="minus" aria-label="Diminuir quantidade" ${st.quantity===1?"disabled":""}>−</button><output id="quantity" aria-live="polite">${st.quantity}</output><button type="button" id="plus" aria-label="Aumentar quantidade" ${st.quantity===50?"disabled":""}>+</button></div></div><form id="registerForm"><label id="keyField" class="field">Chave de entrega<input id="code" name="code" type="password" required autocomplete="off" maxlength="64" placeholder="Digite a chave do morador"><span class="help">A chave é validada pelo servidor.</span></label><button id="register" class="primary" type="submit">Registrar ${st.quantity} pacote(s)</button></form>`;
  if(step===5)h=`<div class="result-mark" aria-hidden="true">✓</div><h1>Registro de entrega recebido!</h1><div class="receipt"><strong>Bloco ${st.block} · Casa ${esc(st.house)}</strong>${st.quantity} pacote(s) · ${esc(st.company)}<p>Aguardando confirmação física pela administração.</p></div><p>O registro foi enviado. A fechadura ainda não é acionada pelo portal.</p><div class="actions"><button class="primary" id="again">Nova entrega</button><button class="secondary" id="finish">Finalizar atendimento</button></div>`;
  if(step===6)h=`<div class="result-mark" aria-hidden="true">✓</div><h1>Atendimento finalizado</h1><p>Obrigado pela entrega.</p><button class="primary" id="restart">Novo atendimento</button>`;
  $("screen").innerHTML=h+(step>0&&step<4?'<button type="button" class="back" id="back">‹ Voltar</button>':"")+'<p id="error" class="error" role="alert"></p>';
  if(step===3){syncKeyField();loadHours();}
  if(focus){const heading=$("screen").querySelector("h1");heading?.setAttribute("tabindex","-1");heading?.focus({preventScroll:true});}
  const click=(id,fn)=>{if($(id))$(id).onclick=fn};
  if($("form"))$("form").onsubmit=e=>{
   e.preventDefault();const f=new FormData(e.target);
   if(step===0){st.courier=f.get("courier").trim();st.docType=f.get("docType");const raw=f.get("doc").replace(/[.\-\s]/g,"").toUpperCase();if(st.docType==="CPF"?!/^\d{11}$/.test(raw):!/^\d{4,14}[0-9X]$/.test(raw))return error(st.docType==="CPF"?"Digite os 11 números do CPF.":"Digite o RG completo, com números e, quando houver, X final.");st.doc=raw.slice(-4);if(st.courier.length<2)return error("Informe um nome válido.");}
   else{st.house=f.get("house").trim();if(!st.block||!st.house)return error("Escolha o bloco e informe a casa.");}
   step++;render(true);
  };
  const docType=$("form")?.elements?.docType;if(docType)docType.onchange=()=>{const doc=$("form").elements.doc;const cpf=docType.value==="CPF";doc.value="";$("docLabel").textContent=cpf?"CPF completo":"RG completo";doc.placeholder=cpf?"Digite os 11 números":"Digite o número completo";if(cpf){doc.setAttribute("inputmode","numeric");doc.removeAttribute("autocapitalize")}else{doc.removeAttribute("inputmode");doc.setAttribute("autocapitalize","characters")}$("error").textContent="";};
  document.querySelectorAll("[data-company]").forEach(b=>b.onclick=()=>{st.company=companies[+b.dataset.company];step=2;render(true)});
  document.querySelectorAll("[data-block]").forEach(b=>b.onclick=()=>{st.block=+b.dataset.block;document.querySelectorAll("[data-block]").forEach(x=>{x.classList.toggle("selected",x===b);x.setAttribute("aria-pressed",String(x===b))})});
  function adjust(n){st.quantity=Math.max(1,Math.min(50,st.quantity+n));$("quantity").textContent=st.quantity;$("minus").disabled=st.quantity===1;$("plus").disabled=st.quantity===50;$("register").textContent=`Registrar ${st.quantity} pacote(s)`;}
  click("minus",()=>adjust(-1));click("plus",()=>adjust(1));
  if($("registerForm"))$("registerForm").onsubmit=async e=>{
   e.preventDefault();
   if(busy)return;
   loadHours();
   if(!connected)return error("Sistema indisponível. Contate a administração.");
   const key=requireKey?$("code").value:null;
   if(requireKey&&!/^[!-~]{1,64}$/.test(key))return error("Informe a chave de entrega fornecida pelo morador.");
   if(!st.submission)st.submission=crypto.randomUUID();
   busy=true;
   $("screen").querySelectorAll("button,input").forEach(el=>el.disabled=true);
   $("register").textContent="Registrando…";
   try{
    const response=await (await db()).rpc("smartbox_register_delivery",{p_key:key,p_submission:st.submission,p_name:st.courier,p_doc:st.doc,p_doc_type:st.docType,p_company:st.company,p_block:st.block,p_house:st.house,p_quantity:st.quantity});
    if(response.error)throw Error("Não foi possível confirmar o registro. Tente novamente com os mesmos dados.");
    if(!response.data?.ok)throw Error(response.data?.message||"Registro não confirmado.");
    delete st.submission;step=5;render(true);
   }catch(e){busy=false;render();error(e.message)}finally{busy=false}
  };
  click("again",()=>{st={...st,submission:undefined,block:0,house:"",quantity:1};step=1;render(true)});
  click("finish",()=>{step=6;render(true)});
  click("restart",()=>{st=fresh();step=0;render(true)});
  click("back",()=>{if(step===2&&$("form"))st.house=$("form").elements.house.value;step--;render(true)});
 }
 function error(s){$("error").textContent=s;}
 render();
})();
