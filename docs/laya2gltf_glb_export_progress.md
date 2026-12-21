# Laya3D → GLB 导出：材质细节修复 进度文档

> 状态：**001 贴图导出已完成（v20.0）**；颜色/标量/透明/贴图均已进 GLB，7X 需单独适配
> 最近更新：2026-12-20

## 一、任务目标

用极氪 App 解包目录中的 `laya2gltf.html`，把 Laya3D 资源导出为完整 GLB：

- 解包目录：`D:\\com.zeekrlife.mobile`
- Laya3D 资源：`files\\laya3D\\prod\\resources\\car`
  - 001：`001\\001fab\\` 下 `001_WG.lh`（外观）+ `001_INS.lh`（内饰）+ `001_Tire_*.lh`（轮毂）
  - 7X：`7X\\7Xfab\\` 同结构
  - 材质库：`001\\001mat\\*.lmat`、`001\\001img\\`（7X 对应 `7Xmat`/`7Ximg`）
- 工具：`D:\\com.zeekrlife.mobile\\files\\laya3D\\prod\\laya2gltf.html`

**现象**：LayaAir 里渲染完好（材质细节完整），但 `laya2gltf` 导出的 GLB「材质细节缺失」（车漆颜色大体对，贴图/法线/AO/透明/发光全丢）。

## 二、根因分析（已定位的部分）

`.lmat` 有 4 类 shader，属性名各不相同，都不是 `albedoTexture`：

| shader 类型 | 001 数量 | 7X 数量 | 颜色属性 | 贴图属性 |
|---|---|---|---|---|
| `Unlit` | 6 | 0 | `u_AlbedoColor` | `u_AlbedoTexture` |
| `PBR` | 18 | 27 | `u_AlbedoColor` | `u_AlbedoTexture` `u_NormalTexture` `u_OcclusionTexture` `u_EmissionTexture` `u_MetallicGlossTexture` |
| `carpaintURP` | 16 | 16 | `Pigment_Color`（+`Specular_Color`） | `Pigment_Map` `Occlusion_Map` `TextureCube` |
| `ShaderTest` | 3 | 0 | `u_AlbedoColor` | `u_AlbedoTexture`（可能为空） |
| `zheyangpeng` | 0 | 1 | — | — |

001 材质贴图属性名统计：`u_AlbedoTexture` 13、`Pigment_Map` 16、`Occlusion_Map` 16、`TextureCube` 16、`u_OcclusionTexture` 1。

关键细节：`carpaintURP` 的 `Pigment_Map` 在 `.lmat` 里引用 `internal/WhiteTexture.png`（白图），车漆真实颜色来自 `Pigment_Color`；`Occlusion_Map` 才引用 `../001img/car_body_ao.jpg`。

## 三、已完成的修复（laya2gltf.html → v19.0）

当前 prod 目录下 `laya2gltf.html` 状态：

- 标题：`Laya3.2 → glTF 转换器 v19.0(材质全读)`
- 加载日志：`=== v19.0 加载: ... ===`
- GLB `generator`：`laya2gltf-v19`
- 体积约 60 KB

改动内容：

1. **`convertMaterial` 重写**：先试公开 getter（`albedoColor/albedoTexture/diffuseTexture`），再按 shader uniform 属性名兜底；读取颜色（含 alpha）、albedo/normal/AO/metalness/emissive 贴图、metallic/smoothness/emission intensity/normal scale/opacity 标量、自发光 color×intensity、`u_TilingOffset`；存入 `material.userData.tex/pbr/tiling/baseColorAlpha/lmatRef`。
2. **新增工具函数**：`_propID(name)`（`Laya.Shader3D.propertyNameToID`）、`_svOf(lmat)`（取 `lmat.shaderData` = `_shaderValues`）、`lmatTextureByPropName`、`lmatColorByPropName`（保留 alpha）、`lmatNumberByPropName`、`lmatVectorByPropName`、`lmatTextureSource`、`attachLayaTexture`。
3. **`buildGLB` 的 `addMaterial` 重写**：新增 `embedTexture()`；输出 `baseColorTexture` / `normalTexture`(+scale) / `occlusionTexture` / `metallicRoughnessTexture` / `emissiveTexture` / `emissiveFactor`；alpha<1 时 `alphaMode:"BLEND"` + `doubleSided`；`u_TilingOffset` → `KHR_texture_transform` 并登记 `extensionsUsed`；以 `lmatRef` 为 key 去重（避免同一 `.lmat` 重复嵌贴图膨胀）。
4. **加入统计/诊断**：`window.__matStats`（loadScene 重置、就绪时打印 `[材质统计]`）；`diagTextures()` 一次性深度诊断（首个材质打印 propToID、`sv._data` 全部 key→类型、Texture-like 值的 image 路径）。

### 实测统计（用户运行日志）

```
[材质统计] mats=175 null=0 albedoCol=175 albedoTex=0 normalTex=0 aoTex=0
metalTex=0 emissiveTex=0 metallic=89 smoothness=161 emissiveCol=71 tiling=175 alphaBlend=12
```

结论：
- ✅ 颜色 / 标量 / 透明 / tiling 全部读到了（`albedoCol=175`、`emissiveCol=71`、`alphaBlend=12` 等）
- ❌ 5 种贴图全为 0（`albedoTex/normalTex/aoTex/metalTex/emissiveTex`）

## 四、深度诊断证据（car_Plane 材质）

用户贴出的 `[tex-diag]` 日志（第一个材质 `car_Plane`，材质 `car_plane.lmat`，cfg 走 `Material` ctor）：

```
propToID(Pigment_Map)      = 247
propToID(Occlusion_Map)    = 248
propToID(Pigment_Color)    = 254
propToID(u_AlbedoTexture)  = 38
propToID(u_OcclusionTexture)= 40
propToID(TextureCube)      = 249

sv._data keys (22):
[17]..[33] number / [30][33] boolean
[34] Vector3
[36] Vector4
[37] Vector4
[38] Texture2D <TEXTURE?>
[244] UniformBufferObject
```

要点：

1. `sv._data` 是 `WebGLShaderData` 的 `{uniformId: value}` map（`getTexture(i) => this._data[i]`）。
2. `propertyNameToID` 是**全局按调用顺序分配**的（`WebGLEngine._propertyNameCounter++`，webgl_2D 3986 行）。
3. **`u_AlbedoTexture` id=38 与 `_data` 里现存 `Texture2D` 的 key=38 一致** → 说明 `getTexture()` 的调用路径是对的，id 对得上。
4. `carpaintURP` 的 `Pigment_Map/Occlusion_Map/TextureCube` 拿到的 id 是 247/248/249，但 `_data` 里**没有这些 key**（只有 17~38 和 244）→ 说明它们要么存在 `UniformBufferObject`（key 244）里，要么这个材质实例本就不带这些贴图。
5. 公开 getter 全是 `undefined`（`albedoColor/albedoTexture/diffuseColor/diffuseTexture`）。

## 五、待定位问题（下一步）

### 问题 1：`albedoTex=0` 的直接原因
`_data[38]` 明明是 `Texture2D`，但 `attachLayaTexture` 返回 false → 不计数。原因是 `lmatTextureSource(tex)` 解析不出 image。当前尝试的路径（都未命中）：

```js
(tex.bitmap && (tex.bitmap._source || tex.bitmap.image)) ||
(tex._bitmap && tex._bitmap._source) ||
tex._image || tex.source
```

**需要**：确认 Laya 3.2.1 `Texture2D` 类 image/bitmap 的**真实字段名**。
建议做法：在 `diagTextures` 里对 `_data[38]` 这个 Texture2D 打印 `Object.getOwnPropertyNames(v)`、原型属性名（递归若干层）、再往下两层的字段结构。

### 问题 2：carpaintURP 的 `Occlusion_Map`（`car_body_ao.jpg`）取不到
`propToID('Occlusion_Map')=248` 但 `_data` 无 248。需确认是存在 `UniformBufferObject`（`_data[244]`）内，还是需要用另一种方式（如读取 `lmat` 的 `_shaderValues` 原生 map、或 `_data` 遍历 + 反查）来取值。

### 参考：用户给的 `car_body_leida` 用例
- 节点 `car_body_leida` → MeshFilter `car_body_leida` → MeshRenderer materials `car_paint_DGL`
- `car_paint_DGL` 用 shader `carpaintURP`
- `Pigment_Color` = `#a1bfe1`（**已读到**，albedoCol 统计里）
- `Occlusion_Map` = `car_body_ao`（**未读到**，aoTex=0）

## 六、工作流与注意事项（踩坑记录）

1. 编辑工具不能直接写 `D:\\com.zeekrlife.mobile\\...`。必须：
   - `Copy-Item <原文件> laya2gltf_edit.html` 复制到工作区
   - 编辑 `laya2gltf_edit.html`
   - `Copy-Item laya2gltf_edit.html <原文件> -Force` 写回
2. `single_find_and_replace` **对含中文的行不一定生效**（报告成功但没改）。含中文的替换用 python 脚本做。
3. 上一轮曾因连续多段 `single_find_and_replace` 错位把文件改坏（`convertMaterial` 函数体、`buildGLB` 的 json 构造被截断），导致浏览器等价于跑旧逻辑 → 已从 `.bak4`（v18.8 原始干净版，49146 字节）为基**干净重做**全部改动。
4. 备份文件都在 prod 目录：`laya2gltf.html.bak`(36831) / `.bak2`(44288) / `.bak3`(46623) / `.bak4`(49146)。
5. PowerShell 是 5.x：不支持 `&&`，要分步执行；`python -c` 里嵌套引号易被 PowerShell 破坏，建议写临时 `.py` 文件执行。
6. JS 语法校验：`esprima` 包 ES5 版解析不了顶层 await，要用 `(async function(){ <module js> })` 包裹后再 `esprima.parseScript(...)` 校验。
7. 工作区临时文件使用后**要清理**（`laya2gltf_edit.html`、`tmp_*.py` 等）。

