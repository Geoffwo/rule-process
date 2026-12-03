const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const { logInfo, logError, setExitOnError, startLogCapture, stopLogCapture } = require('../utils/log');
const ruleProcess = require('./setup');
const { loadHostConfig, loadRuleFiles, detectHostPlugin } = require('../utils/hosting');
const { getOutputNodeDoc } = require('../utils/ruleWriter');
const { clearRuleCache } = require('./build');
const pageHtml = require('../web/page');
const pkg = require('../../package.json');

// 服务模式下禁止 logError 硬退出，避免单个请求异常导致整个服务进程终止
setExitOnError(false);

// 规则文件名校验：允许中文等任意字符，但必须是单段 .js 文件名（禁分隔符/遍历符）
function isValidRuleName(name) {
    if (typeof name !== 'string') return false;
    if (!name.endsWith('.js') || name.length <= 3) return false;
    if (/[\\/\u0000]/.test(name)) return false;
    if (name.includes('..')) return false;
    if (path.basename(name) !== name) return false;
    return true;
}

// CORS 白名单：仅放行本机源，防止外站网页跨域调用文件读写接口
function isAllowedOrigin(origin) {
    if (!origin) return true; // 同源请求或非浏览器请求（curl 等）
    return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}

// 文本类扩展名白名单（目录浏览点开文件时进编辑区的判定条件之一）
const TEXT_EXTS = new Set([
    '.js', '.mjs', '.cjs', '.json', '.txt', '.ini', '.md', '.csv', '.log',
    '.xml', '.yml', '.yaml', '.html', '.htm', '.css', '.svg', '.env', '.gitignore'
]);
// 编辑区打开的文件大小上限
const FILE_EDIT_MAX = 2 * 1024 * 1024;

function isTextFileName(name) {
    const ext = path.extname(name).toLowerCase();
    return TEXT_EXTS.has(ext) || !ext; // 无扩展名文件交给嗅探判定
}

// 内容嗅探：前 1KB 含 NUL 字节视为二进制
function looksBinary(buf) {
    const sample = buf.subarray(0, 1024);
    return sample.includes(0);
}

// 路径收敛：必须落在宿主 cwd 内（目录浏览/文件读写/open 共用）
function resolveSafeHostPath(p) {
    if (typeof p !== 'string' || !p) return null;
    const cwd = path.resolve(process.cwd());
    const full = path.resolve(p);
    if (full !== cwd && !full.startsWith(cwd + path.sep)) return null;
    return full;
}

/**
 * 启动 HTTP 服务
 * @param {Object} options - 启动选项
 * @param {number} options.port - 端口号，默认 3000
 * @param {string} options.host - 主机地址，默认 localhost
 * @param {string} [options.config] - 配置文件路径
 */
