'use strict';
const $=id=>document.getElementById(id);
const {sum,sd}=QM;
const num=(x,d=0)=>Number(x).toLocaleString('zh-CN',{minimumFractionDigits:d,maximumFractionDigits:d});
const pct=(a,b)=>b>0?num(a/b*100,2)+'%':'—';
const pp=(a,b)=>b>0?(a>0?'+':'')+num(a/b*100,2)+' 个百分点':'—';
const str=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link=(u,s)=>'<a rel="noreferrer noopener" target="_blank" href="'+str(u)+'">'+str(s)+'</a>';
const choice=(id,title,values,preset)=>'<label>'+title+'<select id="'+id+'">'+values.map(x=>'<option '+(x===preset?'selected':'')+'>'+str(x)+'</option>').join('')+'</select></label>';
const field=(id,title,n,min,max)=>'<label>'+title+'<input type="number" id="'+id+'" value="'+n+'" min="'+min+'" max="'+max+'" step="1" inputmode="numeric"></label>';
const val=id=>$(id).value;
const number=id=>{const el=$(id);if(!el.value||!el.checkValidity())throw Error('检查取值');return Number(el.value)};
const table=(header,rows,highlight=false,flex=false)=>'<div class="table-wrap" tabindex="0" role="region" aria-label="核算表格，可左右滚动"><table'+(flex?' class="text"':'')+'><thead><tr>'+header.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr'+(highlight&&i===rows.length-1?' class="totals"':'')+'>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const lead=s=>'<div class="lead">'+s+'</div>';
const desc=s=>'<p class="read">'+s+'</p>';
const fx=s=>'<div class="formula">'+s+'</div>';
const graph=(rows,n)=>rows.map(([t,x,hi])=>'<div class="plotrow"><span>'+t+'</span><svg viewBox="0 0 1000 16" preserveAspectRatio="none" class="bars" width="100%" aria-hidden="true"><rect class="cell" width="1000" height="16"/><rect class="'+(hi?'bar-hi':'bar')+'" width="'+Math.round(x/n*1000)+'" height="16"/></svg><strong>'+x+' / '+n+'</strong></div>').join('');
let D=null;
const all='全部种子';
const seeds=()=>choice('seed','随机种子',[all,...D.wt.map(x=>x.seed)]);
const bySeed=k=>D[k].filter(x=>val('seed')===all||x.seed===+val('seed'));
const pages=[];
function add(name,tag,title,sub,inputs,draw){pages.push({name,tag,title,sub,inputs,draw})}
function dataPages(){
add('选路与调权','表 3 · Dyck 开发集','只调权重或改选专家，各有多少句次能逐词全对？','冻结量子注意力、顺序量子 FFN 和读出。各位置使用正确前缀与参考答案，仅衡量组合的可行性。',()=>seeds()+choice('bins','离散权重档数',[1,3,7,15,31,63,127,255],7),()=>{
 const a=bySeed('wt'),g=bySeed('gr'),n=sum(a,'seq'),base=sum(a,'base'),oracle=sum(a,'anypairfree'),m=+val('bins'),key='q'+(m+1),restricted=sum(g,key);
 const cases=[['原门控',base],['只调权重',sum(a,'oldpairfree')],['只换专家对',sum(a,'fixedratio')],['换对与 '+m+' 档权重',restricted,true],['换对与连续权重',oracle]];
 return graph(cases,n)+lead('借助参考答案，'+m+' 档权重允许 <strong>'+restricted+' / '+n+'</strong> 个句次逐词全对，'+(oracle===restricted?'与连续权重的上限一致':'比连续权重少 '+(oracle-restricted)+' 个')+'。该上限不能当作自由生成准确率。')+
 table(['种子','原路由','只调权','只换对',m+' 档联合','连续联合','仍不可解'],a.map((x,i)=>[x.seed,x.base,x.oldpairfree,x.fixedratio,g[i][key],x.anypairfree,x.neither]).concat([['总句次',...cases.map(x=>x[1]),n-oracle]]),true)+
 desc('离散调权时，每对专家中编号较小者的权重取 k / '+(m+1)+'，k 从 1 到 '+m+'。只调权保留原配对，只换对保留新组合中的相对权重。总数按种子累加，同一题在不同种子下重复出现。')+
 '<h3>失败句次的互斥分类</h3>'+table(['仅调权有效','仅换对有效','任一单项有效','须放开两项','仍不可解'],[['weightonly','paironly','higher','bothneeded','neither'].map(k=>sum(a,k))])+desc('这是句级分类，两项改动可能发生在不同位置。')+
 '<h3>固定策略对照</h3>'+table(['种子','选定温度','温度调整后','首专家固定占比','固定占比后','等权后'],bySeed('temp').map((r,i)=>[r.seed,r.best,r.devbest,g[i].bestpct+'%',g[i].constant,r.devequal]))+desc('在训练集选择每个种子的全局参数。这里统计该参数下开发集的逐词全对数。正温度不会反转权重次序。');
});
add('主干对照','表 1、2、8 · 测试集','同一主干内，改用量子 Top-2 后有何变化？','分别对相同题集、种子与训练设置中的模型配对。不同主干的结果不能相减解释主干的因果效果。',()=>choice('task','任务',['量子主干 · Dyck',...Array.from(new Set(D.classic.map(x=>x.task))).map(x=>'经典主干 · '+x)]),()=>{
 const quantum=$('task').selectedIndex===0,a=quantum?D.co:D.classic.filter(x=>val('task').endsWith(' · '+x.task)),n=sum(a,'n'),b=sum(a,'singleQ'),u=sum(a,'moeQ');
 const models=[['量子单专家','singleQ'],['量子 Top-2','moeQ'],['经典单专家','singleC'],['经典 Top-2','moeC']];if(!quantum)models.push(['经典等总量','equalC']);
 const spread=k=>{const v=sd(a.map(x=>({r:100*x[k]/x.n})),'r');return v===null?'—':num(v,2)+'%'};
 return lead('量子 Top-2 相对单量子 FFN 的整句 EM 差为 <strong>'+pp(u-b,n)+'</strong>。相比同主干的经典 Top-2，差值为 <strong>'+pp(u-sum(a,'moeC'),n)+'</strong>。共有 '+num(n)+' 个测试句次。')+table(['前馈配置',...a.map(x=>'种子 '+x.seed),'整句 EM','种子间标准差'],models.map(([t,k])=>[t,...a.map(x=>num(x[k])+' / '+num(x.n)),pct(sum(a,k),n),spread(k)]))+
 fx('EM = 含结束符且全部预测正确的句次 ÷ 测试总句次')+desc('各次测试的题数相同，按种子等权。标准差使用样本标准差。差值先按原始计数计算，再对显示值四舍五入。')+
 (quantum?desc('从独立单量子 FFN 改用四选二，改对 '+sum(a,'fix')+' 句，改错 '+sum(a,'harm')+' 句。两类专家没有做容量匹配。'):desc('同一经典主干下五种前馈配置的第 20 轮结果。量子专家另有输入和输出投影，残差路径允许信息绕过前馈层。'));
});
add('首错复盘','图 2、表 7 · 开发集','首处错误可修复，整句就一定能挽回吗？','只改变专家对时，候选对沿用基础门控分数。允许调权时，两项权重均须为正且和为一。正确词须严格领先所有竞争词。',()=>seeds(),()=>{
 const a=bySeed('dyck'),w=bySeed('wt'),n=sum(w,'firstfailure'),f=sum(a,'first_repair'),o=sum(a,'one_repair_gain');
 return table(['规则','原失败','首错可修','只需一处','多处才可修','仍不可解'],[['只换对',n,f,o,sum(a,'all_repair_gain')-o,n-sum(a,'all_repair_gain')],['换对和调权',n,sum(w,'firstrescue'),sum(w,'onechange'),n-sum(w,'neither')-sum(w,'onechange'),sum(w,'neither')]])+
 lead('只换对时，有 <strong>'+(f-o)+'</strong> 个句次能纠正首错，但仅改一处仍无法全对。')+table(['种子','仅首专家','原双专家','加第二位后改对','改错','首错可修','仅一处可修','逐位上限'],a.map(x=>[x.seed,x.first_seq,x.top2_seq,x.rescue,x.harm,x.first_repair,x.one_repair_gain,x.top2_seq+x.all_repair_gain]))+
 desc('这里的“仅首专家”是在已训练的双专家模型内只保留排名首位的专家，与独立训练的单模型不同。只有继续解码到结束符，才能检验真实整句收益。');
});
add('尝试成本','表 4 · 原门控与仿射读出','各方案预计共需多少次尝试？','计算顺序量子 FFN 内部的期望尝试数。输入重制、路由、检查分差和取整的额外成本尚未计入。',()=>seeds()+choice('m','均分时每名专家的成功样本数',[1,128,512,2048,8192]),()=>{
 const a=bySeed('co'),m=+val('m'),n=2*sum(bySeed('dyck'),'ntok'),q=sum(a,'certified'),t=sum(a,'expectedtrials')*m,s=sum(a,'saved')*m,z=sum(a,'allocated')*m;
 return lead('在 '+num(n)+' 次调用中，可省去 '+num(q)+' 次（'+pct(q,n)+'）。按成功率折算，尝试数的降幅为 <strong>'+pct(s,t)+'</strong>。')+
 table(['种子','首专家与双路同词','可跳过位置','双路均分','按谱界跳过','跳过节省','连续重分配'],a.map(x=>[x.seed,x.unchanged,x.certified,num(x.expectedtrials*m,2),num((x.expectedtrials-x.saved)*m,2),num(x.saved*m,2),num(x.allocated*m,2)]).concat([['总计',sum(a,'unchanged'),q,num(t,2),num(t-s,2),num(s,2),num(z,2)]]),true)+
 fx('跳过降幅 = 省去的期望尝试数 / 均分基线　　连续分配降幅 = 1 − 分配后尝试数 / 均分基线')+desc('若仍执行两路，等成本、已知成功率、忽略取整时，分配方案相对均分少 '+pct(t-z,t)+'。两种降幅不能相加，也不能直接换算为硬件提速。')+
 desc('按仿真给出的精确分差和理想成功率线性缩放。每名专家的单个成功样本不足以估计准确分差。更改门控或读出后须重新评估。');
});
add('测量噪声','表 9 · 压缩路由','有限测量下还能选回同一对专家吗？','以原门控的无序专家对为参照，路由样本数和模拟次数见表 9 下方。各测量基独立取样，保留同一基内部的相关性。',()=>seeds(),()=>{
 const a=bySeed('projection'),d=bySeed('dyck'),n=sum(d,'ntok'),ns=sum(d,'nseq');
 const g=[1,2,3].map(k=>a.filter(x=>x.bases===k));
 return table(['测量基','观测量','理想期望','有限采样','方差修正后'],g.map((r,i)=>[['Z','Z、X','Z、X、Y'][i],10*(i+1),...['ideal_pair','sample_pair','adjusted_pair'].map(k=>pct(sum(r,k),n))]))+
 lead('原门控逐词全对 <strong>'+sum(d,'top2_seq')+' / '+ns+'</strong> 个句次。复现原配对并不保证新模型的整句正确率更高。')+
 table(['平均全对句次','精确期望','有限采样','方差修正后'],g.map((r,i)=>[['Z','Z、X','Z、X、Y'][i],...['ideal_seq','sample_seq','adjusted_seq'].map(k=>num(sum(r,k),2))]))+
 desc('首表分母为 '+n+' 个开发集位置。次表以 '+ns+' 个句次为总量，先在各随机采样重复中取平均，再合计各个种子。');
});
}
function generalPages(){
add('手动核算','交互计算 · 请自行输入计数','如何从逐句正误复算整句准确率？','用同一批评测输入比较两个模型。默认数字仅用于演示，修改任一输入可即时重算。',()=>field('n','总句次',200,1,100000000)+field('b','原模型正确',110,0,100000000)+field('g','改对',18,0,100000000)+field('h','改错',8,0,100000000),()=>{
 const n=number('n'),b=number('b'),g=number('g'),h=number('h'),x=b+g-h;
 if(b>n||h>b||g>n-b)return lead('请核对计数。改对数不能超过原失败数，改错数不能超过原正确数。');
 return graph([['原模型',b],['新模型',x,true]],n)+lead('新模型的整句 EM 为 <strong>'+pct(x,n)+'</strong>，相对原模型变化 '+pp(x-b,n)+'。')+
 table(['原模型 / 新模型','正确','错误','合计'],[['正确',b-h,h,b],['错误',g,n-b-g,n-b],['合计',x,n-x,n]],true)+fx('新模型正确数 = 原模型正确数 + 改对数 − 改错数')+desc('只有包含结束符且输出序列完全一致才记为正确。多词、漏词或未终止均作错误。');
});
add('研究计划','计划估算 · 可调整参数','验证至少需要多少个评测组合？','不同测量预算可以复用同一组权重，评测组合数与训练次数分开统计。',()=>field('s','种子数',5,1,1000)+field('l','划分数',3,1,1000)+field('b','预算档数',4,1,1000)+field('p','对照方案',2,1,1000),()=>{
 const a=['p','l','s','b'].map(number);
 return fx('评测组合 = 方案 × 划分 × 种子 × 预算 = '+a.join(' × ')+' = '+num(a.reduce((n,v)=>n*v,1)))+desc('固定比较条件与解码上限。不同划分、随机种子、路由预算和对照方法分别报告。');
});
add('部署与影响','跨应用评估 · 研究设计','共享模型升级后，多少用户能一次完成任务？','同一人可能使用多种智能体。按月跨应用去重，每人只取第一项合格任务。达成预定结果、未超时且无需重试，才记为成功。',()=>choice('track','核对部署条件',['现有大模型中的局部替换','与量子大模型共同部署'])+field('people','每组人数','',1,1000000000)+field('before','对照组成功人数','',0,1000000000)+field('after','新模型组成功人数','',0,1000000000),()=>{
 const first=$('track').selectedIndex===0;
 let detail=table(['检验层次','证据与对照','判定依据'],[
   first?['局部替换','固定经典主干，对照同预算的经典专家。','整句正确率提高，且端到端响应更快。']:['联合部署','在同一量子主干上比较单专家、原路由与改进路由。','减少跨设备往返与失败重试，实测整机开销。'],
   ['完整任务','用 '+link(REFERENCES[2][2],'OSWorld [3]')+' 检验跨软件操作。','按最终执行结果评价，允许不同的正确操作顺序。'],
   ['用户影响',link(REFERENCES[3][2],'Copilot 系列应用 [4]')+' 提供规模参照。','只比较实际试验中的去重用户。产品月活不能替代受益人数。']
 ],false,true);
 let out;
 if(['people','before','after'].some(id=>!val(id)))out='尚无用户试验数据。填齐两组实测计数后，才可估计净增成功人数。';
 else{
  const n=number('people'),b=number('before'),a=number('after');
  if(b>n||a>n)out='成功人数不能大于该组总人数。';
  else {
   const delta=a-b, lower=Math.max(-n,Math.floor(delta-Math.sqrt(n*Math.log(20))));
   out='新模型组首次成功率 '+pct(a,n)+'，对照组 '+pct(b,n)+'，相差 '+pp(delta,n)+'。在同等组规模下，净增成功人数估计为 <strong>'+num(delta)+'</strong>，单侧 95% 保守下界为 '+num(lower)+' 人。'+(lower>=1000000?'该下界达到百万，仍需核对时延与错误率。':'现有数据不足以支持净增百万人。');
  }
 }
 return detail+lead(out)+desc('前提是独立用户等量随机分组，事先固定样本量和时限，只在试验结束时检验一次。两组成功人数之差估计同等人数下的平均净增量，无法据此识别具体受益者。')+
 fx('保守下界 = 新模型组成功人数 − 对照组成功人数 − √(每组人数 × ln 20)')+desc('按 Hoeffding 单侧界 [16] 向下取整，以负的组人数为下限。响应时间从收到请求算至任务完成，含通信、态制备、测量与失败重试。');
});

add('文献与方法','公开来源 · 可独立访问','核对各方案对应的原始文献','文献按研究对象定位。是否改善整句 EM，仍需在相同模型和相同题集上检验。',()=>choice('type','筛选文献',['全部','模型与路由','读出和成本','任务与评测']),()=>{
 let list=REFERENCES.map((r,i)=>[...r,i+1]);let k=$('type').selectedIndex;if(k)list=list.filter(x=>x[3]===k);
 return '<ol class="refs">'+list.map(([title,tag,url,cat,i])=>'<li value="'+i+'">'+link(url,title)+'<small>'+str(tag)+'</small></li>').join('')+'</ol>';
});
}
function show(i){
 const p=pages[i];$('menu').querySelectorAll('button').forEach((b,k)=>{b.classList.toggle('active',k===i);b.setAttribute('aria-pressed',k===i?'true':'false')});
 $('work').innerHTML='<div class="panel"><div class="tag">'+p.tag+'</div><h2>'+p.title+'</h2><p class="sub">'+p.sub+'</p><div class="tools">'+p.inputs()+'</div><div id="result"></div></div>';
 function refresh(){try{$('result').innerHTML=p.draw()}catch(e){$('result').innerHTML=lead('请检查输入的数值，或从原报告再次打开完整链接。')}}
 $('work').querySelectorAll('select,input').forEach(el=>el.addEventListener('input',refresh));refresh();
}
function init(){
 pages.length=0;D=null;$('warning').hidden=true;$('menu').replaceChildren();
 try{D=QM.decode(location.hash)}catch(e){$('warning').hidden=false;$('warning').textContent='数据链接不完整，不能显示实验结果。请重新从报告点击链接。下方仅为通用计算工具。'}
 if(D)dataPages();generalPages();
 $('scope').textContent=D?'已载入链接所附匿名计数。切换种子和预算，即可复核报告中的分项结果。':'公开计算工具。复核特定实验时，请从报告中的完整链接打开。';
 pages.forEach((p,i)=>{let b=document.createElement('button');b.type='button';b.textContent=p.name;b.onclick=()=>show(i);$('menu').append(b)});show(0);
}
$('print').onclick=()=>window.print();
window.addEventListener('hashchange',init);
const REFERENCES=[["Non-unitary and nonlinear quantum generative large model design and fast large-scale training without back-propagation", "arXiv:2611.29571v1", "https://arxiv.org/abs/2611.29571", 1], ["Generalization without Systematicity: On the Compositional Skills of Sequence-to-Sequence Recurrent Networks", "PMLR 80, 2873–2882", "https://proceedings.mlr.press/v80/lake18a.html", 3], ["OSWorld: Benchmarking Multimodal Agents for Open-Ended Tasks in Real Computer Environments", "arXiv:2404.07972v2", "https://arxiv.org/abs/2404.07972", 3], ["Fiscal Year 2025 Fourth Quarter Earnings Conference Call", "微软会议实录", "https://www.microsoft.com/en-us/investor/events/fy-2025/earnings-fy-2025-q4", 3], ["Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer", "arXiv:1701.06538", "https://arxiv.org/abs/1701.06538", 1], ["Not All Experts are Equal: Efficient Expert Pruning and Skipping for Mixture-of-Experts Large Language Models", "ACL Anthology 2024.acl-long.334", "https://aclanthology.org/2024.acl-long.334/", 1], ["When Are Experts Misrouted? Counterfactual Routing Analysis in Mixture-of-Experts Language Models", "arXiv:2605.07260v1", "https://arxiv.org/abs/2605.07260v1", 1], ["Training-efficient density quantum machine learning", "doi:10.1038/s41534-025-01099-6", "https://doi.org/10.1038/s41534-025-01099-6", 1], ["QMoE: A Quantum Mixture of Experts Framework for Scalable Quantum Neural Networks", "arXiv:2507.05190", "https://arxiv.org/abs/2507.05190", 1], ["Scalable and Interpretable Quantum Mixture of Experts for High-Dimensional Spatio-Temporal Data", "arXiv:2611.19181", "https://arxiv.org/abs/2611.19181", 1], ["QBET: Quantum Based Enhanced Transformer For Efficient Language Modeling", "doi:10.1007/s12530-026-09890-2", "https://doi.org/10.1007/s12530-026-09890-2", 1], ["Multi-head Quantum Neural Networks: Replacing Transformer Blocks with NISQ Modules inside a 30-Billion-Parameter LLM", "arXiv:2611.15250v1", "https://arxiv.org/abs/2611.15250v1", 1], ["Practical Hybrid Quantum Language Models with Observable Readout on Real Hardware", "arXiv:2512.12710v1", "https://arxiv.org/abs/2512.12710v1", 2], ["Confident Adaptive Language Modeling", "NeurIPS 论文全文", "https://proceedings.neurips.cc/paper_files/paper/2022/file/6fac9e316a4ae75ea244ddcef1982c71-Paper-Conference.pdf", 2], ["Instance-Adaptive Lazy Inference for Tree Ensembles via Stability Surrogates and Residual-Capacity Certificates", "doi:10.3390/math14132343", "https://doi.org/10.3390/math14132343", 2], ["Probability Inequalities for Sums of Bounded Random Variables", "doi:10.1080/01621459.1963.10500830", "https://doi.org/10.1080/01621459.1963.10500830", 2], ["Shot-frugal and Robust quantum kernel classifiers", "arXiv:2210.06971v3", "https://arxiv.org/abs/2210.06971v3", 2], ["Quantum Transformer: Accelerating model inference via quantum linear algebra", "arXiv:2402.16714v3", "https://arxiv.org/abs/2402.16714v3", 2], ["Efficient Quantum Circuits for Non-Unitary and Unitary Diagonal Operators with Space-Time-Accuracy trade-offs", "arXiv:2404.02819v4", "https://arxiv.org/abs/2404.02819v4", 2], ["Self-Attention Networks Can Process Bounded Hierarchical Languages", "ACL Anthology 2021.acl-long.292", "https://aclanthology.org/2021.acl-long.292/", 3], ["Compositionality Decomposed: How Do Neural Networks Generalise?", "arXiv:1908.08351", "https://arxiv.org/abs/1908.08351", 3], ["Better than classical? The subtle art of benchmarking quantum machine learning models", "arXiv:2403.07059", "https://arxiv.org/abs/2403.07059", 3], ["A Mixture-of-Experts Framework for Practical Hybrid-Quantum Models in Credit Card Fraud Detection", "arXiv:2603.06473v2", "https://arxiv.org/abs/2603.06473", 1], ["Reduction of finite sampling noise in quantum neural networks", "doi:10.22331/q-2024-06-25-1385", "https://doi.org/10.22331/q-2024-06-25-1385", 2]];
init();