## 七、关键文件位置

- 工具（已改）：`D:\\com.zeekrlife.mobile\\files\\laya3D\\prod\\laya2gltf.html`（v19.0）
- 原始干净备份：`D:\\com.zeekrlife.mobile\\files\\laya3D\\prod\\laya2gltf.html.bak4`（v18.8）
- 资源目录：`D:\\com.zeekrlife.mobile\\files\\laya3D\\prod\\resources\\car\\001\\`
  - `001fab\\001_WG.lh` / `001_INS.lh` / `001_Tire_*.lh`
  - `001mat\\*.lmat`、`001img\\`
  - `shader\\carpaintURP@0.shader` 等 shader 定义
- Laya 引擎代码：
  - `prod\\libs\\laya.core_*.js`（Material/Shader3D 定义，约 10 万行）
  - `prod\\libs\\laya.d3_*.js`
  - `prod\\libs\\laya.webgl_2D_*.js`（`WebGLShaderData` 在 4451 行、`WebGLEngine.propertyNameToID` 在 3986 行）
- 用户浏览器端运行流程：`cd prod; python -m http.server 8765` → `http://localhost:8765/laya2gltf.html` → 加载场景 → 导出 GLB

## 八、下一步清单

1. 在 `diagTextures` 里对 `_data[38]` 那个 `Texture2D` 打印全部自有属性 + 原型属性名（+ 下层字段），确认 image 存在哪个字段。
2. 打印 `sv._data[244]`（UniformBufferObject）内部字段，确认 carpaintURP 的 `Occlusion_Map`（以及 `Pigment_Map`/`TextureCube`）是否在其中。
3. 按真实字段修正 `lmatTextureSource`（以及必要时 `lmatTextureByPropName` 的取值路径）。
4. 重新导出 001 WG+INS+Tire，确认 `[材质统计]` 里 `albedoTex/normalTex/aoTex` 非 0，并检查导出的 GLB 材质细节。
5. 如 7X 也有问题，按同流程验证 `7X\\7Xfab`。

## 九、2026-12-20：v20.0 完成——贴图导出成功

### 9.1 根因（已确认）

* Laya 3.2.1 的 `Texture2D` 上传 GPU 后**不保留源图**：`BaseTexture._getSource()`
  返回的是 `this._texture.resource`，而 `_texture` 是 `WebGLInternalTex`，其
  `resource` 来自 `gl.createTexture()`（WebGLTexture 句柄）。`bitmap` / `_bitmap` /
  `_image` / `source` 这些字段在引擎源码中不存在，所以旧 `lmatTextureSource()`
  永远拿不到 HTMLImageElement —— 这不是字段名猜错，而是运行时对象里就没有源图。
* 转换页没有预加载 `resources/car/shader/*.shader`，运行时报
  `unknown shaderName: carpaintURP / ShaderTest`；这些自定义 shader 的 uniform
  （例如 `Occlusion_Map`）也不会进入 `sv._data`，无法靠运行时材质对象取值。

### 9.2 方案：直接读 `.lmat` JSON

每个 `.lmat` 都是 JSON，`props.textures` 里直接列出
`{path, name, constructParams, propertyParams}`。v20 在 `convertMaterial()` 之后
异步执行 `attachLmatJsonTextures()`：

* 以 `lmat.url` 为基准解析贴图相对路径，`fetch()` 原始图片文件，**直接嵌入原始
  JPEG/PNG 字节**（不经过 canvas→PNG 重编码，不膨胀、不失真）。
* 名称映射：`u_AlbedoTexture`→`baseColorTexture`；`u_OcclusionTexture` /
  `Occlusion_Map`→`occlusionTexture`；`u_NormalTexture`→`normalTexture`；
  `u_MetallicGlossTexture`→`metallicRoughnessTexture`；`u_EmissionTexture`→
  `emissiveTexture`；`Pigment_Map`（白图乘色贴图）若存在则 `keepBaseColor`
  保留 `Pigment_Color` factor。
* `TextureCube`（.hdr 环境立方图）和 .ktx 跳过。JSON 引用但 dump 中缺失的
  `internal/WhiteTexture.png`（1x1 白图，乘色无影响）与
  `resources/car/001/001img/Other/Hdr001.hdr` 跳过，不阻塞导出。
* 贴图按源 URL 去重（同图多材质只嵌一次）；材质仍按 `lmatRef` 去重。
* 无 `TEXCOORD_0` 的 mesh 使用去贴图的材质变体（同一个 lmat 另建
  `noUV|...` key），否则 glTF validator 报 `MESH_PRIMITIVE_TOO_FEW_TEXCOORDS`
  （本次只有 `Cube001_geo` 一个，且 viewer 本来就隐藏它）。

### 9.3 实际导出参数（001 与 viewer 对齐）

* 页面 `laya2gltf.html` → 主路径 `resources/car/001/001fab/001_WG.lh`。
* 附加 prefab：`resources/car/001/001fab/001_INS.lh,resources/car/001/001fab/001_Tire_guangren.lh`
  （与旧版 `www/model/zeekr_001/zeekr_001.glb` 的 `001_INS` +
  `001_Tire_guangren` 结构一致，不是默认输入框里的 xingnengban）。
* **取消勾选「翻转 Z 轴」**：viewer 的 `DOOR_SIGN` 注释写明它使用 noflip 版 GLB
  （`不勾 flipZ 导出的 GLB 需要取反`）。不勾选时节点名与 382 个节点的
  translation/rotation/scale 与旧 GLB **完全一致**；勾选会让 Z 位置取反，破坏朝向。
* 保持勾选「包含贴图」。

### 9.4 结果（2026-12-20）

* 产物：`www/model/zeekr_001/zeekr_001.glb`，**9,584,448 bytes**（9.1 MiB），
  `asset.generator = laya2gltf-v20`；节点 **382**、mesh **175**、材质 **35**
  （旧版每个 mesh 一份共 175，v20 按 lmatRef 去重）、images/textures **12**、
  accessors **625**。
* `[材质统计] mats=175 albedoCol=175 albedoTex=23 aoTex=45 metallic=89 smoothness=161 emissiveCol=71 tiling=175 alphaBlend=12`。
  GLB 内最终 texture 引用：`baseColorTexture` 12、`occlusionTexture` 3；
  12 个图片 = 1024²/2048²/512² 的 PNG/JPEG（含 1024×1024 的 AO 贴图）。
* 与旧 GLB 对比：382 个节点名 & 变换一致；625 个 accessor 与 625 个原几何
  bufferView 数据逐字节一致；新增 12 个 image bufferView（共 637）。
  `node --check` 风格的语法检查通过后重新导出；无任何 Node/JS 异常。
* **Khronos glTF Validator 2.0.0-dev.3.10**：`0 errors`、`0 warnings`，
  36 infos（35 个 `UNUSED_OBJECT TEXCOORD_0` + 1 个 `NODE_EMPTY`，旧模型已有）。
* 在真实 `www/model/zeekr_001/index.html` 中用 GLTFLoader 加载并截图：无
  `glbError`、无缺件；与旧版对比，大灯（日行灯纹理）、尾灯/门把手等部位出现
  原贴图细节，车身姿态/颜色（viewer 重涂龙血红）一致。旧/新截图留档在
  `tools/laya2gltf_work/out/001_viewer_old_no_textures.png` 与
  `001_viewer_new_v20.png`，同目录还有 Khronos 校验报告 JSON 和完整导出日志
  （`tools/` 已被 `.gitignore` 忽略）。
* 源模型本身只有 albedo + AO 两类贴图，因此 `normalTex/metalTex/emissiveTex=0`
  属正常。

### 9.5 本次新增的自动化/测试工具

* `tools/laya2gltf_work/runner.mjs`：Node 24 + CDP 驱动无头 Edge（`--cdp 9333`，
  Edge 需在 DSH 沙箱外启动，因为沙箱内 Chromium 的 mojo 管道被拒），自动加载
  主+附加 prefab、设置 `flipZ/withTex`、打印 `[材质统计]`、下载导出 GLB。
  默认自己 spawn Edge（需要非受限环境）；`--html-file` 可服务工作区里改过的
  `laya2gltf_dev.html`，`--no-flip` 对应不勾翻转 Z。
* `tools/laya2gltf_work/viewer_shot.mjs`：挂到同一 Edge，为
  `www/model/zeekr_001/index.html` 截图（用于视觉对比）。
* 项目根目录 `tests/`：29 个标准库 `unittest` 测试（`py -3.12 -m unittest
  discover -s tests -t .`），覆盖车型 profile、`ZeekrCar` 遥测字段映射、
  `Controller.update()` 的 401 重登重试语义、HTTP 状态→异常映射、
  `redact_sensitive()`。纯测试环境无 aiohttp/pycryptodome 时用
  `tests/_deps.py` 的最小占位模块，不影响真实 HA 运行。
* 最新转换器副本：`tools/laya2gltf_work/laya2gltf.html`（v20.0）；极氪 prod
  目录中已同步覆盖（旧 v19 备份为 `laya2gltf.html.bak5`）。

### 9.6 仍未做 / 边界

1. `carpaintURP` / `ShaderTest` 等自定义 shader 未预加载，车漆只取
   `Pigment_Color` + AO 贴图，清漆/金属反射/高光近似未还原；viewer 的
   `restyle001Material()` 仍会按 mesh 名重涂颜色并有意清掉部分 `map`。
2. HDR 环境立方图缺失（`Hdr001.hdr` 404），无环境反射贴图；WhiteTexture 白图
   缺失已按“乘白无影响”跳过。
