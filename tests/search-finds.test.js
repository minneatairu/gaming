const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
function load(request){
 const module={exports:{}};
 const code=ts.transpileModule(fs.readFileSync('lib/server/search-finds.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 vm.runInNewContext(code,{module,exports:module.exports,require:()=>({supabaseRequest:request}),console});return module.exports;
}
test('finds deduplicate repeated search matches and preserve each category/marketplace association',async()=>{
 const writes=[];const api=load(async(path,options)=>{writes.push({path,options});return {error:null}});
 const item={category:'benin',marketplace:'UK',item_id:'same-listing'};
 await api.recordSearchFinds([item,item,{...item,marketplace:'US'},{...item,category:'prada'}],'2026-10-09T00:00:00Z');
 assert.equal(writes.length,1);assert.equal(JSON.parse(writes[0].options.body).length,3);
 assert.ok(writes[0].options.headers.Prefer.includes('ignore-duplicates'));
 assert.ok(writes[0].path.includes('on_conflict=category,marketplace,item_id'));
});
test('large discovery sets are saved in batches while preserving the first discovery time',async()=>{
 const writes=[];const api=load(async(path,options)=>{writes.push(JSON.parse(options.body));return {error:null}});
 await api.recordSearchFinds(Array.from({length:1201},(_,i)=>({category:'benin',marketplace:'UK',item_id:String(i)})),'2026-10-09T00:00:00Z');
 assert.deepEqual(writes.map(rows=>rows.length),[500,500,201]);assert.ok(writes.flat().every(row=>row.first_found_at==='2026-10-09T00:00:00Z'));
});
test('a missing find-counter table does not break archive collection',async()=>{
 const api=load(async()=>({error:'Migration not applied'}));
 const warn=console.warn;console.warn=()=>{};
 try{await api.recordSearchFinds([{category:'benin',marketplace:'UK',item_id:'1'}],'2026-10-09T00:00:00Z')}finally{console.warn=warn}
});
