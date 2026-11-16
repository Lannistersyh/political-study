/* Home Screen support. Access and study storage use the existing website. */
(function(root,factory){
 const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;
 if(!root)return;root.StudyPhone=api;
 const doc=root.document;if(!doc)return;
 const query=s=>doc.querySelector(s);let dismissed=false;
 function environment(){const nav=root.navigator||{};return{userAgent:nav.userAgent||'',platform:nav.platform||'',maxTouchPoints:nav.maxTouchPoints||0};}
 function standalone(){return api.isStandalone({displayMode:!!root.matchMedia?.('(display-mode: standalone)').matches,iosStandalone:root.navigator?.standalone});}
 function hintDismissed(){try{return dismissed||root.sessionStorage.getItem('political-study-phone-hint')==='dismissed';}catch{return dismissed;}}
 function update(){const installed=standalone();doc.body?.classList.toggle('standalone',installed);const hint=query('#phoneInstallHint');if(hint)hint.hidden=!api.shouldShowHint({appleMobile:api.isAppleMobile(environment()),standalone:installed,dismissed:hintDismissed(),hash:root.location?.hash||''});}
 function guide(){
  if(typeof openModal!=='function')return;
  openModal(toolbar('在 iPhone 上使用')+`<article class="article phone-guide"><div class="phone-app-heading"><img src="assets/apple-touch-icon.png" width="64" height="64" alt="政治书房主屏幕图标"><div><div class="eyebrow">每天，从主屏幕开始</div><h1>把书房放到 iPhone 上</h1><p>图标名称可用「政治书房」</p></div></div>${standalone()?'<div class="phone-installed-note">✓ 你正在独立窗口中使用政治书房。</div>':''}<ol class="phone-install-steps"><li><b>用 Safari 打开并登录</b><p>在 iPhone 的 Safari 中打开本网站，使用网站所属的 ChatGPT 账号完成登录。</p></li><li><b>找到“共享”按钮</b><p>它通常是方框向上的箭头。部分 Safari 布局需要先点页面菜单，再选“共享”。</p></li><li><b>选择“添加到主屏幕”</b><p>向下查找该选项；若出现“作为网页 App 打开”开关，保持开启。</p></li><li><b>命名为“政治书房”，点“添加”</b><p>之后从主屏幕图标进入，就能在独立窗口中继续学习。</p></li></ol><div class="phone-data-note"><h2>手机学习，电脑维护</h2><p>电脑发布新资料或新板块后，在手机重新载入即可看到。学习进度、错题和札记保存在当前手机，电脑更新内容时无需来回导入进度。</p><div class="phone-maintenance-actions"><button class="button primary" data-phone-action="reload">载入最新内容</button><button class="text-link" data-phone-action="progress">我的学习记录与备份 →</button></div></div><p class="fine-print">需要联网打开与登录。成绩、札记和练习进度保存在各设备的当前浏览器或主屏幕应用中，请定期导出备份。</p><a class="text-link" href="https://support.apple.com/zh-cn/guide/iphone/iphea86e5236/ios" target="_blank" rel="noopener">苹果官方操作说明 ↗</a></article>`,'phone-modal');
 }
 doc.addEventListener('click',e=>{const target=e.target.closest?.('[data-phone-action]');if(!target)return;const action=target.dataset.phoneAction;
  if(action==='guide')guide();
  if(action==='dismiss'){dismissed=true;try{root.sessionStorage.setItem('political-study-phone-hint','dismissed');}catch{}update();}
  if(action==='progress'){query('#modal')?.close();if(typeof go==='function')go('progress');}
  if(action==='reload'){if(typeof activeExam==='function'&&activeExam()){if(typeof toast==='function')toast('测验正在进行，请先交卷再更新内容。');return;}if(typeof save==='function')save();if(typeof storageOK==='boolean'&&!storageOK){if(typeof toast==='function')toast('学习记录暂未保存，请先导出备份再刷新。');return;}root.location.reload();}
 });
 root.addEventListener('load',update);root.addEventListener('hashchange',update);root.addEventListener('pageshow',()=>{update();if(typeof tickExam==='function')tickExam();});
 doc.addEventListener('visibilitychange',()=>{if(doc.visibilityState==='visible'&&typeof tickExam==='function')tickExam();});
 const mode=root.matchMedia?.('(display-mode: standalone)');mode?.addEventListener?.('change',update);
 if(doc.readyState!=='loading')update();
})(typeof window!=='undefined'?window:null,function(){
 function isAppleMobile({userAgent='',platform='',maxTouchPoints=0}={}){return /iPhone|iPad|iPod/i.test(userAgent)||(/Mac/i.test(platform)&&Number(maxTouchPoints)>1);}
 function isStandalone({displayMode=false,iosStandalone=false}={}){return displayMode===true||iosStandalone===true;}
 function shouldShowHint({appleMobile=false,standalone=false,dismissed=false,hash=''}={}){const route=String(hash).replace(/^#/,'').split('?')[0];return appleMobile&&!standalone&&!dismissed&&(route===''||route==='home');}
 return{isAppleMobile,isStandalone,shouldShowHint};
});
