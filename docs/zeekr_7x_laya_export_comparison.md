# 7X Laya 官方资产测试导出 vs 项目原始 zeekr_7x.glb 对比报告

**日期:** 2026-12-21
**导出工具:** `laya2gltf.html` v26.0 / `laya2gltf-v26`
**对比对象:**
* 原始（未改动）：`www/model/zeekr_7x/zeekr_7x.glb`（Sketchfab 2025）
* 新测试：`www/model/zeekr_7x/zeekr_7x_test.glb`（同文件留档 `tools/laya2gltf_work/out/zeekr_7x_test.glb`）

**相关设计:** `docs/superpowers/2026-12-20.md#auto-prefab-7x-test-design`、`docs/superpowers/2026-12-20.md#7x-viewer-laya-compat-design`
**证据目录:** `tools/laya2gltf_work/out/`

---

## 1. 摘要

* 用官方 Laya 7X 资产重新导出了 `zeekr_7x_test.glb`：主 prefab `7X_WG.lh`，自动附加 `7X_INS.lh` + `7X_Tire_20_duofu.lh`，noflip。
* 新测试 GLB（v26）**12,503,236 bytes**，341 nodes / 159 meshes / 34 materials / 8 textures，Khronos Validator **0 errors / 0 warnings / 132 infos**。
* 原 GLB **31,281,572 bytes**，396 nodes / 179 meshes / 30 materials / 4 PNG，Validator 0 errors / 1 warning / 355 infos（warning：材质 7 的 emissive strength=0 无效，Sketchfab 原文件自带）。
* 两者**整体尺寸比例完全一致**（原始 bbox 5.3401×1.2011×5.3401，测试 7.5295×1.6936×7.5295，三轴均为 1.4099×），且共享 **152 个节点名**（Door_LF/RF/LB/RB、Glass_*、Hood、Mirror_*、Surface_*、INS_* 等），可认为是同源的 7X CAD 几何；但三角面数/顶点数/材质命名/贴图/扩展都不同。
* **新测试 GLB 现已能在适配后的 7X viewer 预览**：`www/model/zeekr_7x/index.html?glb=test`（不传 `glb=test` 仍默认加载原 `zeekr_7x.glb`）。它是 Laya 基础 prefab 转换，**未应用 7X 订单配置**（紫白内饰等仍是 prefab 默认）；默认加载原 `zeekr_7x.glb` 未改。详见 §4.3 与 v26 更新说明。

> **v26 更新（viewer 适配 + 材质名语义化）**  
> * 导出器 v26 把材质名从统一的 `mat` 改为源 `.lmat` basename（`car_paint_bai`、`glass_top`、`luntai`、`lunguhei`…），原 7X viewer 的 `restyleWhite7xMaterial()` 重新可以识别 Laya GLB 的材质。  
> * 7X viewer 通过 `gltf.asset.generator` 识别 `laya2gltf*`：跳过 Sketchfab 专用 `setupWheelVariant()`（不再隐藏 Laya `20inch.*` 轮辐，也不生成错位的 procedural wheel accent overlay），并给 Laya 的 `MeshPhysicalMaterial` 车漆增加独立调校参数（metal .04 / rough .55 / clearcoat 0 / sheen 0 / envMapIntensity .5；原 Sketchfab 参数保持）。  
> * 实测 `?glb=test`：白珍珠车身、四轮多辐轮辐完整、无漂浮圆盘/橙块、`glbError=null`；`?glb=test&display=door_open` 也能打开车门。原 URL（无 `glb=test`）仍加载原 `zeekr_7x.glb`，与原截图一致。  
> * 新对照图：`tools/laya2gltf_work/out/zeekr_7x_compare_original_vs_test_v26.png`；旧 v25/未改 viewer 的伪影截图仅作为 §4.1 原因证据保留。