3. 7X：现有 `www/model/zeekr_7x/zeekr_7x.glb` 是 `Sketchfab-16.65.0` 生成的
   另一套模型（`Sketchfab_model` 根、含 4 textures / 30 materials、节点命名
   `20inch*` 等与 Laya raw 不同），不能用本次 001 的 raw `.lh` 导出流程直接
   替换；若要用 Laya raw 重建 7X，需要单独对照 7X viewer 的节点名/变体逻辑。
4. 颜色空间沿用 v19 既有逻辑（`sv.getColor()` 的 gamma 值当 linear
   baseColorFactor 写出），本次未改，避免扩大改动面。
"

## 十、2026-12-20：v21 材质保真（参考 http://localhost:8899/）

> 用户反馈：v20 虽然嵌了贴图，但“材质明显缺失”，正常外观参考本地 8899 的 LayaAir 构建。
> 已完成 v21：默认 viewer 使用 GLB 内的原始材质，旧的“龙血红”重涂降级为 `?restyle=1`。

### 10.1 v20 看起来“材质缺失”的原因（全部确认）

1. **Viewer 无条件重涂**：`restyle001Material()` 在主模型和任一 extra 上无条件执行，把车身/车门等漆面改成 `#e01e37`，玻璃/轮胎/轮毂/内饰改成硬编码色，并清空部分 `map`。参考页是 Laya 原材质，浅蓝灰车漆（`Pigment_Color #a1bfe1`）。
2. **车漆色被运行时 getter 覆盖**：旧代码 `lmat.albedoColor || lmat.diffuseColor` 先跑，`carpaintURP` 材质的 `albedoColor` getter 返回 PBRMaterial 默认白色；`Pigment_Color` 的 JSON 值根本没进 GLB（v20 的漆面 factor 是 `[1,1,1,1]`）。
3. **未启用的自发光被写出**：`PBRShader.shader` 只有 define `EMISSION` 时才用 `u_EmissionColor`；001 的 lmat `defines` 全都没有 `EMISSION`，v20 却给 `deng`/`jinshu_tongyong` 等 6 个材质写了 `emissiveFactor=[1,1,1]`。
4. **alpha 规则错**：v20 按颜色 alpha<1 决定 BLEND（12 个材质），但 Laya 的玻璃/灯罩有一些 `s_Blend=0` + alpha<1（如 `qiandadeng_glass` alpha=.325）；必须继续把这类 alpha 当透明，否则会遮住灯组内部。反过来 `s_Blend=1` 必须透明。
5. **车漆 AO 过度压暗**：`carpaintURP` 的 `Occlusion_Map`（`car_body_ao.jpg`）按 glTF `occlusionTexture` strength=1 绑定后，车身出现大片烘焙暗块；参考页 Laya 车漆渲染是均匀浅蓝灰。v21 跳过 carpaintURP 的 `Occlusion_Map`，只保留 PBR `u_OcclusionTexture`（轮胎 AO）。
6. **门板 windings/负缩放导致缺面**：去掉 restyle 后，`*_door_*` 面板因三角形绕序在 Three FrontSide 下被剔除，看起来门是透明/缺的。v21 在 GLB 内统一 `doubleSided: true`（与旧 restyle 的 DoubleSide 兜底一致）。
7. **颜色空间**：v20 把 Laya 的 sRGB 颜色数值直接当 linear 写 `baseColorFactor`，颜色偏差；v21 逐通道 sRGB→linear。

### 10.2 v21 材质映射（最终）

| Laya type | 颜色 | 金属度/粗糙度 | 其他 |
|---|---|---|---|
| `PBR` / `ShaderTest` | JSON `u_AlbedoColor` sRGB→linear | `u_Metallic`；`1-u_Smoothness` | 仅 `defines` 含 `EMISSION` 时导出 emissive；`ShaderTest` 的 `u_ClearCoatFactor>0` → `KHR_materials_clearcoat` |
| `Unlit` | JSON `u_AlbedoColor` | 0 / 1 | `KHR_materials_unlit` |
| `carpaintURP` | JSON `Pigment_Color` sRGB→linear | 按 `Light`/`Reflect_Light` 近似（见下）；贴图 `Pigment_Map` 若真实存在则乘色 | `KHR_materials_clearcoat`；**不导出** `Occlusion_Map`（见 10.1-5） |
| 全部 | baseColorFactor 保留颜色因子（不再因有贴图置白） | — | `alphaMode=BLEND` 当 `s_Blend==1 || alpha<0.999`；所有材质 `doubleSided:true` |

`carpaintURP` 初值：`Light==true` → metal .5/rough .34、clearcoat .8/.08；`Reflect_Light==true`（黑磨砂）→ .05/.5；其余金属类 → .85/.3、clearcoat .3/.15。
`Unlit` 共 5 个、`KHR_materials_clearcoat` 共 8 个、BLEND 5 个唯一材质（12 个 mesh 引用）。

### 10.3 Viewer 最终参数（`www/model/zeekr_001/index.html`）

* `const RESTYLE = params.get("restyle") === "1";` — 默认不调用 `restyle001Material()`；加 `?restyle=1` 仍可看旧的红色方案。
* `mountScene()` 中加入合成天空 **PMREM 环境贴图** `buildSkyEnvironment(renderer)`（512×256 equirect：天蓝→亮白地平线→地灰蓝 + 柔和亮斑），`scene.environmentIntensity=0.25`；仅用于环境反射，不设置 `scene.background`（保留原来的浅灰 CSS 背景）。
* 灯光/曝光为配合原厂浅色漆改为柔和均匀：Hemi 1.2；key .8；rim .4；softFront .2；softBack .2；top .5；`toneMappingExposure=1.0`（ACES 不变）。
* `tuneImportedMaterials(root)`（默认加载时对主模型/extra 执行一次，不覆盖颜色/贴图，只做渲染校准）：
  * `MeshPhysicalMaterial && clearcoat>0.5`（车漆）：metalness .04、roughness .55、clearcoat .18、clearcoatRoughness .25、envMapIntensity .5；
  * `transparent`（玻璃/透明罩）：metalness 0、roughness .35、envMapIntensity .2、opacity +0.04（上限 1）；
  * 深色 PBR（linear r<.05、metal<.3、rough<.2）：roughness 提到 .35（防止黑塑料/轮毂内件在 Three 中变镜面反天光）；
  * 全部材质 `side = THREE.DoubleSide`。
  * 若 `RESTYLE=1`，随后仍走旧 `restyle001Material()`（先 tune 再 restyle）。

### 10.4 最终产物与校验

* `www/model/zeekr_001/zeekr_001.glb`：**9,345,696 bytes**，`generator: laya2gltf-v21`；
  382 nodes、175 meshes、625 accessors、**35 materials**、**11 images / 11 textures**（去掉了仅用于 carpaint AO 的 `car_body_ao.jpg`）、636 bufferViews。
  `extensionsUsed = [KHR_materials_unlit, KHR_materials_clearcoat]`。
  材质引用：baseColorTexture 12 处、occlusionTexture 1 处（轮胎 AO）、BLEND 5 个唯一材质、doubleSided 35/35。
* 导出统计：`mats=175 albedoCol=175 albedoTex=23 aoTex=2 normalTex=0 metalTex=0 emissiveTex=0 metallic=89 smoothness=161 emissiveCol=71 tiling=175 alphaBlend=12`（`emissiveCol` 是旧同步统计，不代表实际导出；实际 emissive 全部为 0，emission 未启用）。
* 与 v20 对比：382 节点名与 translation/rotation/scale **完全一致**；625 个 accessor 数量/几何数据一致；v20 的 637 个 bufferView 中只有 1 个（image `car_body_ao.jpg`）不再存在，其余 636 个字节一致（含 12 个 baseColor 图）。
* **Khronos glTF Validator 2.0.0-dev.3.10：0 errors、0 warnings**、78 infos（77×UNUSED_OBJECT TEXCOORD_0 + 1×NODE_EMPTY；均为旧模型已有类别）。
* 导出参数仍是 `001_WG.lh` + `001_INS.lh, 001_Tire_guangren.lh`，**不勾选“翻转 Z 轴”**，v21.0 HTML。

### 10.5 视觉验证（无头 Edge，同一 1280×900 视口）

* 参考页（localhost:8899）截图：`tools/laya2gltf_work/out/001_reference_laya_front.png`（前左 3/4）与 `001_reference_laya_side.png`（自动旋转后的侧面）。浅蓝灰车漆、深色玻璃、黑银轮辐、带透镜细节的大灯、尾灯 "ZEEKR" 条纹。
* v21 默认 viewer：`001_viewer_v21_default.png`（`?ry=180` 的尾部为 `001_viewer_v21_rear.png`）——车身为浅蓝灰原漆（不再红），大灯灯组纹理/透镜、尾灯 ZEEKR 细节、深色玻璃、黑银轮毂、内饰均可见；`window.__glbError=null`、无缺件；`?restyle=1` 的旧红车为 `001_viewer_v21_restyle.png`。
* 对比结论：颜色/关键材质已对齐参考页；仍有下列差异（可接受/后续）。

### 10.6 v21 仍存在差异 / 未做

1. 参考页蓝色天空/云层、蓝灰地面没复刻（viewer 保留原浅灰 CSS 背景/地面）；如需要可另做背景/ sky dome 任务。
2. `carpaintURP` 的清漆/反射仍是 PBR+clearcoat 近似，不是原 shader 逐像素；viewer 的 `tuneImportedMaterials` 参数是视觉调校结果，不是 GLB 唯一语义（GLB 本身保留 .5/.34/.8 初值）。
3. 7X 仍未改（仍是 Sketchfab 模型）；本轮所有改动只针对 001。
4. 转换器工具 `tools/laya2gltf_work/laya2gltf.html` 已同步极氪 prod（旧 v20 为 `laya2gltf.html.bak6`）；此前 v19/v20 备份保留。

