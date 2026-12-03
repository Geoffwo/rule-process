const appJs = `/* ========== 工具 ========== */
var state = { rules: [], ruleDir: '', currentRule: null, currentPath: '', currentKind: 'rule', dirty: false, everRun: false, fsDir: '', cwdRoot: '', schema: null };
var $ = function (id) { return document.getElementById(id); };

function toast(msg, isErr) {
  var t = $('toast');
  t.textContent = msg;
  t.className = isErr ? 'err' : '';
  t.style.display = 'block';
  clearTimeout(t._timer);
  t._timer = setTimeout(function () { t.style.display = 'none'; }, 2600);
}

function fetchJson(url, opts) {
  return fetch(url, opts).then(function (res) {
    return res.json().then(function (data) {
      if (!res.ok) throw new Error(data && data.error ? data.error : ('HTTP ' + res.status));
      return data;
    });
  });
}

/* ========== 日志渲染 ========== */
function appendLog(text, cls) {
  var panel = $('logPanel');
  var line = document.createElement('div');
  line.className = 'log-line' + (cls ? ' log-' + cls : '');
  line.textContent = text;
  panel.appendChild(line);
  panel.scrollTop = panel.scrollHeight;
}

function appendLogHead(text) {
  var panel = $('logPanel');
  var line = document.createElement('div');
  line.className = 'log-head';
  line.textContent = text;
  panel.appendChild(line);
  panel.scrollTop = panel.scrollHeight;
}

function renderLogs(logs) {
  for (var i = 0; i < (logs || []).length; i++) {
    var line = logs[i];
    var m = /\\s(ERROR|WARN|INFO|DEBUG|VERBOSE)\\s*:/.exec(line);
    appendLog(line, m ? m[1] : '');
  }
}

/* ========== 规则列表 ========== */
function loadRules(keepCurrent) {
  return fetchJson('/rules').then(function (data) {
    state.rules = data.rules || [];
    state.ruleDir = data.ruleDir || '';
    var list = $('ruleList');
    list.textContent = '';
    state.rules.forEach(function (r) {
      var div = document.createElement('div');
      div.className = 'rule-item' + (state.currentRule === r.name ? ' active' : '');
      var nameEl = document.createElement('div');
      nameEl.className = 'rname';
      nameEl.textContent = r.name;
      var metaEl = document.createElement('div');
      metaEl.className = 'rmeta';
      metaEl.textContent = r.size + ' B' + (r.mtime ? ' · ' + r.mtime.replace('T', ' ').substring(0, 19) : '');
      div.appendChild(nameEl);
      div.appendChild(metaEl);
      div.onclick = function () { openRule(r.name); };
      list.appendChild(div);
    });
    if (!keepCurrent && state.rules.length && !state.currentRule) openRule(state.rules[0].name);
  });
}

function openRule(name) {
  if (state.dirty && !confirm('当前内容未保存，加载新规则将丢弃修改，继续？')) return;
  fetchJson('/rule?name=' + encodeURIComponent(name)).then(function (data) {
    state.currentRule = name;
    state.currentPath = data.path;
    state.currentKind = 'rule';
    state.dirty = false;
    $('fileName').value = name;
    $('code').value = data.content;
    resetHistory();
    refreshMetaChips();
    updateDirtyState();
    loadRules(true);
  }).catch(function (e) { toast('读取失败: ' + e.message, true); });
}

/* ========== 宿主文件打开（目录浏览点击文件） ========== */
function openHostFile(p) {
  if (state.dirty && !confirm('当前内容未保存，打开新文件将丢弃修改，继续？')) return;
  fetchJson('/file?path=' + encodeURIComponent(p)).then(function (data) {
    state.currentKind = data.isRule ? 'rule' : 'file';
    state.currentPath = data.path;
    state.currentRule = data.isRule ? data.name : null;
    state.dirty = false;
    $('fileName').value = data.name;
    $('code').value = data.content;
    resetHistory();
    refreshMetaChips();
    updateDirtyState();
    loadRules(true);
    toast((data.isRule ? '规则文件: ' : '文件: ') + data.path);
  }).catch(function (e) {
    // 二进制/超大文件：走系统默认程序打开
    if (/二进制|超过 2MB/.test(e.message)) {
      fetchJson('/open', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: p })
      }).then(function () { toast('已用系统程序打开: ' + p); })
        .catch(function (e2) { toast('打开失败: ' + e2.message, true); });
    } else {
      toast('读取失败: ' + e.message, true);
    }
  });
}

function saveHostFile() {
  var content = $('code').value;
  fetchJson('/file', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ path: state.currentPath, content: content })
  }).then(function (data) {
    state.dirty = false;
    updateDirtyState();
    toast('已保存: ' + data.path);
  }).catch(function (e) { toast('保存失败: ' + e.message, true); });
}

/* ========== 编辑器 ========== */
function refreshMetaChips() {
  var chips = $('metaChips');
  chips.textContent = '';
  if (state.currentKind !== 'rule') return; // 普通文件不显示规则元信息
  var content = $('code').value;
  var addChip = function (label, val) {
    var c = document.createElement('span');
    c.className = 'chip';
    var b = document.createElement('b');
    b.textContent = val;
    c.textContent = label + ': ';
    c.appendChild(b);
    chips.appendChild(c);
  };
  var m = /name\\s*:\\s*['"]([^'"]+)['"]/.exec(content);
  if (m) addChip('name', m[1]);
  m = /version\\s*:\\s*['"]([^'"]+)['"]/.exec(content);
  if (m) addChip('version', m[1]);
  m = /mode\\s*:\\s*['"]([^'"]+)['"]/.exec(content);
  addChip('mode', m ? m[1] : 'full');
  if (/disable\\s*:\\s*true/.test(content)) addChip('disable', 'true');
}

function updateDirtyState() {
  $('dirtyState').textContent = state.dirty ? '未保存' : '';
  $('staleBadge').style.display = (state.everRun && state.dirty) ? 'inline-block' : 'none';
}

function saveRule() {
  var content = $('code').value;
  if (state.currentKind === 'file') { saveHostFile(); return; }
  var name = $('fileName').value.trim();
  if (!/^[^\\\\/]+\\.js$/.test(name) || name.length <= 3 || name.indexOf('..') !== -1) { toast('文件名不合法：需以 .js 结尾，且不含路径分隔符', true); return; }
  fetchJson('/rule', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: name, content: content })
  }).then(function (data) {
    state.dirty = false;
    state.currentRule = name;
    state.currentPath = data.path;
    if (state.everRun) $('staleBadge').style.display = 'inline-block';
    updateDirtyState();
    toast('已保存: ' + data.path);
    loadRules(true);
  }).catch(function (e) { toast('保存失败: ' + e.message, true); });
}

/* ========== 运行与日志 ========== */
function reloadRules() {
  return fetchJson('/reload-rules', { method: 'POST' }).then(function (data) {
    $('staleBadge').style.display = 'none';
    appendLogHead('== 重载规则: 规则 ' + data.rules + ' 个, 插件 ' + data.plugins + ' 个, 清除缓存模块 ' + data.cleared + ' 个 ==');
    toast('规则已重载（缓存清除 ' + data.cleared + ' 个模块）');
  });
}

function buildRunBody() {
  var body = {};
  var input = $('runInput').value.trim();
  var output = $('runOutput').value.trim();
  var vars = $('runVars').value.trim();
  if (input) body.input = input;
  if (output) body.output = output;
  if (vars) {
    try { body.vars = JSON.parse(vars); }
    catch (e) { throw new Error('vars 不是合法 JSON: ' + e.message); }
  }
  if (state.currentKind === 'rule' && state.currentPath && state.currentRule === $('fileName').value.trim()) { body.rule = state.currentPath; body.singleRule = true; }
  return body;
}

function runRules() {
  var body;
  try { body = buildRunBody(); }
  catch (e) { toast(e.message, true); return Promise.resolve(); }
  state.everRun = true;
  appendLogHead('== 运行 ' + (body.rule || '默认规则目录') + ' ==');
  return fetchJson('/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  }).then(function (data) {
    renderLogs(data.logs);
    appendLog(data.success ? '== 运行结束 ==' : '== 运行失败 ==', data.success ? 'INFO' : 'ERROR');
    if (!data.success && data.error) appendLog('错误: ' + data.error, 'ERROR');
  }).catch(function (e) {
    appendLog('请求失败: ' + e.message, 'ERROR');
  });
}

/* ========== 目录浏览 ========== */
function browseDir(dir) {
  var url = '/fs' + (dir ? '?dir=' + encodeURIComponent(dir) : '');
  return fetchJson(url).then(function (data) {
    state.fsDir = data.dir;
    if (!state.cwdRoot) state.cwdRoot = data.dir;
    $('fsCrumb').textContent = data.dir;
    var list = $('fsList');
    list.textContent = '';
    // 排序：目录在前，名称忽略大小写按字母序
    var entries = (data.entries || []).slice().sort(function (a, b) {
      if (a.isDir !== b.isDir) return a.isDir ? -1 : 1;
      var x = a.name.toLowerCase(), y = b.name.toLowerCase();
      return x < y ? -1 : x > y ? 1 : 0;
    });
    entries.forEach(function (e) {
      var row = document.createElement('div');
      row.className = 'dir-item';
      var name = document.createElement('div');
      name.className = 'dname' + (e.isDir ? ' dir' : '');
      name.textContent = (e.isDir ? '[D] ' : '[F] ') + e.name;
      if (e.isDir) name.onclick = function () { browseDir(e.path); };
      else {
        name.style.cursor = 'pointer';
        name.title = '点击在编辑区打开（二进制文件将调用系统程序）';
        name.onclick = function () { openHostFile(e.path); };
      }
      row.appendChild(name);
      if (e.isDir) {
        var bIn = document.createElement('button');
        bIn.className = 'small';
        bIn.textContent = '输入';
        bIn.title = '设为运行输入目录';
        bIn.onclick = function () { $('runInput').value = e.path; toast('输入目录: ' + e.path); };
        var bOut = document.createElement('button');
        bOut.className = 'small';
        bOut.textContent = '输出';
        bOut.title = '设为运行输出目录';
        bOut.onclick = function () { $('runOutput').value = e.path; toast('输出目录: ' + e.path); };
        row.appendChild(bIn);
        row.appendChild(bOut);
      }
      list.appendChild(row);
    });
  }).catch(function (e) { toast('目录浏览失败: ' + e.message, true); });
}

/* ========== 输出节点说明 ========== */
function renderSchema() {
  fetchJson('/schema').then(function (doc) {
    state.schema = doc;
    var body = $('schemaBody');
    body.textContent = '';
    var renderRow = function (key, val, indent) {
      var row = document.createElement('div');
      row.className = 'schema-row';
      row.style.paddingLeft = (indent * 12) + 'px';
      var k = document.createElement('span');
      k.className = 'schema-key';
      k.textContent = key;
      var v = document.createElement('span');
      v.className = 'schema-val';
      v.textContent = ' — ' + String(val);
      row.appendChild(k);
      row.appendChild(v);
      body.appendChild(row);
    };
    var walk = function (obj, indent) {
      Object.keys(obj).forEach(function (k) {
        if (obj[k] && typeof obj[k] === 'object') { renderRow(k, '', indent); walk(obj[k], indent + 1); }
        else renderRow(k, obj[k], indent);
      });
    };
    walk(doc, 0);
  });
}

/* ========== 新建规则模板 ========== */
function newRuleTemplate(fileName, name, version, mode) {
  name = String(name).replace(/['"\\\\]/g, ''); // 防引号破坏生成的 JS
  version = String(version).replace(/['"\\\\]/g, '');
  var metaBlock =
    'module.exports = {\\n' +
    "  name: '" + name + "',\\n" +
    "  version: '" + version + "',\\n" +
    (mode === 'stream' ? "  mode: 'stream', // 声明为流式模式\\n" : '') +
    '  process: writingRules,\\n' +
    "  description: '" + (mode === 'stream' ? '流式读取大文件，逐个生成JSON' : '由工作台生成的规则') + "'\\n" +
    '};\\n';
  if (mode === 'stream') {
    return 'async function* writingRules(inputArray, outputNodeTemplate,ctx) {\\n' +
      "  console.log('inputArray=>',inputArray);\\n" +
      '\\n' +
      '  //todo\\n' +
      '\\n' +
      '  for (const file of inputArray) {\\n' +
      '    if (file.isDirectory) continue;\\n' +
      '    // stream 模式下用 node.stream() 读取文件流\\n' +
      '    const stream = file.stream();\\n' +
      '    let fileContent = \\'\\';\\n' +
      '\\n' +
      '    // 拼接流数据\\n' +
      '    for await (const chunk of stream) {\\n' +
      "      console.log('chunk',chunk);\\n" +
      '      fileContent += chunk;\\n' +
      '    }\\n' +
      '\\n' +
      '    // 逐份产出输出节点\\n' +
      '    yield [{\\n' +
      '      ...outputNodeTemplate,\\n' +
      '      fileName: file.name,\\n' +
      "      normExt: 'json',\\n" +
      "      content: JSON.stringify({ name:file.name, content:fileContent }, null, 2)\\n" +
      '    }];\\n' +
      '  }\\n' +
      '}\\n' +
      '\\n' +
      metaBlock;
  }
  return 'function writingRules(inputArray, outputNodeTemplate,ctx) {\\n' +
    "  console.log('inputArray=>',inputArray);\\n" +
    '\\n' +
    '  //todo\\n' +
    '\\n' +
    '  const contents = {\\n' +
    "    name:'这是自定义的规则文件内容部分'\\n" +
    '  }\\n' +
    '  // 返回结果对象\\n' +
    "  return [{...outputNodeTemplate,fileName: 'result',normExt: 'json',content:JSON.stringify(contents,null,2)}];\\n" +
    '}\\n' +
    '\\n' +
    '// module.exports = writingRules;\\n' +
    '\\n' +
    metaBlock;
}

/* ========== 右键插入片段 ========== */
var CURSOR_TOKEN = '@@CURSOR@@';

function insertSnippet(sn) {
  var ta = $('code');
  var start = ta.selectionStart, end = ta.selectionEnd;
  var lineStart = ta.value.lastIndexOf('\\n', start - 1) + 1;
  var indent = /^ */.exec(ta.value.slice(lineStart, start))[0];
  var code = sn.code;
  if (indent) code = code.split('\\n').join('\\n' + indent);
  var cursorOffset = code.indexOf(CURSOR_TOKEN);
  if (cursorOffset !== -1) code = code.slice(0, cursorOffset) + code.slice(cursorOffset + CURSOR_TOKEN.length);
  var pos = start + (cursorOffset !== -1 ? cursorOffset : code.length);
  ta.value = ta.value.slice(0, start) + code + ta.value.slice(end);
  ta.selectionStart = ta.selectionEnd = pos;
  ta.focus();
  state.dirty = true;
  updateDirtyState();
  refreshMetaChips();
  pushHistory(true);
}

/* ========== 撤销 / 还原 ========== */
var hist = { stack: [], idx: -1, lastPush: 0 };
var HIST_MAX = 200;
var HIST_COALESCE_MS = 800;

function resetHistory() {
  hist.stack = [$('code').value];
  hist.idx = 0;
  hist.lastPush = 0;
}

function pushHistory(force) {
  var v = $('code').value;
  var now = Date.now();
  if (!force && hist.lastPush > 0 && hist.idx >= 0 && now - hist.lastPush < HIST_COALESCE_MS && hist.stack[hist.idx] !== undefined) {
    hist.stack[hist.idx] = v; // 连续快速输入合并为一次，避免撤销要按几十下
  } else {
    hist.stack = hist.stack.slice(0, hist.idx + 1);
    hist.stack.push(v);
    if (hist.stack.length > HIST_MAX) hist.stack.shift();
    hist.idx = hist.stack.length - 1;
  }
  hist.lastPush = now;
}

function undoEdit() {
  if (hist.idx <= 0) return;
  hist.idx--;
  var ta = $('code');
  ta.value = hist.stack[hist.idx];
  ta.selectionStart = ta.selectionEnd = ta.value.length;
  hist.lastPush = 0; // 撤销后禁止合并下一次输入
  state.dirty = true; updateDirtyState(); refreshMetaChips();
}

function redoEdit() {
  if (hist.idx >= hist.stack.length - 1) return;
  hist.idx++;
  var ta = $('code');
  ta.value = hist.stack[hist.idx];
  ta.selectionStart = ta.selectionEnd = ta.value.length;
  hist.lastPush = 0;
  state.dirty = true; updateDirtyState(); refreshMetaChips();
}

function hideSnippetMenu() { $('snippetMenu').style.display = 'none'; }

function buildSnippetMenu() {
  var menu = $('snippetMenu');
  menu.textContent = '';
  // 搜索框：按 label/desc/group 过滤，命中项平铺（忽略分组）
  var searchWrap = document.createElement('div');
  searchWrap.className = 'sn-search';
  var search = document.createElement('input');
  search.type = 'text';
  search.placeholder = '搜索片段...';
  searchWrap.appendChild(search);
  menu.appendChild(searchWrap);
  // 代码预览面板（悬浮菜单项时显示）
  var preview = document.createElement('pre');
  preview.className = 'snip-preview';
  preview.style.display = 'none';
  menu.appendChild(preview);
  var itemsBody = document.createElement('div');
  menu.appendChild(itemsBody);

  // 分组只构建一次，g.open 展开状态随重建丢失会导致折叠失效
  var groups = [];
  SNIPPETS.forEach(function (sn) {
    var g = groups.filter(function (x) { return x.name === sn.group; })[0];
    if (!g) { g = { name: sn.group, items: [], open: false }; groups.push(g); }
    g.items.push(sn);
  });

  function makeItem(sn) {
    var item = document.createElement('div');
    item.className = 'sn-item';
    var label = document.createElement('span');
    label.textContent = sn.label;
    item.appendChild(label);
    if (sn.desc) {
      var d = document.createElement('span');
      d.className = 'sn-desc';
      d.textContent = sn.desc;
      item.appendChild(d);
    }
    item.onclick = function () { hideSnippetMenu(); insertSnippet(sn); };
    item.addEventListener('mouseenter', function () { cancelSnippetPreviewHide(); showSnippetPreview(item, sn); });
    return item;
  }

  // 关键词过滤：命中任一平铺显示；无关键词按分组折叠展示
  function renderList(keyword) {
    itemsBody.textContent = '';
    var kw = (keyword || '').trim().toLowerCase();
    if (kw) {
      var hits = SNIPPETS.filter(function (sn) {
        return (sn.label + ' ' + (sn.desc || '') + ' ' + (sn.group || '')).toLowerCase().indexOf(kw) !== -1;
      });
      if (hits.length === 0) {
        var empty = document.createElement('div');
        empty.className = 'sn-empty';
        empty.textContent = '无匹配片段';
        itemsBody.appendChild(empty);
        return;
      }
      hits.forEach(function (sn) { itemsBody.appendChild(makeItem(sn)); });
    } else {
      groups.forEach(function (g) {
        var head = document.createElement('div');
        head.className = 'sn-group';
        head.textContent = (g.open ? '▾ ' : '▸ ') + g.name;
        // 分组默认收起，点击标题切换展开/收起
        head.onclick = function () { g.open = !g.open; renderList(search.value); };
        itemsBody.appendChild(head);
        if (g.open) g.items.forEach(function (sn) { itemsBody.appendChild(makeItem(sn)); });
      });
    }
  }

  search.addEventListener('input', function () { renderList(search.value); });
  search.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      // Enter 插入当前搜索结果的第一条
      var first = itemsBody.querySelector('.sn-item');
      if (first) first.click();
    } else if (e.key === 'Escape') {
      hideSnippetMenu();
    }
    e.stopPropagation(); // 阻止编辑器全局快捷键（Ctrl+S 等）误触发
  });
  // 打开菜单即渲染并聚焦搜索框，方便直接输入
  menu._open = function () {
    search.value = '';
    renderList('');
    setTimeout(function () { search.focus(); }, 0);
  };
  // 鼠标离开菜单时延迟隐藏，给鼠标跨过间隙移入预览面板的时间
  menu.addEventListener('mouseleave', function () { scheduleSnippetPreviewHide(); });
  // 鼠标移入预览面板：取消隐藏；移出：调度隐藏
  preview.addEventListener('mouseenter', cancelSnippetPreviewHide);
  preview.addEventListener('mouseleave', scheduleSnippetPreviewHide);
  menu._preview = preview;
}

function showSnippetMenu(x, y) {
  var menu = $('snippetMenu');
  menu.style.display = 'block';
  if (menu._open) menu._open(); // 重置搜索并聚焦
  if (x + menu.offsetWidth > window.innerWidth - 8) x = window.innerWidth - menu.offsetWidth - 8;
  if (y + menu.offsetHeight > window.innerHeight - 8) y = window.innerHeight - menu.offsetHeight - 8;
  menu.style.left = Math.max(8, x) + 'px';
  menu.style.top = Math.max(8, y) + 'px';
  if (menu._preview) menu._preview.style.display = 'none';
}

// 悬浮菜单项时在旁边显示片段代码预览
var snipPreviewHideTimer = null;
function scheduleSnippetPreviewHide() {
  cancelSnippetPreviewHide();
  snipPreviewHideTimer = setTimeout(function () {
    var menu = $('snippetMenu');
    if (menu._preview) menu._preview.style.display = 'none';
  }, 180);
}
function cancelSnippetPreviewHide() {
  if (snipPreviewHideTimer) { clearTimeout(snipPreviewHideTimer); snipPreviewHideTimer = null; }
}
function showSnippetPreview(item, sn) {
  var menu = $('snippetMenu');
  var preview = menu._preview;
  if (!preview) return;
  preview.textContent = sn.code.replace(/@@CURSOR@@/g, '');
  preview.style.display = 'block';
  var mRect = menu.getBoundingClientRect();
  var iRect = item.getBoundingClientRect();
  var pw = preview.offsetWidth, ph = preview.offsetHeight;
  var left = mRect.right + 4;
  if (left + pw > window.innerWidth - 8) left = mRect.left - pw - 4; // 右侧放不下翻到左侧
  var top = iRect.top;
  if (top + ph > window.innerHeight - 8) top = window.innerHeight - ph - 8;
  preview.style.left = Math.max(8, left) + 'px';
  preview.style.top = Math.max(8, top) + 'px';
}

/* ========== 事件绑定 ========== */
$('btnSave').onclick = saveRule;
$('btnReload').onclick = function () { reloadRules(); };
$('btnRun').onclick = function () { runRules(); };
$('btnReloadRun').onclick = function () { reloadRules().then(function () { runRules(); }); };
$('btnRefreshRules').onclick = function () { loadRules(true); };
$('btnClearLog').onclick = function () { $('logPanel').textContent = ''; };
$('btnUpDir').onclick = function () {
  var parent = state.fsDir.replace(/[\\\\/][^\\\\/]+$/, '');
  browseDir(parent && parent !== state.fsDir ? parent : '');
};
$('code').addEventListener('input', function () { state.dirty = true; updateDirtyState(); refreshMetaChips(); pushHistory(false); });
$('code').addEventListener('keydown', function (e) {
  if (e.key === 'Tab') {
    e.preventDefault();
    var ta = e.target;
    var start = ta.selectionStart, end = ta.selectionEnd;
    ta.value = ta.value.substring(0, start) + '  ' + ta.value.substring(end);
    ta.selectionStart = ta.selectionEnd = start + 2;
    pushHistory(true);
  }
});
$('code').addEventListener('contextmenu', function (e) {
  e.preventDefault();
  showSnippetMenu(e.clientX, e.clientY);
});
document.addEventListener('mousedown', function (e) {
  if (e.target && e.target.closest && e.target.closest('#snippetMenu')) return;
  hideSnippetMenu();
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') hideSnippetMenu();
  if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); saveRule(); }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z') && e.target === $('code')) {
    e.preventDefault(); // 拦截原生撤销，统一走自建历史栈
    if (e.shiftKey) redoEdit(); else undoEdit();
  }
  if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y') && e.target === $('code')) {
    e.preventDefault();
    redoEdit();
  }
});
$('btnNewRule').onclick = function () { $('newRuleMask').style.display = 'flex'; $('nrFile').focus(); };
$('nrCancel').onclick = function () { $('newRuleMask').style.display = 'none'; };
$('nrOk').onclick = function () {
  var file = $('nrFile').value.trim();
  if (!/^[^\\\\/]+\\.js$/.test(file) || file.length <= 3 || file.indexOf('..') !== -1) { toast('文件名不合法：需以 .js 结尾，且不含路径分隔符', true); return; }
  var name = $('nrName').value.trim() || file.replace(/\\.js$/, '');
  var tpl = newRuleTemplate(file, name, $('nrVersion').value.trim() || '1.0.0', $('nrMode').value);
  state.dirty = true;
  state.currentKind = 'rule';
  state.currentRule = file;
  $('fileName').value = file;
  $('code').value = tpl;
  resetHistory();
  refreshMetaChips();
  updateDirtyState();
  $('newRuleMask').style.display = 'none';
  toast('模板已生成，编辑后点[保存]写入规则目录');
};
$('fileName').addEventListener('change', function () { state.currentRule = $('fileName').value.trim(); });

/* ========== 主题 ========== */
function applyTheme(theme) {
  if (theme === 'dark') document.body.setAttribute('data-theme', 'dark');
  else document.body.removeAttribute('data-theme');
  $('btnTheme').textContent = theme === 'dark' ? '☀ 亮色' : '☾ 暗色';
  try { localStorage.setItem('rp-theme', theme); } catch (e) {}
}
$('btnTheme').onclick = function () {
  applyTheme(document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');
};

/* ========== 初始化 ========== */
(function () {
  var saved = null;
  try { saved = localStorage.getItem('rp-theme'); } catch (e) {}
  applyTheme(saved === 'dark' ? 'dark' : 'light');
})();
buildSnippetMenu();
fetchJson('/info').then(function (info) { $('verTag').textContent = 'v' + info.version; }).catch(function () {});
loadRules(false);
browseDir('');
renderSchema();`;

module.exports = appJs;
