# 视觉语言与设计基元 (Tokens & Visual System)

> 为什么专业的企业级控制台看起来秩序井然，而业余的界面总给人一种“哪里不对劲”的廉价感？
> 秘密就在于**设计基元 (Tokens)**。它就像一套统一的度量衡与调色板，杜绝了“随手写一个 13.5px 字体”或“随手抓一个亮黄色”的失控现象。

本章节用最通俗直观的视觉语言，带你读懂 MoArk 控制台的底层审美法则。

---

## 🎨 1. 色彩体系：意图重于数值

在 MDSS 中，你不需要去死记十六进制色值（如 `#2563eb`）。你只需要记住每个颜色的**“业务意图”**：

<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', margin: '20px 0' }}>
  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
    <div style={{ height: '48px', backgroundColor: '#2563eb' }}></div>
    <div style={{ padding: '12px' }}>
      <div style={{ fontWeight: '600', fontSize: '14px', color: '#0f172a' }}>MoArk 品牌蓝 (Primary)</div>
      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>全页面的视觉焦点。整个页面只允许一个实心主按钮使用该颜色。</div>
    </div>
  </div>

  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
    <div style={{ height: '48px', backgroundColor: '#10b981' }}></div>
    <div style={{ padding: '12px' }}>
      <div style={{ fontWeight: '600', fontSize: '14px', color: '#0f172a' }}>运行绿 (Running / Success)</div>
      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>信号灯颜色。只能表达端点在正常运行、调用成功或指标正向增长。</div>
    </div>
  </div>

  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
    <div style={{ height: '48px', backgroundColor: '#f59e0b' }}></div>
    <div style={{ padding: '12px' }}>
      <div style={{ fontWeight: '600', fontSize: '14px', color: '#0f172a' }}>警示黄 (Pending / Warning)</div>
      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>中间态。表达实例部署中、额度即将耗尽或需要用户注意的过渡态。</div>
    </div>
  </div>

  <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
    <div style={{ height: '48px', backgroundColor: '#e11d48' }}></div>
    <div style={{ padding: '12px' }}>
      <div style={{ fontWeight: '600', fontSize: '14px', color: '#0f172a' }}>高危红 (Destructive / Error)</div>
      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '4px' }}>危险警报。用于删除操作、Secret 单次展示高危告警或端点异常终止。</div>
    </div>
  </div>
</div>

---

## 🌓 2. 深浅双主题反转魔法 (Dark Mode)

许多产品在做深色模式时，只是简单地把白色背景改成黑色，结果文字发灰看不清。MDSS 采用严密计算的**双主题反转机制**：

* **浅色模式 (Light)**：
  * 背景以纯净的白色（`#ffffff`）和浅灰（`#f8fafc`）为主；
  * 状态标签采用淡浅底色（如 `emerald-50` 浅绿底 + `emerald-700` 深绿字），视觉温和不抢戏。
* **深色模式 (Dark)**：
  * 背景切换为科技感深石板灰（`#0f172a`）；
  * **状态标签反转为实色高对比度**（如 `emerald-500` 实心绿底 + `emerald-50` 白字）！因为暗色背景下淡色文字极易模糊，实色底能够确保运维人员在弱光机房环境中 0.1 秒内扫出异常节点。

---

## 🔢 3. 为什么金额和配额必须“等宽靠右”？

这是非研发人员最容易忽略，但金融与云控制台**最至关重要**的人机工程学细节！

### 错误示范（普通比例字体 · 居左对齐）
```text
¥ 1,111.11 元   <- "1" 很窄，宽度很短
¥ 88,888.88 元   <- "8" 很宽，两行数字小数点完全对不齐，比对大小时极其费眼！
```

### 正确示范（MDSS 等宽字体 font-mono · 靠右对齐 text-right）
```text
  ¥  1,111.11 元
  ¥ 88,888.88 元
```
* **小数点与千分位刀削般齐平**；
* 靠右对齐让数值的“个十百千万”位数纵向绝对吻合；
* 运维与财务人员在查账、核验几千行调用流水时，能够实现毫无视觉负担的高速垂直扫视。

---

## 📐 4. 空间网格与圆角体系

MDSS 采用 4px 的基础网格与克制的圆角等级：

* **微圆角 (6px / `rounded-md`)**：控制台几乎所有实体按钮、输入框、下拉框、卡片内部构件的标准圆角，严谨硬朗；
* **中圆角 (8px / `rounded-lg`)**：独立卡片外框、弹窗面板、表格外框；
* **正圆 (96px / `rounded-full`)**：仅用于顶栏 40×40px 的快捷圆形工具按钮（帮助、通知、工单）与人员头像。