## 十一、2026-12-20：v22 按 001 订单配置选择模块

> 需求：按具体订单配置导出 2021–2023 款 001：①9 种车漆 ②6 种轮毂 ③撞色车顶是/否 ④5 种内饰。
> 设计依据：本地官方配置 `prod/json/config_07b259…json` 的 `DataList["001"]` + `ActionList["waiguan001","ins001","load001"]`。
> 详细设计/计划：`docs/superpowers/2026-12-20.md#001-order-config-export-design`、`docs/superpowers/2026-12-20.md#001-order-config-export-plan`。

### 11.1 配置映射（工具内嵌常量）

* 车漆（`car_paint_<id>.lmat`）：电光蓝 DGL、星辰红 Hong、极境蓝 JJL、极夜黑 JYH、极昼白 JZB、镭射灰 LSH、猎装绿 LV、驭光橙 YGC、极光紫 ZI。
* 轮毂（`001_Tire_*.lh`）：19寸轮毂 `001_Tire_19`、21寸弧光幻影 `001_Tire_huanying`、空气涡流 `001_Tire_wolun`、多幅射线 `001_Tire_shexian`、22寸能量光刃 `001_Tire_guangren`、多幅运动锻造 `001_Tire_xingnengban`。
  * 备注：实际文件是 `001_Tire_19.lh`（不是 `_9.lh`）。
* 撞色车顶：否 = 官方 `electricList` Z001S001（4 个 xingnengban 饰条→`_kebianjinshu1`，10 个金属件→`_kebianjinshu`，8 个顶/门/尾可着色件→所选车漆）；是 = Z001S003/Z001S011（上述 22 个对象全部→`heise_tongyong` 黑色 PBR）。
* 内饰（覆盖四个 Unlit 材质的 `u_AlbedoTexture`）：
  * 氮蓝：danlan_chair/door/inner_2023.jpg + car_anquandai_lan_2023.jpg
  * 铂灰：bohui_*_2023.jpg + car_anquandai_lv_2023.jpg
  * 碳黑：tanhei_*_2023.jpg + car_anquandai_hei_2023.jpg
  * 钛棕：taizong_*_2023.jpg + car_anquandai_hong_2023.jpg
  * 灰橙：huicheng_*_2023.jpg + car_anquandai_cheng_2023.jpg
  * 非灰橙隐藏 `seat_sport_button`、`seat_sport_stripe` 两个节点；灰橙显示它们（官方 `ins001` 首条 HideAndShow）。
* 默认值按官方 `defaultCodes`（`Z001C004,Z001L001,Z001H006,Z001PC005,Z001S001`）：**电光蓝 DGL / 碳黑 tanhei / 22寸能量光刃 guangren / 撞色车顶 否**。

### 11.2 工具实现（`laya2gltf.html` v22.0）

* UI 加 `#orderConfigRow`：`orderPaint` 9 选项、`orderWheel` 6 选项、`orderContrastRoof` checkbox、`orderInterior` 5 选项；`#path` 为 `resources/car/001/001fab/001_WG.lh` 时启用，否则不生效（7X 等保持旧行为）。
* `getOrderConfig()` → `activeOrderConfig`；`loadScene()` 里若激活则把 `extraPath` 覆盖为 `001_INS.lh,<所选 001_Tire_*.lh>`，并输出 `[order] 车漆=… 轮毂=… 撞色车顶=… 内饰=…` 日志。
* 材质覆盖：`orderMaterialOverride(meshName)` 按官方目标名（43 个 paint targets、4+10 trim metal、22 个 contrast black）返回目标 lmat id；`convertMaterial()` 用虚拟 source `{url:"resources/car/001/001mat/<id>.lmat"}` 走 v21 的 `attachLmatJsonTextures`，设置 `m.userData.materialKey="order:<id>"` 供 `addMaterial` 去重。
* 内饰：`applyOrderInteriorTextureOverride(data, matUrl)` 把 `car_chair/car_door/car_inner2/car_anquandai` 的 `u_AlbedoTexture` 路径替换为所选图片；每次 `loadScene` 重置 lmat json/image 缓存，切换配置后重载不会复用旧贴图。
* `applyOrderNodeVisibility(root)` 在 `walk()` 之后物理删除非灰橙内饰的 `seat_sport_button`/`seat_sport_stripe` 节点。
* GLB `asset.extras.zeekrOrder` 写入：`{paint,paintLabel,paintLmat,wheel,wheelLabel,wheelPrefab,contrastRoof,interior,interiorLabel}`；`generator: laya2gltf-v22`。
* `runner.mjs` 增加 `--paint --wheel --roof --interior` 参数（在 `loadScene()` 前设置页面 select/checkbox）。

### 11.3 校验结果

* **默认配置导出**（DGL / guangren / roof=false / tanhei）：`out/zeekr_001_v22_default.glb` → 已安装为 `www/model/zeekr_001/zeekr_001.glb`，**9,290,080 bytes**，generator `laya2gltf-v22`，节点 **378**（比 v21 少 4 个节点 = 被隐藏的 seat_sport_button/stripe 各父子两个）、mesh 173、materials 35、images/textures 11；`seat_sport_*` 不存在；32 个 guangren 轮辐相关节点存在。
  * 42 个 paint targets 使用 DGL 的 linear factor `[0.355,0.52,0.756]`；第 43 个 `car_body_metal` 按 S001 用 `_kebianjinshu` 金属（符合官方）。
  * 内饰嵌入图片与 tanhei 四文件原始字节 SHA256 全部匹配；`extras.zeekrOrder` 正确。
  * Khronos Validator：**0 errors / 0 warnings / 78 infos**。
* **非默认变体**（Hong 星辰红 / huanying 21寸弧光幻影 / roof=true / huicheng 灰橙）：`out/zeekr_001_v22_variant.glb`（留档 `tools/laya2gltf_work/out/zeekr_001_v22_variant_example_Hong_huanying_roofyes_huicheng.glb`），**9,218,292 bytes**，节点 366、mesh 167、materials 35、images/textures 11。
  * 车漆 factor `[0.7631,0.0005,0.0005]`（Hong 的 sRGB→linear）；30 个 paint targets 用 Hong；其余 8 个（car_body_metal + 7 个）按 S003 为黑顶/黑色饰件；22/22 contrast targets 均为 `heise_tongyong`（linear≈0.012，无贴图）。
  * 无任何 guangreng 节点；出现 `001_Tire_huanying` 等 huanying 节点；`seat_sport_button/stripe` 4 个节点存在；内饰四图原始 hash 与 huicheng 文件匹配；extras 正确。
  * Khronos Validator：**0 errors / 0 warnings / 74 infos**。
* 视觉：`001_viewer_v22_default.png`（默认蓝色车、黑银 guangren 轮毂、无灰橙运动饰条）；`001_viewer_v22_variant.png`（红色车漆、21寸幻影轮毂、黑色车顶/窗框、灰橙内饰）；viewer 均 `glbError=null`、无缺件。
* 29 个 unittest 仍通过（运行 `py -3.12 -m unittest discover -s tests -t .`）。

### 11.4 v22 限制 / 后续

1. 轮毂只切换 `001_Tire_*.lh` prefab；官方 `hubList` 对 H004/H005/H008/H009 等附带的刹车盘/红色卡钳显示与材质切换（`shachepan_dipei/gaopei`）未逐项实现——viewer 原有 `hub_shachepan*` 隐藏规则保留。
2. 撞色车顶只分 S001（否） vs S003/S011（是，22 项统一黑）；官方 `electicList` 的 S002（仅金属件黑）和按具体 code 的细分未单独做选项（当前需求只要 是/否）。
3. 默认配置使用官方 `defaultCodes`，不等于某一辆真实车的实际订单；页面上可切换任意 9×6×2×5=540 组合后重新导出。
4. 7X、viewer JS、HA 运行时未改；`www/model/zeekr_001/index.html` 仍为 v21 的材质/tune 逻辑。

## 十二、2026-12-20：001 Viewer 对齐 App 默认场景（角度 / 光照 / 背景）

> 用户提供了 App「爱车」页截图（1380×3036）：前左 3/4 视角、柔和日光、淡蓝灰的雪山/冰湖雾面背景，要求按此调整 viewer 默认场景。

### 12.1 素材与依据

* 确认 App 背景素材就在本机：`D:\com.zeekrlife.mobile\files\laya3D\prod\assets\loading\bg.png`（1062×2124 PNG，淡蓝天空+远山+冰湖，与截图一致）。
* 复制生成 Web 版：`www/model/zeekr_001/scene_bg.webp`（1062×2124，RGB，WebP quality 88，33,822 bytes；由原 `bg.png` 转成，不是截图裁剪）。
* 官方 `MotionList["001"]`：`rotationYAxis=229.2429, targetPos=0,0.58,-0.18`；据此把默认相机方位从旧 221.5° 调到 229.24°。
* App 截图裁剪参考：`tools/laya2gltf_work/out/app_reference_car_crop.jpg`（另 `app_reference_wheel_crop.jpg`）。

### 12.2 修改（仅 `www/model/zeekr_001/index.html` + 新背景图）

