#!/usr/bin/env python3
"""
MDSS 自动化设计系统质检脚本 (Design System Linter & Validator)
============================================================
用途：全面验证 MDSS 仓库内的文件完整性、Markdown 链接有效性、
     rico 五层模型模板规范性、以及对 AGENTS.md 铁律的遵守情况。
"""

import os
import re
import sys
import glob
import json
import subprocess

REPO_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COMPONENTS_DIR = os.path.join(REPO_ROOT, "03-components")
BLOCKS_DIR = os.path.join(REPO_ROOT, "04-blocks")
PRIMITIVES_CSS = os.path.join(REPO_ROOT, "01-primitives", "primitives.css")
SEMANTIC_CSS = os.path.join(REPO_ROOT, "02-semantic", "semantic.css")
AGENTS_MD = os.path.join(REPO_ROOT, "AGENTS.md")

errors = []
warnings = []

def log_error(msg):
    errors.append(msg)
    print(f"❌ ERROR: {msg}")

def log_warn(msg):
    warnings.append(msg)
    print(f"⚠️  WARN:  {msg}")

def log_pass(msg):
    print(f"✅ PASS:  {msg}")

print("==================================================")
print("🚀 开始运行 MDSS 规范与代码全量自动化检验...")
print(f"📁 仓库根目录: {REPO_ROOT}")
print("==================================================\n")

# 1. 检验所有内部 Markdown 链接有效性（排除依赖与构建产物目录）
print("--- [1/5] 通用校验：内部 Markdown 链接有效性 ---")
EXCLUDED_DIRS = {"node_modules", ".git", "storybook-static", "dist", ".next"}
md_files = []
for root, dirs, files in os.walk(REPO_ROOT):
    dirs[:] = [d for d in dirs if d not in EXCLUDED_DIRS]
    for fname in files:
        if fname.endswith(".md"):
            md_files.append(os.path.join(root, fname))
broken_links_count = 0

for md_path in md_files:
    dir_path = os.path.dirname(md_path)
    with open(md_path, "r", encoding="utf-8") as f:
        content = f.read()
    links = re.findall(r"\[([^\]]+)\]\(([^)]+)\)", content)
    for text, link in links:
        if link.startswith("http://") or link.startswith("https://") or link.startswith("#") or link.startswith("mailto:"):
            continue
        clean_link = link.split("#")[0]
        if not clean_link:
            continue
        target = os.path.normpath(os.path.join(dir_path, clean_link))
        if not os.path.exists(target):
            log_error(f"死链: {os.path.relpath(md_path, REPO_ROOT)} -> '{link}' (目标文件不存在: {os.path.relpath(target, REPO_ROOT) if target.startswith(REPO_ROOT) else target})")
            broken_links_count += 1

if broken_links_count == 0:
    log_pass(f"扫描全库 {len(md_files)} 个 Markdown 文件，所有内部相对引用 100% 存在且有效！")

# 2. 验证通用 CSS Token 池基准与引用合法性
print("\n--- [2/5] 通用校验：CSS Token 池基准与引用合法性 ---")
tokens_pool = set()
# 优先纳入通用底座 core/defaults/tokens-defaults.json 中注册的标准语义 Token
defaults_tokens_path = os.path.join(REPO_ROOT, "core", "defaults", "tokens-defaults.json")
if os.path.exists(defaults_tokens_path):
    with open(defaults_tokens_path, "r", encoding="utf-8") as f:
        default_tokens = re.findall(r'"(--[a-zA-Z0-9_-]+)"\s*:', f.read())
        tokens_pool.update(default_tokens)

for css_file in [PRIMITIVES_CSS, SEMANTIC_CSS]:
    if os.path.exists(css_file):
        with open(css_file, "r", encoding="utf-8") as f:
            tokens = re.findall(r"(--[a-zA-Z0-9_-]+):", f.read())
            tokens_pool.update(tokens)

log_pass(f"从 core/defaults、primitives.css 与 semantic.css 共加载 {len(tokens_pool)} 个正式设计系统 Token。")

