const styleCss = `* { margin: 0; padding: 0; box-sizing: border-box; }
:root {
  --bg: #f5f6f8; --bg-header: #ffffff; --bg-panel-title: #eceef2; --bg-input: #ffffff; --bg-editor: #ffffff;
  --bg-hover: #e8eaef; --bg-active: #dbe8f8; --bg-btn: #ffffff; --bg-btn-hover: #eceef2;
  --bg-btn-primary: #2d6cdf; --bg-btn-primary-hover: #1f5cc9; --bg-btn-warn: #e8a23c; --bg-btn-warn-hover: #d8912b;
  --bg-chip: #eef0f4; --bg-toast: #dbe8f8; --bg-toast-err: #fde3e3; --bg-stale: #fdf1de; --bg-modal: #ffffff;
  --fg: #2a2d33; --fg-title: #1f5cc9; --fg-dim: #6b7079; --fg-btn: #2a2d33; --fg-btn-primary: #ffffff;
  --fg-rname: #32363d; --fg-dname: #3a3e46; --fg-link: #1f5cc9; --fg-chip: #565b64; --fg-chip-b: #2a2d33;
  --fg-info: #2a2d33; --fg-debug: #858b96; --fg-verbose: #a5aab2;
  --log-err: #d63a3a; --log-warn: #b8740a; --log-head: #1f5cc9; --fg-schema-val: #6b7079; --fg-stale: #8a5a00;
  --border: #d4d8df; --border-panel: #e2e5ea; --border-btn: #c4c9d2; --border-primary: #2d6cdf; --border-warn: #e8a23c;
  --border-chip: #d4d8df; --border-toast: #2d6cdf; --border-toast-err: #d63a3a;
  --shadow-mask: rgba(0,0,0,.35); --shadow-toast: rgba(0,0,0,.15);
  --sb-thumb: #c3c8d2; --sb-thumb-hover: #a8aebc; --sb-track: #f0f1f4;
}
body[data-theme="dark"] {
  --bg: #1e1f24; --bg-header: #26272e; --bg-panel-title: #232429; --bg-input: #232429; --bg-editor: #1b1c21;
  --bg-hover: #2b2c34; --bg-active: #2d4059; --bg-btn: #33343d; --bg-btn-hover: #3f414b;
  --bg-btn-primary: #2d5a8e; --bg-btn-primary-hover: #3569a5; --bg-btn-warn: #7a5a2d; --bg-btn-warn-hover: #8a6733;
  --bg-chip: #2b2c34; --bg-toast: #2d4059; --bg-toast-err: #5a2d2d; --bg-stale: #7a5a2d; --bg-modal: #26272e;
  --fg: #d6d8dd; --fg-title: #7ab6ff; --fg-dim: #7c7e8a; --fg-btn: #d6d8dd; --fg-btn-primary: #ffffff;
  --fg-rname: #cfd2da; --fg-dname: #b7bac4; --fg-link: #7ab6ff; --fg-chip: #9fa2ad; --fg-chip-b: #cfd2da;
  --fg-info: #cfd2da; --fg-debug: #8a8d99; --fg-verbose: #63666f;
  --log-err: #ff6b6b; --log-warn: #f0a848; --log-head: #7ab6ff; --fg-schema-val: #8f93a0; --fg-stale: #ffd9a0;
  --border: #3a3b44; --border-panel: #32333c; --border-btn: #45464f; --border-primary: #3a6db0; --border-warn: #a07838;
  --border-chip: #45464f; --border-toast: #3a6db0; --border-toast-err: #b03a3a;
  --shadow-mask: rgba(0,0,0,.55); --shadow-toast: rgba(0,0,0,.5);
  --sb-thumb: #3f414b; --sb-thumb-hover: #55575f; --sb-track: #232429;
}
body { font: 13px/1.5 "Segoe UI", "Microsoft YaHei", sans-serif; background: var(--bg); color: var(--fg); height: 100vh; display: flex; flex-direction: column; overflow: hidden; }
* { scrollbar-width: thin; scrollbar-color: var(--sb-thumb) var(--sb-track); }
*::-webkit-scrollbar { width: 10px; height: 10px; }
*::-webkit-scrollbar-track { background: var(--sb-track); }
*::-webkit-scrollbar-thumb { background: var(--sb-thumb); border-radius: 5px; border: 2px solid var(--sb-track); }
*::-webkit-scrollbar-thumb:hover { background: var(--sb-thumb-hover); }
*::-webkit-scrollbar-corner { background: var(--sb-track); }
header { height: 46px; display: flex; align-items: center; gap: 10px; padding: 0 14px; background: var(--bg-header); border-bottom: 1px solid var(--border); flex-shrink: 0; }
header h1 { font-size: 15px; font-weight: 600; color: var(--fg-title); }
header .ver { color: var(--fg-dim); font-size: 12px; }
header .spacer { flex: 1; }
button { background: var(--bg-btn); color: var(--fg-btn); border: 1px solid var(--border-btn); border-radius: 4px; padding: 5px 12px; cursor: pointer; font-size: 12px; font-family: inherit; }
button:hover { background: var(--bg-btn-hover); border-color: var(--fg-dim); }
button.primary { background: var(--bg-btn-primary); border-color: var(--border-primary); color: var(--fg-btn-primary); }
button.primary:hover { background: var(--bg-btn-primary-hover); }
button.warn { background: var(--bg-btn-warn); border-color: var(--border-warn); color: #ffffff; }
button.warn:hover { background: var(--bg-btn-warn-hover); }
button.small { padding: 2px 8px; font-size: 11px; }
button:disabled { opacity: .5; cursor: not-allowed; }
main { flex: 1; display: grid; grid-template-columns: 236px 1fr 370px; min-height: 0; }
.panel { border-right: 1px solid var(--border); display: flex; flex-direction: column; min-height: 0; }
.panel:last-child { border-right: none; border-left: 1px solid var(--border); }
.panel-title { padding: 8px 10px; font-size: 12px; font-weight: 600; color: var(--fg-dim); background: var(--bg-panel-title); border-bottom: 1px solid var(--border-panel); display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
.panel-title .spacer { flex: 1; }
.panel-body { flex: 1; overflow: auto; min-height: 0; }
.rule-item { padding: 6px 10px; cursor: pointer; border-bottom: 1px solid var(--border-panel); }
.rule-item:hover { background: var(--bg-hover); }
.rule-item.active { background: var(--bg-active); }
.rule-item .rname { color: var(--fg-rname); font-size: 12px; word-break: break-all; }
.rule-item .rmeta { color: var(--fg-dim); font-size: 11px; }
.dir-item { display: flex; align-items: center; gap: 6px; padding: 4px 10px; border-bottom: 1px solid var(--border-panel); }
.dir-item .dname { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; cursor: pointer; color: var(--fg-dname); }
.dir-item .dname.dir { color: var(--fg-link); }
.dir-item .dname.dir:hover { text-decoration: underline; }
.breadcrumb { padding: 6px 10px; color: var(--fg-dim); font-size: 11px; border-bottom: 1px solid var(--border-panel); word-break: break-all; }
#editorWrap { display: flex; flex-direction: column; flex: 1; min-height: 0; }
#fileName { background: var(--bg-input); border: 1px solid var(--border); color: var(--fg); border-radius: 4px; padding: 5px 8px; font-size: 12px; font-family: Consolas, monospace; width: 200px; }
#metaChips { padding: 6px 10px; display: flex; gap: 6px; flex-wrap: wrap; border-bottom: 1px solid var(--border-panel); flex-shrink: 0; }
.chip { background: var(--bg-chip); border: 1px solid var(--border-chip); border-radius: 3px; padding: 1px 7px; font-size: 11px; color: var(--fg-chip); }
.chip b { color: var(--fg-chip-b); font-weight: normal; }
#code { flex: 1; width: 100%; resize: none; border: none; outline: none; background: var(--bg-editor); color: var(--fg); font: 12px/1.55 Consolas, "Courier New", monospace; padding: 10px 12px; tab-size: 2; }
#runPanel { padding: 8px 10px; border-bottom: 1px solid var(--border-panel); flex-shrink: 0; display: flex; flex-direction: column; gap: 6px; }
#runPanel label { font-size: 11px; color: var(--fg-dim); }
#runPanel input { width: 100%; background: var(--bg-input); border: 1px solid var(--border); color: var(--fg); border-radius: 4px; padding: 4px 8px; font-size: 12px; font-family: Consolas, monospace; }
#logPanel { flex: 1; overflow: auto; padding: 8px 10px; font: 11px/1.6 Consolas, monospace; white-space: pre-wrap; word-break: break-all; }
.log-line { padding: 1px 0; }
.log-ERROR { color: var(--log-err); }
.log-WARN { color: var(--log-warn); }
.log-INFO { color: var(--fg-info); }
.log-DEBUG { color: var(--fg-debug); }
.log-VERBOSE { color: var(--fg-verbose); }
.log-head { color: var(--log-head); border-bottom: 1px solid var(--border-panel); margin: 6px 0 4px 0; padding-bottom: 3px; }
#schemaPanel { border-top: 1px solid var(--border-panel); max-height: 30%; display: flex; flex-direction: column; flex-shrink: 0; }
#schemaBody { overflow: auto; padding: 8px 10px; font-size: 11px; }
.schema-row { margin-bottom: 6px; }
.schema-key { color: var(--fg-link); }
.schema-val { color: var(--fg-schema-val); }
#toast { position: fixed; top: 54px; left: 50%; transform: translateX(-50%); background: var(--bg-toast); border: 1px solid var(--border-toast); color: var(--fg); padding: 8px 18px; border-radius: 6px; display: none; z-index: 99; box-shadow: 0 4px 16px var(--shadow-toast); }
#toast.err { background: var(--bg-toast-err); border-color: var(--border-toast-err); }
#dirtyDot { display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--log-warn); margin-left: 6px; vertical-align: middle; }
#staleBadge { display: none; background: var(--bg-stale); color: var(--fg-stale); font-size: 11px; border-radius: 3px; padding: 1px 7px; }
.modal-mask { position: fixed; inset: 0; background: var(--shadow-mask); display: none; align-items: center; justify-content: center; z-index: 100; }
.modal { background: var(--bg-modal); border: 1px solid var(--border-chip); border-radius: 8px; padding: 18px; width: 380px; display: flex; flex-direction: column; gap: 10px; }
.modal h3 { font-size: 14px; color: var(--fg-title); }
.modal .frow { display: flex; align-items: center; gap: 10px; }
.modal .frow label { width: 70px; font-size: 12px; color: var(--fg-dim); flex-shrink: 0; }
.modal input, .modal select { flex: 1; background: var(--bg-input); border: 1px solid var(--border); color: var(--fg); border-radius: 4px; padding: 5px 8px; font-size: 12px; font-family: Consolas, monospace; }
.modal .btns { display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px; }
#snippetMenu { position: fixed; display: none; background: var(--bg-modal); border: 1px solid var(--border); border-radius: 6px; box-shadow: 0 6px 20px var(--shadow-mask); z-index: 120; min-width: 260px; max-height: 60vh; overflow: auto; padding: 4px 0; }
#snippetMenu .sn-search { padding: 4px 8px 6px; border-bottom: 1px solid var(--border); }
#snippetMenu .sn-search input { width: 100%; box-sizing: border-box; padding: 4px 8px; font-size: 12px; border: 1px solid var(--border); border-radius: 4px; background: var(--bg-input, transparent); color: var(--fg); outline: none; }
#snippetMenu .sn-group { padding: 5px 12px 2px; font-size: 11px; color: var(--fg-dim); cursor: pointer; user-select: none; }
#snippetMenu .sn-group:hover { background: var(--bg-hover); }
#snippetMenu .sn-item { padding: 5px 14px; font-size: 12px; cursor: pointer; display: flex; align-items: baseline; gap: 6px; }
#snippetMenu .sn-item:hover { background: var(--bg-hover); }
#snippetMenu .sn-desc { color: var(--fg-dim); font-size: 11px; }
#snippetMenu .sn-empty { padding: 8px 14px; font-size: 12px; color: var(--fg-dim); }
#snippetMenu .snip-preview { position: fixed; display: none; margin: 0; padding: 8px 10px; background: var(--bg-modal); border: 1px solid var(--border); border-radius: 6px; box-shadow: 0 6px 20px var(--shadow-mask); font: 11px/1.5 Consolas, Menlo, monospace; color: var(--fg); white-space: pre; max-width: 460px; max-height: 320px; overflow: auto; z-index: 121; }
`;

module.exports = styleCss;