function startServer(options = {}) {
    const { port = 3000, host = 'localhost', config: configPath } = options;
    const baseConfig = ruleProcess.baseConfig;

    const server = http.createServer(async (req, res) => {
        const origin = req.headers.origin;
        const corsOk = isAllowedOrigin(origin);
        if (corsOk && origin) {
            res.setHeader('Access-Control-Allow-Origin', origin);
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
        }
        if (req.method === 'OPTIONS') {
            res.writeHead(corsOk ? 204 : 403);
            res.end();
            return;
        }

        const { method, url: reqUrl } = req;
        const urlObj = new URL(reqUrl, 'http://localhost');
        const pathname = urlObj.pathname;
        const query = urlObj.searchParams;

        // GET / — 可视化工作台页面
        if (method === 'GET' && pathname === '/') {
            res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(pageHtml);
            return;
        }

        // GET /info — 服务信息
        if (method === 'GET' && pathname === '/info') {
            sendJson(res, 200, {
                service: 'rule-process',
                version: pkg.version,
                endpoints: {
                    'GET /': '可视化工作台页面',
                    'GET /info': '服务信息',
                    'POST /run': '执行规则处理，body: {input?, output?, rule?, singleRule?, vars?}',
                    'POST /init': '初始化示例，body: {run?}',
                    'GET /rules': '规则文件列表',
                    'GET /rule?name=': '读取规则文件内容',
                    'PUT /rule': '保存规则文件，body: {name, content}',
                    'POST /reload-rules': '清规则/插件 require 缓存（手动热更新）',
                    'GET /fs?dir=': '目录浏览（限宿主目录内）',
                    'GET /file?path=': '读取宿主目录内文本文件（二进制/超限返回 415/413）',
                    'PUT /file': '保存宿主目录内文本文件，body: {path, content}',
                    'POST /open': '用系统默认程序打开文件，body: {path}',
                    'GET /schema': '输出节点字段文档'
                }
            });
            return;
        }

        // POST /run — 执行规则处理（复用 CLI run 的配置合并逻辑）
        if (method === 'POST' && pathname === '/run') {
            const parsed = await parseJsonBody(req, res);
            if (!parsed) return; // parseJsonBody 已返回 400

            const parseConfig = getEffectiveConfig(parsed.config || configPath, baseConfig);
            const finalConfig = { ...parseConfig, ...parsed };

            const { success, logs, error } = await runWithCapture(() => ruleProcess.build(finalConfig));
            sendJson(res, success ? 200 : 500, { success, logs, error });
            return;
        }

        // POST /init — 初始化示例
        if (method === 'POST' && pathname === '/init') {
            const parsed = await parseJsonBody(req, res);
            if (!parsed) return;

            const { success, logs, error } = await runWithCapture(() => ruleProcess.init(parsed));
            sendJson(res, success ? 200 : 500, { success, logs, error });
            return;
        }

        // GET /rules — 规则文件列表
        if (method === 'GET' && pathname === '/rules') {
            const cfg = getEffectiveConfig(configPath, baseConfig);
            const files = loadRuleFiles(cfg.rule);
            const list = files.map(file => {
                try {
                    const stat = fs.statSync(file);
                    return { name: path.basename(file), path: file, size: stat.size, mtime: stat.mtime.toISOString() };
                } catch (e) {
                    return { name: path.basename(file), path: file, size: 0, mtime: '' };
                }
            });
            sendJson(res, 200, { ruleDir: cfg.rule, rules: list });
            return;
        }

        // GET /rule?name= — 读取规则文件内容
        if (method === 'GET' && pathname === '/rule') {
            const name = query.get('name') || '';
            const cfg = getEffectiveConfig(configPath, baseConfig);
            const safe = resolveSafeRulePath(cfg.rule, name);
            if (!safe) {
                sendJson(res, 400, { success: false, error: `非法规则文件名: ${name}` });
                return;
            }
            if (!fs.existsSync(safe)) {
                sendJson(res, 404, { success: false, error: `规则文件不存在: ${name}` });
                return;
            }
            sendJson(res, 200, { name, path: safe, content: fs.readFileSync(safe, 'utf8') });
            return;
        }

        // PUT /rule — 保存规则文件
        if (method === 'PUT' && pathname === '/rule') {
            const parsed = await parseJsonBody(req, res);
            if (!parsed) return;
            const { name, content } = parsed;
            if (!isValidRuleName(name)) {
                sendJson(res, 400, { success: false, error: `非法规则文件名: ${name}` });
                return;
            }
            if (typeof content !== 'string') {
                sendJson(res, 400, { success: false, error: 'content 必须是字符串' });
                return;
            }
            const cfg = getEffectiveConfig(configPath, baseConfig);
            const safe = resolveSafeRulePath(cfg.rule, name);
            if (!safe) {
                sendJson(res, 400, { success: false, error: `非法规则文件名: ${name}` });
                return;
            }
            try {
                fs.mkdirSync(path.dirname(safe), { recursive: true });
                fs.writeFileSync(safe, content, 'utf8');
                sendJson(res, 200, { success: true, name, path: safe });
            } catch (e) {
                sendJson(res, 500, { success: false, error: e.message });
            }
            return;
        }

        // POST /reload-rules — 手动清 require 缓存（页面"重载规则"按钮触发）
        if (method === 'POST' && pathname === '/reload-rules') {
            const cfg = getEffectiveConfig(configPath, baseConfig);
            const ruleFiles = loadRuleFiles(cfg.rule);
            const pluginFiles = detectHostPlugin();
            let cleared = 0;
            ruleFiles.forEach(f => { cleared += clearRuleCache(f); });
            pluginFiles.forEach(f => { cleared += clearRuleCache(f); });
            sendJson(res, 200, { success: true, rules: ruleFiles.length, plugins: pluginFiles.length, cleared });
            return;
        }

        // GET /fs?dir= — 目录浏览（仅限宿主目录内，拒绝 .. 逃逸）
        if (method === 'GET' && pathname === '/fs') {
            const cwd = process.cwd();
            const target = path.resolve(query.get('dir') || cwd);
            if (target !== cwd && !target.startsWith(cwd + path.sep)) {
                sendJson(res, 403, { success: false, error: '目录越界，仅允许浏览宿主目录内的路径' });
                return;
            }
            if (!fs.existsSync(target) || !fs.statSync(target).isDirectory()) {
                sendJson(res, 400, { success: false, error: `不是有效目录: ${target}` });
                return;
            }
            const entries = fs.readdirSync(target, { withFileTypes: true })
                .filter(e => e.name !== 'node_modules' && !e.name.startsWith('.'))
                .map(e => ({ name: e.name, isDir: e.isDirectory(), path: path.join(target, e.name) }));
            sendJson(res, 200, { dir: target, entries });
            return;
        }

        // GET /file?path= — 读取宿主目录内文本文件（点目录浏览文件进编辑区）
        if (method === 'GET' && pathname === '/file') {
            const cwd = process.cwd();
            const full = resolveSafeHostPath(query.get('path') || '');
            if (!full) {
                sendJson(res, 403, { success: false, error: '路径越界，仅允许访问宿主目录内的文件' });
                return;
            }
            if (!fs.existsSync(full) || !fs.statSync(full).isFile()) {
                sendJson(res, 404, { success: false, error: `文件不存在: ${full}` });
                return;
            }
            const stat = fs.statSync(full);
            if (stat.size > FILE_EDIT_MAX) {
                sendJson(res, 413, { success: false, error: `文件超过 2MB，不支持在编辑区打开` });
                return;
            }
            const buf = fs.readFileSync(full);
            if (!isTextFileName(full) || looksBinary(buf)) {
                sendJson(res, 415, { success: false, error: `二进制文件，不支持在编辑区打开` });
                return;
            }
            // 落在规则目录内的 .js 文件按规则文件对待（前端保存时走 PUT /rule）
            const cfg = getEffectiveConfig(configPath, baseConfig);
            const ruleDir = path.resolve(cfg.rule);
            const isRule = full.endsWith('.js') && (full.startsWith(ruleDir + path.sep) || full === ruleDir);
            sendJson(res, 200, { path: full, name: path.basename(full), content: buf.toString('utf8'), isRule });
            return;
        }

        // PUT /file — 保存宿主目录内文本文件
        if (method === 'PUT' && pathname === '/file') {
            const parsed = await parseJsonBody(req, res);
            if (!parsed) return;
            const { path: filePath, content } = parsed;
            if (typeof content !== 'string') {
                sendJson(res, 400, { success: false, error: 'content 必须是字符串' });
                return;
            }
            const full = resolveSafeHostPath(filePath);
            if (!full) {
                sendJson(res, 403, { success: false, error: '路径越界，仅允许保存宿主目录内的文件' });
                return;
            }
            if (!isTextFileName(full) || looksBinary(Buffer.from(content.slice(0, 1024), 'utf8'))) {
                sendJson(res, 415, { success: false, error: '仅支持保存文本类文件' });
                return;
            }
            if (Buffer.byteLength(content, 'utf8') > FILE_EDIT_MAX) {
                sendJson(res, 413, { success: false, error: '内容超过 2MB，不支持保存' });
                return;
            }
            try {
                fs.mkdirSync(path.dirname(full), { recursive: true });
                fs.writeFileSync(full, content, 'utf8');
                sendJson(res, 200, { success: true, path: full });
            } catch (e) {
                sendJson(res, 500, { success: false, error: e.message });
            }
            return;
        }

        // POST /open — 用系统默认程序打开文件（二进制文件兜底）
        if (method === 'POST' && pathname === '/open') {
            const parsed = await parseJsonBody(req, res);
            if (!parsed) return;
            const full = resolveSafeHostPath(parsed.path || '');
            if (!full) {
                sendJson(res, 403, { success: false, error: '路径越界，仅允许打开宿主目录内的文件' });
                return;
            }
            if (!fs.existsSync(full)) {
                sendJson(res, 404, { success: false, error: `文件不存在: ${full}` });
                return;
            }
            // Windows 下 start 需经 cmd，且 start 后第一个引号参数会被当作窗口标题，故补空标题
            const child = spawn('cmd', ['/c', 'start', '', full], { detached: true, stdio: 'ignore' });
            child.on('error', (e) => sendJson(res, 500, { success: false, error: `打开失败: ${e.message}` }));
            child.on('exit', (code) => {
                if (!res.writableEnded) {
                    sendJson(res, code === 0 ? 200 : 500, { success: code === 0, path: full });
                }
            });
            return;
        }

        // GET /schema — 输出节点字段文档（与 ruleWriter 同源）
        if (method === 'GET' && pathname === '/schema') {
            sendJson(res, 200, getOutputNodeDoc(query.get('path') || ''));
            return;
        }

        // 404
        sendJson(res, 404, { error: `未知路由: ${method} ${pathname}` });
    });

    server.listen(port, host, () => {
        logInfo(`rule-process HTTP 服务已启动: http://${host}:${port}`);
        logInfo('可视化工作台: 在浏览器打开上述地址即可使用');
        logInfo('接口: GET / | GET /info | POST /run | POST /init | GET /rules | GET/PUT /rule | POST /reload-rules | GET /fs | GET/PUT /file | POST /open | GET /schema');
    });

    return server;
}

