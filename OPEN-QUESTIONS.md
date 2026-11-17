# OPEN-QUESTIONS — 未定值 / 决策日志

> 规范里拿不准的值记在这里,等人拍板后再落入对应层。
> 绝不自行把猜测写进 primitives/semantic,否则猜测会变成既成事实。

格式:`- [ ] <问题> — 背景 / 候选值 — 提出日期`

## 待确认

- [ ] "推荐"(orange)、"HOT"(red)、"免费"(green)这三个营销角标色,
      与 status-*(运行状态,已从 Figma Status-APP/Status-Endpoints 组件
      确认见 03-components/badge.md)是两套不同配色,目前按"互不混用"
      处理,但两套角标同时出现在同一张卡片上时,视觉上是否需要进一步
      区分优先级,待确认 — 2026-11-10
- [ ] available-models 页面的 loading / empty / error 状态长什么样?
      需要在产品里实际触发后截图,不能凭空设计 — 2026-11-10
- [ ] model-card 在深色主题下的实际渲染(目前只验证了浅色模式截图),
      以及 model-card 容器本身的圆角值(Figma 抓取深度有限,只拿到了
      padding/gap,没拿到 cornerRadius)— 2026-11-10
- [ ] Figma Button 组件里 `pressed`/`disabled` 状态缺失,需要确认是否
      真的没有设计,还是只是没放进这个组件集 — 2026-11-10
- [ ] 间距阶梯(--space-*)、--radius-lg、动效时长/缓动曲线仍是部分
      [draft],Figma 静态稿里没有直接体现,需要进一步询问设计师或从更多
      真实页面反推 — 2026-11-10

## 已拍板(存档)

- [x] **谁是真正的 primary?**:**primary = 蓝色**(`--primary` ≈ `#2563eb`)。
      背景:三个来源给出过三个不同答案——Figma Button 组件(node 1:85)实测
      slate-900、Figma 里一个几乎未被引用的 Fill Style `ui/color/primary`
      (#6750a3,疑似 Material Design 3 遗留色)、生产环境 CSS 变量
      `--primary`(蓝色,用在导航高亮/筛选 chip 选中态)。用户已拍板选蓝色,
      已更新 02-semantic/semantic.css 与 03-components/button.md。
      **2026-11-11 已在 Figma 原稿中同步完成修正(包括 Style 与 Button 组件),两边已完全一致。**
- [x] **真实运行状态的颜色语义**:已从 Figma `Status-APP`/`Status-Endpoints`
      组件确认底色方案——等待中=amber、构建中/更新中/初始化中=sky、
      异常/失败=red、已暂停=slate、缩容至0=indigo。**运行中**:
      用户拍板统一为 **green**(更符合"运行中=绿色"的直觉)。
      浅色/深色两套取值已写入 02-semantic/semantic.css 与 03-components/badge.md。
      **2026-11-11 已在 Figma 原稿中同步完成修正(Status-APP 与 Status-Endpoints 双主题均已更新为 Green 体系),两边已完全一致。**
- [x] **双主题**:MoArk 采用深浅双主题。
      **结论**:不是需要从头设计的决策——产品已经用 shadcn/ui 的
      `:root`(浅色)/`.dark`(深色)标准模式原生实现,2026-11-10 已直接从
      生产环境 CSS(`ai-assets.moark.com/_next/static/chunks/2p-tf4gm-k4ch.css`)
      抓取到两套真实 HSL 语义变量,已写入 02-semantic/semantic.css。
- [x] **Figma 访问方式**:改用 Figma Personal Access Token 直连 Figma REST
      API(桌面应用 Gateway 模式下设置里没有自助添加自定义连接器的入口,
      改走这条路)。令牌仅用于本次会话内的只读拉取,未保存到仓库或记忆。
      — 2026-11-10
- [x] **第一个垂直切片页面**:`https://moark.com/{user}/dashboard/available-models`
      (可用模型列表)。**理由**:信息密度高、卡片/筛选/导航等组件覆盖面广,
      适合验证整条链路。拆解见 reference/screens/available-models.md — 2026-11-10
- [x] **字号/字体阶梯**:已从 Figma Typography 文字样式(h1-h4/body/p/
      small/detail/lead/large 等 21 个样式)确认真实值——中文走 PingFang SC,
      英文/UI 标签走 Inter,代码走 Menlo。已写入 01-primitives/primitives.css。
      — 2026-11-10