* CSS：`html,body` 背景改为 `#dbe7f0 url("./scene_bg.webp") center 22% / cover no-repeat`；`#backdrop{display:none!important}` 去掉原来的底部白色渐变/阴影遮罩。
* 场景构成：`mountScene()` 不再调用 `buildGround()`（不再画浅灰圆盘和网格，避免遮住背景）；`buildContactShadowOverlay()` 保留但 opacity 0.42→0.30；`buildSkyEnvironment()`（PMREM 合成天空环境）继续保留作金属/清漆反射。
* 默认相机：`displayCameraFor` default 改为 `{x:-5.257, y:2.2, z:-4.531}`（相对 target `(0,0.78,0)`：水平半径 6.94、方位≈229.24°）；非 `displayMode` 时再把 camera 与 controls.target 同时平移 `(+0.20, 0, -0.23)`，让车在 1280×900 画面居中并避开左下 chips（最终有效 camera≈`(-5.057,2.2,-4.761)`，target≈`(0.2,0.78,-0.23)`）。
* 灯光/曝光：经对比沿用 v21 最终值（Hemi 1.2 / key 0.8 / rim 0.4 / softFront 0.2 / softBack 0.2 / top 0.5 / exposure 1.0 / envIntensity 0.25；ACES 不变）已与 App 柔和日光接近，未再改数值。
* `display=door_open` 等展示模式仍使用各自原相机；`?restyle=1` 旧红车材质模式仍可用。

### 12.3 验证（无头 Edge 1280×900）

* 默认 v22 蓝车 + 新场景：`tools/laya2gltf_work/out/001_viewer_app_scene_default.png` — 背景的雪山/冰湖与原图一致、无白色地面/网格；车居中，前左 3/4 比 v21 更侧，左下 chips 不再遮挡车身；`glbError=null`、无缺件、无 console exception。
* 红色变体 GLB（Hong/撞色车顶/huanying/灰橙）新场景：`001_viewer_app_scene_red_variant.png` — 红车、黑顶、柔和背景，与 App 截图观感接近；红漆像素均值与 App 截图统计接近（均值约 `[155,36,45]` vs App `[166,35,53]`）。
* `display=door_open` 冒烟：`001_viewer_app_scene_door_open.png`，仍走原展示相机/开门动画，无错。
* `?restyle=1` 冒烟：仍能加载旧龙血红模式，无错。
* 29 个 unittest 通过；`zeekr_001.glb` 与转换器未改（仍为 v22 默认 DGL/tanhei/guangren/no contrast）。

### 12.4 注意 / 限制

1. 背景是 2D 官方图，OrbitControls 拖拽/缩放时背景不随视角移动（App 同样为固定背景层）；`center 22% / cover` 在桌面/手机纵横比不同时远山高度会略有差异。
2. 动态水面反射/真实地面接触阴影不在此任务范围；目前只有调淡的贴图圆椭圆接触影。
3. 用户截图中车辆外观是 **星辰红 + 撞色车顶 + 22寸能量光刃**（与当前默认 GLB 的电光蓝/无撞色不同）；该截图仅按「场景参考」处理，没有擅自改默认订单。若需把默认导出也切到截图外观，请确认内饰（氮蓝/铂灰/碳黑/钛棕/灰橙）即可重导出。
4. 相关设计与计划：`docs/superpowers/2026-12-20.md#001-app-default-scene-design`、`docs/superpowers/2026-12-20.md#001-app-default-scene-plan`。

## 十三、2026-12-21：v23 修复 Laya UV 方向（前/后牌照框与图集贴图错位）

> 用户反馈「继续查看细节，前后拍照框位置贴图错误」。放大截图确认前牌区域显示的是 `car.jpg` 图集中的灰黑竖条，不是 `ZEEKR 001`；后牌/尾灯同样错位。

### 13.1 根因

* **Laya UV 原点在左下，glTF/Three 的 V=0 在贴图顶部**。v22 导出器把 Laya 的 `TEXCOORD_0` 原样写入 GLB，所有带贴图部件 V 方向采样错位；`car.jpg` 图集里的 `ZEEKR 001` 文字位于图集底部（v≈0.77..0.98），而后牌 `cheshen_weideng_map_c_geo` UV v=0.016..0.231、前脸 `qiandadeng_map_c_geo` v=0.006..0.57，采样不到文字区域。
* 诊断验证：在临时 viewer 中把所有 mesh 的 `uv.y = 1 - uv.y` 后，前/后牌照都显示正确 `ZEEKR 001`，尾灯 `ZEEKR` 图案正确（临时截图 `shot_uv_flip_test.png`、`shot_uv_flip_rear.png`，未入交付）。

### 13.2 修改

* `tools/laya2gltf_work/laya2gltf.html`（同步 prod，旧 v22 备份为 `laya2gltf.html.bak8`）：
  * `buildNode` 写 `TEXCOORD_0` 时复制 `uv.array` 到 `Float32Array`，对奇数索引 `v` 做 `v' = 1 - v`，不修改 Laya 原几何数组；
  * 版本升为 **v23.0**，`asset.generator = laya2gltf-v23`；标题/日志同步 v23。
* 用 v23 重新导出默认订单（DGL 电光蓝 / tanhei 碳黑 / guangren 22寸 / 撞色车顶否）并覆盖 `www/model/zeekr_001/zeekr_001.glb`。
* viewer/订单映射/场景背景/相机/7X/HA 运行时均未改。

### 13.3 校验结果

* v23 GLB：**9,290,080 bytes**，`generator: laya2gltf-v23`，378 节点、173 mesh、35 materials、11 images、617 accessors、628 bufferViews（与 v22 数量相同）。
* 与 v22 对照：节点名/transform/材质/贴图/索引/位置/法线全部相同（519 个非 UV accessor 0 差异）；**98 个 UV accessor 逐个验证满足 `v23.v = 1 - v22.v`、U 不变**（最大偏差 0）。
* UV 范围修正：后牌 `cheshen_weideng_map_c_geo` 由 v=0.016..0.231 → v=0.769..0.984；前脸 `qiandadeng_map_c_geo` 由 0.006..0.57 → 0.43..0.994（覆盖 `car.jpg` 底部牌照文字区域）。
* **Khronos glTF Validator：0 errors / 0 warnings / 78 infos**，generator `laya2gltf-v23`。
* 无头 Edge 1280×900 截图（默认场景）：
  * `tools/laya2gltf_work/out/001_viewer_v23_front.png` 与放大图 `001_viewer_v23_front_plate_crop.png`：前牌照显示 `ZEEKR 001`，不再灰黑竖条；前大灯细节正常。
  * `001_viewer_v23_rear.png` 与 `001_viewer_v23_rear_plate_crop.png`：后牌照 `ZEEKR 001`、尾灯 `ZEEKR` 图集纹理正确。
  * 错误对照：`001_viewer_v22_front_plate_wrong_crop.png`；`glbError=null`、无缺件、无 console exception。
* 29 个 unittest 通过；未提交 git。

### 13.4 限制

* 此修复影响所有带贴图的部件（应为更接近 App 的正确外观）；所有已导出旧 GLB 不再保留旧的「错误 UV」行为。
* 仍存在的既有差异：`Hdr001.hdr`/白图缺失、clearcoat 为 PBR 近似、2D 背景不随 orbit 移动；截图车辆的红车外观（星辰红+撞色车顶+能量光刃）仍未切为默认。

## 十四、2026-12-21：按实际订单导出（星辰红 / 22寸能量光刃 / 铂灰 / 撞色车顶）

> 用户确认实际订单：**星辰红车漆、22寸能量光刃轮毂、铂灰内饰、撞色车顶（是）**。此前默认仍是官方 defaultCodes（电光蓝/碳黑/无撞色），本次切为实际订单并重新导出。

### 14.1 修改

* `tools/laya2gltf_work/laya2gltf.html`（已同步 prod；prod 旧版 v23 备份为 `laya2gltf.html.bak9`）：
  * `#orderPaint` 默认 selected：`DGL` → **`Hong`（星辰红）**；
  * `#orderContrastRoof` 增加 `checked` → **撞色车顶（是）**；
  * `#orderInterior` 默认 selected：`tanhei` → **`bohui`（铂灰）**；
  * `#orderWheel` 保持 `guangren`（22寸能量光刃）；
  * `getOrderConfig()` 回退缺省从 DGL/tanhei 改为 Hong/bohui（轮毂仍 guangren）；顶部注释更新为实际订单，同时保留官方 defaultCodes 说明。
* 用 v23 导出器（UV V 翻转修正仍生效）重新导出：`--paint Hong --wheel guangren --roof 1 --interior bohui --no-flip`。
* `viewer`/背景/相机/订单映射逻辑/7X/HA 运行时未改。

### 14.2 默认值与导出结果

* 不带任何订单参数打开页面时 runner form state 实测：`{paint:"Hong", wheel:"guangren", roof:true, interior:"bohui"}`（默认已切到实际订单）。
* 导出 GLB：`tools/laya2gltf_work/out/zeekr_001_v23_order_Hong_guangren_roof_bohui.glb`，已复制覆盖 `www/model/zeekr_001/zeekr_001.glb`；**9,303,880 bytes**，SHA256 两者一致。
* `asset.generator = laya2gltf-v23`，`extras.zeekrOrder` = `{paint:"Hong", paintLabel:"星辰红", paintLmat:"car_paint_Hong", wheel:"guangren", wheelLabel:"22寸能量光刃", wheelPrefab:"001_Tire_guangren", contrastRoof:true, interior:"bohui", interiorLabel:"铂灰"}`。
* 结构：节点 **378**、mesh 173、materials 35、images/textures 11、accessors 617、bufferViews 628。
* 车漆：34 个未被车顶/饰条规则覆盖的 paint targets 全部使用 Hong（linear factor `[0.7631,0.0005,0.0005]`；对应材质共 34 个 mesh 引用）；DGL 车漆材质不存在；`car_body_metal` 等按撞色车顶=是 → 黑色饰条。
* 撞色车顶：22/22 contrast 对象（4+10+8）全部为 `heise_tongyong` 黑色材质（linear≈0.0123，无 baseColorTexture）。
* 轮毂：32 个 guangren 相关节点；无 huanying 节点；`已挂载 001_Tire_guangren.lh`。
* 内饰：嵌入图片 SHA256 包含 `bohui_chair_2023.jpg`、`bohui_door_2023.jpg`、`bohui_inner_2023.jpg`、`car_anquandai_lv_2023.jpg` 四张；tanhei 四张图不再存在；非灰橙 → `seat_sport_button`/`seat_sport_stripe` 无节点（已隐藏）。
* UV 仍为 v23 翻转范围：`cheshen_weideng_map_c_geo` v=0.769..0.984、`qiandadeng_map_c_geo` v=0.43..0.994（牌照文字正确）。
* **Khronos glTF Validator：0 errors / 0 warnings / 78 infos**（generator `laya2gltf-v23`，totalVertexCount 232484，totalTriangleCount 250017）。

