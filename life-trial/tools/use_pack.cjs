// 写入默认样例的可选本地工具，必须显式指定 --replace-demo
const path=require('node:path'),fs=require('node:fs'),root=path.resolve(__dirname,'..');
if(process.argv[3]!=='--replace-demo'||!process.argv[2]){console.log('用法  node tools/use_pack.cjs path/to/redacted.json --replace-demo');process.exit(1)}
global.window=global;require('../content/case.js');
const file=path.resolve(process.argv[2]);
if(fs.statSync(file).size>500000)throw Error('文件太大');
const data=JSON.parse(fs.readFileSync(file,'utf8'));validateCase(data);
const script=path.join(root,'content/case.js'),src=fs.readFileSync(script,'utf8');
const mark='window.validateCase=function(q){';if(!src.includes(mark))throw Error('case.js 格式有变化，请先检查。');
const json=JSON.stringify(data,null,2);
fs.writeFileSync(script,'// 本地教学示例。\nwindow.LESSON='+json.replaceAll('<','\\u003c')+';\n'+src.slice(src.indexOf(mark)));
fs.writeFileSync(path.join(root,'content/example.json'),json);
console.log('已切换默认本地包。请复查 qa/check.cjs，静态 GLB、截图和单文件未同步更改。')