# 检查所有通用规范、产品规则及参考文档引用的 token 是否全部已注册（拦截幽灵 Token）
comp_and_block_files = (
    glob.glob(os.path.join(COMPONENTS_DIR, "*.md"))
    + glob.glob(os.path.join(BLOCKS_DIR, "*.md"))
    + glob.glob(os.path.join(REPO_ROOT, "05-skills", "*.md"))
    + glob.glob(os.path.join(REPO_ROOT, "core", "craft", "*.md"))
    + glob.glob(os.path.join(REPO_ROOT, "products", "*", "rules.md"))
    + [AGENTS_MD]
)
CLI_FLAGS = {
    "--dense", "--skeleton", "--scaffold", "--list", "--target", "--agent",
    "--dry-run", "--product", "--url", "--verify-states", "--bare", "--build",
    "--strict", "--force-override", "--update", "--bundle", "--emit-pack",
    "--list-products", "--cdp-url", "--storage-state", "--interactive-login",
    "--save-storage-state", "--no-sanitize", "--login-timeout",
    "--all-states", "--verify-motion", "--batch", "--propose", "--fix",
    "--locale", "--allow-custom-shell",
}
# 动态补充非测试脚本中真实声明的 CLI 参数（避免今后新增参数被误判为幽灵 CSS Token）
for script_path in glob.glob(os.path.join(REPO_ROOT, "scripts", "*.js")):
    if os.path.basename(script_path).startswith("test-"):
        continue
    with open(script_path, "r", encoding="utf-8") as sf:
        script_src = sf.read()
    for flag in re.findall(r"(?:===|case|startsWith\()\s*['\"](--[a-z][a-z0-9-]+)['\"]", script_src):
        CLI_FLAGS.add(flag)
unknown_tokens_count = 0
for fpath in comp_and_block_files:
    if not os.path.exists(fpath) or fpath.endswith("README.md"):
        continue
    with open(fpath, "r", encoding="utf-8") as f:
        c_tokens = re.findall(r"`(--[a-zA-Z0-9_-]+)`", f.read())
    for tok in c_tokens:
        if tok in CLI_FLAGS:
            continue
        if tok not in tokens_pool:
            log_error(f"{os.path.relpath(fpath, REPO_ROOT)} 引用了未定义的幽灵 Token: `{tok}`")
            unknown_tokens_count += 1

if unknown_tokens_count == 0:
    log_pass("全部组件、区块、规则与技能文档引用的 CSS Token 100% 在设计系统 Token 池中已注册！")

# 3. 验证通用底座 (core/) 与多产品档案包 (products/*/) 完整性与编译校验
print("\n--- [3/5] 通用校验：底座 (core/)、多栈注册表、多产品编译与文档站 ---")
required_core_files = [
    "core/schemas/manifest.schema.json",
    "core/schemas/tokens.schema.json",
    "core/schemas/blueprint.schema.json",
    "core/defaults/tokens-defaults.json",
    "core/craft/README.md",
    "core/craft/b2b-density.md",
    "core/craft/data-tables.md",
    "core/craft/forms-and-validation.md",
    "core/craft/async-states.md",
    "core/craft/anti-ai-slop.md",
    "core/craft/accessibility-basics.md",
    "core/presets/enterprise-neutral.json",
    "core/presets/high-density-pro.json",
    "core/presets/dark-tech.json",
    "core/archetypes/README.md",
    "core/archetypes/console-overview.md",
    "core/archetypes/list-detail.md",
    "core/archetypes/multi-step-form.md",
    "core/archetypes/workspace-split.md",
    "core/archetypes/ai-chat-workbench.md",
    "core/skills/guide/SKILL.md",
    "core/skills/onboard-product/SKILL.md",
    "core/skills/plan-page/SKILL.md",
    "core/skills/evolve-pack/SKILL.md",
    "core/skills/verify-page/SKILL.md",
    "core/adapters/registry.json",
    "core/adapters/react-tailwind.md",
    "core/adapters/nextjs.md",
    "core/adapters/html.md",
    "core/adapters/vue-tailwind.md",
    "core/adapters/vue-element-plus.md",
    "core/adapters/vue-antd.md",
    "core/adapters/react-antd.md",
]
missing_core = [f for f in required_core_files if not os.path.exists(os.path.join(REPO_ROOT, f))]
if missing_core:
    log_error(f"core/ 通用底座缺失关键文件: {', '.join(missing_core)}")
else:
    log_pass(f"core/ 通用底座完整（{len(required_core_files)} 个标准 Schema / 默认基线 / 适配器规范卡 / 做页诀窍卡全部就位）。")

