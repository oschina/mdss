# 欢迎来到 MDSS：人人都能看懂的智算设计系统

> **MDSS (MoArk Design System for AI Agents & Teams)** 是模力方舟（MoArk / Gitee AI）为现代企业级云控制台打造的官方设计系统。
> 它不仅是一份写给前端工程师的代码库，更是一座**连接产品经理 (PM)、UI/UX 设计师、业务运营与 AI Coding Agent 的共同语言桥梁**。

无论你是否懂得写代码，只要你在参与 MoArk 控制台的建设与规划，读完这篇文档，你就能在 3 分钟内理解并熟练使用它！

---

## 🌟 为什么需要 MDSS？

在没有统一设计系统之前，我们常常遇到这样的尴尬场景：

* 🤦‍♂️ **产品经理**：“我想做一个新的算力监控页面，用 AI 生成出来的界面长得像十年前的大学毕业设计，按钮五颜六色，排版歪歪扭扭。”
* 🎨 **设计师**：“我在 Figma 里画了极其考究的 60px 居中顶栏和 40px 侧边栏，但开发做出来高度全变了，每个页面的边距都不一样。”
* 📢 **运营同学**：“我想给热卖的 GPU 挂一个‘HOT’标签，结果开发直接做成了一个绿色的系统运行状态角标，用户以为机器坏了或者在运行中。”
* 💻 **前端开发**：“每次新页面都要从最基础的输入框、表格、下拉菜单一点点拼，耗时耗力，而且 AI 助手总喜欢自己瞎编 CSS 样式。”

**MDSS 的诞生，就是为了终结这些混乱。**

---

## 🏠 生活化比喻：MDSS 的“搭积木与建房子”哲学

借鉴 Meta 开源的 **Astryx** 设计系统，MDSS 提出了一个核心理念：
> **“AI 和人类一样，是世界上最好的复印机 (AI is a world-class copy machine)。”**  
> 不要让 AI 从零在荒地上拼积木，而要给它一套经过真实业务检验的**“精装样板房”**去复制和定制。

我们将整个设计系统划分为形象的 **三级范例金字塔**：

```text
        ▲
       / \
      /   \     第 1 层：Templates 页面模板 (样板房)
     /     \    整套完整运行的真实业务页面 (工作台总览、资源广场、开票中心等)
    /-------\
   /         \  第 2 层：Blocks 业务区块 (功能房间)
  /           \ 预装好管线的复合功能区 (如指标网格、搜索工具栏、发票横幅、开放式表格)
 /-------------\
/               \ 第 3 层：Components 原子组件 (建材构件)
/                 \ 基础标准零件 (如统一圆角的按钮、输入框、标签、单选框、弹窗等 41 个组件)
-------------------
```

1. **顶级 · Templates (页面模板)**：就像开发商建好的**“精装样板房”**。里面包含了厨房、客厅、卧室的完整动线。当你需要做一个新页面时，直接挑一个最贴近的模板“复制一份”，只需要修改里面的文字和数据；
2. **中级 · Blocks (业务区块)**：就像**“独立功能房间”**（例如整体卫浴、衣帽间）。当你需要在页面里加一块“用量图表”或“开票汇总”时，直接把现成的 Block 搬过去插进模板里；目前核心导航壳层（`NavShell` / `GlobalNav` / `Sidebar` / `GlobalFooter`）与主从展开表格（`GenericExpandableTable`）已支持传参换皮，不再写死单一产品文案与字段；
3. **底座 · Components (原子组件)**：就像**“螺丝钉、瓷砖、水龙头”**。全套 41 个组件与 23 个区块已 100% 改为语义配色与字体变量驱动，只要替换一份配色表就能整体换肤。

---

## 🚀 从“单一 MoArk”走向“支持任意 B 端产品”