> **补充说明（针对「轮毂缺失条幅 / 额外轮毂面异常位置」的看图反馈）**  
> 该现象**不是 `zeekr_7x_test.glb` 的几何缺失**。在原 7X viewer 中，它的 `setupWheelVariant()` 会遍历并隐藏所有 `20inch.*` 节点（按原 Sketchfab 的 `heiyao` 命名规则判断；Laya 的轮辐节点名为 `20inch.002..005` 等、不含 `heiyao`，因此被全部隐藏），只留下轮胎/刹车盘看起来像实心圆盘；紧接着 `attachWheelAccentByBBox(root)` 寻找原 GLB 的 `20inch_duofuheiyao` 或 `Tire_all` 轮组失败后把 `root` 当 wheelGroup，用整车 bbox 在错误位置生成 `zeekr_wheel_accent`（黑色圆盘/橙色方块）——这就是图上漂浮的“额外轮毂面”。  
> 同一份 `zeekr_7x_test.glb` 放到不做这些 Sketchfab 专用处理的 neutral Three viewer（001 viewer；仅隐藏 HUD）中，**四个 20 寸多辐轮辐全部正常、无漂浮异物**（截图见 §4.2 与证据 `zeekr_7x_test_neutral_viewer.png` / `zeekr_7x_compare_original_vs_test_views_explained.png`）。  
> 已在 test GLB 中确认车轮几何：`7X_WG > 7X_Tire_20_duofu > 7X_Tire_20 > Tire_20_piviot{1..4}` 下共 **16 个轮辐 mesh（4 轮 × 4 件，节点名 `20inch.002..005...`）**，使用材质 31-33（lunguhei / lungujinshu / lunguluosi），另有轮胎/刹车盘节点 `sihuosai/fuqian` 等，均正常。

---

## 2. 导出方式（v26 自动附加 + 材质名语义化）

页面已去掉「附加prefab」输入框；`getAutoExtraPrefabs()` 内部决定：
* `001_WG.lh` → `001_INS.lh` + 所选轮毂（原有 001 订单逻辑，回归验证节点 374，自动附加 `001_Tire_guangren.lh`）。
* `7X_WG.lh` → `7X_INS.lh` + `7X_Tire_20_duofu.lh`（官方 `ProjectList["7X"].nextPrefab` + `hubList` 默认 `Z008PC012`）。

实际 7X 导出（不传 `--extras`）：
```
[prefab] 7X 默认附加: resources/car/7X/7Xfab/7X_INS.lh, resources/car/7X/7Xfab/7X_Tire_20_duofu.lh
  已挂载: resources/car/7X/7Xfab/7X_INS.lh
  已挂载: resources/car/7X/7Xfab/7X_Tire_20_duofu.lh
就绪。节点数: 341
[材质统计] mats=159 null=0 albedoCol=159 albedoTex=27 normalTex=0 aoTex=1 metalTex=0 emissiveTex=3 metallic=96 smoothness=158 emissiveCol=96 tiling=159 alphaBlend=13
```
（导出日志：`tools/laya2gltf_work/out/export_7x_test.log`）

---

## 3. 结构对比

| 指标 | 原始 `zeekr_7x.glb` | 新 `zeekr_7x_test.glb` |
|---|---|---|
| 文件大小 | 31,281,572 bytes | 12,503,236 bytes（约 40%） |
| generator | `Sketchfab-16.65.0` | `laya2gltf-v26` |
| asset.extras | author: ItsDiyor / CC-BY-4.0 / source Sketchfab 2025 | 无（`{}`） |
| scenes | 1 | 1 |
| scene root | `Sketchfab_model` | `ZeekrRoot`（子 `7X_WG`） |
| nodes | 396（全部唯一名） | 341（全部唯一名；152 个名字与原始相同） |
| meshes | 179 | 159 |
| materials | 30 | 34 |
| 唯一材质名 | 30 个（`car_paint_bai`, `moshahei`, `glass_top`, `luntai`, `neishi`…） | 34 个语义名（`zheyangpeng`,`black`,`gaolianghei`,`car_paint_bai`,`chepai`,`moshahei`,`glass_top`,`luntai`,`lunguluosi`,`lunguhei`,`lungujinshu`,`kaqian`,`neishi`,`nappa` 等；1 个 `Fbx Default Material`）；v25 曾为 33×`mat`+1，v26 已保留语义名 |
| accessors | 936 | 636 |
| bufferViews | 7 | 644 |
| images / textures | 4 / 4（全部 PNG） | 8 / 8（6 PNG + 2 JPEG） |
| 嵌入图片总字节 | 802,269 | 1,655,208 |
| samplers | 1 | 1 |
| animations / skins / cameras | 0 / 0 / 0 | 0 / 0 / 0 |
| extensionsUsed | `KHR_materials_emissive_strength`, `KHR_materials_specular` | `KHR_materials_clearcoat` |
| 材质扩展计数 | emissive_strength 2、specular 2 | clearcoat 7 |
| alphaMode 计数 | OPAQUE 29, BLEND 1 | OPAQUE 26, BLEND 8 |
| primitives 属性 | 全部 POSITION+NORMAL+TEXCOORD_0；174/179 个还有 TEXCOORD_1..7 | 全部仅 POSITION+NORMAL+TEXCOORD_0 |
| 世界 bbox size | 5.3401 × 1.2011 × 5.3401 | 7.5295 × 1.6936 × 7.5295（三轴均为原 1.4099×） |
| 总顶点数 | 582,030 | 277,431（约 48%） |
| 总三角面数 | 486,489 | 295,749（约 61%） |
| Validator | 0 errors / 1 warning / 355 infos | 0 errors / 0 warnings / 132 infos |

