# ClosetA 云同步接入

清空 cloudconfig.js 的两个值后，应用仍可完全本地使用。接入前先导出访客衣橱备份。建议使用独立站点域名，避免与其他 GitHub Pages 项目共享同源浏览器存储。

## 配置

1. 新建独立 Supabase 项目。在 SQL Editor 运行 [closeta.sql](./closeta.sql) 全文。脚本可重复执行，依赖 Supabase 内置的 auth、storage 和 supabase_realtime。确认 closeta_vaults 已启用 RLS，closeta-private 为私有桶。已有项目需排查其他宽松的 Storage 策略。
2. 在 Authentication 开启 Email 和 Confirm email，关闭 Allow new users to sign up 和匿名登录。进入 Users → Add user → Create new user，为已核实身份的受邀者创建账号并勾选 Auto Confirm User。保留默认密码重置模板。在 URL Configuration 设置 Site URL 为 https://qinn0101.github.io/ClosetA/ ，将该地址和实际使用的 localhost 地址（含端口、路径和末尾斜杠）加入 Redirect URLs。使用 HTTP 本地服务器或 HTTPS 测试邮件回跳。默认发信服务只适合团队邮箱测试，向非团队成员发送重置邮件前配置自定义 SMTP 和发送限流。参见 [Supabase 密码登录](https://supabase.com/docs/guides/auth/passwords)。
3. 编辑根目录 [cloudconfig.js](../cloudconfig.js)，填入项目 URL（形如 https://abcdefgh.supabase.co，末尾不加斜杠）和 sb_publishable_ 开头的 Publishable Key。前端配置公开，禁止填写数据库密码、secret、service_role 或管理令牌。
4. 用 localhost 或 HTTPS 打开 index.html。静态站点部署需包含新脚本和 SDK。使用单文件版前运行 `node build.cjs` 重新生成。配置更换会改变解密上下文，迁移项目前先导出备份。
5. 点「云同步」，用管理员创建的账号登录，再设置不同的独立长口令，选择空衣橱或复制本机数据，离线保管恢复码。确认后才上传。首次复制包含示例、照片及身材资料。访客衣橱独立保留，退出或刷新后需重新登录和解锁。

## 验收与限制

- 使用 Node.js 22+、Edge，依次运行 `npm ci`、`node tests/rls.cjs`、`node tests/cloud.cjs`。前者测试模拟 Supabase 基础表的 PostgreSQL 环境，后者使用浏览器模拟登录与传输。仓库内 supabase.js 来自锁定的 @supabase/supabase-js 的 dist/umd，更新依赖时同步替换并重新测试。
- 真机验收时用两个测试账号检查隔离，用另一台设备登录同一账号，验证图片和搭配、错误口令、恢复码、离线重连和版本冲突。检查数据库和私有文件中无可读衣橱内容。真实邮件、Storage、Realtime 和项目权限必须在建库后验证。
- 仅同步已保存数据。修改后约 1.5 秒尝试上传，接收 Realtime 通知，并在回到页面、恢复联网及前台每分钟检查。编辑期间暂缓拉取。冲突时先备份，再选择一个完整版本，不合并。离线待上传数据加密暂存在当前浏览器，清除网站数据会丢失未上传内容。
- 浏览器用 AES-256-GCM 加密内容和图片，随机主密钥分别用独立口令派生的密钥（PBKDF2-SHA256，60 万次）和随机恢复密钥保护。忘记登录密码可通过邮件链接重设，无法同时重设衣橱加密口令。邮箱验证不能替代解密。两者均遗失无法找回。管理员仍可看到邮箱、账号、版本、大小和访问时间，能删除或回滚数据。弱口令可能被猜中，恶意网页更新、受感染设备或同源脚本可在解锁时读取明文。访客衣橱与导出 JSON 未加密。
- 每个媒体对象加密后上限 25 MiB，清单密文上限 1200 万字符。修改只上传新增图片，解锁会下载整套资料。中断上传和清理失败可能留下无引用密文。删除账号前通过 Storage API 清理该用户 UUID 目录，避免残留。正式开放前设置用量告警、注册限制并评估存储费用。
