// Shards Website Improvement Report: offline static preflight. Node.js 18+.
// Usage: node scripts/website_report_preflight.mjs page.html
// Tests: node scripts/website_report_preflight.mjs --self-test
// No network, browser automation, customer-data storage or paid APIs.
import { readFileSync, statSync } from 'node:fs';
function audit(html){
 const unsupported=reason=>({status:"unsupported",reason,findings:[]});
 if(typeof html!=="string"||html.length>1000000||!/<html(?:\s|>)/i.test(html))return unsupported("Expected an HTML document of at most 1,000,000 characters.");
 const clean=html.replace(/<!--[\s\S]*?(?:-->|$)/g,"").replace(/<(script|style|template)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,"");
 const tags=[...clean.matchAll(/<([a-z][\w:-]*)\b((?:"[^"]*"|'[^']*'|[^'">])*)>/gi)].map(m=>({name:m[1].toLowerCase(),attrs:Object.fromEntries([...m[2].matchAll(/([^\s=/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)].map(a=>[a[1].toLowerCase(),a[2]??a[3]??a[4]??""]))}));
 const findings=[]; const add=(id,priority,evidence,recommendation)=>findings.push({id,priority,evidence,recommendation});
 const title=clean.match(/<title\b[^>]*>([\s\S]*?)<\/title\s*>/i)?.[1]?.trim();
 if(!title)add("title","high","No non-empty title found in static HTML.","Set a descriptive page title.");
 const root=tags.find(t=>t.name==="html");
 if(!root?.attrs.lang?.trim())add("lang","high","No non-empty lang attribute on opening html tag.","Set the correct document language.");
 const h1=tags.filter(t=>t.name==="h1").length;
 if(h1!==1)add("h1","review",`${h1} h1 elements in static HTML.`,"Review main heading hierarchy; multiple h1 elements are not automatically a WCAG failure.");
 const images=tags.filter(t=>t.name==="img"),missing=images.filter(t=>!Object.hasOwn(t.attrs,"alt")).length;
 if(missing)add("image-alt","high",`${missing} of ${images.length} img elements lack alt attributes.`,"Manually classify informative and decorative images; provide appropriate alternative text.");
 if(!tags.some(t=>t.name==="meta"&&t.attrs.name?.toLowerCase()==="viewport"&&t.attrs.content?.trim()))add("viewport","review","No non-empty viewport metadata found.","Check mobile rendering and configure viewport if appropriate.");
 if(!tags.some(t=>t.name==="meta"&&t.attrs.name?.toLowerCase()==="description"&&t.attrs.content?.trim()))add("description","review","No non-empty description metadata found.","Consider a concise, page-specific description.");
 return {status:"ok",scope:"Static HTML heuristics only; manually verify rendered DOM, accessibility, usability and recommendations. Do not manufacture five findings.",counts:{h1,images:images.length,missingAlt:missing},findings};
}
function tests(audit){
 const cases=[
 ["missing title",'<html lang="en"><h1>Welcome</h1></html>',r=>r.findings.some(f=>f.id==="title")],
 ["valid title",'<html lang="en"><title>Example services</title><h1>Welcome</h1></html>',r=>!r.findings.some(f=>f.id==="title")],
 ["missing language",'<html><title>Example</title><h1>Welcome</h1></html>',r=>r.findings.some(f=>f.id==="lang")],
 ["decorative image",'<html lang="en"><title>Example</title><h1>Welcome</h1><img src="x" alt=""></html>',r=>!r.findings.some(f=>f.id==="image-alt")],
 ["missing image alt",'<html lang="en"><title>Example</title><h1>Welcome</h1><img src="x"></html>',r=>r.findings.some(f=>f.id==="image-alt")],
 ["script and comments excluded",'<html lang="en"><title>Example</title><h1>Welcome</h1><!-- <img src="x"> --><script>const x="<img src=x>"</script></html>',r=>!r.findings.some(f=>f.id==="image-alt")],
 ["multiple main headings",'<html lang="en"><title>Example</title><h1>A</h1><h1>B</h1></html>',r=>r.findings.some(f=>f.id==="h1")],
 ["non-HTML error rejected",'{"error":"not found"}',r=>r.status==="unsupported"],
 ["oversized input rejected",'<html>'+("x".repeat(1000001))+'</html>',r=>r.status==="unsupported"]
 ];return cases.map(([name,html,check])=>{try{return {name,pass:!!check(audit(html))}}catch(e){return {name,pass:false,error:String(e)}}});
}
if(process.argv[2]==='--self-test'){const r=tests(audit); console.log(JSON.stringify(r,null,2));process.exitCode=r.some(t=>!t.pass)?1:0;}else{const path=process.argv[2];if(!path){console.error('Provide an HTML file or --self-test');process.exitCode=2;}else if(statSync(path).size>4000000){console.error('Input too large');process.exitCode=2;}else{const r=audit(readFileSync(path,'utf8'));console.log(JSON.stringify(r,null,2));process.exitCode=r.status==='ok'?0:2;}}