### 3.1 相同点 / 关联

* 整体比例、bbox 三轴缩放比例完全一致（1.4099×），像是同一套 7X 造型源。
* 共享 152 个节点名，包括 `Door_LF/Door_RF/Door_LB/Door_RB`、`Glass_LF/...`、`Hood`、`Mirror_LF/RF`、`Surface_356`、`Surface_8513.*`、`INS_004` 等；因此原 7X viewer 里按节点名查找车门/玻璃/引擎盖等 `setupMovableParts()` 很可能仍能命中。
* 两者都含 `fuqian`、`sihuosai`、`carplane`、`19tire` 等常见对象；都没有动画/骨骼/相机。
* 都是三角面（mode=4）、单 scene、单 sampler；原始很多 UV 通道（最多 8 个），新 test 只保留了 `TEXCOORD_0`（159/159 primitives）。

### 3.2 主要差异

1. **来源/许可**：原始为 Sketchfab "Zeekr 7X 2025" by ItsDiyor，CC-BY-4.0；新 test 来自官方 app Laya 7X 资产，asset.extras 无署名（若替换发布需保留原署名/许可合规）。
2. **几何密度**：新 test 顶点数约 48%、三角面数约 61% of original；节点/网格也较少（341/159 vs 396/179），bbox 比例一致但细节 tessellation/分件不同。新 test 的材质槽更多（34 vs 30），贴图更大更多（8 vs 4；1.66MB vs 0.80MB）。
3. **材质/命名**：原 GLB 材质有 30 个语义名（`car_paint_bai`、`glass_top`、`luntai`…）；v25 test 曾是 33×`mat`+1，v26 已改为来自 `.lmat` basename 的 34 个语义名（`car_paint_bai`,`glass_top`,`luntai`,`lunguhei`,`lungujinshu`,`lunguluosi`,`kaqian`,`neishi`,`nappa` 等）；仍有 1 个 `Fbx Default Material`。v26 使原 7X viewer 的 `restyleWhite7xMaterial()` 可以识别/重涂 Laya 材质；test 的 `KHR_materials_clearcoat` 是 Laya carpaintURP 转换近似；原用 specular/emissive_strength。
4. **UV 通道**：原模型 179 个 primitive 全部至少 TEXCOORD_0，其中 174 个有额外 UV 通道；新 test 只导出第一套 UV（001 案例 v21/v23 的转换器约定）。如果有依赖第二套 UV 的贴图，test 会丢失该映射；本轮 7X 没有其他 UV 用途的验证。
5. **7X 默认配置尚未应用**（基础 prefab 默认状态）：
   * 内饰：`7X_INS` prefab 自带贴图 `neishi_zibai*`（紫白），官方 `defaultCodes` 的 `Z008PC014` 应切到 `neishi_heihui*`（黑灰）；test 是紫白。
   * 轮毂/卡钳：`hubList` 默认 `Z008PC012`（`7X_Tire_20_duofu`）+ `{hide fuqian, show sihuosai}` 尚未执行；test 同时含 `fuqian` 和 `sihuosai`（原 GLB 两者也都有）。
   * 9 色车漆/多套轮毂/内饰/电动/运动卡钳的 `waiguanList/insList/hubList/electricList/manualList/motorList` 都未做 7X 选配 UI；test 使用 prefab 默认白色（`car_paint_bai` 17 个 mesh）+ 默认紫白内饰。
   * test 多出 `Cube` 节点（原 GLB 没有）；同时仍有 `19tire`、`carplane` 等额外/展示件；原 viewer 依赖它自己的命名过滤/隐藏逻辑，test 未做清理。
6. **asset.extras**：原始保留 Sketchfab 元数据；test 无 `zeekrOrder`（非 001 订单路径）也无署名。

---

## 4. 视觉对照

### 4.1 历史：v25 test 在未适配 viewer 中的伪影（已由 v26 修复）

> 以下为 v25 时期未适配 viewer 的旧截图，仅用于解释「缺失轮辐/漂浮轮毂面」的根因；v26 + viewer 适配后的正确效果见 §4.3。