# 校验多技术栈适配器注册表 core/adapters/registry.json 结构与路径完整性
registry_path = os.path.join(REPO_ROOT, "core", "adapters", "registry.json")
if os.path.exists(registry_path):
    try:
        with open(registry_path, "r", encoding="utf-8") as rf:
            reg_data = json.load(rf)
        stacks = reg_data.get("stacks", [])
        if not isinstance(stacks, list) or len(stacks) < 7:
            log_error("core/adapters/registry.json 的 stacks 必须至少包含 7 个标准技术栈。")
        else:
            seen_ids = set()
            reg_ok = True
            for st in stacks:
                sid = st.get("id")
                gpath = st.get("guidePath")
                if not sid or sid in seen_ids:
                    log_error(f"core/adapters/registry.json 存在缺失或重复的 stack id: {sid}")
                    reg_ok = False
                seen_ids.add(sid)
                if not gpath or not os.path.exists(os.path.join(REPO_ROOT, gpath)):
                    log_error(f"core/adapters/registry.json 栈 {sid} 的规范卡不存在: {gpath}")
                    reg_ok = False
            if reg_data.get("defaultStack") not in seen_ids:
                log_error(f"core/adapters/registry.json 的 defaultStack 未在 stacks 中注册: {reg_data.get('defaultStack')}")
                reg_ok = False
            if reg_ok:
                log_pass(f"core/adapters/registry.json 多技术栈注册表校验通过（{len(stacks)} 个标准栈全部有效）。")
    except Exception as exc:
        log_error(f"core/adapters/registry.json 解析失败: {exc}")

compile_script = os.path.join(REPO_ROOT, "scripts", "compile-pack.js")
if not os.path.exists(compile_script):
    log_error("缺少唯一源头编译器: scripts/compile-pack.js")
