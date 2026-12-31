import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {fileURLToPath} from 'node:url';

test('actual HTTP chat and assist reserve, settle, and reject over-budget; no real upstream calls', {timeout:30000}, async () => {
 const root = fileURLToPath(new URL('../',import.meta.url));
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'danora-http-'));
 const port=41100+Math.floor(Math.random()*1000);
 const env={...process.env, NODE_ENV:'production',HOST:'127.0.0.1',PORT:String(port),ADMIN_USERNAME:'guardtest',ADMIN_PASSWORD:'guard-only-test-pass',GAPGPT_API_KEY:'synthetic-not-real',DANORA_AI_COST_POLICY:''};
 const child=spawn(process.execPath,['--import',path.join(root,'tests/mock-ai-upstream.mjs'),path.join(root,'server.js')],{cwd:dir,env,stdio:['ignore','pipe','pipe']});
 let logs=''; child.stdout.on('data',s=>logs+=s);child.stderr.on('data',s=>logs+=s);
 const base='http://127.0.0.1:'+port;
 async function req(url,method='GET',body,token){
  return fetch(base+url,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 }
 try {
  for(let i=0;i<50;i++){if(child.exitCode!==null)throw new Error('Server exited '+logs);try{if((await req('/api/health')).ok)break;}catch{}await new Promise(r=>setTimeout(r,100));}
  const login=await req('/api/auth/login','POST',{identifier:'guardtest',password:'guard-only-test-pass'});
  assert.equal(login.status,200,logs); const {token}=await login.json();
  const msg={modelId:'claude-sonnet-5-5',messages:[{role:'user',content:'Test message'}]};
  const missing=await req('/api/article/chat','POST',msg,token);
  assert.equal(missing.status,503);
  const policy={globalBudgetToman:1000,freeUserBudgetToman:350,adminBudgetToman:500,paidRevenueFraction:.4,maxInputTokens:10000,maxOutputTokens:128,fxSafetyMarginPct:10,models:{}};
  assert.equal((await req('/api/admin/ai-cost-policy','PUT',policy,token)).status,200);
  assert.equal((await req('/api/admin/ai-costs')).status,401);
  const student=await req('/api/admin/users','POST',{name:'Test Student',identifier:'coststudent',password:'student-isolated-pass',accountType:'student'},token);
  assert.equal(student.status,201);
  const studentLogin=await req('/api/auth/login','POST',{identifier:'coststudent',password:'student-isolated-pass'});
  const studentToken=(await studentLogin.json()).token;
  assert.ok(studentToken);
  const desk = await (await req('/api/account/service-desk','GET',undefined,studentToken)).json();
  const workspace = { chats: [{ id: 'chat-1', messages: [] }], libraries: [{ id: 'library-1' }, { id: 'library-2' }] };
  const write = await req('/api/workspace', 'PUT', { state: workspace, baseUpdatedAt: null }, studentToken);
  assert.equal(write.status, 200);
  const { updatedAt } = await write.json();
  assert.ok(updatedAt);
  const stale = await req('/api/workspace', 'PUT', { state: {}, baseUpdatedAt: null }, studentToken);
  assert.equal(stale.status, 409);
  const restored = await (await req('/api/workspace', 'GET', undefined, studentToken)).json();
  assert.deepEqual(restored, { state: workspace, updatedAt });
  const adminWorkspace = await (await req('/api/workspace', 'GET', undefined, token)).json();
  assert.equal(adminWorkspace.state, null);
  const refreshedDesk = await (await req('/api/account/service-desk', 'GET', undefined, studentToken)).json();
  const overview = await (await req('/api/admin/overview', 'GET', undefined, token)).json();
  const row = overview.users.find(user => user.username === 'coststudent');
  for (const stats of [row, refreshedDesk.operational]) {
    assert.equal(stats.workspaceChatsCount, 1);
    assert.equal(stats.workspaceLibrariesCount, 2);
  }
  assert.equal(refreshedDesk.usage.warningThresholdPct, overview.platform.quotaWarningThresholdPct);
  const providerPath = '/api/admin/providers/gapgpt';
  assert.equal((await req(providerPath, 'PUT', { baseUrl: 'https://example.org/v1' }, token)).status, 400);
  for (const enabled of [false, true]) {
    assert.equal((await req(providerPath, 'PUT', { enabled }, token)).status, 200);
    const health = await (await req('/api/health')).json();
    assert.equal(health.gapGptConfigured, enabled);
  }
  const gateway = desk.enabledGateways[0];
  assert.equal(gateway.sandbox, false);
  const plan = desk.availablePlans.find(p => p.priceToman >= gateway.minAmountToman && p.priceToman > 0);
  const order = { planId: plan.id, gatewayId: gateway.id };
  const checkout = body => req('/api/account/purchases','POST',body,studentToken);
  assert.equal((await checkout({ ...order, completeSandbox: true })).status, 400);
  const invoice = await checkout(order);
  assert.equal(invoice.status, 201);
  assert.equal((await invoice.json()).purchase.status, 'pending');
  const references = await req('/api/citations/verify','POST',{entries:['Unknown reference','10.1234/test']},studentToken);
  assert.deepEqual((await references.json()).results.map(r => r.status), ['candidate','verified']);
  assert.equal((await req('/api/admin/ai-cost-policy','PUT',policy,studentToken)).status,403);
  assert.equal((await req('/api/article/chat','POST',{...msg,modelId:'gpt-6-3-astra'},studentToken)).status,403);
  assert.equal((await req('/api/admin/ai-cost-policy','PUT',{...policy,freeUserBudgetToman:0},token)).status,200);
  assert.equal((await req('/api/article/assist','POST',{mode:'fix_issues',text:'No budget'},studentToken)).status,429);
  assert.equal((await req('/api/admin/ai-cost-policy','PUT',policy,token)).status,200);
  const studentAssist=await req('/api/article/assist','POST',{mode:'fix_issues',text:'Student draft'},studentToken);
  assert.equal(studentAssist.status,200);
  assert.equal((await studentAssist.json()).usage.accounting,'reported');
  const rate=await (await req('/api/models/quote?modelId=claude-sonnet-5-5','GET',undefined,token)).json();
  assert.equal(rate.input.totalToman,129470); assert.equal(rate.input.taxToman,11770);
  const chat=await req('/api/article/chat','POST',msg,token);assert.equal(chat.status,200,logs);
  const events=(await chat.text()).split('\n').filter(x=>x.startsWith('data:')).map(x=>JSON.parse(x.slice(5)));
  const done=events.find(x=>x.type==='done');
  assert.equal(done.usage.inputTokens,100);assert.equal(done.usage.outputTokens,10);assert.equal(done.usage.accounting,'reported');assert.equal(done.usage.chargedToman,17);
  const assist=await req('/api/article/assist','POST',{mode:'fix_issues',text:'Test abstract'},token);
  assert.equal(assist.status,200,logs);assert.equal((await assist.json()).usage.accounting,'reported');
  const unreported=await req('/api/article/chat','POST',{...msg,messages:[{role:'user',content:'NO_USAGE'}]},token);
  assert.equal(unreported.status,200);assert.match(await unreported.text(),/"accounting":"unreported"/);
  const budget=await (await req('/api/usage/ai-budget','GET',undefined,token)).json();assert.ok(budget.spentOrReservedToman>34);
  const costs=await (await req('/api/admin/ai-costs','GET',undefined,token)).json();
  assert.ok(costs.globalSpentOrReservedToman<costs.customerTotalToman);
  assert.equal(costs.serviceFeePct,7);assert.equal(costs.taxPct,10);
  const userView=await (await req('/api/usage','GET',undefined,token)).json();
  assert.ok(userView.logs.some(l=>l.accounting==='reported'&&l.customerTaxToman===2));
  const display=await (await req('/api/models/pricing')).json();
  assert.equal(display.taxPct,10); assert.equal(display.data[0].input_token_price,undefined); assert.equal(display.exchange.effectiveTomanPerUsd,undefined);
  assert.equal((await req('/api/admin/ai-cost-policy','PUT',{...policy,globalBudgetToman:1},token)).status,200);
  const blocked=await req('/api/article/chat','POST',msg,token);assert.equal(blocked.status,429);
 }finally{
  child.kill('SIGTERM'); if(child.exitCode===null)await Promise.race([once(child,'exit'),new Promise(r=>setTimeout(r,2000))]);
  fs.rmSync(dir,{recursive:true,force:true});
 }
});
