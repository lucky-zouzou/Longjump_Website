# 官网询价与 Google 转化对接

官网沿用 `GTM-W52BLT5Z`，下表描述网站写入 `window.dataLayer` 的事件。上线网站代码后，仍需在对应 GTM 容器和 Google Ads 账户中核对标签、触发器和转化目标。

| 自定义事件 | 触发条件 | 用途 |
| --- | --- | --- |
| `lj_inquiry_saved` | 官网 `/api/inquiries` 确认入库且返回有效回执 | 主要转化候选 |
| `lj_whatsapp_click` | 点击官网公布的 WhatsApp 联系链接 | 辅助观察，无法确认已发送消息 |
| `lj_distributor_click` | 从官网点击经销商申请链接 | 辅助观察，申请结果须核对分销后台 |

## 配置与复核

1. 在 GTM 按表中名称精确匹配自定义事件，为入库成功读取数据层变量 `inquiry_type`（`wholesale` 或 `oem`）和 `transaction_id`。后者为 `lj_` 加 32 位十六进制摘要，取 SHA-256(`lj_inquiry_saved:` 拼接原回执) 的前 16 字节。相同回执重试使用同一个值，同一标签页还通过会话存储和内存去重。两个点击事件将这两个字段置空。
2. 主要转化只保留一条来源。若使用 Google Ads 转化标签，触发器仅选 `lj_inquiry_saved`，交易 ID 取 `transaction_id`。若沿用 GA4 导入，在相应 GA4 资源中单独接收此事件，再导入对应广告账户。核对现有“获取报价”究竟记录了哪个动作，验证新信号后再调整旧目标。避免把相同的入库事件、按钮点击和分销申请同时算作主要询盘。
3. 使用 GTM 预览和隔离的测试表单验证。仅打开、点击提交、验证失败、网络失败均不应产生入库事件。成功回执应产生一次，重复同一回执不得再次计入。点击 WhatsApp、经销商申请链接分别只记录点击。不可将姓名、电话、原始回执、消息、图片、完整点击网址等映射到标签。
4. 复核时区、归因窗口和来源。官网入库和有效门店数量以后台为准。广告转化只覆盖能归因且可测量的部分访客，不能用平台转化次数替代实际门店数。

访客需明确选择 “Izinkan semua”。新增事件不采用旧的 Clarity 授权或询价表单联系许可。DNT、GPC、拒绝或仅内部统计时不发送。只接受公开页面与已允许的来源、参数。浏览器不支持安全摘要或脚本被拦截时，询价仍可正常保存。原容器中的其他标签和同意配置需单独审查。

## 两个精准组的后台来源

批发链接使用 `?utm_source=google&utm_medium=cpc&utm_campaign=lj_grosir_exact`，OEM 链接使用 `?utm_source=google&utm_medium=cpc&utm_campaign=lj_oem_exact`。同意内部统计后，后台沿用 30 分钟内最早的到访来源，分别显示 `campaign:google.grosir_exact` 和 `campaign:google.oem_exact`。这两个标签只区分落地链接，不证明广告点击、客户身份或成交。未同意、分享链接和跨设备等都会影响统计。未额外采集 gclid、搜索原文或个人信息。