// 读取配置文件（存在时才加载，避免 GET 类路由意外触发 config.ini 落盘）
function getEffectiveConfig(configPath, baseConfig) {
    const p = configPath || path.join(process.cwd(), './config.ini');
    if (fs.existsSync(p)) {
        try {
            return loadHostConfig(p, baseConfig) || baseConfig;
        } catch (e) { /* 配置异常时回退基础配置 */ }
    }
    return baseConfig;
}

// 规则文件名安全校验 + 路径收敛（必须落在规则目录内）
function resolveSafeRulePath(ruleDir, name) {
    if (!isValidRuleName(name)) return null;
    const dir = path.resolve(ruleDir);
    const full = path.resolve(dir, name);
    if (full !== dir && !full.startsWith(dir + path.sep)) return null;
    return full;
}

/**
 * 执行函数并捕获日志，返回日志数组与执行结果
 */
async function runWithCapture(fn) {
    startLogCapture();
    try {
        await fn();
        const logs = stopLogCapture();
        return { success: true, logs };
    } catch (e) {
        const logs = stopLogCapture();
        return { success: false, error: e.message, logs };
    }
}

/**
 * 读取请求体并解析 JSON，解析失败时直接返回 400
 * @returns {Object|null} 解析后的对象，null 表示解析失败（已发送响应）
 */
async function parseJsonBody(req, res) {
    const body = await readBody(req);
    if (!body) return {};
    try {
        return JSON.parse(body);
    } catch {
        sendJson(res, 400, { success: false, error: '请求体不是合法 JSON' });
        return null;
    }
}

function readBody(req) {
    return new Promise((resolve, reject) => {
        let data = '';
        req.on('data', chunk => { data += chunk; });
        req.on('end', () => resolve(data));
        req.on('error', reject);
    });
}

function sendJson(res, status, payload) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(payload));
}

module.exports = { startServer };