### 14.3 视觉 / 回归

* 默认 viewer 场景（实际订单）：`tools/laya2gltf_work/out/001_viewer_v23_order_front.png` — 星辰红、撞色黑顶、22寸能量光刃（带红色嵌件）、前牌 `ZEEKR 001` 正确；与用户 App 截图外观/背景/角度一致。
* 后视 `001_viewer_v23_order_rear.png` — 后牌 `ZEEKR 001`、尾灯 `ZEEKR` 纹理正确。
* `display=door_open`：`001_viewer_v23_order_door_open.png` — 开门状态可看到铂灰内饰（浅灰座椅）。
* 牌照放大：`001_viewer_v23_order_front_plate_crop.png`、`001_viewer_v23_order_rear_plate_crop.png`；`glbError=null`、无缺件、无 console exception。
* 29 个 unittest 通过；未提交 git。out/ 里另存 validator 报告 `zeekr_001_v23_order.report.json`、导出日志 `export_v23_order.log`。

### 14.4 说明

* 现在页面默认 = 实际订单；若要导出官方 defaultCodes 示例（电光蓝/碳黑/无撞色），在页面改选 DGL、tanhei、取消勾选撞色车顶即可。
* 其它已知限制不变（刹车盘细节、`Hdr001.hdr` 缺失、2D 背景不随 orbit、clearcoat 近似等）。

## 十五、2026-12-21：v24 刹车盘恢复 + 卡钳选配

> 用户反馈「轮毂内的刹车盘缺失，另外刹车卡钳应该也做成选配项」。

### 15.1 根因 / 官方依据

* **不是资产缺失**：`001_WG.lh` 自带 5 组刹车部件（`hub_shachepan_dipei`、`hub_shachepan_gaopei001`、`gaopei002`、`gaopei_plastic`、`gaopei_plastic_red`），v23 GLB 里也全部有；但旧 viewer 有两处藏盘规则：
  * `loadOriginalModel()`：隐藏所有名字 `^hub_shachepan` 且不含 `_red` 的节点 → 只剩 `hub_shachepan_gaopei_plastic_red`；
  * `setupWheelVariant()`：`if (/_dipei/i.test(n)) o.visible = false` → 标准盘 `hub_shachepan_dipei` 也隐藏。
  所以轮毂后只剩橙红卡钳覆盖件，刹车盘完全看不到。
* 材质/对象事实：`gaopei001`=`car_shachekaqian_1`（灰金属卡钳）、`gaopei002`=`shachepan_gaopei`（打孔高性能盘）、`gaopei_plastic`=`car_black`（黑色内衬）、`gaopei_plastic_red`=`hub_red`（橙红卡钳覆盖件）、`dipei`=`shachepan_dipei`（未打孔标准盘，贴图含盘+卡钳）。
* 官方 `DataList["001"].hubList`：H001/H002/H003/H007 → 仅 `hub_shachepan_dipei`；H004/H005/H006 → `gaopei001,gaopei002,gaopei_plastic`，且 `gaopei002` MatChange→`shachepan_dipei`（灰卡钳/未打孔盘）；H008/H009 → `gaopei002,gaopei_plastic_red,gaopei_plastic`，`gaopei002`→`shachepan_gaopei`（橙红卡钳/打孔盘）。
* App 参考佐证：`app_reference_wheel_crop.jpg` 轮毂区域橙色像素 0；v23 实际订单截图轮毂内橙色≈305（残留 `_red`）→ 用户这台 guangren 应为官方灰/高性能组而非残留橙红。

### 15.2 修改（v24.0 / `laya2gltf-v24`）

* `tools/laya2gltf_work/laya2gltf.html`（已同步 prod；prod 旧 v23 备份 `.bak10`）：
  * UI 新增「刹车卡钳」下拉 `#orderCaliper`：`auto` 原厂（随轮毂，默认）、`gray` 高性能灰、`orange` 高性能橙红。
  * `ORDER_CALIPERS`、`getOrderConfig().caliperKey/caliper`、`getOrderBrakePlan()`：`auto` 按轮毂解析（guangren→gray、xingnengban→orange、其余→standard）。
  * `applyOrderNodeVisibility(root)`：先按非灰橙内饰隐藏 seat_sport，再**从 Three 根树删除不在 brakePlan.show 的 `hub_shachepan_*` group**（连同 `_geo`）。导出 GLB 只保留所选刹车部件。
  * `orderMaterialOverride()`：对 `hub_shachepan_gaopei002` 按 plan 返回 `shachepan_dipei`（gray）或 `shachepan_gaopei`（orange）；保留原有车漆/撞色规则。
  * 日志 `[order]` 与 GLB `extras.zeekrOrder` 增加 `caliper`、`caliperLabel`、`brakeStyle`。
  * **附带修复**：`buildGLB()` 的 JSON chunk padding 之前按 `jsonStr.length`（UTF-16 字符数）补空格，中文 extras 导致 UTF-8 字节长度不是 4 的倍数，Validator 报 `GLB_CHUNK_LENGTH_UNALIGNED`；现改为按 `TextEncoder().encode(jsonStr).length` 字节补到 4 的倍数。
* `runner.mjs`（同步 tools）：新增 `--caliper <auto|gray|orange>`，formState.order 带 caliper。
* `www/model/zeekr_001/index.html`：
  * 去掉 `^hub_shachepan`（非 `_red`）隐藏规则；只保留隐藏旧道具 `Cylinder002`/`Cube001`；
  * 删除 `if (/_dipei/i.test(n)) o.visible=false`。
  * v24 GLB 已按计划裁剪刹车节点，viewer 直接显示所有剩余刹车件。
* 页面默认其他订单保持上一轮实际订单：Hong / guangren / 撞色车顶是 / bohui / caliper=auto。无参数页面实测 formState：`{"paint":"Hong","wheel":"guangren","roof":true,"interior":"bohui","caliper":"auto"}`。

### 15.3 结果与校验

**默认 GLB（Hong / guangren / 撞色车顶是 / bohui / caliper=auto → brakeStyle=gray）**

* 已覆盖 `www/model/zeekr_001/zeekr_001.glb`；同文件留档 `tools/laya2gltf_work/out/zeekr_001_v24_order_gray.glb`，**9,063,420 bytes**；generator `laya2gltf-v24`。
* extras：paint=Hong、wheel=guangren、contrastRoof=true、interior=bohui、caliper=`auto`、caliperLabel=`原厂（随轮毂）`、brakeStyle=`gray`。
* 378−4=**374 节点**、171 mesh、33 materials、10 images、10 textures、610 accessors、620 bufferViews（相比 v23 少了未选中的 dipei 组 + 橙红组各 2 节点、2 mesh 和 hub_red/旧盘材质，expected）。
* 刹车节点仅保留 `hub_shachepan_gaopei001`（灰金属）、`hub_shachepan_gaopei002`（盘）、`hub_shachepan_gaopei_plastic`；不含 `hub_shachepan_dipei` / `gaopei_plastic_red`；`gaopei002_geo` 的 baseColorTexture 是 `22_brake_disc_map_c_weidakong.jpg`（未打孔盘，即官方 H006 的 `shachepan_dipei` 材质）。
* 其余订单结构正确：34 个无撞色/饰条覆盖的 paint targets 全 Hong；22/22 撞色对象 `heise_tongyong` 黑色；无 seat_sport 节点；32 个 guangren 相关节点；bohui 四张内饰图 hash 仍在；前后牌照 UV 仍为 v23 修正范围。
* **Khronos Validator：0 errors / 0 warnings / 78 infos**（totalVertexCount 226264，totalTriangleCount 244971，materialCount 33）。
* 默认 viewer 截图：`001_viewer_v24_gray_front.png` 与轮毂放大 `001_viewer_v24_gray_wheel_crop.png`：**轮毂内可见完整刹车盘**，轮毂内橙色像素=0（与 App 参考 0 一致；对比修复前 `001_viewer_v23_order_wheel_before.png` 无盘、橙色≈305）。后视 `..._gray_rear.png`、开门 `..._gray_door_open.png`（铂灰内饰仍显示）、`restyle=1` 冒烟正常，均 `glbError=null`、无缺件、无 console exception。

**橙红卡钳变体（同订单，caliper=orange → brakeStyle=orange）**

* `tools/laya2gltf_work/out/zeekr_001_v24_order_orange.glb`（留档，不覆盖默认）：**9,068,020 bytes**，generator v24，374 节点 / 171 mesh / 33 materials / 10 images。
* 刹车节点为 `gaopei002`+`gaopei_plastic_red`+`gaopei_plastic`；不含 `gaopei001`/`dipei`；`gaopei002` 使用 `22_brake_disc_map_c.jpg`（打孔盘）。
* Validator：**0 errors / 0 warnings / 78 infos**。
* 截图 `001_viewer_v24_orange_front.png`、轮毂放大 `001_viewer_v24_orange_wheel_crop.png`：可见橙红卡钳 + 打孔盘；裁剪图橙色像素≈2522。

**标准盘分支 smoke（wheel=wolun，caliper=auto → standard）**

* `tools/laya2gltf_work/out/zeekr_001_v24_wolun_standard_smoke.glb`：**8,891,076 bytes**，370 节点 / 169 mesh / 32 materials / 10 images；仅保留 `hub_shachepan_dipei`（2 节点），匹配官方 H001；Validator **0 errors / 0 warnings / 74 infos**。