![原 GLB vs 测试 GLB（原 7X viewer）](../tools/laya2gltf_work/out/zeekr_7x_compare_original_vs_test_7x_viewer.png)

* 左：原始 `zeekr_7x.glb` 在原 7X viewer 中 = 白色珍珠光泽、干净、原查看器调好的轮毂/材质。
* 右：`zeekr_7x_test.glb` 在原 7X viewer 中：`glbError=null` 能加载，但因材质名不含 `car_paint_bai`，`restyleWhite7xMaterial()` 不命中 → 车身/门板变成深灰/近黑；**更关键的是**旧 7X viewer 的 `setupWheelVariant()` 把 test 的 `20inch.*` Laya 轮辐节点全部隐藏（`isWheelAssetEnabled` 仅接受含 `heiyao` 的原命名），只留下轮胎/刹车盘看起来像实心盘；随后 `attachWheelAccentByBBox(root)` 找不到 `20inch_duofuheiyao`/`Tire_all`，fallback 到 `root`，用整车 bbox 在错误位置生成 `zeekr_wheel_accent` 黑色圆盘/橙色方块 → 图中漂浮的“额外轮毂面”。这不是 GLB 内容缺失。
* 这说明：**v25 时旧 7X viewer 不是 test GLB 的可用 viewer**；切勿把右图的缺失条幅/漂浮物当成 test GLB 的资产问题。v26 已加入 Laya GLB 适配（见 §4.3）：语义材质名、跳过硬编码轮毂隐藏/overlay、Laya 物理车漆参数分支。

### 4.2 同一个 001 viewer 环境（仅看轮廓/几何）

* 原始 GLB 在 001 viewer（无原 7X restyle）也偏深灰（依赖原 7X viewer 的重涂）；
* 同一份 test GLB 在 001 viewer（neutral Three viewer，仅隐藏 HUD）显示 **白色珍珠车身 + 完整的 20寸多辐轮辐（4 轮均有条幅）**，轮廓/姿态与原始非常接近（bbox 比例一致），**没有任何漂浮的额外轮毂面**。截图：`tools/laya2gltf_work/out/zeekr_7x_test_neutral_viewer.png`；
* 三视角对照（A 原始在原 7X viewer / B test 在原 7X viewer 的 viewer 伪影 / C 同一 test 在 neutral viewer 的真实轮辐）：`tools/laya2gltf_work/out/zeekr_7x_compare_original_vs_test_views_explained.png`。
* 结论：轮廓/比例是同类 7X；不能以 001 viewer 的 HUD/缺件清单/背景来评估 7X。

### 4.3 v26 + viewer 适配后的实际效果（当前）

![原 GLB vs v26 test GLB（均在适配后的 7X viewer）](../tools/laya2gltf_work/out/zeekr_7x_compare_original_vs_test_v26.png)

* `www/model/zeekr_7x/index.html?glb=test` 加载 `./zeekr_7x_test.glb`（v26）；不传 `glb=test` 仍加载原 `./zeekr_7x.glb`。
* v26 test 在 7X viewer 中：**白色珍珠车身、四轮 20 寸多辐轮辐完整、无 `zeekr_wheel_accent` 漂浮圆盘/橙块、`glbError=null`**。截图：`tools/laya2gltf_work/out/zeekr_7x_test_v26_7x_viewer.png`。
* 适配点：
  * 导出器 v26 保留材质语义名（`car_paint_bai` 等），`restyleWhite7xMaterial()` 正常命中；
  * 检测 `asset.generator=/^laya2gltf/` 后跳过硬编码的 `setupWheelVariant()`（不隐藏 `20inch.*` 轮辐、不调用 `attachWheelAccentByBBox(root)` 的错误 overlay）；
  * Laya 车漆是 `MeshPhysicalMaterial`（clearcoat），原 Sketchfab paint 参数在无 env 的 7X viewer 里渲染近黑；为新分支单独设置 metal .04 / rough .55 / clearcoat 0 / sheen 0 / envMapIntensity .5，白色珍珠外观恢复。
* `?glb=test&display=door_open` 冒烟正常：车门能打开、白色车身/轮辐保持正确；截图 `tools/laya2gltf_work/out/zeekr_7x_test_v26_door_open.png`。
* 原模型回归：无参数 `index.html` 的原始白色珍珠/原轮毂 overlay 截图与之前一致：`tools/laya2gltf_work/out/zeekr_7x_original_v26_regression.png`。

---

## 5. 结论 / 建议

