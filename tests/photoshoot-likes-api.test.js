const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
const id='123e4567-e89b-42d3-a456-426614174000';
function api(configured=true,result={data:{count:7,liked:false},error:null}){
 const calls=[],module={exports:{}};
 const code=ts.transpileModule(fs.readFileSync('app/api/photoshoot-likes/route.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText;
 vm.runInNewContext(code,{module,exports:module.exports,console:{error(){}},URL,require:name=>name==='next/server'
 ?{NextResponse:{json:(body,options={})=>({body,status:options.status||200,headers:options.headers})}}
 :{isSupabaseConfigured:configured,supabaseRequest:async(path,options)=>{calls.push({path,...options});return result;}}});
 return {...module.exports,calls};
}
test('read returns the shared count and browser status without registering a like',async()=>{
 const h=api(),response=await h.GET({url:'https://example.org/api/photoshoot-likes?browserId='+id});
 assert.equal(response.status,200);assert.equal(response.body.count,7);assert.equal(response.body.liked,false);
 assert.equal(response.headers['Cache-Control'],'no-store');
 const params=JSON.parse(h.calls[0].body);assert.equal(params.p_like,false);assert.equal(params.p_browser_id,id);
});
test('like uses the browser key with an idempotent database mutation',async()=>{
 const h=api(true,{data:{count:'8',liked:true},error:null});
 const response=await h.POST({json:async()=>({browserId:id})});
 assert.equal(response.status,200);assert.equal(response.body.count,8);assert.equal(response.body.liked,true);
 assert.equal(JSON.parse(h.calls[0].body).p_like,true);
});
test('invalid requests and unavailable storage do not report fake saved counts',async()=>{
 const bad=api();assert.equal((await bad.POST({json:async()=>({browserId:'bad'})})).status,400);assert.equal(bad.calls.length,0);
 const missing=api(false);assert.equal((await missing.GET({url:'https://example.org/?browserId='+id})).status,503);
 const failed=api(true,{data:null,error:'missing RPC'});assert.equal((await failed.POST({json:async()=>({browserId:id})})).status,503);
});
