// Conduz a app de teste com toques e teclado verdadeiros (adb) e guarda imagens. Sem IA e sem chaves.
import { execFileSync as X } from 'node:child_process'; import fs from 'node:fs';
const ID = 'pt.bruno.leituradiaria.teste', OUT = 'saida'; fs.mkdirSync(OUT, { recursive: true });
const raw = (...a) => X('adb', a, { maxBuffer: 1 << 26, timeout: 60000 }), adb = (...a) => { try { return raw(...a).toString(); } catch (e) { return 'ERRO ' + e.message; } }, sh = (...a) => adb('shell', ...a);
const T = ms => new Promise(r => setTimeout(r, ms)), L = [], log = (...a) => { const s = a.join(' '); console.log(s); L.push(s); fs.writeFileSync(OUT + '/registo.txt', L.join('\n')); };
const avisos = () => { for (const m of new Set([...sh('dumpsys', 'window', 'windows').matchAll(/Application Not Responding: ([\w.]+)/g)].map(m => m[1]))) { if (m === ID) log('PROBLEMA a app ficou parada (ANR)'); else { log('   (aviso do telemovel fechado: ' + m + ')'); sh('am', 'force-stop', m); sh('sleep', '2'); abre(); sh('sleep', '4'); } } };
const fs_b64 = () => fs.readFileSync('app-teste/livro.epub').toString('base64');
let ws, n = 0, wait = new Map(), k = 0, off = [0, 0];
async function liga() {
  for (let i = 0; i < 60; i++) { try {
    const s = (sh('cat', '/proc/net/unix').match(/webview_devtools_remote_\d+/g) || []).pop(), pid = sh('pidof', ID).trim(); if (!s || !pid) throw 0;
    adb('forward', 'tcp:9333', 'localabstract:webview_devtools_remote_' + pid);
    const p = (await (await fetch('http://127.0.0.1:9333/json')).json()).find(x => x.type === 'page'); if (!p) throw 0;
    ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { wait.get(d.id)?.(d); wait.delete(d.id); } else if (d.method === 'Runtime.exceptionThrown') log('ERRO-JS', (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text).slice(0, 300)); };
    await cdp('Runtime.enable'); return true;
  } catch (e) { await T(1500); if (i % 12 === 11) { avisos(); log('   a app nao respondeu; pid', sh('pidof', ID).trim(), (adb('logcat', '-d', '-b', 'crash,events', '-t', '400').split('\n').filter(l => l.includes(ID) && /am_(kill|anr|crash|proc_died)|FATAL|Process:/.test(l)).slice(-4).join(' | ')).slice(0, 600)); abre(); } } } throw new Error('nao liguei a pagina da app'); }