MDSS 正在分阶段升级为一套 **“通用底座 + 产品档案包”** 体系：
- **通用底座**负责沉淀所有 B 端后台都共通的好习惯（排版层次、表格对齐、加载/空/错状态完整度、防 AI 廉价感）；
- **产品档案包**负责记住每个具体产品独有的品牌色、字体、Logo、业务词典与专属习惯——换一个产品，只需要换一份档案，不用推倒重来。
- **阶段 0（当前已完成）**：先还清旧账——彻底清除组件与区块里的硬编码颜色，把导航壳与主从表格做成可配置通用版，统一模板单一源文件，并修好全仓编译与规范体检工具，为接下来的多产品解耦打稳地基。

---

## 👥 我该怎么用？—— 4 类角色的极速上手指南

根据你的岗位，点击直达你的专属实战指南：

<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px', margin: '24px 0' }}>
  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', backgroundColor: '#f8fafc' }}>
    <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#0f172a' }}>👩‍💼 产品经理 (PM)</h3>
    <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#64748b', lineHeight: '1.5' }}>
      不需要懂代码！通过 5 大模板快速构思功能，复制现成 Prompt 话术让 AI 3 分钟输出高保真原型。
    </p>
    <a href="./?path=/docs/docs-02-多角色上手实操秘籍-role-based-playbooks--docs" style={{ fontSize: '13px', color: '#2563eb', fontWeight: '500' }}>查阅 PM 实战攻略 →</a>
  </div>

  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', backgroundColor: '#f8fafc' }}>
    <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#0f172a' }}>🎨 UI/UX 设计师</h3>
    <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#64748b', lineHeight: '1.5' }}>
      了解 Figma 双知识源、28 条不可妥协铁律背后的设计心理学，确保设计与开发实现 1:1 像素级咬合。
    </p>
    <a href="./?path=/docs/docs-02-多角色上手实操秘籍-role-based-playbooks--docs" style={{ fontSize: '13px', color: '#2563eb', fontWeight: '500' }}>查阅设计师配合指南 →</a>
  </div>

  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', backgroundColor: '#f8fafc' }}>
    <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#0f172a' }}>📢 运营 / 业务人员</h3>
    <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#64748b', lineHeight: '1.5' }}>
      掌握营销挂标（HOT/推荐/首选）使用边界、算力价格与时长文案标准，杜绝状态色混淆翻车。
    </p>
    <a href="./?path=/docs/docs-02-多角色上手实操秘籍-role-based-playbooks--docs" style={{ fontSize: '13px', color: '#2563eb', fontWeight: '500' }}>查阅运营打标规范 →</a>
  </div>

  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', padding: '16px', backgroundColor: '#f8fafc' }}>
    <h3 style={{ margin: '0 0 8px 0', fontSize: '16px', color: '#0f172a' }}>💻 前端 / 全栈工程师</h3>
    <p style={{ margin: '0 0 12px 0', fontSize: '13px', color: '#64748b', lineHeight: '1.5' }}>
      单入口 CLI 工具 `mdss-build.js`、一键 `--scaffold` 脚手架复制、极简 `--skeleton` 骨架提取与 TypeScript 严密类型保障。
    </p>
    <a href="./?path=/docs/docs-02-多角色上手实操秘籍-role-based-playbooks--docs" style={{ fontSize: '13px', color: '#2563eb', fontWeight: '500' }}>查阅开发者接入指南 →</a>
  </div>
</div>

---

## 🧭 文档快速导览地图 (Sitemap)

* **`01. 欢迎来到 MDSS`**（当前页）：设计系统的全景概览与核心理念；
* **`02. 多角色上手实操秘籍`**：面向产品经理、设计师、运营、开发者的分步实操手册；
* **`03. 视觉语言与设计基元`**：通俗解读色彩意图、深浅双主题反转、金额等宽右对齐与空间网格；
* **`04. 28 条不可妥协铁律`**：图文并茂的“翻车反面 (Don't) vs 满分示范 (Do)”大决战；
* **`05. 5 大生产级模板画廊`**：全屏查看工作台总览、资源市场、凭证治理、财务开票与部署向导；
* **`06. 新手常见问题与避坑 (FAQ)`**：小白最常问的 10 个高频问题解惑。
