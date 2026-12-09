# 原理与时代 · 政治学习书房

个人政治学习网站的**已构建站点**，由 `dist/` 构建产物发布而来。

- 在线阅读：https://lannistersyh.github.io/political-study/
- iPhone：Safari 打开发网址 → 共享 → 添加到主屏幕（保持「作为网页 App 打开」）
- 学习记录保存在浏览器本地；换设备时在「学习进度」页导出/导入备份

## 这个仓库是什么

本仓库的 `gh-pages` 分支**只存放构建后的静态站点**（`dist/` 的内容，含 `docs/` 下 7 份资料 PDF）。
源码与构建工具保留在本地 `/Users/admin/开发项目/political-study`。

> 说明：仓库公开，`docs/` 下的真题解析与教材扫描件任何人都可访问。

## 更新流程

```sh
cd /Users/admin/开发项目/political-study
npm run build && npm test        # 重新构建并跑测试

# 把 dist/ 内容同步进 gh-pages 分支（不碰 main 的历史）
export GIT_INDEX_FILE=/tmp/ghpages.index
rm -f "$GIT_INDEX_FILE"
( cd dist && GIT_DIR=../.git GIT_INDEX_FILE=/tmp/ghpages.index git add -A . )
TREE=$(GIT_INDEX_FILE=/tmp/ghpages.index git write-tree)
COMMIT=$(git commit-tree "$TREE" -p "$(git rev-parse gh-pages)" -m "Deploy: $(date '+%Y-%m-%d %H:%M')")
git update-ref refs/heads/gh-pages "$COMMIT"
git push origin gh-pages
```

推送后 GitHub Pages 会在 1–2 分钟内自动重新发布。

## 为什么不用 GitHub Actions

本机保存的 GitHub 令牌只有 `repo` 权限，无法创建/修改 `.github/workflows/` 下的文件，
因此改用 Pages 的「从分支发布」模式（分支 `gh-pages`，目录 `/`），效果相同：
推送即发布，且不需要额外权限。
