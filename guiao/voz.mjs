// Ouvir o livro com o ecrã bloqueado: serviço, comandos, mudança de capítulo e Plus.
export async function voz({ js, sh, adb, T, log, foto, act, b64, ID }) {
  const E = e => js('__T(' + JSON.stringify(e) + ')'), est = async () => JSON.parse(await E("JSON.stringify({on:VZ.on,pausa:VZ.paused,frase:VZ.i,de:VZ.S.length,cap:(vzCont()||{}).index,escondida:document.hidden,som:!!NV.a&&!NV.a.paused,st:NV.st,erro:VZ.err||''})"));
  const ve = (nome, ok, x = '') => log((ok ? '   CERTO ' : '   PROBLEMA ') + nome, typeof x === 'string' ? x : JSON.stringify(x));
  const servico = () => { const d = sh('dumpsys', 'activity', 'services', ID); return { ha: /VozService/.test(d), frente: /isForeground=true/.test(d) }; };
  const espera = async (f, s) => { for (let i = 0; i < s; i++) { const e = await est(); if (f(e)) return e; await T(1000); } return est(); };
  const sessao = () => (sh('dumpsys', 'media_session').split(ID).slice(1).join(' ').match(/state=PlaybackState \{state=[^,]*/) || ['nada'])[0];
  await js("(()=>{const o=window.fetch,b=Uint8Array.from(atob('" + b64 + "'),c=>c.charCodeAt(0));window.fetch=(u,...a)=>String(u).endsWith('livro-exemplo.epub')?Promise.resolve(new Response(b)):o(u,...a)})()");
  await act('epubdemo'); await T(9000); await E("localStorage.setItem('ld-voz', JSON.stringify({g:'f', r:1, pt:'br'})); window.__plus = true; isPlus = () => window.__plus; 1");
  await E('vzStart(); 1'); let e = await espera(x => x.som && !x.st, 240); ve('a voz começou', e.som, e); await T(3000); await foto('voz-a-ler', false);
  let s = servico(); ve('serviço ligado', s.ha && s.frente, s); ve('comandos no telemóvel', /PLAYING|state=3/.test(sessao()), sessao());
  sh('input', 'keyevent', '223'); await T(3000); ve('ecrã apagado', /mWakefulness=(Asleep|Dozing)/.test(sh('dumpsys', 'power')));
  const a = await est(); await T(60000); e = await est(); ve('continua a ler com o ecrã apagado', e.on && !e.pausa && (e.frase > a.frase || e.cap > a.cap), [a, e]);
  await E('VZ.i = VZ.S.length - 1; 1'); const c = e.cap; e = await espera(x => x.cap !== c && x.som, 90); ve('muda de capítulo com o ecrã apagado', e.cap !== c && e.som, e);
  sh('cmd', 'media_session', 'dispatch', 'pause'); e = await espera(x => x.pausa, 10); ve('pausa pelos comandos', e.on && e.pausa, sessao());
  sh('cmd', 'media_session', 'dispatch', 'play'); e = await espera(x => !x.pausa && x.som, 25); ve('continuar pelos comandos', !e.pausa && e.som, sessao());
  const f = e.frase; sh('cmd', 'media_session', 'dispatch', 'next'); await T(1500); e = await est(); ve('frase seguinte pelos comandos', e.frase > f, [f, e.frase]);
  for (let i = 0; i < 3; i++) sh('cmd', 'media_session', 'dispatch', 'next'); e = await espera(x => x.som && !x.pausa, 40); await T(3000); e = await est(); ve('saltar depressa não para a voz', e.som && !e.pausa, e);
  sh('input', 'keyevent', '224'); await T(2500); await foto0(adb, 'saida/ecra-bloqueado.png'); sh('input', 'keyevent', '82'); await T(3000);
  sh('input', 'keyevent', '3'); await T(2000); sh('cmd', 'statusbar', 'expand-notifications'); await T(2500); await foto0(adb, 'saida/comandos.png'); sh('cmd', 'statusbar', 'collapse'); const g = await est(); await T(20000); e = await est(); ve('continua noutra app', !e.pausa && (e.frase > g.frase || e.cap > g.cap), [g, e]);
  sh('monkey', '-p', ID, '-c', 'android.intent.category.LAUNCHER', '1'); await T(3000); await foto('de-volta', false);
  await E('vzStop(); 1'); await T(2000); s = servico(); ve('parar fecha o serviço', !s.ha, s);
  await E('window.__plus = false; vzStart(); 1'); e = await espera(x => x.som && !x.st, 60); s = servico(); ve('sem Plus lê com a app aberta, sem serviço', e.som && !s.ha, [s, e]);
  sh('input', 'keyevent', '223'); e = await espera(x => x.pausa, 20); ve('sem Plus para ao apagar o ecrã', e.pausa, e); sh('input', 'keyevent', '224'); await T(1500); sh('input', 'keyevent', '82'); await T(2500); await foto('sem-plus-aviso', false);
  await E('window.__plus = true; vzResume(); 1'); await espera(x => x.som, 20); s = servico(); const tk = (sh('am', 'stack', 'list').split('\n').find(l => /taskId=\d+/.test(l) && l.includes(ID)) || '').match(/taskId=(\d+)/); sh('input', 'keyevent', '3'); await T(1500); const rm = tk ? sh('am', 'stack', 'remove', tk[1]) : 'sem tarefa'; await T(4000); const s2 = servico(); ve('tirar a app das recentes cala a voz', s.ha && !s2.ha, [s, s2, rm.trim().slice(0, 120)]);
  const cr = adb('logcat', '-d', '-b', 'crash').split('\n').filter(l => /FATAL|Process:|Exception/.test(l)); ve('sem falhas graves', !cr.some(l => l.includes(ID)), cr.slice(-6).join(' | ').slice(0, 600));
}
import { execFileSync } from 'node:child_process'; import fs from 'node:fs';
const foto0 = async (_, f) => { try { fs.writeFileSync(f, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 26 })); } catch (e) {} };
