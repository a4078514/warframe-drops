# warframe-drops-shelf

星际战甲掉落表「官方数据货架」：每天自动抓官方掉落表并加工成中文数据，发布到 GitHub Pages，供单文件掉落表页面读取。

## 它解决什么问题

官方掉落表页面（https://www.warframe.com/droptables）所在的 CDN 不给浏览器盖「允许跨域读」的章，单文件 HTML 里的脚本读不到它。本仓库用 GitHub Actions 在服务器侧抓官方（不受浏览器规矩限制），加工后发布到本仓库的 Pages 地址（带跨域章）：

- 数据地址：`https://<用户名>.github.io/<仓库名>/data/drops.json`

## 数据加工链

1. `scripts/build-drops.mjs`：抓官方 droptables 页面，把表格拍平成按物品分组的记录，用 `public/data/terms.zh.json` + `out/skill-cache/ee-localization/Warframe_zh_en.tsv` 翻译中文名与来源名。
2. `scripts/refresh-drops.mjs`：以上一次提交的 drops.json 为基线回填中文名，重打版本号（`scripts/stamp-data-versions.mjs`）。
3. `.github/workflows/daily.yml`：每天 03:23 UTC 跑一次；数据有变化才提交；随后把 `public/` 发布到 Pages。抓取失败当天不覆盖旧数据。

## 手动触发

仓库页 Actions → Daily drops refresh → Run workflow。

## 来源

官方：https://www.warframe.com/droptables · 上游脚本与词典来自 https://github.com/zjm960929/warframe-nexus