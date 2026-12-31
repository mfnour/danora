// Test-only preload. All upstream requests are intercepted; no paid API or credentials are used.
globalThis.fetch = async (input, init={}) => {
  const url=String(input);
  if (url.startsWith('https://api.crossref.org/works')) {
    const article = { DOI: '10.1234/test', title: ['A candidate article'] };
    return Response.json({ message: url.includes('?') ? { items: [article] } : article });
  }
  if (url==='https://api.wallex.ir/v1/markets') return new Response(JSON.stringify({
    success:true,result:{symbols:{USDTTMN:{symbol:'USDTTMN',baseAsset:'USDT',quoteAsset:'TMN',stats:{askPrice:'100000',bidPrice:'99999',lastPrice:'100000'}}}}
  }));
  if (url==='https://gapgpt.ir/api/v1/pricing') return new Response(JSON.stringify({
    data:['claude-haiku-5-5','gpt-6.1-terra','claude-sonnet-5-6','gpt-6.3-astra','gapgpt-gemma-26b-a4b'].map(model_name=>({model_name,model_type:'text',pricing_type:'token',input_token_price:1,output_token_price:2}))
  }));
  if (url==='https://api.gapgpt.ir/v1/chat/completions') {
    const body=JSON.parse(init.body);
    if(!Number.isInteger(body.max_tokens)||body.max_tokens<1||body.max_tokens>128||body.stream_options?.include_usage!==true)
      throw new Error('invalid output cap or usage request');
    const content=JSON.stringify(body.messages);
    const text='data: '+JSON.stringify({choices:[{delta:{content:'پاسخ آزمایشی'},finish_reason:'stop'}]})+'\n\n';
    const usage='data: '+JSON.stringify({choices:[],usage:{prompt_tokens:100,completion_tokens:10,total_tokens:110}})+'\n\n';
    return new Response(text+(content.includes('NO_USAGE')?'':usage)+'data: [DONE]\n\n',{headers:{'Content-Type':'text/event-stream'}});
  }
  throw new Error('Unexpected external fetch during isolated integration test: '+url);
};