const cdp = (method, params = {}) => new Promise((ok, no) => { const id = ++n; wait.set(id, ok); ws.send(JSON.stringify({ id, method, params })); setTimeout(() => { if (wait.delete(id)) no(new Error('sem resposta: ' + method)); }, 15000); });
const js = async e => { const r = (await cdp('Runtime.evaluate', { expression: e, returnByValue: true, awaitPromise: true })).result; if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const VIS = `window.__v=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>1&&r.height>1&&s.visibility!=='hidden'&&s.display!=='none'&&r.right>0&&r.left<innerWidth}`;
let voltas = 0;
const eventos = () => adb('logcat', '-d', '-b', 'all', '-t', '6000').split('\n').filter(l => /am_(kill|anr|crash|proc_died|low_memory)|wm_(finish|pause|stop|set_resumed|on_paused|restart)|lowmemorykiller|FATAL|Force stopping|Killing \d+|has died|chromium.*(crash|kill|ERROR)|Renderer/i.test(l));
async function frente() { for (let i = 0; i < 4; i++) { const w = (sh('dumpsys', 'window').match(/mCurrentFocus=.*/) || [''])[0]; if (w.includes(ID)) return; if (!w || /=null/.test(w)) { await T(2500); continue; }
  log('   A APP SAIU DA FRENTE ->', w.slice(0, 110), 'pid', sh('pidof', ID).trim()); eventos().slice(-14).forEach(l => log('      ' + l.slice(0, 190))); if (++voltas > 5) return; avisos(); abre(); await T(6000); try { ws.close(); } catch (e) {} await liga(); return; } }
async function foto(nome, check = true) { avisos(); await frente();
  const f = `${OUT}/${String(++k).padStart(2, '0')}-${nome}.png`; try { fs.writeFileSync(f, raw('exec-out', 'screencap', '-p')); } catch (e) { log('sem foto', nome); }
  if (!check) return; try {
    const r = await js(`(${VIS},(()=>{const o=[];const W=innerWidth;if(document.documentElement.scrollWidth>W+1)o.push('pagina mais larga que o ecra: '+document.documentElement.scrollWidth+'>'+W);
      for(const e of document.querySelectorAll('button,a,h1,h2,h3,p,label,input,td,th')){if(!__v(e)||e.closest('[aria-hidden=true],[inert]'))continue;const r=e.getBoundingClientRect(),t=(e.innerText||e.placeholder||e.getAttribute('aria-label')||'').trim().slice(0,40);
        let p=e.parentElement,rol=false;while(p){const s=getComputedStyle(p).overflowX;if(s==='auto'||s==='scroll'){rol=true;break}p=p.parentElement}
        if(!rol&&(r.right>W+2||r.left<-2)&&t)o.push('sai do ecra: '+e.tagName+' «'+t+'»');
        const s=getComputedStyle(e);if(e.tagName==='BUTTON'&&t&&(e.scrollWidth>e.clientWidth+3||e.scrollHeight>e.clientHeight+6)&&s.overflow!=='visible'&&s.textOverflow!=='ellipsis')o.push('texto cortado no botao: «'+t+'»');}
      return {o:[...new Set(o)].slice(0,8),b:[...document.querySelectorAll('button,a')].filter(e=>__v(e)&&!e.closest('[inert]')).map(e=>(e.innerText||e.getAttribute('aria-label')||'').trim().replace(/\\s+/g,' ').slice(0,24)).filter(Boolean).slice(0,24)}})())`);
    log(`[${k}] ${nome} | botoes: ${r.b.join(' · ')}`); r.o.forEach(x => log('   PROBLEMA', x));
  } catch (e) { log('   verificacao falhou', e.message.slice(0, 160)); } }
async function ponto(sel) { return js(`(async()=>{${VIS};const es=[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>__v(e)&&!e.closest('[inert]'));if(!es.length)return null;const e=es[0];e.scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,500));const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,t=document.elementFromPoint(x,y);return{x:x*devicePixelRatio,y:y*devicePixelRatio,tapado:!(t&&(e.contains(t)||t.contains(e)))&&t?(t.tagName+'.'+t.className).slice(0,60):''}})()`); }
async function toca(sel, ms = 1500) { const p = await ponto(sel); if (!p) { log('   nao encontrei', sel); return false; } if (p.tapado) log('   PROBLEMA tapado por', p.tapado, sel); sh('input', 'tap', String(Math.round(p.x + off[0])), String(Math.round(p.y + off[1]))); await T(ms); return true; }
async function calibra() { await js(`window.__c=null;addEventListener('pointerdown',e=>{__c=[e.clientX*devicePixelRatio,e.clientY*devicePixelRatio]},{capture:true,once:true});addEventListener('click',e=>{e.stopPropagation();e.preventDefault()},{capture:true,once:true})`);
  const [w, h] = sh('wm', 'size').match(/(\d+)x(\d+)/g).pop().split('x').map(Number), x = Math.round(w * .5), y = Math.round(h * .45); avisos(); sh('input', 'tap', String(x), String(y)); await T(2500); const c = await js('__c'); if (c) off = [x - c[0], y - c[1]]; log('desvio', off, 'ecra', w, h, 'css', await js('innerWidth+"x"+innerHeight+" dpr "+devicePixelRatio+" "+navigator.userAgent.match(/Chrome.[0-9]+/)')); }
const escreve = async (sel, t, foi) => { if (!await toca(sel, 1200)) return; if (foi) await js(`document.querySelector(${JSON.stringify(sel)}).value=''`); sh('input', 'text', t); await T(900); };
const tecladoTapa = async nome => { const r = await js(`(()=>{const e=document.activeElement,r=e.getBoundingClientRect(),v=visualViewport;return{t:e.id,ok:r.bottom<=v.height+v.offsetTop&&r.top>=0,b:Math.round(r.bottom),h:Math.round(v.height)}})()`); const kb = /mInputShown=true/.test(sh('dumpsys', 'input_method')); log('   teclado', nome, 'aberto', kb, JSON.stringify(r)); if (kb && !r.ok) log('   PROBLEMA o teclado tapa o campo', r.t); };
const abre = () => sh('monkey', '-p', ID, '-c', 'android.intent.category.LAUNCHER', '1');
const folha = () => js(`document.querySelector('#sheet').classList.contains('on')`), leitor = () => js(`!!document.querySelector('[data-act=rclose]')`), estado = () => js(`JSON.stringify([!document.querySelector('.auth'),Object.keys(localStorage).length,(JSON.parse(localStorage['ld-v4']||'{}').entries||[]).length])`);
const naFrente = () => new RegExp('(mCurrentFocus|mFocusedApp).*' + ID).test(sh('dumpsys', 'window'));
const passo = async (nome, f) => { log('== ' + nome); try { await f(); } catch (e) { log('   FALHOU', nome, e.message.slice(0, 200)); await foto('falha-' + nome.replace(/\W+/g, '-'), false); } };

sh('settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '1'); await T(15000); avisos();
abre(); await T(9000); await liga(); await T(3000);
await passo('entrada', async () => { await foto('entrada'); await calibra(); });
await passo('criar conta', async () => {
  await toca('[data-act=authtab][data-v=criar]'); await foto('criar-conta');
  await escreve('#an', 'Ana%sTeste'); await tecladoTapa('nome'); await foto('teclado-nome'); sh('input', 'keyevent', '111'); await T(500);
  await escreve('#ah', 'ana_teste', true); sh('input', 'keyevent', '111');
  await js(`(()=>{const e=document.querySelector('#ab');e.value='1990-05-10';e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`);
  await escreve('#ae', 'ana@example.com'); await escreve('#ap', 'Livro#2026x'); await tecladoTapa('palavra-passe'); await foto('teclado-senha'); sh('input', 'keyevent', '111'); await T(600);
  await foto('antes-de-criar'); await toca('#asub', 5000); await foto('depois-de-criar');
  const err = await js(`document.querySelector('#aerr')?.innerText||''`); if (err) log('   erro na conta:', err); });
await passo('primeiros passos', async () => { for (let i = 0; i < 4 && await folha(); i++) { await foto('folha-' + i); sh('input', 'keyevent', '4'); await T(1500); } await foto('inicio'); });
const tabs = await js(`[...document.querySelectorAll('#tabs a,#tabs button')].map((e,i)=>e.getAttribute('href')||e.dataset.v||e.dataset.r||String(i))`).catch(() => []); log('separadores', tabs.join(' '));
for (let i = 0; i < tabs.length; i++) await passo('separador ' + tabs[i], async () => { await js(`document.querySelectorAll('#tabs a,#tabs button').forEach((e,j)=>e.dataset.tst=j)`); await toca(`[data-tst="${i}"]`, 2500); const nm = tabs[i].replace(/\W/g, '') || i; await foto(nm);
  await js('scrollTo(0,document.documentElement.scrollHeight)'); await T(900); await foto(nm + '-fundo'); });
await passo('pesquisar e guardar livro', async () => { await js(`location.hash='explorar'`); await T(2000); await escreve('#q', 'Saramago'); await tecladoTapa('pesquisa'); await foto('teclado-pesquisa'); sh('input', 'keyevent', '66'); await T(7000); await foto('resultados'); if (await toca('[data-act=quickadd]', 2000)) { await foto('escolher-prateleira'); if (await folha()) await toca('#sheet [data-act=quickset]:nth-of-type(2),#sheet [data-act=quickset]', 2500); await foto('livro-guardado'); if (await folha()) { sh('input', 'keyevent', '4'); await T(1200); } } if (await toca('[data-act=book]', 2500)) { await foto('ficha-do-livro'); sh('input', 'keyevent', '4'); await T(1200); log('   Voltar fechou a ficha:', !(await folha())); } await js(`location.hash='estante'`); await T(1500); await foto('estante-com-livro'); log('campos', await js(`[...document.querySelectorAll('input,textarea')].filter(e=>e.offsetWidth).map(e=>e.id||e.type).join(' ')`)); log('acoes', await js(`[...new Set([...document.querySelectorAll('[data-act]')].filter(e=>e.offsetWidth).map(e=>e.dataset.act))].join(' ')`)); });
await passo('definicoes', async () => { await js(`location.hash='perfil'`); await T(1500); if (await toca('[data-act=settings]', 2000)) { await foto('definicoes'); await js(`document.querySelector('#sheet').scrollTop=1e5`); await T(600); await foto('definicoes-fundo'); sh('input', 'keyevent', '4'); await T(1200); log('   Voltar fechou a folha:', !(await folha()), 'app na frente:', naFrente()); } });
const act = a => js(`(()=>{const b=document.createElement('button');b.dataset.act='${a}';document.querySelector('#app').append(b);b.click();b.remove()})()`);
await passo('plus', async () => { await act('plusopen'); await T(2500); await foto('plus'); await js(`document.querySelector('#sheet').scrollTop=1e5`); await T(600); await foto('plus-fundo'); sh('input', 'keyevent', '4'); await T(1200); });
await passo('leitor', async () => { await js(`(()=>{const o=window.fetch,b=Uint8Array.from(atob('${fs_b64()}'),c=>c.charCodeAt(0));window.fetch=(u,...a)=>String(u).endsWith('livro-exemplo.epub')?Promise.resolve(new Response(b)):o(u,...a)})()`); await act('epubdemo'); await T(9000); await foto('leitor'); log('acoes', await js(`[...new Set([...document.querySelectorAll('[data-act]')].filter(e=>e.offsetWidth).map(e=>e.dataset.act))].join(' ')`));
  const [w, h] = sh('wm', 'size').match(/(\d+)x(\d+)/g).pop().split('x').map(Number);
  for (let i = 0; i < 2; i++) { sh('input', 'swipe', String(w * .85 | 0), String(h / 2 | 0), String(w * .15 | 0), String(h / 2 | 0), '200'); await T(1500); } await foto('leitor-2-paginas');
  await js(`document.querySelector('[data-act=raa]')&&0`); if (!await js(`(()=>{const e=document.querySelector('[data-act=raa]');return !!e&&e.getBoundingClientRect().height>0})()`)) sh('input', 'tap', String(w / 2 | 0), String(h / 2 | 0)); await T(1200); await foto('leitor-barra'); if (await toca('[data-act=raa]', 1800)) { await foto('leitor-letra'); sh('input', 'keyevent', '4'); await T(1200); log('   leitor aberto depois de fechar as letras:', await leitor()); } if (await toca('[data-act=rvoz]', 2500)) { await foto('leitor-voz'); sh('input', 'keyevent', '4'); await T(1200); }
  sh('input', 'keyevent', '3'); await T(2500); abre(); await T(3000); await foto('leitor-depois-de-sair-e-voltar');
  sh('settings', 'put', 'system', 'accelerometer_rotation', '0'); sh('settings', 'put', 'system', 'user_rotation', '1'); await T(3500); await foto('leitor-deitado'); sh('settings', 'put', 'system', 'user_rotation', '0'); await T(2500);
  for (let i = 0; i < 3 && (await folha()||await leitor()); i++) { sh('input', 'keyevent', '4'); await T(1500); } log('   Voltar saiu do leitor:', !(await leitor()), 'app na frente:', naFrente()); await foto('depois-do-leitor'); });
await passo('deitado no inicio', async () => { await js(`location.hash='inicio'`); sh('settings', 'put', 'system', 'user_rotation', '1'); await T(3500); await foto('inicio-deitado'); sh('settings', 'put', 'system', 'user_rotation', '0'); await T(2500); });
await passo('fechar e abrir', async () => { const a = await estado(); await T(2000); sh('am', 'force-stop', ID); await T(1500); abre(); await T(8000); await liga(); await T(2500); const b = await estado(); log('   antes', a, 'depois', b, a === b ? 'igual' : 'PROBLEMA dados diferentes'); await foto('depois-de-reabrir'); });
await passo('voltar no inicio sai', async () => { sh('input', 'keyevent', '4'); await T(2000); log('   app ainda na frente:', naFrente()); });
const cr = adb('logcat', '-d', '-b', 'crash'); log(cr.includes(ID) ? 'PROBLEMA fecho da app:\n' + cr.slice(0, 2500) : 'sem fechos da app'); fs.writeFileSync(OUT + '/eventos.txt', eventos().join('\n')); log('FIM'); process.exit(0);
