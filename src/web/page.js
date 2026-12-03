const styleCss = require('./style');
const snippets = require('./snippets');
const appJs = require('./app');

const pageHtml = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>rule-process 工作台</title>
<style>
${styleCss}</style>
</head>
<body>
<header>
  <h1>rule-process 工作台</h1>
  <span class="ver" id="verTag"></span>
  <span id="staleBadge">有未重载的保存</span>
  <span class="spacer"></span>
  <button id="btnSave" class="primary" title="Ctrl+S">保存</button>
  <button id="btnReload" class="warn" title="清规则/插件 require 缓存">↻ 重载规则</button>
  <button id="btnRun" class="primary">▶ 运行</button>
  <button id="btnReloadRun" class="warn" title="先清缓存再运行，保证执行最新代码">▶ 重载并运行</button>
  <button id="btnTheme" title="切换 亮色/暗色 主题">☾ 暗色</button>
</header>
<main>
  <div class="panel">
    <div class="panel-title">规则文件<span class="spacer"></span><button class="small" id="btnNewRule">新建</button><button class="small" id="btnRefreshRules">刷新</button></div>
    <div class="panel-body" id="ruleList"></div>
    <div class="panel-title">目录浏览</div>
    <div class="panel-body">
      <div class="breadcrumb"><button class="small" id="btnUpDir">上级</button> <span id="fsCrumb"></span></div>
      <div id="fsList"></div>
    </div>
  </div>
  <div class="panel" id="editorWrap">
    <div class="panel-title">
      <input id="fileName" placeholder="规则文件名 如 rule05.js">
      <span id="dirtyState"></span>
    </div>
    <div id="metaChips"></div>
    <textarea id="code" spellcheck="false" placeholder="点击左侧规则加载，或点左上角[新建]生成模板；编辑器内右键插入代码片段"></textarea>
  </div>
  <div class="panel">
    <div class="panel-title">运行设置</div>
    <div id="runPanel">
      <label>输入目录</label>
      <input id="runInput" placeholder="留空用默认 examples/inputDir">
      <label>输出目录</label>
      <input id="runOutput" placeholder="留空用默认 examples/outputDir">
      <label>运行变量 vars（JSON，可选）</label>
      <input id="runVars" placeholder='{"ak":"xxx"}'>
    </div>
    <div class="panel-title">执行日志<span class="spacer"></span><button class="small" id="btnClearLog">清空</button></div>
    <div class="panel-body" id="logPanel"></div>
    <div id="schemaPanel">
      <div class="panel-title">输出节点字段说明</div>
      <div id="schemaBody"></div>
    </div>
  </div>
</main>
<div id="snippetMenu"></div>
<div id="toast"></div>
<div class="modal-mask" id="newRuleMask">
  <div class="modal">
    <h3>新建规则</h3>
    <div class="frow"><label>文件名</label><input id="nrFile" placeholder="rule05.js"></div>
    <div class="frow"><label>规则名</label><input id="nrName" placeholder="myRule"></div>
    <div class="frow"><label>版本</label><input id="nrVersion" value="1.0.0"></div>
    <div class="frow"><label>读取模式</label><select id="nrMode"><option value="full">full（全量 content）</option><option value="stream">stream（流式 stream()）</option></select></div>
    <div class="btns"><button id="nrCancel">取消</button><button id="nrOk" class="primary">生成</button></div>
  </div>
</div>
<script>
var SNIPPETS = ${JSON.stringify(snippets)};
${appJs}
</script>
</body>
</html>`;

module.exports = pageHtml;
