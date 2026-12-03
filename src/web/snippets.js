// 右键插入代码片段定义表（数据驱动，扩展时在数组里加一项即可）
// 字段：group 分组名 / label 菜单项名 / desc 说明 / code 片段代码
// code 中 @@CURSOR@@ 指定插入后光标落点，不写则光标落在片段末尾
// 片段来源：真实规则案例（rule01-04、ruleDir2、icd10、ragflow）提炼的高频写法
const snippets = [
  {
    group: '查找与过滤',
    label: '找到文件（全量）',
    desc: 'find + 未找到时返回错误',
    code: "const mainFile = inputArray.find(file => file.name && file.name === 'config' && file.normExt === 'json');//模糊查询：file.name.startsWith(config.main_file)\nif (!mainFile) return [{...outputNodeTemplate, content: '错误: 未找到主文件'}];\n@@CURSOR@@"
  },
  {
    group: '查找与过滤',
    label: '找到文件（流式）',
    desc: 'find + 未找到时 yield 后 return',
    code: "const mainFile = inputArray.find(file => file.name && file.name === 'config' && file.normExt === 'json');//模糊查询：file.name.startsWith(config.main_file)\nif (!mainFile) {\n  yield [{ ...outputNodeTemplate, content: '错误: 未找到主文件' }];\n  return;\n}\n@@CURSOR@@"
  },
  {
    group: '查找与过滤',
    label: '过滤文件（全量）',
    desc: 'filter + 空结果守卫',
    code: "const jsonlFiles = inputArray.filter(item => item.normExt === 'jsonl' && item.name === 'data');\nif (jsonlFiles.length === 0) return [{...outputNodeTemplate, content: '错误: 未找到 jsonl 文件（每行一个 JSON 对象）'}];\n@@CURSOR@@"
  },
  {
    group: '查找与过滤',
    label: '过滤文件（流式）',
    desc: 'filter + yield 守卫',
    code: "const jsonlFiles = inputArray.filter(item => item.normExt === 'jsonl' && item.name === 'data');\nif (jsonlFiles.length === 0) {\n  yield [{ ...outputNodeTemplate, content: '错误: 未找到 jsonl 文件（每行一个 JSON 对象）' }];\n  return;\n}\n@@CURSOR@@"
  },
  {
    group: '配置模板',
    label: '创建配置模板函数',
    desc: '集中管理可调参数',
    code: "function createConfigTemplate() {\n  return {\n    blockSize: 12,\n    logicWidth: 24,\n    logicHeight: 28,\n    count: 6,\n    outputFormat: 'gif',\n    animation: {\n      blink: true,\n      blinkInterval: 6,\n      wave: true,\n      wavePath: 'arc'\n    }\n    // @@CURSOR@@ 按需增删参数\n  };\n}"
  },
  {
    group: '配置模板',
    label: '输出 JSON 配置文件',
    desc: '生成 config.json 落盘',
    code: "return [\n  { ...outputNodeTemplate, path: inputPath, fileName: 'config', normExt: 'json', content: JSON.stringify(createConfigTemplate(), null, 2) }\n];@@CURSOR@@"
  },
  {
    group: '结构',
    label: '输出节点（展开式）',
    desc: '继承模板默认值',
    code: "{ ...outputNodeTemplate, content: @@CURSOR@@ }"
  },
  {
    group: '结构',
    label: '遍历输入',
    desc: '跳过目录节点',
    code: 'for (const node of inputArray) {\n  if (node.isDirectory) continue;\n  // @@CURSOR@@\n}'
  },
  {
    group: '结构',
    label: 'stream 拼接',
    desc: 'for await 逐块累加',
    code: "const stream = file.stream();\nlet fileContent = '';\nfor await (const chunk of stream) {\n  console.log('chunk',chunk);\n  fileContent += chunk;\n}\n@@CURSOR@@"
  },
  {
    group: '工具',
    label: 'JSON 解析',
    desc: '解析文件内容',
    code: "const data = JSON.parse(node.content);\n@@CURSOR@@"
  },
  {
    group: '工具',
    label: '错误防护',
    desc: '单文件失败不炸全场',
    code: 'try {\n  @@CURSOR@@\n} catch (e) {\n  ctx.logWarn("单文件处理失败: " + node.name + " - " + e.message);\n}'
  },
  {
    group: '工具',
    label: 'jsonl 逐行解析',
    desc: '按行 split + JSON.parse',
    code: "const lines = fileContent.split('\\n').filter(file => file.trim());\nconst items = lines.map(line => JSON.parse(line));\n@@CURSOR@@"
  },
  {
    group: 'ctx 能力',
    label: 'ctx 分级日志',
    desc: 'logError 会终止进程，慎用',
    code: "ctx.logInfo('处理: ' + node.name);\nctx.logWarn('警告信息');\nctx.logDebug('调试信息');@@CURSOR@@"
  },
  {
    group: 'ctx 能力',
    label: 'ctx.refreshInput()',
    desc: '重算输入快照，仅生成器内有顺序保证',
    code: '// 仅在生成器（yield 之后）内调用有顺序保证：已 yield 的输出已落盘\nconst fresh = ctx.refreshInput();\n// 也可重算任意目录：ctx.refreshDir(dir, mode)\n@@CURSOR@@'
  },
  {
    group: 'ctx 能力',
    label: 'ctx.getPlugin()',
    desc: '插件管道，找不到会终止',
    code: "const pluginProcess = ctx.getPlugin('插件名');\n// 将输入交给插件处理（入参/返回以具体插件为准）\n@@CURSOR@@"
  },
  {
    group: 'ctx 能力',
    label: 'ctx.vars',
    desc: 'exe接收额外传入参数',
    code: "// function writingRules(inputArray, outputNodeTemplate, ctx) 中\nconst vars = ctx.vars || {}; // 依赖 vars 传入：{main_file: '...'}\n@@CURSOR@@"
  },
  {
    group: 'xlsx',
    label: 'require xlsx',
    desc: '引擎自动装包',
    code: "const XLSX = require('xlsx'); // 依赖会由引擎自动 npm install（首次运行会等待）@@CURSOR@@"
  },
  {
    group: 'xlsx',
    label: '读表为行数组',
    desc: 'read + sheet_to_json',
    code: "const wb = XLSX.read(node.content);\nconst sheetName = wb.SheetNames[0];\nconst rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);\n@@CURSOR@@"
  },
  {
    group: 'xlsx',
    label: '遍历全部 sheet',
    desc: 'SheetNames 循环',
    code: "const wb = XLSX.read(node.content);\nwb.SheetNames.forEach(function (sheetName) {\n  const rows = XLSX.utils.sheet_to_json(wb.Sheets[sheetName]);\n  // @@CURSOR@@ 处理每个 sheet 的 rows\n});"
  },
  {
    group: 'xlsx',
    label: '行数组写表',
    desc: 'aoa_to_sheet + write',
    code: "const ws = XLSX.utils.aoa_to_sheet([['列1', '列2']]); // @@CURSOR@@ 或用 json_to_sheet(rows)\nconst wb = XLSX.utils.book_new();\nXLSX.utils.book_append_sheet(wb, ws, 'Sheet1');\nconst content = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });"
  },
  {
    group: '网络',
    label: 'require axios',
    desc: '引擎自动装包',
    code: "const axios = require('axios'); // 依赖会由引擎自动 npm install（首次运行会等待）@@CURSOR@@"
  },
  {
    group: '网络',
    label: 'axios GET',
    desc: '需 async process',
    code: "try {\n  const res = await axios.get('http://@@CURSOR@@', { params: {}, timeout: 10000 });\n  const data = res.data;\n} catch (e) {\n  ctx.logWarn('请求失败: ' + e.message);\n}"
  },
  {
    group: '网络',
    label: 'axios POST',
    desc: '需 async process',
    code: "try {\n  const res = await axios.post('http://@@CURSOR@@', {}, {\n    headers: { 'Content-Type': 'application/json' },\n    timeout: 10000\n  });\n  const data = res.data;\n} catch (e) {\n  ctx.logWarn('请求失败: ' + e.message);\n}"
  }
];

module.exports = snippets;
