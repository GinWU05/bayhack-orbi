// No network, speech or profile inference. Only explicit self-description stays in this tab.
window.createCompanion=function({context,freeze,resume,guide}){
 const $=id=>document.getElementById(id),panel=$('conversation'),log=$('history'),options=$('replies'),box=$('sayText');
 const profile={name:'',stage:'',aim:''};
 let mode='first',inputAt=0;
 const name=()=>profile.name||'你';
 function message(text,mine=false){
  const p=document.createElement('p');p.className=mine?'mine':'answer';p.textContent=text;log.appendChild(p);
  if(log.childElementCount>45)log.firstElementChild.remove();
  log.scrollTop=log.scrollHeight;
  if(!mine){orbi.expression('talk',Math.min(4100,650+text.length*72))}
 }
 function choices(...items){
  options.replaceChildren();
  for(const [title,fn] of items){
   const b=document.createElement('button');b.type='button';b.textContent=title;
   b.onclick=()=>{if(!panel.hidden){fn();log.scrollTop=log.scrollHeight}};
   options.appendChild(b)
  }
 }
 // A native attachment dialog occupies the top layer. Move the live canvas and the same
 // conversation there temporarily instead of creating a second mascot or reading the file.
 const reading=$('reading'),hosts=[$('chatShade'),$('pet'),panel];
 const marks=hosts.map(node=>{const slot=document.createComment('Orbi');node.before(slot);return slot});
 let modal=false;
 function block(on){
  if(on)modal=reading.open;
  if(modal){
   for(let i=0;i<hosts.length;i++){
    if(on)reading.appendChild(hosts[i]);else marks[i].after(hosts[i])
   }
   for(const id of ['backread','readingChat','pagebody'])$(id).inert=on;
  }
  for(const e of document.querySelectorAll('body > :not(#chatShade,#conversation,#pet,#vignette,#reading,script)'))e.inert=on
 }
 $('chatShade').onclick=skip;
 function close(){
  if(panel.hidden)return;
  panel.hidden=$('chatShade').hidden=true;box.blur();block(false);resume();
  document.body.classList.remove('chatting');
  $(modal&&reading.open?'readingChat':'companion').focus({preventScroll:true});
  modal=false;orbi.expression();orbi.clock();
  orbi.focus?.(false)
 }
 function open(){
  if(!panel.hidden)return;
  freeze();block(true);panel.hidden=$('chatShade').hidden=false;document.body.classList.add('chatting');
  if(orbi.away)$('petBack').click();
  if(orbi.quiet)orbi.sleep(false);
  orbi.focus?.(true);orbi.clock();log.scrollTop=log.scrollHeight;box.focus({preventScroll:true})
 }
 function greeting(){
  open();mode='name';orbi.react(true);
  message('早呀，我是 Orbi！我陪你逛海湾。怎么称呼你？');
  choices(['叫我同学',()=>answer('同学')],['先不说',stage],['直接探索',skip]);
  box.placeholder='昵称就好，不必填写真实姓名';box.focus({preventScroll:true})
 }
 function stage(){
  mode='stage';box.placeholder='也可以自己写…';
  message((profile.name?profile.name+'，':'')+'你现在处在哪个阶段？只记在本局，随时能清除。');
  choices(...['在校学习','准备实习','正在求职','探索转行'].map(t=>[t,()=>answer(t)]),['跳过',goal])
 }
 function goal(){
  mode='aim';box.placeholder='告诉我，今天最想试什么？';
  message('这一趟，想先做什么？');
  choices(...['体验律所助理','了解不同职业','先散散步'].map(t=>[t,()=>answer(t)]),['暂时不选',skip])
 }
 function skip(){mode='free';box.value='';box.placeholder='和 Orbi 说句话…';close()}
 function info(){
  mode='free';
  message('这页只在本局使用。\n称呼：'+(profile.name||'未填写')+'\n阶段：'+(profile.stage||'未填写')+'\n今天想做：'+(profile.aim||'未填写'));
  choices(['修改',()=>{mode='name';message('想让我怎么称呼你？');choices(['保留称呼',stage]);box.focus()}],
   ['清除本局对话与信息',()=>{profile.name=profile.stage=profile.aim='';log.replaceChildren();box.value='';message('已清空我们的对话和个人信息，工作底稿没有改动。');menu()}],
   ['返回',menu])
 }
 function menu(){
  mode='free';box.placeholder='和 Orbi 说句话…';
  choices(['我该做什么？',()=>answer('我该做什么？')],['帮我带路',directions],['动一动',play],
   ['安静一下',()=>{close();orbi.sleep(true)}],['收起对话',close])
 }
 function follow(n){skip();if(reading.open)reading.close();guide(n)}
 function directions(){
  message(context().route+' 我们去哪里？');
  choices(['窗边书屋',()=>follow(1)],['回到街口',()=>follow(2)],['湾畔律所',()=>follow(3)],['望海栈桥',()=>follow(4)],['返回',menu])
 }
 function play(){
  message('可以点我打招呼，也可以让我换套衣服。');
  choices(['挥手',()=>orbi.react(false,true)],['跳一下',()=>orbi.react(false,false)],
   ['换装',()=>{const styles=['idle','jobseeker','lawyer','legal','compliance'];orbi.wear(styles[(++inputAt)%styles.length])}],
   ['思考',()=>orbi.expression('thinking',1700)],['返回',menu])
 }
 function answer(str){
  const value=str.trim();if(!value)return;
  message(value,true);
  if(mode==='name'){profile.name=value.slice(0,20);stage();return}
  if(mode==='stage'){profile.stage=value.slice(0,52);goal();return}
  if(mode==='aim'){
   profile.aim=value;mode='free';
   const dest=/律所|律师|助理|初访|摘录|底稿|合同|案件/.test(value)?3:
     /职业|方向|工牌|书屋|法务|金融|合规|公共服务|法律科技/.test(value)?1:/栈桥|看海|散步|散散步|吹风/.test(value)?4:0;
   const plan=['我们先逛逛，遇到想试的就叫我。','左边绿白雨篷的书屋里，有五张职业工牌。','','往街道右边走，红白雨篷下就是律所。','沿中间的路往前走，尽头是栈桥。'][dest];
   message('记下了：'+value+'。'+plan+'按 C 随时叫我。');
   choices(['开始探索',skip],dest?['带我去'+['','书屋','','律所','栈桥'][dest],()=>follow(dest)]:['选择地点',directions],['查看我的信息',info]);return
  }
  if(/我是谁|我的信息|我的目标|我叫什|还记得|个人信息/.test(value))return info();
  if(/走路|怎么移动|自由移动|跑步|走动|怎么操作/.test(value)){
   message('按住 WASD 移动，Shift 快走。拖动鼠标环视，右键点空地就能走过去。也可以点小地图，途中按任意方向键接手。');menu();return
  }
  if(/海鸥|船铃|台灯|窗帘|场景动作/.test(value)){
   message('按 F 和周围互动。街上有海鸥，栈桥有船铃，书屋能拉窗帘，律所能开灯。按空格，我会跳给你看。');menu();return
  }
  if(/笔记|进度|还差|做到哪/.test(value)){message(context().work);menu();return}
  if(/怎么走|在哪|方向|哪里|迷路|大门|街区|带路|去律所|去书屋|去栈桥/.test(value))return directions();
  else if(/动一动|跳|换装|挥手/.test(value))return play();
  else if(/下一步|怎么|干什么|做什么|帮助|提示/.test(value))message(context().hint);
  else if(/复核|摘录|底稿|对照/.test(value))message('看材料时拖选一段原话，点「摘入底稿」。再点「双件对照」，可以换出处，也能撤销。');
  else if(/律所|工作|实习|职业/.test(value))message('现在可以去律所接一次初访。想先看看别的方向，就去书屋翻工牌。'+(profile.stage?'你刚才告诉我的是「'+profile.stage+'」。':''));
  else if(/你好|嗨|早|在吗/.test(value))message((profile.name?name()+'，':'')+'我在。'+(profile.aim?'还打算「'+profile.aim+'」吗？':'想先逛街区，还是接一份工作？'));
  else{
   message('本地模式只能聊路线、岗位和操作。我可以把这句话记为本局目标，方便之后回看。');
   choices(['记为本局目标',()=>{profile.aim=value;message('已记下。');menu()}],['不用记录',menu]);return
  }
  menu()
 }
 function toggle(){
  if(!panel.hidden){close();return}
  open();
  if(mode==='first')greeting();
  else if(mode==='free'){
   message((profile.name?name()+'，':'')+(context().greet||'我在这儿。')+(profile.aim?' 你今天想「'+profile.aim+'」。':''));
   menu()
  }
 }
 box.addEventListener('input',()=>orbi.expression(box.value?'listen':'',1450));
 $('sayForm').onsubmit=e=>{e.preventDefault();const value=box.value;box.value='';answer(value)};
 $('readingChat').onclick=toggle;
 reading.addEventListener('close',()=>{if(modal)skip()});
 $('profile').onclick=info;$('companion').onclick=toggle;$('closeChat').onclick=skip;
 document.addEventListener('keydown',e=>{
  if(document.body.dataset.phase==='launch'||document.body.dataset.phase==='transition'||e.isComposing)return;
  if(e.code==='Escape'&&!panel.hidden){e.preventDefault();e.stopImmediatePropagation();skip();return}
  if(e.target.matches('input,textarea,select')||e.ctrlKey||e.metaKey||e.altKey)return;
  if(!e.repeat&&e.code==='KeyC'){e.preventDefault();e.stopImmediatePropagation();toggle()}
 },true);
 return {greeting,toggle,close,skip,menu,get open(){return !panel.hidden}}
};
