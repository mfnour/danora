import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CostLedger, calculateCost, getTariff, parseCostPolicy, monthlyUserBudget, estimateInputLimit, parseProviderUsage, resolveModelTariff, retailPrice, maxCostForRetailBudget } from './serverCostGuard.ts';
import { parseGapPricing, tokenPriceFor } from './serverGapPricing.ts';
import { parseWallexQuote, effectiveTomanPerUsd } from './serverExchangeRate.ts';

const rate = { inputTomanPerMillion: 100000, outputTomanPerMillion: 500000, maxInputTokens: 10000, maxOutputTokens: 1000, validUntil: '2099-01-01T00:00:00Z' };
const policy = { globalBudgetToman: 1000, freeUserBudgetToman: 100, adminBudgetToman: 100, paidRevenueFraction: .4, maxInputTokens: 10000, maxOutputTokens: 1000, models:{ text:rate } };
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(),'danora-cost-'));
const reserve = (ledger: CostLedger, userId='u', now=Date.now()) => ledger.reserve({userId, model:'text', tariff:rate, inputLimit:1000, outputLimit:1000, globalBudgetToman:1000, userBudgetToman:800, now});
test('different input/output prices, rounding in toman; no imaginary rates', () => {
 assert.equal(calculateCost(rate,1000,1000),600);
 assert.equal(calculateCost(rate,1,1),1);
 assert.throws(()=>parseCostPolicy(undefined));
 assert.throws(()=>getTariff(policy,'missing'));
 assert.throws(()=>getTariff(policy,'text',Date.parse('2099-01-02')));
});
test('rolling user budget follows billing cycle, free and admin are separately capped', () => {
 assert.equal(monthlyUserBudget(policy,{planPriceToman:190000,billingCycle:'monthly'}),76000);
 assert.equal(monthlyUserBudget(policy,{planPriceToman:1490000,billingCycle:'quarterly'}),198666);
 assert.equal(monthlyUserBudget(policy,{role:'admin'}),100);
 assert.equal(monthlyUserBudget(policy,{}),100);
});
test('reservations block parallel/second requests and global cap across users', () => {
 const dir=temp(); try {
 const l=new CostLedger(path.join(dir,'ledger.json')); const r=reserve(l);
 assert.throws(()=>reserve(l),/بودجه ۳۰ روزه/);
 assert.throws(()=>reserve(l,'other'),/بودجه ۳۰ روزه/);
 const e=l.settle(r.id,{inputTokens:500,outputTokens:200}); assert.equal(e.chargedToman,150);
 assert.equal(l.settle(r.id,{inputTokens:1,outputTokens:1}).chargedToman,150);
 assert.equal(l.summary('u').userSpentToman,178);
 const r2=reserve(l,'other'); l.settle(r2.id);
 assert.equal(l.summary('other').userSpentToman,707);
 assert.equal(l.summary('other').unreportedCount,1);
 } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
test('unsent cancellation restores reservation but cancelled billable calls remain held',()=>{
 const dir=temp(); try {
 const l=new CostLedger(path.join(dir,'ledger.json'));
 const r=reserve(l); l.cancelUnsent(r.id);
 assert.equal(l.summary('u').userSpentToman,0);
 const r2=reserve(l); l.settle(r2.id); l.cancelUnsent(r2.id);
 assert.equal(l.summary('u').userSpentToman,707);
 } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
test('ledger corruption fails closed, never resets spending',()=>{
 const dir=temp();try{
 const file=path.join(dir,'ledger.json');fs.writeFileSync(file,'broken');
 assert.throws(()=>reserve(new CostLedger(file)));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('user budget does not reset by changing plan, FX or daily usage or at calendar boundary; in-flight remains reserved', () => {
 const dir=temp(); try {
 const l=new CostLedger(path.join(dir,'ledger.json')), old=Date.parse('2025-12-31T23:59:00Z');
 const r=reserve(l,'u',old); assert.throws(()=>reserve(l,'u',old+120000));
 assert.equal(l.summary('u',old+31*86400000).userSpentToman,707);
 l.settle(r.id,{inputTokens:1000,outputTokens:1000});
 assert.equal(l.summary('u',old+31*86400000).userSpentToman,0);
 } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
test('actual provider usage is authoritative; no partial/invalid usage; conservative byte-based reservation rejects unsupported images',()=>{
 assert.deepEqual(parseProviderUsage({prompt_tokens:123,completion_tokens:99,total_tokens:222}),{inputTokens:123,outputTokens:99});
 assert.equal(parseProviderUsage({prompt_tokens:1,completion_tokens:2,total_tokens:999}),undefined);
 assert.equal(parseProviderUsage({prompt_tokens:0,completion_tokens:0}),undefined);
 assert.ok(estimateInputLimit('سلام',[{content:[{type:'text',text:'پژوهش'}]}],rate)>100);
 assert.throws(()=>estimateInputLimit('',[{content:[{type:'image'}]}],rate));
 assert.throws(()=>estimateInputLimit('',[{content:[{type:'text',text:'x'.repeat(20000)}]}],rate));
});
test('official pricing requires exact token model and separate rates',()=>{
 const rows=parseGapPricing({data:[{model_name:'text',model_type:'text',pricing_type:'token',input_token_price:.1,output_token_price:.5}]});
 assert.deepEqual(tokenPriceFor(rows,'text'),{inputUsd:.1,outputUsd:.5});
 assert.throws(()=>tokenPriceFor(rows,'different'));
 assert.throws(()=>tokenPriceFor([...rows,...rows],'text'));
});
const wallex={success:true,result:{symbols:{USDTTMN:{symbol:'USDTTMN',baseAsset:'USDT',quoteAsset:'TMN',stats:{askPrice:'300700',bidPrice:'300000',lastPrice:'300100'}}}}};
test('Wallex uses toman ask, not rial or last cheaper trade; safety margin and recharge floor',()=>{
 const q=parseWallexQuote(wallex);
 assert.equal(q.buyToman,300700);
 assert.equal(effectiveTomanPerUsd(q,10),330770);
 assert.equal(effectiveTomanPerUsd(q,10,350000),350000);
 assert.throws(()=>parseWallexQuote({success:true,result:{symbols:{USDTTMN:{...wallex.result.symbols.USDTTMN,quoteAsset:'RLS'}}}}));
});
test('live rates + FX are mandatory; verified override is only a floor',async()=>{
 const original=globalThis.fetch;
 globalThis.fetch=(async(input:any)=>{
  const url=String(input);
  if(url.includes('wallex'))return new Response(JSON.stringify(wallex));
  if(url.includes('gapgpt.ir/api/v1/pricing'))return new Response(JSON.stringify({data:[{model_name:'text',model_type:'text',pricing_type:'token',input_token_price:.1,output_token_price:.5}]}));
  throw new Error('unexpected fetch');
 }) as typeof fetch;
 try{
  const t=await resolveModelTariff({...policy,models:{}},'text');
  assert.equal(t.inputTomanPerMillion,33077);assert.equal(t.outputTomanPerMillion,165385);
  assert.equal((await resolveModelTariff(policy,'text')).outputTomanPerMillion,500000);
  await assert.rejects(()=>resolveModelTariff({...policy,models:{}},'no-model'));
 }finally{globalThis.fetch=original;}
});

test('7 percent service fee included in base, 10 percent tax on subtotal, budget inversion exact',()=>{ assert.deepEqual(retailPrice(100000),{preTaxToman:107000,taxToman:10700,totalToman:117700}); assert.equal(maxCostForRetailBudget(117700),100000); for(let n=0;n<10000;n++){ const c=maxCostForRetailBudget(n); assert.ok(retailPrice(c).totalToman<=n); } });

test('expired public rate cache refuses new model requests when FX feed is unavailable',async()=>{
 const originalFetch=globalThis.fetch, originalNow=Date.now;
 try {
  const future=originalNow()+31_000; Date.now=()=>future;
  globalThis.fetch=(async(input:any)=>{ if(String(input).includes('wallex')) throw new Error('FX outage'); throw new Error('upstream outage'); }) as typeof fetch;
  await assert.rejects(()=>resolveModelTariff({...policy,models:{}},'text'));
 }finally{globalThis.fetch=originalFetch;Date.now=originalNow;}
});

test('flat-rate reservation stops at the long-context boundary', () => {
  const tariff = { ...rate, maxInputTokens: 400_000 };
  assert.equal(estimateInputLimit('a'.repeat(272_000 - 128), [], tariff), 272_000);
  assert.throws(() => estimateInputLimit('a'.repeat(272_001 - 128), [], tariff));
});
