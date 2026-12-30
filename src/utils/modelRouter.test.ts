import test from 'node:test';
import assert from 'node:assert/strict';
import { selectModelForPrompt } from './modelRouter';

test('selectModelForPrompt routes complex review and critique prompts to GPT-6.3-Astra', () => {
  const res = selectModelForPrompt('این مقاله را مانند یک داور سخت‌گیر نقد و بررسی روش‌شناسی کن.');
  assert.equal(res.modelId, 'gpt-6-3-astra');
  assert.equal(res.confidence, 'high');
});

test('selectModelForPrompt routes Q1 / specialist deep writing to GPT-6.3-Astra', () => {
  const res = selectModelForPrompt('یک مقاله مرور نظام‌مند برای مجله Nature در تراز Q1 بنویس.');
  assert.equal(res.modelId, 'gpt-6-3-astra');
});

test('selectModelForPrompt routes multimodal attachments to GPT-6.2-Sol', () => {
  const res = selectModelForPrompt('این داده‌ها را بررسی کن', [
    { kind: 'spreadsheet', size: 1024, extractedText: 'a,b\n1,2' },
  ]);
  assert.equal(res.modelId, 'gpt-6-2-sol');
});

test('selectModelForPrompt routes structuring, rewriting, drafting, grammar, and summarizing accurately', () => {
  assert.equal(selectModelForPrompt('ساختار و طرح کلی مقاله را طراحی کن').modelId, 'gpt-6-2-sol');
  assert.equal(selectModelForPrompt('این متن را با لحن علمی بازنویسی کن').modelId, 'claude-sonnet-5-5');
  assert.equal(selectModelForPrompt('یک پیش‌نویس برای مقدمه مقاله بنویس').modelId, 'gpt-6-1-terra');
  assert.equal(selectModelForPrompt('لطفا گرامر و نیم‌فاصله متن را تصحیح کن').modelId, 'gpt-6-luna');
  assert.equal(selectModelForPrompt('نکات کلیدی این متن را خلاصه کن').modelId, 'claude-haiku-5-5');
});

test('selectModelForPrompt routes very long general texts to DeepSeek-V4.1-Flash and short queries to Flash', () => {
  const longText = 'این یک متن طولانی پژوهشی است. '.repeat(60);
  assert.equal(selectModelForPrompt(longText).modelId, 'deepseek-v4-1-flash');
  assert.equal(selectModelForPrompt('سلام، چطوری؟').modelId, 'gapgpt-gemma-26b-a4b');
  assert.equal(selectModelForPrompt('').modelId, 'claude-sonnet-5-5');
});
