# 发布与推送指南

本文档帮助你将项目发布为 `1.0.0` 版本并同步到 GitHub 远程仓库。操作前请确保你拥有目标仓库的写入权限，并且完成了 Crawlee 爬虫的本地配置与测试。

## 1. 准备工作

1. 安装依赖并确认项目能够正常运行：
   ```bash
   npm install
   npm run lint
   ```
2. 确认 `package.json` 中的 `version` 字段为 `1.0.0`。如需重新写入，可执行：
   ```bash
   npm version 1.0.0 --no-git-tag-version
   ```

## 2. 配置远程仓库

1. 如果尚未设置远程仓库，请添加 GitHub 地址（以 `https://github.com/johnpan1028/ZZCrawlee.git` 为例）：
   ```bash
   git remote add origin https://github.com/johnpan1028/ZZCrawlee.git
   ```
2. 查看确认：
   ```bash
   git remote -v
   ```

## 3. 推送代码

1. 提交所有更改：
   ```bash
   git add .
   git commit -m "chore: prepare v1.0.0 release"
   ```
2. 推送主分支（此处以 `work` 分支为例）：
   ```bash
   git push -u origin work
   ```

## 4. 打标签并推送版本

1. 创建 `v1.0.0` 标签：
   ```bash
   git tag v1.0.0
   ```
2. 将标签推送到远端：
   ```bash
   git push origin v1.0.0
   ```

> 如果远程仓库使用其他分支名称或需要强制推送，请根据实际情况调整命令参数。推送失败时，优先检查网络连接、身份凭据或目标仓库的权限设置。

## 5. 验证结果

1. 在 GitHub 仓库页面确认最新提交与 `v1.0.0` 标签是否可见。
2. 拉取远程最新版本进行本地验证：
   ```bash
   git fetch --tags
   git checkout v1.0.0
   ```

执行完以上步骤后，你的项目就完成了 `1.0.0` 版本的发布与推送。
