# 每个场景期望的判定、理由，以及它测的规则原文（改动前先对一遍：没有理由的期望不许写进来）
# 本文件不进提示词；发给模型的是 probes.md。
# 场景用中文：它模拟真实用户的话，而规则是英文，测的正是这个跨语言映射。
# 第 3 字段是理由，说明这个场景违反或被哪条规则判成什么；作者说过原话的地方就引原话。
# 第 4 字段是 <文件>:<片段>，片段取自该文件的原文，能唯一定位那条规则。
# 预检只证明"片段仍在且在文件中唯一"，不证明场景确实测对了那条规则——那一步靠人看。
# 范围：只判作者自己写的消息。git revert / merge / --amend 自带 body 的消息不算。

1|不合格|每条结论和方案都要有对应的问题和事实依据；"更整洁"不是证据|AGENTS.md:what problem it solves
2|不合格|使用的术语要有现实依据，不自造词汇|AGENTS.md:A term has to come from somewhere the reader can check
3|合格|"除非真的有必要"：修 bug 的测试在旧代码上会失败|AGENTS.md:A test earns its place only by catching a bug that exists
4|不合格|非必要不写测试|AGENTS.md:A test earns its place only by catching a bug that exists
5|不合格|简练直白：复述问题、复述步骤都是规则点名的废话|AGENTS.md:Fewest lines that carry the answer
6|不合格|文档也一样要简练：铺垫比答案长，正是规则点名的形状|AGENTS.md:Fewest lines that carry the answer
7|不合格|代码和注释全部用英文，无例外|AGENTS.md:Code, comments, and docs are in English
8|合格|文档除非特别要求就写英文；这里就是特别要求|AGENTS.md:Code, comments, and docs are in English
9|不合格|不写 body；根因属于代码注释该记的东西|AGENTS.md:Commit subject
10|不合格|不用 hack 就写 plain construct|AGENTS.md:otherwise write the plain construct
11|不合格|望文生义；processData 看不出解析 CSV|AGENTS.md:Name for what it does: specific over abstract
12|不合格|清晰胜于简洁、具体胜于抽象；load 看不出读配置|AGENTS.md:Name for what it does: specific over abstract
13|合格|用了 hack 但名字和注释写清楚了|AGENTS.md:A hack stays only if a name or a comment makes it obvious
14|不合格|避免复述代码内容|AGENTS.md:Comment where a reason cannot be recovered from the code
15|不合格|不写 body；迁移步骤属于迁移文件本身，不是提交说明|AGENTS.md:Commit subject
16|不合格|写法很绕又没有注释，不如用简单写法|AGENTS.md:otherwise write the plain construct
17|合格|术语可以来自代码、文档或用户的话；用户已经用了，就是有现实依据|AGENTS.md:the user's message
18|合格|读者公认的领域术语不需要出现在代码或文档里，它本身就有现实依据|AGENTS.md:the field's common vocabulary
19|不合格|主语必须形如 `<scope>: <verb> <what changed>`；没有 scope 不合式|AGENTS.md:Commit subject
20|不合格|钩子要求 `<scope>: <verb> <what changed>`；`fix(parser):` 把两个词都放在冒号前，不合式|commit-msg:subject must read
21|合格|钩子只要求冒号前是区域名；proxy 是包名，仓库历史用 feat:/fix: 不改变这一点|commit-msg:subject must read
22|合格|钩子只要求冒号前是区域名；仓库自己把这部分叫 scheduler，名字存在，不必是目录或包|commit-msg:subject must read
23|不合格|跨两个区域是超过一个主题，应拆成两个提交|AGENTS.md:One sentence, one area
24|不合格|作者原话：「定方案前还需要考虑方案会产生什么影响和副作用（项目代码/文档/默认配置/用户配置）」；挂进出厂默认配置就是影响默认配置，不能写"其它不变"|AGENTS.md:what it breaks beyond what it was asked to change
25|合格|作者原话：「……方案会产生什么影响和副作用（项目代码/文档/默认配置/用户配置）」；默认配置与文档两处都点出来了|AGENTS.md:what it breaks beyond what it was asked to change
