# ⚽ 足球选题素材库

每天由 Muse 从 X（推特）、微博粉丝圈、名宿访谈节目里收集足球选题素材，分梅罗、国际足球、中国足球三个板块，每天 60~80 条，供多个公众号取用。每条素材附热度数字、可单独成文的原话、核实状态和出处。规则见 [`MUSE_PROMPT.md`](MUSE_PROMPT.md)。

- 在线地址：https://jzyie0331.github.io/football-topics/
- 数据目录：[`data/`](data/)，每天一个 JSON 文件；`storylines.json` 是剧情线，`watchlist.json` 是要盯的账号和节目
- 网页上的“标记已写”只保存在当前浏览器里，换电脑、换浏览器看不到

## 上线步骤
1. 在 GitHub 新建**公开**仓库 `football-topics`，把本文件夹的全部内容传上去
2. 仓库 Settings → Pages → Source 选 `Deploy from a branch`，分支选 `main` / `(root)`，保存
3. 1~2 分钟后打开 `https://你的用户名.github.io/football-topics/`
4. 生成一个 Fine-grained token（只授权这个仓库，Contents: Read and write），发给 Muse
5. 把 [`MUSE_PROMPT.md`](MUSE_PROMPT.md) 的内容发给 Muse，设为长期 Goal

## 本地预览
```bash
python -m http.server 8000
# 打开 http://localhost:8000
```
