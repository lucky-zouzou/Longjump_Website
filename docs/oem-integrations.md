# LOONG JUMP 官网接入与 OEM 询价验收

本轮文件对应 Longjump_Website_admin_bilingual 上一轮批发改版后的本地工作区。新增代码已在该目录，不要对当前目录重复打补丁。压缩包中的增量补丁只适合相同基础，其他分支先用 git apply --check 检查并处理并行改动。未包含生产凭据或客户记录。

## 销售怎么用

- 打开 /#oem 或 /layanan/tas-custom-oem，选择 OEM & Custom。保留纯文字咨询。选填包型、设计阶段、是否打样、预计数量、单件预算（印尼盾）及目标交期。不预设起订量或成交价。
- 可加 3 张样品或草图。每张原图上限 12 MB，支持 JPEG、PNG、WebP。浏览器生成 JPEG 预览，服务端复核解码，去除元数据并重新编码，每张保存版最多 180 KiB。图片用于沟通，打版前另行取得清晰原稿。直接打开 WhatsApp 不会附带这些图片。
- 在官网 /manage/#leads 按 OEM 筛选，查看需求、参考图和跟进，选择导出报告即可打印。图片权限跟随线索归属，导出后请保管好文件。独立 Admin 系统沿用既有同步，接收文字摘要和图片数量，图片在官网后台查阅。
- 本地截图位于 preview 目录，oem-full 为展开表单，oem-top 为默认状态，zh-1280 和 id-390 为模拟线索后台。

## 正式接入

运行环境为官网自托管 Node 服务。不要将服务端密钥写入前端、源码、聊天或交接包。配置后由部署流程重建容器并核验网页。这里的配置名称均为本项目约定。

| 配置项 | 用途 |
| --- | --- |
| GOOGLE_SITE_VERIFICATION | 通过 HTML 标记验证时只填 Google 的 content 值。已有已验证资源，或通过 GTM 验证时，可留空 |
| MICROSOFT_CLARITY_PROJECT_ID | 使用 loongjump.com 对应的项目 ID，留空时不加载 Clarity |
| MICROSOFT_CLARITY_MASKED_AD_URLS | 默认 0，跳过带查询参数的网址。保存并核对下述遮蔽设置后，可填写 UTC 生效时间（YYYY-MM-DDTHH:mm:ssZ），预留至少一小时供设置生效。已生效时可设为 1 |
| TURNSTILE_SITE_KEY | loongjump.com 的公开站点密钥 |
| TURNSTILE_SECRET_KEY | 与上述小组件配对的服务端密钥，不得用公开测试密钥 |

GitHub Actions 从仓库 Variables 读取前三项公开配置，写入 Compose 默认值。服务器 .env 对这三项的显式设置优先，包括空值。

Turnstile 站点公钥使用仓库 Variables，服务端密钥使用同一仓库的 Actions Secrets。通过固定主机公钥的 SSH 连接传入服务器，独立保存在 `/opt/loongjump-website/secrets/turnstile.env`，仅 root 可读写。密钥轮换时更新仓库配置并重新部署。任一项缺失、预检未得到预期的无效令牌响应时，保留线上版本。发布后公网检查失败会恢复此前的应用和验证配置。手动重新部署复用已安装的配置文件。

1. [Google Search Console](https://search.google.com/search-console)。首先检查现有域名资源或 https://loongjump.com/ 网址前缀资源。优先复用已有权限。若新建网址前缀资源，可用官网已有 GTM-W52BLT5Z 或 HTML 标记验证。域名资源需按平台要求验证 DNS。验证后检查并按需提交 [站点地图](https://loongjump.com/sitemap.xml)，再检查首页、OEM 服务页与商品的索引状态。[Google 验证说明](https://support.google.com/webmasters/answer/9008080?hl=en)
2. [Microsoft Clarity](https://clarity.microsoft.com/projects)。检查是否已通过 GTM 部署相同项目，避免重复。开启项目同意要求并核对屏蔽设置。新增 Clarity 只有在访客明确允许后才加载，旧的站内统计同意不自动扩展。默认不传查询参数页面，投放前在项目中遮蔽 gclid、gbraid、wbraid、utm_source、utm_medium、utm_campaign、utm_term、utm_content 之后再启用广告参数开关，并在真实回放验证遮蔽。其他参数仍跳过。原 GTM 保持独立，需在容器中另行核对其标签。事件仅为 inquiry_oem_ 或 inquiry_wholesale_ 加 open、submit、success、error，success 以取得询价回执为准。[同意设置](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2) · [数据屏蔽](https://learn.microsoft.com/en-us/clarity/clarity-masking)
3. [Cloudflare Turnstile](https://dash.cloudflare.com/)。为 loongjump.com 复用或配置 Managed 小组件。两项密钥都留空时不启用。只配一个或使用官方演示密钥会阻止新版服务启动。启用后，现款、促销及 OEM 询价均校验 inquiry，社区反馈校验 community。提交前校验域名与动作，缺少验证、令牌过期、服务不可用时均不保存，保留输入以便再试。网站中的直接 WhatsApp 外链、独立经销商后台不在此次表单校验范围。[服务端校验](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)

## 已完成的验收

- 生产公开首页、robots.txt、sitemap.xml 均返回 200，站点地图列出 56 个地址。公开 HTML 中有 GTM。公开网页检查无法确认账号所有权、容器内部标签或项目是否收到数据。
- 已通过 Node 构建、类型及改动文件检查。6 种视口宽度回归，OEM 表单 4 种宽度，隐私选项 5 种宽度，后台 3 种宽度。使用本地样例测试同意、撤回、图片选择和跨主题隔离。
- 隔离实例通过三图入库、两次相同提交只保留一条、替换图片后冲突、第二张失败时全量回滚、私有查看、含图报告与同步摘要验证。新增 0006_oem_reference_images.sql，不改历史表。正式上线前沿用备份流程，确保反向代理允许最大 850 KiB 的带图请求。
- 官方 Cloudflare 测试令牌验证返回成功。测试回调、域名校验和错误分支使用模拟响应。未经真实站点配置，不宣称 Google 已验证、Clarity 已收到访问或 Turnstile 已对访客生效。
