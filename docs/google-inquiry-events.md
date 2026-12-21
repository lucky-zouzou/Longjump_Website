# 官网询盘和 Google Ads 转化

本次核对的广告系列是“印尼箱包”。官网加载 GTM-W52BLT5Z，现有 Google 标签的 GA4 目标为 G-53FBQR02YH。Google Ads 导入该媒体资源的“获取报价Minta Penawaran”。保留原事件名称和出价目标，便于沿用已有账户配置。

## 触发条件

旧 GTM 标签按包含 `button button-primary inquiry-submit` 的点击上报报价，验证失败也会触发。新版提交按钮已移除旧选择器，弹窗、点击、未通过校验、失败响应均不触发报价。旧容器的其他标签仍独立运行。

| 网站数据层事件 | 触发条件 | 用途 |
| --- | --- | --- |
| `lj_inquiry_saved` | 官网 /api/inquiries 确认入库且返回有效回执 | 成功信号，由同一处理函数向既有 Google 标签发送一次原名报价事件 |
| `lj_whatsapp_click` | 点击官网销售 WhatsApp 链接 | 辅助观察，不能证明已发消息 |
| `lj_distributor_click` | 点击经销商申请链接 | 辅助观察，申请结果需另查分销后台 |

官网使用现有 dataLayer 的 Google tag event 命令，限定正式站点和原目标。没有增加第二个 Google 标签、page_view 或新的主要转化。两个辅助事件只进数据层，不计入本次报价事件。不要再为 lj_inquiry_saved 增加重复转发。若以后改为由 GTM 转发，应先在测试环境验证并协调移除代码中的 queueQuote，防止双计。

仅在访客明确选择 “Izinkan semua” 且未发出 DNT 或 GPC、页面和来源满足条件时才发送新事件。仅同意内部统计、旧 Clarity 授权或表单联系许可均不触发。仅传业务类型 wholesale / oem 和匿名化的回执标记。transaction_id 为 lj_ 加 SHA-256（固定前缀和回执）前 16 字节的十六进制表示。原始回执、电话、姓名、备注和设计图不作为事件参数。内存和会话存储避免同一标签页重试、刷新重复发送。跨设备不保证去重，实际询盘以后台唯一编号为准。

## 复核和回退

- 在隔离环境验证无回执、失败后重试、同回执重复调用、未授权、WhatsApp 和分销入口。测试环境不得向生产 Google 或分销平台发送模拟记录。
- 正式站点发布后，核对下一条已同意统计的自然询盘在 GA4 和后台的业务类型与时间。Google Ads 只统计可归因的部分，日期和归因窗口可能与后台不同。新旧口径须按发布日期区分，历史点击数据不会被改写。
- 如需临时停用报价发送，移除 queueQuote 调用并保留新按钮类名，避免恢复旧点击规则。检查后通过常规发布流程上线。

## 站内来源

两组广告均使用 utm_source=google 和 utm_medium=cpc。批发使用 utm_campaign=lj_grosir_exact，OEM 使用 utm_campaign=lj_oem_exact。同意内部统计后，后台沿用 30 分钟内最早到访的来源，对应 campaign:google.grosir_exact 和 campaign:google.oem_exact。标签区分落地链接，不能独立证明广告点击、客户身份或成交。未同意、分享链接和跨设备等都会影响统计。站内来源映射不新增 gclid、搜索原文或客户信息采集。
