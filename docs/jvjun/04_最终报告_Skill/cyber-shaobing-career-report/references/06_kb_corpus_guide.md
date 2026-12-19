# 外挂 Markdown 理论知识库说明（`/Users/jujun/Documents/赛博烧饼/Markdown`）

本技能已挂载外部 Markdown 理论语料库，用于**后台核验理论依据、撰写团队/学术附录、回应用户追问理论出处，以及防止虚构引用**。

- **默认挂载路径**：`/Users/jujun/Documents/赛博烧饼/Markdown`
- **环境变量覆盖**（用于迁移/容器部署）：`SHAOBING_KB_DIR`
- **轻量检索工具**：`python3 /Users/jujun/.agents/skills/cyber-shaobing-career-report/scripts/query_kb.py`

---

## 一、语料清单（共 12 份 Markdown）

| 文件名 | 主题标签 | 说明 / 适用场景 |
|---|---|---|
| `设计人生与奥德赛计划_理论依据.md` | 总览 / 谱系 | DYL 四条理论根基、奥德赛计划来源、同类框架对照与一句话理论谱系（最适合快速查核） |
| `获取说明.md` | 来源 / 许可 | 文献来源、开放获取状态、替代版本说明（例如 Gelatt 1992 为 ERIC 文摘替代版） |
| `Rittel_Webber_1973_规划理论中的难题_抗解问题.md` | 抗解问题 | 解释为什么职业选择“无唯一正确答案”、不能靠单一分数定终局 |
| `Gelatt_1992_积极不确定性_ERIC文摘(1989原文替代).md` | 积极不确定性 | 解释四条悖论原则（专注且灵活、清醒且警惕、客观且乐观、务实且富有想象力） |
| `Markus_Nurius_1986_可能的自我_American_Psychologist.md` | 可能的自我 | 解释人可同时持有多个未来自我表征，支撑并行路径而非单一标签 |
| `Wack_1985_情景规划_未知的航路_HBR.md` | 情景规划 | 壳牌石油情景规划经典论文，解释“不存在单一未来，只有多种可能现实” |
| `Mitchell等_1999_计划性偶发事件_JCD.md` | 计划性偶发事件 | 支撑“五种品质（好奇心/坚持/灵活性/乐观/冒险）”与“过早套用职业头衔会关闭可能性” |
| `Savickas等_2009_人生设计_21世纪职业建构范式_JVB.md` | Life Designing | 人生设计范式宣言，强调可叙事性、适应力、终身全人视角 |
| `Savickas_2012_人生设计_21世纪职业干预范式.md` | Life Design 实践 | 21 世纪职业干预从“匹配特质”转向“建构故事与身份试穿” |
| `Savickas_2013_职业建构理论与实践.md` | 职业建构理论 | 系统阐述职业适应力与叙事干预逻辑 |
| `Oishi_2012_斯坦福博士论文_ProQuest预览版24页.md` | 实证（预览版） | 斯坦福早期 DYL 准实验研究预览（引用时须标明预览版边界） |
| `Dunbar_2024_人生设计与学生领导力关系_博士论文.md` | 实证（新近） | 人生设计与学生领导力的关系博士论文，适合检索较新实证背景 |

---

## 二、怎么在生成报告时使用知识库

1. **查看挂载状态**：
   ```bash
   python3 /Users/jujun/.agents/skills/cyber-shaobing-career-report/scripts/query_kb.py --list
   ```
2. **按关键词检索一手原文片段**（如验证 `foreclose possibilities`、`wicked problem`、`positive uncertainty`、`possible selves` 等概念）：
   ```bash
   python3 /Users/jujun/.agents/skills/cyber-shaobing-career-report/scripts/query_kb.py --query "foreclose" --limit 5
   ```
3. **指定文件与行号精读**：
   ```bash
   python3 /Users/jujun/.agents/skills/cyber-shaobing-career-report/scripts/query_kb.py --file "Mitchell" --lines 1-80
   ```
4. **前台隔离原则**：检索到的学术原文与作者名**只用于后台校准和文末可选的「理论溯源附录」**；面向法学生的报告正文仍须翻译成温润、平实、不掉书袋的中文。