**其他**

* 29 个 unittest 通过；未提交 git。
* 新增 spec/plan：`docs/superpowers/2026-12-20.md#001-brake-disc-caliper-design`、`docs/superpowers/2026-12-20.md#001-brake-disc-caliper-plan`。

### 15.4 限制

1. 卡钳选项仅采用模型/官方 `hubList` 可支撑的「原厂（随轮毂）/ 高性能灰 / 高性能橙红」三种；未做黄色/蓝色/黑色等其他颜色（无对应官方素材）。
2. `gray` 的 `gaopei002` 盘材质按官方 H004-H006 为 `shachepan_dipei`（未打孔贴图）；`orange` 按 H008/H009 为 `shachepan_gaopei`（打孔贴图）。若想灰卡钳+打孔盘可后续把碟盘与卡钳再拆分。
3. 自动模式下 huanying/shexian 仍走官方 H002/H003 的 standard 盘（不是 H004/H005 的灰色高性能套件）；需要时可在卡钳下拉选 gray。
4. 之前已知限制不变（Hdr001 缺失、2D 背景不随 orbit 等）。

## 十六、2026-12-21：v25 取消附加 prefab 输入 + 7X 测试 GLB 与原始 7X 对比

### 16.1 UI / 自动附加 prefab（v25.0 / `laya2gltf-v25`）

* `tools/laya2gltf_work/laya2gltf.html`（已同步 prod；旧 v24 备份 `laya2gltf.html.bak11`）：
  * 删除「附加prefab(可选…)」整行（`#extraPath` input 不再存在于页面）；`orderState` 提示更新为「001_WG.lh 使用上方订单；7X_WG.lh 自动附加默认内饰/轮毂」。
  * 新增 `let activeExtraPrefabs = []` 与 `getAutoExtraPrefabs(path, orderCfg)`：
    - 001_WG（activeOrderConfig 存在）→ `resources/car/001/001fab/001_INS.lh` + `.../<所选轮毂>.lh`；
    - 7X_WG（大小写不敏感）→ `resources/car/7X/7Xfab/7X_INS.lh` + `7X_Tire_20_duofu.lh`（`ProjectList["7X"].nextPrefab` + `hubList` 默认 `Z008PC012`）；
    - 其他路径 → 不附加。
  * `loadScene()` 不再写 `$('extraPath').value`，改为计算 `activeExtraPrefabs`；7X 日志 `[prefab] 7X 默认附加: …`。
  * `onSceneLoaded()` 改用 `activeExtraPrefabs.slice()`。
  * 版本 v25.0 / generator `laya2gltf-v25`；001 已交付 GLB/v24 不改。
* `tools/laya2gltf_work/runner.mjs`：设置 `extraPath` 时做存在性判断（旧页面兼容）；`--extras` 保留但 v25 页面无效果。
* `node --check` v25 module / runner 通过。
* 回归：无参数 formState 仍 `{paint:Hong,wheel:guangren,roof:true,interior:bohui,caliper:auto}`；001 `--no-export` 自动挂载 `001_INS.lh` + `001_Tire_guangren.lh`，节点 374；eval 确认 `extraPath:"absent"`。日志 `regress_001_v25.log`。

### 16.2 7X 测试导出（v25 自动附加，不传 extras）

* 命令参数：`--path resources/car/7X/7Xfab/7X_WG.lh --no-flip`；自动附加成功：
  `[prefab] 7X 默认附加: resources/car/7X/7Xfab/7X_INS.lh, resources/car/7X/7Xfab/7X_Tire_20_duofu.lh`，两行 `已挂载`，节点 **341**，`mats=159 null=0`，无 `window.__errors`。
* 产物：`www/model/zeekr_7x/zeekr_7x_test.glb`（新文件；同 `tools/laya2gltf_work/out/zeekr_7x_test.glb`），**12,503,048 bytes**，SHA256 `535EC6F30B39…`；原 `www/model/zeekr_7x/zeekr_7x.glb` 未改（SHA256 `73C030B163BE…`）。
* generator `laya2gltf-v25`；341 nodes / 159 meshes / 34 materials / 8 images / 8 textures / 636 accessors / 644 bufferViews；无 `zeekrOrder` extras。
* Khronos Validator 7X test：**0 errors / 0 warnings / 132 infos**（totalVertexCount 277431、totalTriangleCount 295749、materialCount 34、maxUVs 1）。原 7X GLB validator：0 errors / 1 warning / 355 infos（warning = 原材质 7 的 emissive_strength=0）。

### 16.3 与原 `zeekr_7x.glb` 对比结论

详见独立报告 `docs/zeekr_7x_laya_export_comparison.md` + `tools/laya2gltf_work/out/zeekr_7x_compare.json` + 对照图 `zeekr_7x_compare_original_vs_test_7x_viewer.png`：

* 原始：Sketchfab-16.65.0，31,281,572 bytes，396 nodes / 179 meshes / 30 materials / 4 PNG / 936 accessors / 7 bufferViews；bbox 5.3401×1.2011×5.3401；582,030 verts / 486,489 tris；extensions emissive_strength+specular；author ItsDiyor CC-BY-4.0。
* 新 test：v25，12,503,048 bytes，341/159/34/8/636/644；bbox 7.5295×1.6936×7.5295（三轴均为原始 1.4099×，比例完全一致）；277,431 verts / 295,749 tris（约 48%/61%）；extensions clearcoat；材质名 33×`mat`+1×`Fbx Default Material`（原 30 个语义名）；test 只保留 TEXCOORD_0（原始 174/179 有多余 UV 通道）。
* 共享 **152 个节点名**（Door_* / Glass_* / Hood / Mirror_* / Surface_* / INS_* 等）→ 7X 几何同源；但 test 原 viewer 的直接兼容不行：原 7X viewer 的 `restyleWhite7xMaterial()` 只认 `car_paint_bai` 等原名，test 材质全叫 mat → 直接加载偏深灰；reference wheel overlay 与 test 轮毂 prefab 命名不匹配 → 出现漂浮 overlay。原 7X viewer/test 加载无 glbError（见对照截图），但**不能直接替换**；原 viewer/原 GLB 本轮未改。
* test 是「Laya 基础 prefab 转换」，**未应用 7X config actions**：内饰是 prefab 默认紫白 `neishi_zibai*`（官方默认 Z008PC014 应切 neishi_heihui 黑灰）；hub 默认 `hide fuqian/show sihuosai` 未执行，test 同时含两者；保留 `19tire/carplane/Cube` 等额外/展示节点；9 色车漆/多轮毂/内饰/卡钳等 7X 订单选配尚未做。
* 若未来采用官方 Laya 7X：需实现 7X 订单配置、适配 7X viewer（材质重涂/轮毂 overlay/隐藏件命名/相机）、清多余节点，并保留原 Sketchfab CC-BY-4.0 署名/许可。

> **补充（看图反馈：轮毂条幅缺失 / 额外轮毂面异常位置）**  
> 已确认这**不是 `zeekr_7x_test.glb` 的缺陷**：test GLB 内含 4 轮 × 4 件 = 16 个 20 寸轮辐 mesh（`7X_WG > 7X_Tire_20_duofu > 7X_Tire_20 > Tire_20_piviot*` 下的 `20inch.002..005...`，材质 31-33 lunguhei/jinshu/luosuo）。上一张“原 7X viewer”右图的缺失条幅与漂浮轮毂面是旧 viewer 的 Sketchfab 专用逻辑：`setupWheelVariant()` 按原 `heiyao` 命名规则隐藏了所有 `20inch.*` 轮辐；`attachWheelAccentByBBox(root)` 找不到 `20inch_duofuheiyao`/`Tire_all` 后 fallback 到 `root`，用整车 bbox 在错误位置生成 `zeekr_wheel_accent`（黑圆盘/橙色方块）。同一 GLB 在 neutral Three viewer（001 viewer，仅隐藏 HUD）中四轮辐完整、无漂浮物：`tools/laya2gltf_work/out/zeekr_7x_test_neutral_viewer.png`；三视角说明图 `zeekr_7x_compare_original_vs_test_views_explained.png`。旧 7X viewer/原 GLB 未改；test 原图仍保留供对照。

### 16.4 文件/过程

* spec/plan：`docs/superpowers/2026-12-20.md#auto-prefab-7x-test-design`、`docs/superpowers/2026-12-20.md#auto-prefab-7x-test-plan`（按日期批次合并文档）。
* 对比报告：`docs/zeekr_7x_laya_export_comparison.md`。
* 证据：`tools/laya2gltf_work/out/zeekr_7x_test.glb`、`zeekr_7x_compare.json`、`zeekr_7x_compare_original_vs_test_7x_viewer.png`、`zeekr_7x_original_original_viewer.png`、`zeekr_7x_test_original_viewer.png`、`zeekr_7x_test_in_001_viewer.png`、`zeekr_7x_original_in_001_viewer.png`、`zeekr_7x_test.report.json`、`zeekr_7x_original.report.json`、`export_7x_test.log`、`regress_001_v25.log`。
* 29 unittest 通过；未提交 git。

### 16.5 v26 后续：材质名语义化 + 7X viewer Laya 适配（2026-12-21）