1. **当前 `www/model/zeekr_7x/zeekr_7x.glb` 保持不动**；`zeekr_7x_test.glb`（v26）现在可经 `?glb=test` 查看，仍未接入 HA/Lovelace 默认配置。
2. 新测试 GLB 证明官方 Laya 7X 几何可用、结构合理（高度同源、文件更小、更好的官方贴图/细节潜力），但距离可替换生产还需要：
   * 实现 7X 的订单配置/动作（车漆 9 色、内饰、轮毂、卡钳、电动件等）——类似 001 的 v22+；
   * （v26 已完成 Laya 基础适配：材质语义名、跳过旧轮毂隐藏/procedural overlay、Laya 车漆参数分支、`?glb=test` 预览；若正式切换，还需要决定默认路径/保留原 GLB 回退策略并做更完整的交互/视觉回归。）
   * 清理 test 中的展示/多余节点（`Cube` 等）并确认 `19tire/carplane/fuqian/sihuosai` 的显示策略；
   * 如用官方 Laya 资产替换 Sketchfab 模型，保留原 Sketchfab 的 CC-BY-4.0 署名/许可信息。
3. 如果只是对照差异：**新 test 结构更轻（12.5MB vs 31.3MB）、bbox 比例完全一致、共享 152 个部件名、v26 已保留 34 个语义材质名；但无第二套 UV、未应用 7X 配置（紫白默认内饰等）；原 GLB 仍是默认加载**。

---

## 6. 证据文件（`tools/laya2gltf_work/out/`）

* `zeekr_7x_test.glb`（= `www/model/zeekr_7x/zeekr_7x_test.glb`）
* `zeekr_7x_compare.json`（结构对比原始数据）
* `zeekr_7x_test.report.json` / `zeekr_7x_original.report.json`（Khronos Validator 报告）
* `export_7x_test_v26.log`（v26 自动附加导出日志；旧 v25 日志 `export_7x_test.log` 仍保留）
* `zeekr_7x_original_original_viewer.png`（原始 GLB + 原 7X viewer）
* `zeekr_7x_test_original_viewer.png`（test GLB + 原 7X viewer）
* `zeekr_7x_compare_original_vs_test_7x_viewer.png`（左右对照 contact sheet）
* `zeekr_7x_test_in_001_viewer.png` / `zeekr_7x_original_in_001_viewer.png`（同一 001 viewer 对照）
* `zeekr_7x_test_neutral_viewer.png`（neutral viewer，隐藏 001 HUD；可清楚看到轮辐与无漂浮物）
* `zeekr_7x_compare_original_vs_test_views_explained.png`（A/B/C 三视角说明图）
* `zeekr_7x_compare_original_vs_test_v26.png`（v26：原 GLB vs `?glb=test`，均在适配后 7X viewer）
* `zeekr_7x_test_v26_7x_viewer.png`、`zeekr_7x_test_v26_door_open.png`、`zeekr_7x_original_v26_regression.png`
* `001_viewer_v26_smoke.png`、`zeekr_001_v26_smoke.report.json`、`export_001_v26_smoke.log`（v26 exporter 的 001 导出冒烟；未覆盖已交付 001 GLB）

---

## 7. 限制

* 本轮不是完整 7X 订单导出：未改/未实现 `waiguanList/insList/hubList/electricList/manualList/motorList/other1List` 等 config 动作；test 为 Laya prefab 默认材质（紫白内饰等），不要当成最终官方默认订单。
- v26 已为 `laya2gltf*` GLB 适配 7X viewer（`?glb=test`）；原 Sketchfab 分支仍保留原逻辑。`?glb=test` 只是预览，默认仍加载原 `zeekr_7x.glb`；7X 订单配置/默认路径切换尚未做。
- **原 7X viewer 示意图上的轮辐缺失/漂浮轮毂面是该旧 viewer 的专用逻辑伪影（隐藏 20inch 轮辐 + procedural accent overlay fallback 全车 bbox），不是 test GLB 缺陷**；neutral viewer 同一 GLB 轮辐完整、无漂浮物。若需旧 viewer 直接加载 test，须适配/禁用旧 viewer 的这些逻辑。
* validator 的 132 条 infos 未逐条处理（多为未使用/重复对象信息），无 errors/warnings；原 GLB 自带 1 条 emissive strength=0 warning。
* 本轮（v26）修改了 `www/model/zeekr_7x/index.html` 的 Laya 适配分支（原 Sketchfab 行为保持），仍不改 `zeekr_7x.glb`；未提交 git。
