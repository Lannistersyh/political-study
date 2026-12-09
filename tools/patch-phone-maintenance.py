from pathlib import Path
root=Path(__file__).resolve().parents[1]
p=root/'dist/phone.js';s=p.read_text()
old='<div class="phone-data-note"><h2>把电脑上的进度带过来</h2><p>在电脑的“学习进度”页导出记录，将备份文件传到 iPhone，再在手机同一页面导入。导入会替换手机当前记录，建议先导出一份备份。</p><button class="text-link" data-phone-action="progress">打开学习进度与备份 →</button></div>'
new='<div class="phone-data-note"><h2>手机学习，电脑维护</h2><p>电脑发布新资料或新板块后，在手机重新载入即可看到。学习进度、错题和札记保存在当前手机，电脑更新内容时无需来回导入进度。</p><div class="phone-maintenance-actions"><button class="button primary" data-phone-action="reload">载入最新内容</button><button class="text-link" data-phone-action="progress">我的学习记录与备份 →</button></div></div>'
assert old in s;s=s.replace(old,new)
needle="  if(action==='progress'){query('#modal')?.close();if(typeof go==='function')go('progress');}"
replacement=needle+"\n  if(action==='reload'){if(typeof activeExam==='function'&&activeExam()){if(typeof toast==='function')toast('测验正在进行，请先交卷再更新内容。');return;}if(typeof save==='function')save();if(typeof storageOK==='boolean'&&!storageOK){if(typeof toast==='function')toast('学习记录暂未保存，请先导出备份再刷新。');return;}root.location.reload();}"
assert needle in s;s=s.replace(needle,replacement);p.write_text(s)
p=root/'dist/index.html';s=p.read_text();needle='<button class="quiet phone-help-button" data-phone-action="guide"><i data-icon="external"></i>在 iPhone 上使用</button>'
assert needle in s;s=s.replace(needle,needle+'<button class="quiet phone-help-button" data-phone-action="reload"><i data-icon="repeat"></i>载入最新内容</button>');p.write_text(s)
p=root/'README.md';s=p.read_text();needle='## 技术与验证'
new='''## 手机学习、电脑维护

用户只在 iPhone 学习；电脑通过当前维护对话补充资料、修改内容与板块，再发布到原网址。手机在侧栏或 iPhone 使用说明中点击“载入最新内容”即可重新载入已发布版本。学习记录无需传回电脑；备份用于用户自行留存或恢复。

维护约定：保持生产网址、manifest 的 id、学习存储键 `principles-times-v1` 和已有题目/单元 ID 稳定。普通文案、布局与新增内容不能清除本地记录。需要重构记录格式时提供兼容迁移。刷新前先保存现有记录；正在计时的测验应先交卷，再更新内容。

'''
assert needle in s;s=s.replace(needle,new+needle);p.write_text(s)