else:
    proc = subprocess.run(
        ["node", compile_script, "--all", "--check"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        log_error(f"产品档案包编译校验失败: {proc.stderr.strip() or proc.stdout.strip()}")
    else:
        log_pass("products/*/ 产品档案包四层样式与 manifest 编译校验 100% 通过。")

docs_site_script = os.path.join(REPO_ROOT, "scripts", "build-docs-site.js")
if os.path.exists(docs_site_script):
    sync_proc = subprocess.run(
        ["node", docs_site_script, "--check"],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
    )
    if sync_proc.returncode != 0:
        log_error(f"静态文档页 docs/index.html 同步校验失败: {sync_proc.stderr.strip() or sync_proc.stdout.strip()}")
    else:
        log_pass("静态网页文档站 docs/index.html 与 docs/*.md 100% 同步一致。")

# 4. 验证通用 B 端交互铁律遵守情况（适用于所有产品的跨产品基线）
print("\n--- [4/5] 通用校验：跨产品 B 端交互铁律 ---")

# 通用铁律 A: 空状态 (Empty) 严禁放 Primary 按钮
for ep in [os.path.join(COMPONENTS_DIR, "empty.md"), os.path.join(BLOCKS_DIR, "empty-state-card.md")]:
    if not os.path.exists(ep):
        continue
    with open(ep, "r", encoding="utf-8") as f:
        txt = f.read()
    good_ex = re.search(r"## 好例子.*?(?=## 坏例子|$)", txt, re.DOTALL)
    if good_ex and 'variant="default"' in good_ex.group(0):
        log_error(f"{os.path.basename(ep)} 好例子中包含 variant=\"default\" Primary 按钮，违反通用空状态铁律！")
    else:
        log_pass(f"{os.path.basename(ep)} 严格遵循空状态绝不放 Primary 按钮通用铁律。")

# 通用铁律 B: 搜索栏严禁搭配 Primary 按钮
toolbar_block = os.path.join(BLOCKS_DIR, "toolbar-row.md")
if os.path.exists(toolbar_block):
    with open(toolbar_block, "r", encoding="utf-8") as f:
        tb_txt = f.read()
    good_tb = re.search(r"## 代码示例.*?(?=## 严禁|## 好例子与坏例子|$)", tb_txt, re.DOTALL)
    if good_tb and 'variant="default"' in good_tb.group(0):
        log_error("toolbar-row.md 在搜索工具行中放置了 Primary 按钮，违反通用搜索栏铁律！")
    else:
        log_pass("toolbar-row.md 搜索检索栏未放置 Primary 按钮，符合通用铁律。")

# 5. 0 号样板参考包（MoArk）历史目录完整性校验（仅当样板目录存在时执行，非跨产品通用规则）
print("\n--- [5/5] 0 号样板参考包校验 (MoArk 专属，非跨产品通用规则) ---")
if os.path.isdir(COMPONENTS_DIR):
    comp_files = [f for f in glob.glob(os.path.join(COMPONENTS_DIR, "*.md")) if not f.endswith("README.md")]
    comp_required_sections = [
        ("何时用", r"何时用"),
        ("默认变体", r"默认变体"),
        ("规范映射", r"(真实视觉规范|变体与真实色值|真实变体|Figma 真实参数)"),
        ("好例子", r"好例子"),
        ("坏例子", r"坏例子"),
        ("状态", r"状态"),
    ]
    comp_missing_count = 0
    for cpath in sorted(comp_files):
        name = os.path.basename(cpath)
        with open(cpath, "r", encoding="utf-8") as f:
            c_content = f.read()
        missing_secs = [sname for sname, sregex in comp_required_sections if not re.search(sregex, c_content)]
        if missing_secs:
            log_error(f"[MoArk 样板] 组件 {name} 缺失必需章节: {', '.join(missing_secs)}")
            comp_missing_count += 1
    if comp_missing_count == 0:
        log_pass(f"[MoArk 样板] 03-components/ 全部 {len(comp_files)} 个组件文档具备完整 6 大章节。")

if os.path.isdir(BLOCKS_DIR):
    block_files = [f for f in glob.glob(os.path.join(BLOCKS_DIR, "*.md")) if not f.endswith("README.md")]
    block_required_sections = [
        ("用途", r"## 用途"),
        ("依赖组件", r"## (依赖的组件|依赖的独立 Blocks|依赖)"),
        ("视觉规范", r"## 真实视觉规范与 Token 映射"),
        ("结构解构", r"## (结构解构|区域解构|骨架结构解构|卡片真实区域解构)"),
        ("TSX示例", r"## 代码示例 \(TSX\)"),
    ]
    block_missing_count = 0
    for bpath in sorted(block_files):
        name = os.path.basename(bpath)
        with open(bpath, "r", encoding="utf-8") as f:
            b_content = f.read()
        missing_secs = [sname for sname, sregex in block_required_sections if not re.search(sregex, b_content)]
        if missing_secs:
            log_error(f"[MoArk 样板] 区块 {name} 缺失必需章节: {', '.join(missing_secs)}")
            block_missing_count += 1
    if block_missing_count == 0:
        log_pass(f"[MoArk 样板] 04-blocks/ 全部 {len(block_files)} 个区块文档具备完整 5 大章节与 TSX 代码。")

    # MoArk 专属规则校验（归档于 products/moark/rules.md）：侧边栏 40px (h-10)
    sidebar_path = os.path.join(BLOCKS_DIR, "sidebar.md")
    if os.path.exists(sidebar_path):
        with open(sidebar_path, "r", encoding="utf-8") as f:
            sb_content = f.read()
        if "40px" in sb_content and "h-10" in sb_content:
            log_pass("[MoArk 样板] sidebar.md 符合 products/moark/rules.md 侧边栏 40px (h-10) 规范。")
        else:
            log_error("[MoArk 样板] sidebar.md 缺失 products/moark/rules.md 规定的 40px (h-10) 规范！")

brand_dir = os.path.join(REPO_ROOT, "assets", "brand")
icon_dir = os.path.join(REPO_ROOT, "assets", "icons")
if os.path.isdir(brand_dir):
    brand_assets = glob.glob(os.path.join(brand_dir, "*.svg"))
    if len(brand_assets) < 5:
        log_error(f"[MoArk 样板] assets/brand/ 缺少官方 Logo SVG 资产（当前仅 {len(brand_assets)} 个，应为 >= 5 个）。")
    else:
        log_pass(f"[MoArk 样板] assets/brand/ 已归档 {len(brand_assets)} 个官方标准 Logo SVG 资产。")
if os.path.isdir(icon_dir):
    icon_assets = glob.glob(os.path.join(icon_dir, "*.svg"))
    if len(icon_assets) < 40:
        log_error(f"[MoArk 样板] assets/icons/ 缺少 MoArk 专属业务图标 SVG 资产（当前仅 {len(icon_assets)} 个，应为 >= 40 个）。")
    else:
        log_pass(f"[MoArk 样板] assets/icons/ 已归档 {len(icon_assets)} 个 MoArk 专属业务图标 SVG 资产。")

print("\n==================================================")
if errors:
    print(f"❌ 质检未通过！共发现 {len(errors)} 个致命错误，请立即修复。")
    sys.exit(1)
else:
    print("🎉 恭喜！全量组件库与业务区块质检 100% 通过！所有规范无懈可击！")
    sys.exit(0)