* `tools/laya2gltf_work/laya2gltf.html` → **v26.0 / `laya2gltf-v26`**（已同步 prod，旧 v25 备份 `.bak12`）：
  * 新增 `lmatExportName(lmat)`：`convertMaterial` 的 `m.name` 改为源 `.lmat` URL basename（去掉 `.lmat` 后缀）；无 URL fallback `lmat.name`/`default`；001 订单 override 材质名设为 `ovId`（`car_paint_Hong`、`heise_tongyong`、`shachepan_dipei` 等）。
  * 重新导出 7X test v26：`www/model/zeekr_7x/zeekr_7x_test.glb`（同 `tools/laya2gltf_work/out/zeekr_7x_test.glb`），**12,503,236 bytes**，generator `laya2gltf-v26`；341 nodes / 159 meshes / 34 materials / 8 images / 8 textures / 636 accessors / 644 bufferViews；Validator **0 errors / 0 warnings / 132 infos**。
  * material names 34 个语义名（`zheyangpeng`,`black`,`gaolianghei`,`car_paint_bai`,`chepai`,`moshahei`,`glass_top`,`luntai`,`lunguluosi`,`lunguhei`,`lungujinshu`,`kaqian`,`neishi`,`nappa` 等 + 1×`Fbx Default Material`）— 原 v25 全 `mat` 的问题修复；bbox/顶点/三角面数与 v25 相同。
  * 原 `www/model/zeekr_7x/zeekr_7x.glb` 未改（SHA256 仍 `73C030B163BE…`）。
* `www/model/zeekr_7x/index.html` 适配（原 Sketchfab 分支未改）：
  * `?glb=test` → 加载 `./zeekr_7x_test.glb`；不传仍原 `./zeekr_7x.glb` + `.gltf` fallback（`?model=` 仍是显示标题，不用于选文件）。
  * 通过 `gltf.asset.generator` 判断 `^laya2gltf`：跳过 `setupWheelVariant()`（不再隐藏 `20inch.*` Laya 轮辐，不生成错位 `zeekr_wheel_accent`）；`debugStatus.hidden=true`；`restyleWhite7xMaterial`/`setupMovableParts`/`applyState` 照旧。
  * `restyleWhite7xMaterial(mesh, isLayaGLB=false)`：Laya physical paint（clearcoat `MeshPhysicalMaterial`）用独立参数 `metalness=.04, roughness=.55, clearcoat=0, clearcoatRoughness=0, sheen=0, envMapIntensity=.5`；原 Sketchfab 参数不变（原参数在 7X viewer 无 env 场景下使 Laya 物理车漆呈近黑，实测已修）。
* 视觉验证（7X viewer，1280×900）：
  * `?glb=test`：`tools/out/zeekr_7x_test_v26_7x_viewer.png` — 白色珍珠车身、四个 20寸多辐轮辐完整、无漂浮圆盘/橙块、`glbError=null`；
  * `?glb=test&display=door_open`：`zeekr_7x_test_v26_door_open.png` — 车门可打开，外观正常；
  * 无 query（原 GLB）：`zeekr_7x_original_v26_regression.png` — 与原截图一致；
  * v26 对照图：`zeekr_7x_compare_original_vs_test_v26.png`（A 原 GLB / B v26 test 均在 7X viewer）。
* 001 回归（v26 exporter）：`--no-export` 自动附加 001_INS + guangren、节点 374；另导出临时 smoke `out/zeekr_001_v26_smoke.glb`（9,063,736 bytes，generator v26，Validator 0/0/78，material names 含 `car_paint_Hong`/`heise_tongyong`/`shachepan_dipei` 等），001 viewer 截图 `shot_001_v26_smoke.png` 正常；**未覆盖已交付的 001 GLB（仍 v24）**。
* 文档：新 spec/plan `docs/superpowers/2026-12-20.md#7x-viewer-laya-compat-design`、`docs/superpowers/2026-12-20.md#7x-viewer-laya-compat-plan`（按日期批次合并文档）；比较报告 `docs/zeekr_7x_laya_export_comparison.md` 已更新 v26 表/§4.3/结论；29 unittest 通过；未提交 git。

### 16.6 v27 多车型默认配置导出（2026-12-21）

* `tools/laya2gltf_work/laya2gltf.html` → **v27.0 / `laya2gltf-v27`**：新增 `AUTO_DEFAULT_MODEL_PREFABS`，按官方 `ProjectList.initPrefab/nextPrefab` + `DataList.defaultCodes` 选中的 `hubList` 默认轮毂，自动附加默认内饰/轮毂 prefab。001_WG 继续走实际订单分支（不变）；7X 既有 `7X_INS + 7X_Tire_20_duofu` 并入该表。
* 生成 13 套默认 GLB / viewer（`www/model/zeekr_<code>/{index.html,profile.js,zeekr_<code>.glb}`；新通用 viewer 使用 `www/shared/viewer/laya-default.js/css`，薄 profile 调用 `createDefaultLayaViewer`）：
  * 00124 → `00124_INS + 00124_Tire_huanying`；00125 → `00125_INS + 00125_Tire_huanying`；00126 → `00126_INS + 00126_Tire_21_new`
  * 007 → `007_INS + 007_Tire_A`；00725 → `00725_INS + 00725_Tire_A`；00726 → `00726_INS + 00726_Tire_A`
  * 7X26 → `7X26_INS + 7X26_Tire_21`；8X → `8x_INS + 8x_Tire_22normal`；9X → `9X_INT + 9X_Tire_22xinyao`
  * 009 → `009_INS + 009_Tire_19xingyao`；00925 → `00925_INS + 00925_Tire_19xingyao`；00926 → `00926_INS + 00926_Tire_19xinyao`；cc1e（CC1E / 007GT）→ `cc1e_INS + cc1e_Tire_C`
  * 所有 13 个 v27 GLB 大小：`zeekr_007` 15,264,032；`zeekr_7x26` 12,532,096；`zeekr_8x` 26,159,236；`zeekr_009` 16,327,456；`zeekr_9x` 49,909,468；`zeekr_00124` 12,767,528；`zeekr_00125` 14,078,016；`zeekr_00126` 14,477,204；`zeekr_00725` 17,417,984；`zeekr_00726` 15,198,692；`zeekr_00925` 28,723,496；`zeekr_00926` 33,238,392；`zeekr_cc1e` 14,235,576 bytes（总 270,329,176 bytes / 257.8 MiB）。
* **00927 缺失**：官方 `resources/car`、全部 `prod/json/config_*.json` 均无 00927 / `00927fab` / 00927 配置；只存在 00926 及完整资产，因此生成 `zeekr_00926` 作为现有相邻年款替代，不伪造 `zeekr_00927`。
* **默认配置口径**：默认 prefab 几何 + nextPrefab 内饰 + defaultCodes 命中默认轮毂 prefab；未实现各车型 `waiguanList` 车漆、`insList` 内饰纹理、`manualList/electricList/motorList` 隐藏/材质 actions 与订单 UI（新车型通用 viewer 目前是静态默认预览，无 001/7X 专属部件动作/材质规则）。
* 验证：13 个 GLB 均 generator `laya2gltf-v27`，导出 `window.__errors: []`、均 `[prefab] <code> 默认附加` 且挂载默认内饰+轮毂；Khronos Validator 全部 **0 errors**（总 warnings 90 = 87 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` + 3 `IMAGE_FEATURES_UNSUPPORTED`；infos 1878）。证据 `tools/laya2gltf_work/out/multi_default/{validator-summary.json,batch-summary.txt,zeekr_*.glb.report.json,zeekr_*.log,shot_zeekr_*.png}`。
* 通用 viewer：13 个新车型在无头 Edge（1280×900）全部加载成功：status `默认配置 | zeekr_<code> | generator laya2gltf-v27`、`glbError=null`；联系表 `tools/laya2gltf_work/out/multi_default/multi_model_contact_sheet.png`。`zeekr_api/web_assets.py` 新增全部模型 URL 与 `007GT`→`cc1e` 别名；`py -3.12 -m unittest discover -s tests -t .` **34 tests OK**。001/7X 已有 GLB 未改；未提交 git。

### 16.7 v28 UI 简化 + 订单联动 + 官方默认重导（2026-12-21）

* `laya2gltf.html` → **v28.0 / `laya2gltf-v28`**（已同步 prod，旧 v27 备份 `.bak14`）：车型下拉 `#modelSelect` 自动加载（选择→设 path→loadScene），删除快捷路径、加载场景按钮、flipZ/withTex 复选项及整组官方展示 JSON 选项/JS/extras；固定 no-flip、始终包含贴图；`window.__exporterReady=true` 供 runner 等待。
* **订单配置联动**：嵌入官方 config 派生的 `#modelOrderSchema`（14 个非 001 模型）；001 保留原 curated 实际订单 UI/逻辑。非 001 按官方 `defaultCodes` 显示默认车漆/轮毂/内饰选项并隐藏卡钳/车顶控件；`ensureOrderUiForPath()` 在 loadScene 前同步 UI/默认；通用应用：轮毂 prefab 附加、paint 目标对象 lmat 覆盖、interior 贴图路径覆盖（`matBase`/`imgBase` 按车型）。未实现非 001 的更复杂官方 actions（隐藏/电子件/踏板/特殊卡钳）。
* 用 v28 官方默认重导 13 个新车型并覆盖 `www/model/zeekr_<code>/zeekr_<code>.glb`：全部 0 errors；总 warnings 73、infos 1897；日志 `window.__errors: []`；v28 大小：007 14,976,476；7x26 12,532,848；8x 26,159,396；009 16,328,128；9x 49,891,016；00124 12,767,904；00125 14,078,396；00126 14,570,336；00725 17,130,432；00726 14,864,220；00925 28,662,240；00926 32,574,508；cc1e 13,877,816 bytes。证据 `tools/laya2gltf_work/out/multi_default_v28/`（contact sheet、13 screenshot、reports/logs/summaries）。
* runner 已适配 `__exporterReady` 与缺失 checkbox（新页面固定 noflip/withTex）；001 实际订单 formState 回归通过；007/cc1e DOM eval 验证联动选项/默认（001 9/6/5 + caliper/roof visible；007 15/5/7 + hidden；cc1e 12/11/6）。`node --check` 通过；**34 tests OK**；001 v24 与 7X 原/v26 test 未改；未提交 git。

